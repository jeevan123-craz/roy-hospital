import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');
export const DATA_DIR = path.join(__dirname, 'data');
export const RECORDINGS_DIR = path.join(DATA_DIR, 'recordings');
export const DB_FILE = path.join(DATA_DIR, 'hospital-db.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(RECORDINGS_DIR)) fs.mkdirSync(RECORDINGS_DIR, { recursive: true });

export function emptyDb() {
  return {
    bookings: [],
    prescriptions: [],
    calls: [],
    enquiries: [],
    smsLogs: [],
    whatsappLogs: [],
    logs: [],
    openlineConfig: {
      url: process.env.OPENLINE_URL || 'http://127.0.0.1:8989',
      apiKey: process.env.OPENLINE_API_KEY || 'medguard-secret-key-2026',
    },
    elevenLabsConfig: {
      apiKey: process.env.ELEVENLABS_API_KEY || '',
      voiceId: process.env.ELEVENLABS_VOICE_ID || 'hpp4J3VqNfWAUOO0d1Us',
      modelId: process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2',
      language: process.env.VOICE_LANGUAGE || 'bilingual-ta-en',
      welcomeGreetingEn: 'Hi {name}, Priya from Roy Hospital. How can I help today?',
      welcomeGreetingTa: 'வணக்கம் {name}, ராய் மருத்துவமனையிலிருந்து பிரியா பேசுறேன். சொல்லுங்க, எப்படி உதவலாம்?',
      stability: 0.45,
      similarityBoost: 0.78,
      style: 0.35,
      autoSpeakWelcome: true,
    },
    googleConfig: {
      spreadsheetId: process.env.SPREADSHEET_ID || '',
      webAppUrl: process.env.GOOGLE_SHEETS_WEBAPP_URL || '',
      calendarId: process.env.GOOGLE_CALENDAR_ID || 'primary',
      autoSync: true,
      lastSyncedAt: null,
      lastSyncError: null,
    },
    smsConfig: {
      adbPath: process.env.ADB_PATH || '',
      autoSendReservationSms: true,
      twilioSid: process.env.TWILIO_ACCOUNT_SID || '',
      twilioToken: process.env.TWILIO_AUTH_TOKEN || '',
      twilioFrom: process.env.TWILIO_PHONE_NUMBER || '',
      webhookUrl: process.env.SMS_WEBHOOK_URL || '',
    },
  };
}

export function readDb() {
  const base = emptyDb();
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(base, null, 2));
      return base;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
      calls: Array.isArray(parsed.calls) ? parsed.calls : [],
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
      smsLogs: Array.isArray(parsed.smsLogs) ? parsed.smsLogs : [],
      whatsappLogs: Array.isArray(parsed.whatsappLogs) ? parsed.whatsappLogs : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      openlineConfig: { ...base.openlineConfig, ...(parsed.openlineConfig || {}) },
      elevenLabsConfig: { ...base.elevenLabsConfig, ...(parsed.elevenLabsConfig || {}) },
      googleConfig: { ...base.googleConfig, ...(parsed.googleConfig || {}) },
      smsConfig: { ...base.smsConfig, ...(parsed.smsConfig || {}) },
    };
  } catch (err) {
    console.error('[DB] Failed to read DB:', err.message);
    return base;
  }
}

export function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

export function appendLog(db, entry) {
  db.logs.unshift({
    id: `LOG-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (db.logs.length > 250) db.logs.length = 250;
}
