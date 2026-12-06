import fs from 'fs';
import path from 'path';
import { google } from 'googleapis';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const TOKEN_PATH = path.join(__dirname, 'token.json');
export const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/gmail.send',
];

let sharedClient = null;
let cachedCredMeta = { source: null, redirectUri: null, hasToken: false };

function loadRawCredentials() {
  if (process.env.GOOGLE_CREDENTIALS_JSON) {
    try {
      return { creds: JSON.parse(process.env.GOOGLE_CREDENTIALS_JSON), source: 'env:GOOGLE_CREDENTIALS_JSON' };
    } catch (_) {}
  }
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    return {
      creds: {
        web: {
          client_id: process.env.GOOGLE_CLIENT_ID,
          client_secret: process.env.GOOGLE_CLIENT_SECRET,
          redirect_uris: [process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/oauth2callback'],
        },
      },
      source: 'env:GOOGLE_CLIENT_ID',
    };
  }
  if (fs.existsSync(CREDENTIALS_PATH)) {
    try {
      return { creds: JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8')), source: 'file:server/credentials.json' };
    } catch (_) {}
  }
  return { creds: null, source: null };
}

function loadRawToken() {
  if (process.env.GOOGLE_TOKEN_JSON) {
    try {
      return JSON.parse(process.env.GOOGLE_TOKEN_JSON);
    } catch (_) {}
  }
  if (fs.existsSync(TOKEN_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
    } catch (_) {}
  }
  return null;
}

export function resetAuthClient() {
  sharedClient = null;
  return getAuthClient();
}

export function getAuthClient(overrideRedirectUri = null) {
  if (sharedClient && !overrideRedirectUri) return sharedClient;
  const { creds, source } = loadRawCredentials();
  if (!creds) {
    cachedCredMeta = { source: null, redirectUri: null, hasToken: false };
    return null;
  }

  const block = creds.web || creds.installed || creds;
  const clientId = block.client_id;
  const clientSecret = block.client_secret;
  const redirectUri = overrideRedirectUri || block.redirect_uris?.[0] || 'http://localhost:3001/oauth2callback';

  if (!clientId || !clientSecret) return null;

  const client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  const tokens = loadRawToken();
  if (tokens) {
    client.setCredentials(tokens);
  }
  cachedCredMeta = { source, redirectUri, hasToken: Boolean(tokens && (tokens.access_token || tokens.refresh_token)) };
  if (!overrideRedirectUri) {
    sharedClient = client;
  }
  return client;
}

export function saveCredentials({ clientId, clientSecret, redirectUri, rawJson }) {
  let payload;
  if (rawJson && String(rawJson).trim()) {
    payload = JSON.parse(String(rawJson).trim());
  } else {
    if (!clientId?.trim() || !clientSecret?.trim()) {
      throw new Error('Client ID and Client Secret (or full credentials.json) are required.');
    }
    payload = {
      web: {
        client_id: clientId.trim(),
        client_secret: clientSecret.trim(),
        redirect_uris: [(redirectUri || 'http://localhost:3001/oauth2callback').trim()],
      },
    };
  }
  fs.writeFileSync(CREDENTIALS_PATH, JSON.stringify(payload, null, 2));
  resetAuthClient();
}

export function saveToken(tokens) {
  const existing = loadRawToken() || {};
  const merged = {
    ...existing,
    ...tokens,
    authorizedAt: new Date().toISOString(),
  };
  fs.writeFileSync(TOKEN_PATH, JSON.stringify(merged, null, 2));
  const client = resetAuthClient();
  if (client) client.setCredentials(merged);
  return merged;
}

export async function getGoogleAuthStatus() {
  const client = getAuthClient();
  const tokens = loadRawToken();
  const credentialsConfigured = Boolean(client);

  if (!credentialsConfigured) {
    return {
      credentialsConfigured: false,
      authenticated: false,
      healthy: false,
      source: null,
      redirectUri: null,
      daysLeft: null,
      authorizedAt: null,
      error: 'Google OAuth credentials not configured yet.',
    };
  }

  if (!tokens || (!tokens.access_token && !tokens.refresh_token)) {
    return {
      credentialsConfigured: true,
      authenticated: false,
      healthy: false,
      source: cachedCredMeta.source,
      redirectUri: cachedCredMeta.redirectUri,
      daysLeft: null,
      authorizedAt: null,
      error: 'OAuth consent not completed yet. Click "Connect Google Account".',
    };
  }

  try {
    const tokenInfo = await client.getAccessToken();
    const expiryDate = tokens.expiry_date || client.credentials?.expiry_date || null;
    const daysLeft = expiryDate ? Number(((expiryDate - Date.now()) / 86400000).toFixed(1)) : null;
    return {
      credentialsConfigured: true,
      authenticated: Boolean(tokenInfo?.token || tokens.refresh_token),
      healthy: true,
      source: cachedCredMeta.source,
      redirectUri: cachedCredMeta.redirectUri,
      daysLeft,
      authorizedAt: tokens.authorizedAt || null,
      error: null,
    };
  } catch (err) {
    return {
      credentialsConfigured: true,
      authenticated: false,
      healthy: false,
      source: cachedCredMeta.source,
      redirectUri: cachedCredMeta.redirectUri,
      daysLeft: null,
      authorizedAt: tokens.authorizedAt || null,
      error: err.message || 'Google token expired or revoked.',
    };
  }
}

export function generateGoogleAuthUrl(state, redirectUri) {
  const client = getAuthClient(redirectUri);
  if (!client) {
    throw new Error('Google OAuth client credentials are not configured yet.');
  }
  return client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
    state,
  });
}
