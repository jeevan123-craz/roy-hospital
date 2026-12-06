import './env.js';
import express from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import WebSocket, { WebSocketServer } from 'ws';
import {
  DIST_DIR,
  RECORDINGS_DIR,
  readDb,
  writeDb,
  appendLog,
} from './dbStore.js';
import {
  generateGoogleAuthUrl,
  getAuthClient,
  getGoogleAuthStatus,
  saveCredentials,
  saveToken,
} from './googleAuth.js';
import {
  createHospitalSpreadsheet,
  getSheetConfig,
  getSheetStatus,
  logAppointmentToSheet,
  logEnquiryToSheet,
  logPrescriptionToSheet,
  pushAllToGoogleSheets,
  readAllFromGoogleSheets,
  updateAppointmentInSheet,
} from './sheets.js';
import {
  bookCalendarEvent,
  buildGoogleCalendarUrl,
  buildIcsContent,
  cancelCalendarEvent,
  getUpcomingCalendarEvents,
} from './calendar.js';
import { sendAppointmentConfirmation, sendPrescriptionEmail } from './gmail.js';
import { whatsappBot } from './whatsapp.js';
import { buildReservationSmsText, dispatchOpenLineOrSms } from './smsService.js';
import {
  fetchOpenLineCallDetail,
  generateElevenLabsTts,
  getOrOpenMediaWriter,
  initiateOpenLineCall,
  interruptOpenLineCall,
  listLiveOpenLineCalls,
  probeOpenLine,
  resumeAiOnOpenLineCall,
  sendCallDeviceAction,
  speakManualIntoCall,
} from './voiceService.js';
import { startCronJobs } from './cronJobs.js';

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORDS = [process.env.ADMIN_PASSWORD, 'roy123', 'medguard123'].filter(Boolean);
const SESSION_SECRET = process.env.SESSION_SECRET || 'roy-hospital-admin-secret-2026';

let pendingGoogleOAuthState = null;

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const pair of header.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      out[key] = decodeURIComponent(val);
    }
  }
  return out;
}

function signSession(username) {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + 86400000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const cookies = parseCookies(req);
  const session = verifySession(cookies.roy_admin_session);
  if (!session) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  req.adminUser = session.u;
  next();
}

function sanitizeSecretsForOverview(db) {
  return {
    openlineConfig: db.openlineConfig,
    googleConfig: db.googleConfig,
    elevenLabsConfig: {
      ...db.elevenLabsConfig,
      hasApiKey: Boolean(db.elevenLabsConfig?.apiKey || process.env.ELEVENLABS_API_KEY),
      apiKeyMasked: (db.elevenLabsConfig?.apiKey || process.env.ELEVENLABS_API_KEY)
        ? `••••${String(db.elevenLabsConfig?.apiKey || process.env.ELEVENLABS_API_KEY).slice(-4)}`
        : '',
    },
    smsConfig: {
      ...db.smsConfig,
      hasTwilio: Boolean(db.smsConfig?.twilioSid && db.smsConfig?.twilioToken),
    },
  };
}

function buildAnalytics(bookings) {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const trendMap = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    trendMap[iso] = { date: iso, label: `${dayNames[d.getDay()]} ${d.getDate()}`, count: 0 };
  }
  const byDepartment = {};
  const bySource = {};
  const byHour = {};
  const byStatus = { Confirmed: 0, CheckedIn: 0, Completed: 0, Cancelled: 0 };

  for (const b of bookings) {
    const createdDay = (b.createdAt || '').slice(0, 10);
    if (trendMap[createdDay]) trendMap[createdDay].count += 1;
    const dept = b.department || 'GENERAL MEDICINE';
    byDepartment[dept] = (byDepartment[dept] || 0) + 1;
    const src = b.source || 'Web Portal';
    bySource[src] = (bySource[src] || 0) + 1;
    const slotKey = b.slot || '10:00 AM';
    byHour[slotKey] = (byHour[slotKey] || 0) + 1;
    const st = b.status || 'Confirmed';
    byStatus[st] = (byStatus[st] || 0) + 1;
  }

  return {
    totalBookings: bookings.length,
    trend: Object.values(trendMap),
    byDepartment: Object.entries(byDepartment).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    bySource: Object.entries(bySource).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    byHour: Object.entries(byHour).map(([slot, count]) => ({ slot, count })),
    byStatus,
  };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));

// ==================== ADMIN AUTH ====================
app.get('/api/admin/session', (req, res) => {
  const cookies = parseCookies(req);
  const session = verifySession(cookies.roy_admin_session);
  res.json({ authenticated: Boolean(session), username: session?.u || null });
});

app.post('/api/admin/login', (req, res) => {
  const { username = 'admin', password = '' } = req.body || {};
  if (!ADMIN_PASSWORDS.includes(String(password).trim())) {
    return res.status(401).json({ error: 'Invalid administrator credentials.' });
  }
  const token = signSession(String(username).trim() || 'admin');
  res.setHeader(
    'Set-Cookie',
    `roy_admin_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`
  );
  res.json({ authenticated: true, username });
});

app.post('/api/admin/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'roy_admin_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
  res.json({ authenticated: false });
});

// ==================== GOOGLE OAUTH & SHEETS / CALENDAR SYNC ====================
app.get('/api/google/status', requireAdmin, async (req, res) => {
  const [authStatus, sheetStatus] = await Promise.all([getGoogleAuthStatus(), getSheetStatus()]);
  res.json({ authStatus, sheetStatus });
});

app.post('/api/google/credentials', requireAdmin, async (req, res) => {
  const { clientId, clientSecret, redirectUri, rawJson, spreadsheetId, webAppUrl, calendarId, autoSync } = req.body || {};
  try {
    if (rawJson?.trim() || (clientId?.trim() && clientSecret?.trim())) {
      saveCredentials({ clientId, clientSecret, redirectUri, rawJson });
    }
    const db = readDb();
    db.googleConfig = {
      ...db.googleConfig,
      ...(spreadsheetId !== undefined ? { spreadsheetId: String(spreadsheetId).trim() } : {}),
      ...(webAppUrl !== undefined ? { webAppUrl: String(webAppUrl).trim() } : {}),
      ...(calendarId !== undefined ? { calendarId: String(calendarId).trim() || 'primary' } : {}),
      ...(autoSync !== undefined ? { autoSync: Boolean(autoSync) } : {}),
    };
    appendLog(db, {
      source: 'Google Sync',
      type: 'sheets',
      title: 'Google Sync Configuration Saved',
      message: db.googleConfig.webAppUrl
        ? `Configured Apps Script WebApp URL + Sheet ${db.googleConfig.spreadsheetId || '(via Script)'}`
        : `Configured Google Spreadsheet ${db.googleConfig.spreadsheetId || '(pending ID)'}`,
    });
    writeDb(db);
    const [authStatus, sheetStatus] = await Promise.all([getGoogleAuthStatus(), getSheetStatus()]);
    res.json({ success: true, authStatus, sheetStatus, googleConfig: db.googleConfig });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/google/auth/start', requireAdmin, (req, res) => {
  try {
    const redirectUri = `${req.protocol}://${req.get('host')}/oauth2callback`;
    pendingGoogleOAuthState = crypto.randomBytes(24).toString('hex');
    const url = generateGoogleAuthUrl(pendingGoogleOAuthState, redirectUri);
    res.redirect(url);
  } catch (err) {
    res.status(400).send(`<h2 style="font-family:sans-serif;color:#b91c1c;">Google OAuth Setup Needed</h2><p style="font-family:sans-serif;">${err.message}</p>`);
  }
});

app.get('/oauth2callback', async (req, res) => {
  const { code, state, error } = req.query;
  if (error) {
    return res.status(400).send(`<h2>Google Auth Rejected: ${String(error)}</h2>`);
  }
  if (!code || !state || state !== pendingGoogleOAuthState) {
    return res.status(403).send('<h2>Invalid or expired Google OAuth state. Re-initiate from Admin Portal.</h2>');
  }
  pendingGoogleOAuthState = null;
  try {
    const redirectUri = `${req.protocol}://${req.get('host')}/oauth2callback`;
    const client = getAuthClient(redirectUri);
    const { tokens } = await client.getToken(String(code));
    saveToken(tokens);
    res.send(`
      <html><body style="font-family:Segoe UI,sans-serif;background:#0d1f44;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
        <div style="background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.2);border-radius:16px;padding:32px;max-width:460px;text-align:center;">
          <h2>Google Account Connected</h2>
          <p>Google Sheets, Google Calendar, and Gmail notifications are now active for Roy Hospital. You can close this window and return to the Admin Portal.</p>
        </div>
      </body></html>
    `);
  } catch (err) {
    res.status(500).send(`<h2>OAuth Token Exchange Failed</h2><p>${err.message}</p>`);
  }
});

app.post('/api/google/sheets/create', requireAdmin, async (req, res) => {
  try {
    const created = await createHospitalSpreadsheet(req.body?.title || 'Roy Hospital & MedGuard Operations');
    const db = readDb();
    appendLog(db, {
      source: 'Google Sheets',
      type: 'sheets',
      title: 'Created Google Spreadsheet',
      message: `Spreadsheet ID: ${created.spreadsheetId}`,
    });
    writeDb(db);
    res.json({ success: true, ...created });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/google/sheets/sync-push', requireAdmin, async (req, res) => {
  try {
    const db = readDb();
    const result = await pushAllToGoogleSheets(db);
    appendLog(db, {
      source: 'Google Sheets',
      type: 'sheets',
      title: 'Pushed Hospital Data to Google Sheets',
      message: `Synced ${result.counts?.bookings ?? 0} bookings & logs (${result.mode}).`,
    });
    writeDb(db);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/google/sheets/sync-pull', requireAdmin, async (req, res) => {
  try {
    const remote = await readAllFromGoogleSheets();
    const db = readDb();
    const mergeById = (localArr = [], remoteArr = []) => {
      const map = new Map();
      for (const item of remoteArr) if (item?.id) map.set(item.id, item);
      for (const item of localArr) if (item?.id && !map.has(item.id)) map.set(item.id, item);
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.createdAt || b.timestamp || 0).getTime() - new Date(a.createdAt || a.timestamp || 0).getTime()
      );
    };

    db.bookings = mergeById(db.bookings, remote.bookings || []);
    db.enquiries = mergeById(db.enquiries, remote.enquiries || []);
    db.prescriptions = mergeById(db.prescriptions, remote.prescriptions || []);
    db.calls = mergeById(db.calls, remote.calls || []);
    db.smsLogs = mergeById(db.smsLogs, remote.smsLogs || []);
    appendLog(db, {
      source: 'Google Sheets',
      type: 'sheets',
      title: 'Pulled Live Records from Google Sheets',
      message: `Merged ${(remote.bookings || []).length} appointments & ${(remote.enquiries || []).length} enquiries from Google Sheets.`,
    });
    writeDb(db);
    res.json({ success: true, pulled: remote });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/calendar/events', requireAdmin, async (req, res) => {
  const days = Number(req.query.days) || 30;
  const calData = await getUpcomingCalendarEvents(days);
  res.json(calData);
});

// ==================== PUBLIC APPOINTMENT & HOSPITAL APIs ====================
app.get('/api/slots', (req, res) => {
  const { doctorId, date } = req.query;
  const db = readDb();
  const takenSlots = db.bookings
    .filter((b) => b.status !== 'Cancelled' && (!doctorId || b.doctorId === doctorId) && (!date || b.date === date))
    .map((b) => b.slot);
  res.json({ takenSlots });
});

app.get('/api/appointments', (req, res) => {
  const { phone, token } = req.query;
  const db = readDb();
  if (token) {
    const cleanToken = String(token).replace(/^#/, '').trim().toUpperCase();
    const matches = db.bookings.filter((b) => b.id.toUpperCase() === cleanToken);
    return res.json({ appointments: matches });
  }
  if (phone) {
    const needle = String(phone).trim().toLowerCase();
    const cleanPhone = String(phone).replace(/\D/g, '');
    const matches = db.bookings.filter((b) => {
      const bDigits = String(b.phone || '').replace(/\D/g, '');
      return (cleanPhone && bDigits.endsWith(cleanPhone)) || (b.patientName || '').toLowerCase().includes(needle);
    });
    return res.json({ appointments: matches });
  }
  const cookies = parseCookies(req);
  if (!verifySession(cookies.roy_admin_session)) {
    return res.status(400).json({ error: 'Provide phone or token query parameter.' });
  }
  res.json({ appointments: db.bookings });
});

app.post('/api/appointments', async (req, res) => {
  const {
    doctorId,
    doctorName,
    department,
    date,
    slot,
    patientName,
    phone,
    email = '',
    age = '',
    gender = '',
    reason = '',
    consultType = 'In-Person OPD',
    fee = 800,
    source = 'Web Portal',
    triggerCall = false,
    triggerOpenLineCall = false,
    sendSms = false,
    sendWhatsApp = false,
  } = req.body || {};

  if (!doctorId || !doctorName || !date || !slot || !patientName?.trim() || !phone?.trim()) {
    return res.status(400).json({ error: 'Doctor, date, slot, patient name, and phone number are required.' });
  }

  const db = readDb();
  const conflict = db.bookings.find(
    (b) => b.doctorId === doctorId && b.date === date && b.slot === slot && b.status !== 'Cancelled'
  );
  if (conflict) {
    return res.status(409).json({
      error: `${slot} on ${date} for ${doctorName} is already booked. Please select another free slot.`,
    });
  }

  const booking = {
    id: `RH-${Math.floor(100000 + Math.random() * 900000)}`,
    doctorId,
    doctorName,
    department: department || 'GENERAL MEDICINE',
    date,
    slot,
    patientName: patientName.trim(),
    phone: phone.trim(),
    email: email.trim(),
    age: String(age || '').trim(),
    gender: String(gender || '').trim(),
    reason: reason.trim() || 'OPD Consultation',
    consultType,
    fee: Number(fee) || 800,
    source,
    status: 'Confirmed',
    calendarEventId: '',
    sheetSynced: false,
    createdAt: new Date().toISOString(),
  };

  booking.calendarUrl = buildGoogleCalendarUrl(booking);

  // Sync to Google Calendar if connected
  const calRes = await bookCalendarEvent(booking).catch(() => ({ synced: false }));
  if (calRes.synced && calRes.eventId) {
    booking.calendarEventId = calRes.eventId;
  }

  db.bookings.unshift(booking);
  appendLog(db, {
    source,
    type: 'booking',
    title: `Appointment Booked (#${booking.id})`,
    message: `${booking.patientName} booked ${booking.doctorName} on ${booking.date} at ${booking.slot} (${booking.consultType}).`,
  });
  writeDb(db);

  // Sync immediately to Google Sheets bridge
  const sheetRes = await logAppointmentToSheet(booking).catch(() => ({ synced: false }));
  if (sheetRes.synced) {
    const dbLatest = readDb();
    const row = dbLatest.bookings.find((x) => x.id === booking.id);
    if (row) {
      row.sheetSynced = true;
      writeDb(dbLatest);
    }
    booking.sheetSynced = true;
  }

  // Optional confirmation email via Gmail
  if (booking.email) {
    void sendAppointmentConfirmation(booking.email, booking).catch(() => {});
  }

  let openlineCall = null;
  let openlineError = null;
  if (triggerCall || triggerOpenLineCall) {
    try {
      openlineCall = await initiateOpenLineCall({
        patientName: booking.patientName,
        phone: booking.phone,
        reason: `Appointment Confirmation (${booking.doctorName} on ${booking.date} at ${booking.slot})`,
        doctorName: booking.doctorName,
        date: booking.date,
        slot: booking.slot,
      });
    } catch (err) {
      openlineError = err.message;
    }
  }

  let smsResult = null;
  if (sendSms) {
    smsResult = await dispatchOpenLineOrSms({
      phone: booking.phone,
      patientName: booking.patientName,
      message: buildReservationSmsText({ ...booking, bookingId: booking.id, language: db.elevenLabsConfig?.language }),
      type: 'Reservation SMS',
    }).catch((err) => ({ delivered: false, error: err.message }));
  }

  let whatsappResult = null;
  if (sendWhatsApp) {
    whatsappResult = await whatsappBot.sendDirectMessage(
      booking.phone,
      `Roy Hospital Reservation Confirmed (#${booking.id}): ${booking.patientName}, your visit with ${booking.doctorName} is confirmed for ${booking.date} at ${booking.slot}.`
    );
  }

  res.status(201).json({
    booking,
    openlineCall,
    openlineError,
    smsResult,
    whatsappResult,
  });
});

app.get('/api/appointments/:id/ics', (req, res) => {
  const db = readDb();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).send('Appointment not found');
  const ics = buildIcsContent(booking);
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="roy-hospital-${booking.id}.ics"`);
  res.send(ics);
});

app.post('/api/appointments/:id/cancel', async (req, res) => {
  const { id } = req.params;
  const db = readDb();
  const idx = db.bookings.findIndex((b) => b.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Appointment not found.' });

  const b = db.bookings[idx];
  b.status = 'Cancelled';
  b.cancelledAt = new Date().toISOString();
  appendLog(db, {
    source: 'Patient / Admin Desk',
    type: 'cancel',
    title: `Appointment Cancelled (#${b.id})`,
    message: `Cancelled ${b.patientName}'s slot on ${b.date} at ${b.slot}.`,
  });
  writeDb(db);

  if (b.calendarEventId) {
    void cancelCalendarEvent(b.calendarEventId).catch(() => {});
  }
  void updateAppointmentInSheet(b).catch(() => {});

  res.json({ booking: b });
});

app.patch('/api/appointments/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { status, date, slot, adminNotes } = req.body || {};
  const db = readDb();
  const idx = db.bookings.findIndex((b) => b.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Appointment not found.' });

  const b = db.bookings[idx];
  if (date && slot && (date !== b.date || slot !== b.slot)) {
    const clash = db.bookings.find(
      (other) => other.id !== b.id && other.doctorId === b.doctorId && other.date === date && other.slot === slot && other.status !== 'Cancelled'
    );
    if (clash) {
      return res.status(409).json({ error: `${slot} on ${date} is already booked.` });
    }
    b.date = date;
    b.slot = slot;
    b.calendarUrl = buildGoogleCalendarUrl(b);
  }
  if (status) b.status = status;
  if (adminNotes !== undefined) b.adminNotes = String(adminNotes);
  b.updatedAt = new Date().toISOString();

  appendLog(db, {
    source: 'Admin Desk',
    type: 'booking',
    title: `Updated Appointment #${b.id}`,
    message: `${b.patientName} -> ${b.status} (${b.date} ${b.slot})`,
  });
  writeDb(db);
  void updateAppointmentInSheet(b).catch(() => {});
  res.json({ booking: b });
});

// ==================== ENQUIRIES ====================
app.post('/api/enquiries', async (req, res) => {
  const { name, phone, email = '', subject = 'General Enquiry', message = '', type = 'Enquiry' } = req.body || {};
  if (!name?.trim() || !phone?.trim()) {
    return res.status(400).json({ error: 'Name and phone number are required.' });
  }
  const db = readDb();
  const enquiry = {
    id: `ENQ-${Math.floor(10000 + Math.random() * 90000)}`,
    name: name.trim(),
    phone: phone.trim(),
    email: email.trim(),
    subject: subject.trim(),
    message: message.trim(),
    type,
    status: 'Open',
    createdAt: new Date().toISOString(),
  };
  db.enquiries.unshift(enquiry);
  appendLog(db, {
    source: 'Web Form',
    type: 'enquiry',
    title: `New ${type} from ${enquiry.name}`,
    message: `${enquiry.subject} — ${enquiry.phone}`,
  });
  writeDb(db);
  void logEnquiryToSheet(enquiry).catch(() => {});
  res.status(201).json({ enquiry });
});

app.patch('/api/enquiries/:id', requireAdmin, (req, res) => {
  const db = readDb();
  const enq = db.enquiries.find((e) => e.id === req.params.id);
  if (!enq) return res.status(404).json({ error: 'Enquiry not found.' });
  if (req.body?.status) enq.status = req.body.status;
  enq.updatedAt = new Date().toISOString();
  writeDb(db);
  res.json({ enquiry: enq });
});

// ==================== PRESCRIPTIONS ====================
app.get('/api/prescriptions', (req, res) => {
  const { patientName } = req.query;
  const db = readDb();
  if (!patientName) {
    const cookies = parseCookies(req);
    if (!verifySession(cookies.roy_admin_session)) {
      return res.status(400).json({ error: 'patientName query parameter is required.' });
    }
    return res.json({ prescriptions: db.prescriptions });
  }
  const needle = String(patientName).trim().toLowerCase();
  const matches = db.prescriptions.filter((p) => (p.patientName || '').toLowerCase().includes(needle));
  res.json({ prescriptions: matches });
});

app.post('/api/prescriptions', requireAdmin, async (req, res) => {
  const { patientName, patientEmail, doctorName, diagnosis, medicines, notes } = req.body || {};
  if (!patientName?.trim() || !diagnosis?.trim() || !Array.isArray(medicines) || medicines.length === 0) {
    return res.status(400).json({ error: 'Patient name, diagnosis, and at least one medicine are required.' });
  }
  const db = readDb();
  const rx = {
    id: `RX-2026-${Math.floor(100 + Math.random() * 900)}`,
    patientName: patientName.trim(),
    patientEmail: (patientEmail || '').trim(),
    doctorName: doctorName || 'Roy Hospital Consultant',
    date: new Date().toISOString().slice(0, 10),
    diagnosis: diagnosis.trim(),
    medicines,
    notes: (notes || '').trim(),
    createdAt: new Date().toISOString(),
  };
  db.prescriptions.unshift(rx);
  appendLog(db, {
    source: 'Doctor Desk',
    type: 'rx',
    title: `Prescription Issued (#${rx.id})`,
    message: `Published Rx for ${rx.patientName} — ${rx.diagnosis}.`,
  });
  writeDb(db);
  void logPrescriptionToSheet(rx).catch(() => {});
  if (rx.patientEmail) {
    void sendPrescriptionEmail(rx.patientEmail, rx).catch(() => {});
  }
  res.status(201).json({ prescription: rx });
});

// ==================== SMS GATEWAY (OPENLINE / RESERVATIONS) ====================
app.put('/api/sms/config', requireAdmin, (req, res) => {
  const { adbPath, autoSendReservationSms, twilioSid, twilioToken, twilioFrom, webhookUrl } = req.body || {};
  const db = readDb();
  db.smsConfig = {
    ...db.smsConfig,
    ...(adbPath !== undefined ? { adbPath: String(adbPath).trim() } : {}),
    ...(autoSendReservationSms !== undefined ? { autoSendReservationSms: Boolean(autoSendReservationSms) } : {}),
    ...(twilioSid !== undefined ? { twilioSid: String(twilioSid).trim() } : {}),
    ...(twilioToken !== undefined && twilioToken !== '' ? { twilioToken: String(twilioToken).trim() } : {}),
    ...(twilioFrom !== undefined ? { twilioFrom: String(twilioFrom).trim() } : {}),
    ...(webhookUrl !== undefined ? { webhookUrl: String(webhookUrl).trim() } : {}),
  };
  writeDb(db);
  res.json({ success: true });
});

app.post('/api/sms/send', requireAdmin, async (req, res) => {
  const { phone, patientName = '', message, type = 'Reservation SMS', bookingId, language = 'en-IN' } = req.body || {};
  const db = readDb();
  let finalPhone = phone;
  let finalName = patientName;
  let finalMsg = message;

  if (bookingId && !finalMsg) {
    const b = db.bookings.find((x) => x.id === bookingId);
    if (!b) return res.status(404).json({ error: 'Booking not found.' });
    finalPhone = finalPhone || b.phone;
    finalName = finalName || b.patientName;
    finalMsg = buildReservationSmsText({ ...b, bookingId: b.id, language });
  }

  try {
    const out = await dispatchOpenLineOrSms({
      phone: finalPhone,
      patientName: finalName,
      message: finalMsg,
      type,
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ==================== WHATSAPP BOT ROUTES (MEDGUARD) ====================
app.get('/api/whatsapp/status', requireAdmin, (req, res) => {
  res.json(whatsappBot.getStatus());
});

app.post('/api/whatsapp/start', requireAdmin, async (req, res) => {
  const status = await whatsappBot.start();
  res.json(status);
});

app.post('/api/whatsapp/stop', requireAdmin, async (req, res) => {
  const status = await whatsappBot.stop();
  res.json(status);
});

app.post('/api/whatsapp/send', requireAdmin, async (req, res) => {
  const { phone, message, bookingId } = req.body || {};
  const db = readDb();
  let targetPhone = phone;
  let finalMessage = message;
  if (bookingId && !finalMessage) {
    const b = db.bookings.find((x) => x.id === bookingId);
    if (!b) return res.status(404).json({ error: 'Booking not found.' });
    targetPhone = targetPhone || b.phone;
    finalMessage = `Roy Hospital Reservation (#${b.id}): Dear ${b.patientName}, confirmed with ${b.doctorName} (${b.department}) on ${b.date} at ${b.slot}.`;
  }
  if (!targetPhone?.trim() || !finalMessage?.trim()) {
    return res.status(400).json({ error: 'Phone number and WhatsApp message are required.' });
  }
  const out = await whatsappBot.sendDirectMessage(targetPhone.trim(), finalMessage.trim());
  res.json(out);
});

// ==================== OPENLINE VOICE CALL WEBHOOK ACTION ====================
app.post('/api/phone-call-action', async (req, res) => {
  const { action, patientName, phone, time, doctorName, reason, email, oldTime } = req.body || {};
  const db = readDb();

  if (action === 'book') {
    const cleanPhone = String(phone || 'Cellular Call').trim();
    const docName = (doctorName || 'Dr. SWAPAN KUMAR PAUL').trim();
    const parsedTime = new Date(time || Date.now() + 86400000);
    const isValid = !Number.isNaN(parsedTime.getTime());
    const dateStr = isValid ? parsedTime.toISOString().slice(0, 10) : new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const slotStr = isValid
      ? parsedTime.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })
      : String(time || '10:15 AM');

    const booking = {
      id: `RH-${Math.floor(100000 + Math.random() * 900000)}`,
      doctorId: 'voice-booked',
      doctorName: docName,
      department: 'GENERAL MEDICINE',
      date: dateStr,
      slot: slotStr,
      patientName: (patientName || 'Phone Caller').trim(),
      phone: cleanPhone,
      email: (email || '').trim(),
      reason: (reason || 'Voice AI Appointment').trim(),
      consultType: 'In-Person OPD',
      fee: 800,
      source: 'OpenLine Voice AI',
      status: 'Confirmed',
      calendarEventId: '',
      sheetSynced: false,
      createdAt: new Date().toISOString(),
    };
    booking.calendarUrl = buildGoogleCalendarUrl(booking);
    const calRes = await bookCalendarEvent(booking).catch(() => ({ synced: false }));
    if (calRes.synced && calRes.eventId) booking.calendarEventId = calRes.eventId;

    db.bookings.unshift(booking);
    appendLog(db, {
      source: 'OpenLine Voice AI',
      type: 'booking',
      title: `Voice Call Booking #${booking.id}`,
      message: `${booking.patientName} (${cleanPhone}) booked with ${docName} for ${dateStr} at ${slotStr}.`,
    });
    writeDb(db);
    void logAppointmentToSheet(booking).catch(() => {});
    if (booking.email) void sendAppointmentConfirmation(booking.email, booking).catch(() => {});
    return res.json({ success: true, booking, message: `Appointment confirmed with ${docName} on ${dateStr} at ${slotStr}. Token ${booking.id}.` });
  }

  if (action === 'cancel') {
    const needle = String(patientName || '').trim().toLowerCase();
    const target = db.bookings.find(
      (b) => b.status !== 'Cancelled' && ((needle && b.patientName.toLowerCase().includes(needle)) || (phone && b.phone.includes(String(phone).slice(-10))))
    );
    if (!target) return res.status(404).json({ error: 'No matching active appointment found to cancel.' });
    target.status = 'Cancelled';
    target.cancelledAt = new Date().toISOString();
    appendLog(db, {
      source: 'OpenLine Voice AI',
      type: 'cancel',
      title: `Voice Cancelled #${target.id}`,
      message: `Cancelled ${target.patientName}'s appointment.`,
    });
    writeDb(db);
    if (target.calendarEventId) void cancelCalendarEvent(target.calendarEventId).catch(() => {});
    void updateAppointmentInSheet(target).catch(() => {});
    return res.json({ success: true, message: `Cancelled appointment for ${target.patientName}.` });
  }

  if (action === 'reschedule') {
    const needle = String(patientName || '').trim().toLowerCase();
    const target = db.bookings.find(
      (b) => b.status !== 'Cancelled' && ((needle && b.patientName.toLowerCase().includes(needle)) || (phone && b.phone.includes(String(phone).slice(-10))))
    );
    if (!target) return res.status(404).json({ error: 'No active appointment found to reschedule.' });
    const parsedTime = new Date(time || Date.now() + 86400000);
    if (!Number.isNaN(parsedTime.getTime())) {
      target.date = parsedTime.toISOString().slice(0, 10);
      target.slot = parsedTime.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
    }
    target.updatedAt = new Date().toISOString();
    writeDb(db);
    void updateAppointmentInSheet(target).catch(() => {});
    return res.json({ success: true, message: `Rescheduled ${target.patientName} to ${target.date} at ${target.slot}.` });
  }

  if (action === 'send_location') {
    appendLog(db, {
      source: 'OpenLine Voice AI',
      type: 'calls',
      title: 'Shared Hospital Location',
      message: `Requested hospital address/directions for ${patientName || phone || 'caller'}.`,
    });
    writeDb(db);
    return res.json({ success: true, message: 'Roy Hospital is at 142 E.M. Bypass, Panchasayar, Kolkata 700094.' });
  }

  return res.status(400).json({ error: 'Unsupported phone-call-action.' });
});

// ==================== OPENLINE & ELEVENLABS VOICE STUDIO ====================
app.get('/api/openline/status', async (req, res) => {
  const db = readDb();
  const status = await probeOpenLine(db.openlineConfig.url, db.openlineConfig.apiKey);
  res.json(status);
});

app.put('/api/openline/config', requireAdmin, async (req, res) => {
  const { url, apiKey } = req.body || {};
  if (!url?.trim()) return res.status(400).json({ error: 'Gateway URL is required.' });
  const db = readDb();
  db.openlineConfig = {
    url: url.trim().replace(/\/+$/, ''),
    apiKey: apiKey !== undefined ? String(apiKey).trim() : db.openlineConfig.apiKey,
  };
  appendLog(db, {
    source: 'OpenLine',
    type: 'config',
    title: 'Gateway Configuration Updated',
    message: `OpenLine endpoint set to ${db.openlineConfig.url}`,
  });
  writeDb(db);
  const status = await probeOpenLine(db.openlineConfig.url, db.openlineConfig.apiKey);
  res.json({ openlineConfig: db.openlineConfig, openlineStatus: status });
});

app.put('/api/voice/elevenlabs-config', requireAdmin, (req, res) => {
  const {
    apiKey,
    voiceId,
    modelId,
    language,
    welcomeGreetingEn,
    welcomeGreetingTa,
    stability,
    similarityBoost,
    style,
    autoSpeakWelcome,
  } = req.body || {};
  const db = readDb();
  db.elevenLabsConfig = {
    ...db.elevenLabsConfig,
    ...(apiKey !== undefined && apiKey.trim() !== '' ? { apiKey: apiKey.trim() } : {}),
    ...(voiceId !== undefined ? { voiceId: voiceId.trim() } : {}),
    ...(modelId !== undefined ? { modelId: modelId.trim() } : {}),
    ...(language !== undefined ? { language } : {}),
    ...(welcomeGreetingEn !== undefined ? { welcomeGreetingEn } : {}),
    ...(welcomeGreetingTa !== undefined ? { welcomeGreetingTa } : {}),
    ...(stability !== undefined ? { stability: Number(stability) } : {}),
    ...(similarityBoost !== undefined ? { similarityBoost: Number(similarityBoost) } : {}),
    ...(style !== undefined ? { style: Number(style) } : {}),
    ...(autoSpeakWelcome !== undefined ? { autoSpeakWelcome: Boolean(autoSpeakWelcome) } : {}),
  };
  appendLog(db, {
    source: 'Voice Studio',
    type: 'calls',
    title: 'ElevenLabs Tamil/Human Voice Updated',
    message: `Model: ${db.elevenLabsConfig.modelId}, Language: ${db.elevenLabsConfig.language}`,
  });
  writeDb(db);
  res.json({ success: true, elevenLabsConfig: sanitizeSecretsForOverview(db).elevenLabsConfig });
});

app.post('/api/voice/elevenlabs-tts', requireAdmin, async (req, res) => {
  const { text, language = 'ta-IN' } = req.body || {};
  if (!text?.trim()) return res.status(400).json({ error: 'Text is required for ElevenLabs preview.' });
  try {
    const mp3Buffer = await generateElevenLabsTts({ text, language, outputFormat: 'mp3_44100_128' });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', mp3Buffer.length);
    res.send(mp3Buffer);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/openline/call', async (req, res) => {
  const { patientName, phone, reason = 'Roy Hospital Patient Assistance', language = 'bilingual-ta-en' } = req.body || {};
  if (!patientName?.trim() || !phone?.trim()) {
    return res.status(400).json({ error: 'Patient name and phone number are required.' });
  }
  try {
    const callRecord = await initiateOpenLineCall({ patientName, phone, reason, language });
    res.json({ success: true, call: callRecord });
  } catch (err) {
    const db = readDb();
    appendLog(db, {
      source: 'OpenLine',
      type: 'calls',
      title: 'OpenLine Call Failed',
      message: `Failed calling ${patientName.trim()} (${phone}): ${err.message}`,
    });
    writeDb(db);
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/openline/calls', requireAdmin, async (req, res) => {
  const data = await listLiveOpenLineCalls();
  res.json(data);
});

app.get('/api/openline/calls/:callId', requireAdmin, async (req, res) => {
  try {
    const detail = await fetchOpenLineCallDetail(req.params.callId);
    res.json(detail);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.post('/api/openline/calls/:callId/interrupt', requireAdmin, async (req, res) => {
  try {
    const out = await interruptOpenLineCall(req.params.callId);
    res.json(out);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post('/api/openline/calls/:callId/resume-ai', requireAdmin, async (req, res) => {
  try {
    const out = await resumeAiOnOpenLineCall(req.params.callId);
    res.json(out);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.post('/api/openline/calls/:callId/speak', requireAdmin, async (req, res) => {
  const { text, language = 'ta-IN', interruptFirst = true } = req.body || {};
  try {
    const out = await speakManualIntoCall({
      callId: req.params.callId,
      text,
      language,
      interruptFirst,
    });
    res.json(out);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/openline/calls/:callId/action', requireAdmin, async (req, res) => {
  const { action, digits = '' } = req.body || {};
  if (!action) return res.status(400).json({ error: 'Action is required (hangup, hold, unhold, dtmf).' });
  try {
    const out = await sendCallDeviceAction(req.params.callId, action, digits);
    res.json(out);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/recordings/:filename', requireAdmin, (req, res) => {
  const safeName = path.basename(req.params.filename);
  const fullPath = path.join(RECORDINGS_DIR, safeName);
  if (!fs.existsSync(fullPath)) return res.status(404).json({ error: 'Recording not found.' });
  res.sendFile(fullPath);
});

// ==================== ADMIN FULL OVERVIEW ====================
app.get('/api/admin/overview', requireAdmin, async (req, res) => {
  const db = readDb();
  const [openlineStatus, authStatus, sheetStatus, calendarSummary] = await Promise.all([
    probeOpenLine(db.openlineConfig.url, db.openlineConfig.apiKey),
    getGoogleAuthStatus(),
    getSheetStatus(),
    getUpcomingCalendarEvents(14),
  ]);

  res.json({
    bookings: db.bookings,
    prescriptions: db.prescriptions,
    calls: db.calls,
    enquiries: db.enquiries,
    smsLogs: db.smsLogs || [],
    whatsappLogs: db.whatsappLogs || [],
    logs: db.logs,
    ...sanitizeSecretsForOverview(db),
    openlineStatus,
    googleAuthStatus: authStatus,
    sheetStatus,
    whatsappStatus: whatsappBot.getStatus(),
    calendarEventsCount: calendarSummary.events?.length || 0,
    analytics: buildAnalytics(db.bookings),
  });
});

// ==================== STATIC PRODUCTION HOSTING ====================
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(['/admin', '/admin.html'], (req, res) => {
    const adminHtml = path.join(DIST_DIR, 'admin.html');
    if (fs.existsSync(adminHtml)) return res.sendFile(adminHtml);
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found.' });
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// ==================== HTTP + WEBSOCKET SERVER (LIVE ADMIN MIC / LISTEN) ====================
const server = http.createServer(app);
const adminWss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (reqUrl.pathname !== '/ws/admin-call') {
    socket.destroy();
    return;
  }
  const cookies = parseCookies(req);
  const session = verifySession(cookies.roy_admin_session);
  if (!session) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }
  adminWss.handleUpgrade(req, socket, head, (ws) => {
    let targetCallId = reqUrl.searchParams.get('callId') || '';
    let listenWs = null;
    let injectWs = null;

    ws.on('message', async (data, isBinary) => {
      if (isBinary && injectWs && injectWs.readyState === WebSocket.OPEN) {
        injectWs.send(data, { binary: true });
        return;
      }
      if (!isBinary) {
        try {
          const msg = JSON.parse(data.toString());
          if (msg.type === 'start-mic' && msg.callId) {
            targetCallId = msg.callId;
            await interruptOpenLineCall(targetCallId).catch(() => {});
            injectWs = await getOrOpenMediaWriter(targetCallId);
            injectWs.send(JSON.stringify({ type: 'clear' }));
            ws.send(JSON.stringify({ type: 'mic-ready', callId: targetCallId }));
          } else if (msg.type === 'listen' && msg.callId) {
            targetCallId = msg.callId;
            const db = readDb();
            const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
            const apiKey = db.openlineConfig?.apiKey || '';
            const wsBase = cleanUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
            listenWs = new WebSocket(`${wsBase}/v1/calls/${encodeURIComponent(targetCallId)}/media?mode=listen`, {
              headers: { 'x-api-key': apiKey },
            });
            listenWs.on('message', (buf, bin) => {
              if (bin && ws.readyState === WebSocket.OPEN) {
                ws.send(buf, { binary: true });
              }
            });
          } else if (msg.type === 'stop-mic') {
            injectWs = null;
          }
        } catch (err) {
          ws.send(JSON.stringify({ type: 'error', message: err.message }));
        }
      }
    });

    ws.on('close', () => {
      if (listenWs) {
        try { listenWs.close(); } catch (_) {}
      }
    });
  });
});

startCronJobs();

server.listen(PORT, () => {
  console.log(`Roy Hospital & MedGuard Server running on http://localhost:${PORT}`);
});
