import { google } from 'googleapis';
import { getAuthClient } from './googleAuth.js';
import { readDb, writeDb } from './dbStore.js';

export const SHEET_HEADERS = {
  Roy_Appointments: [
    'BookingID', 'Timestamp', 'PatientName', 'Phone', 'Email',
    'DoctorID', 'DoctorName', 'Department', 'Date', 'Slot',
    'Status', 'ConsultType', 'Reason', 'Source', 'CalendarEventID', 'Fee',
  ],
  Roy_Enquiries: ['EnquiryID', 'Timestamp', 'Name', 'Phone', 'Email', 'Subject', 'Message', 'Type', 'Status'],
  Roy_Prescriptions: ['RxID', 'Timestamp', 'PatientName', 'PatientEmail', 'DoctorName', 'Diagnosis', 'MedicinesJSON', 'Notes'],
  Roy_Calls: ['CallID', 'Timestamp', 'PatientName', 'Phone', 'CallType', 'Status', 'Provider', 'DurationSec', 'TranscriptJSON'],
  Roy_SMS: ['SmsID', 'Timestamp', 'Phone', 'PatientName', 'Message', 'Type', 'Provider', 'Status'],
};

function getSheetsApi() {
  const auth = getAuthClient();
  if (!auth) return null;
  const creds = auth.credentials;
  if (!creds || (!creds.access_token && !creds.refresh_token)) return null;
  return google.sheets({ version: 'v4', auth });
}

export function getSheetConfig() {
  const db = readDb();
  return {
    spreadsheetId: (db.googleConfig?.spreadsheetId || process.env.SPREADSHEET_ID || '').trim(),
    webAppUrl: (db.googleConfig?.webAppUrl || process.env.GOOGLE_SHEETS_WEBAPP_URL || '').trim(),
    autoSync: db.googleConfig?.autoSync !== false,
    lastSyncedAt: db.googleConfig?.lastSyncedAt || null,
    lastSyncError: db.googleConfig?.lastSyncError || null,
  };
}

function recordSyncState(errorMsg = null) {
  try {
    const db = readDb();
    db.googleConfig = {
      ...db.googleConfig,
      lastSyncedAt: errorMsg ? db.googleConfig?.lastSyncedAt : new Date().toISOString(),
      lastSyncError: errorMsg,
    };
    writeDb(db);
  } catch (_) {}
}

async function ensureWorksheetTabs(sheetsApi, spreadsheetId) {
  const meta = await sheetsApi.spreadsheets.get({ spreadsheetId });
  const existingTitles = new Set((meta.data.sheets || []).map((s) => s.properties?.title));
  const missingTitles = Object.keys(SHEET_HEADERS).filter((t) => !existingTitles.has(t));

  if (missingTitles.length > 0) {
    await sheetsApi.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: missingTitles.map((title) => ({
          addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
        })),
      },
    });
  }

  for (const [tabName, headers] of Object.entries(SHEET_HEADERS)) {
    const endCol = String.fromCharCode(64 + headers.length);
    await sheetsApi.spreadsheets.values.update({
      spreadsheetId,
      range: `${tabName}!A1:${endCol}1`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [headers] },
    });
  }
}

export async function createHospitalSpreadsheet(title = 'Roy Hospital & MedGuard Operations') {
  const sheetsApi = getSheetsApi();
  if (!sheetsApi) {
    throw new Error('Google OAuth is not connected yet. Connect your Google Account first.');
  }
  const resp = await sheetsApi.spreadsheets.create({
    requestBody: {
      properties: { title },
      sheets: Object.keys(SHEET_HEADERS).map((tabTitle) => ({
        properties: { title: tabTitle, gridProperties: { frozenRowCount: 1 } },
      })),
    },
  });
  const spreadsheetId = resp.data.spreadsheetId;
  await ensureWorksheetTabs(sheetsApi, spreadsheetId);

  const db = readDb();
  db.googleConfig = {
    ...db.googleConfig,
    spreadsheetId,
    lastSyncedAt: new Date().toISOString(),
    lastSyncError: null,
  };
  writeDb(db);

  return {
    spreadsheetId,
    sheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
  };
}

async function postToAppsScript(webAppUrl, payload) {
  if (!webAppUrl) return false;
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Apps Script HTTP ${res.status}: ${txt.slice(0, 120)}`);
  }
  recordSyncState(null);
  return true;
}

const ensuredSheets = new Set();

async function ensureOnce(sheetsApi, spreadsheetId) {
  if (ensuredSheets.has(spreadsheetId)) return;
  await ensureWorksheetTabs(sheetsApi, spreadsheetId);
  ensuredSheets.add(spreadsheetId);
}

async function appendSheetRow(tabName, rowValues, appsScriptEvent) {
  const cfg = getSheetConfig();
  if (cfg.webAppUrl) {
    try {
      await postToAppsScript(cfg.webAppUrl, appsScriptEvent);
      return { synced: true, mode: 'apps_script' };
    } catch (err) {
      recordSyncState(err.message);
    }
  }

  const sheetsApi = getSheetsApi();
  if (!sheetsApi || !cfg.spreadsheetId) {
    return { synced: false, mode: 'none' };
  }

  try {
    await ensureOnce(sheetsApi, cfg.spreadsheetId);
    const headers = SHEET_HEADERS[tabName];
    const endCol = String.fromCharCode(64 + headers.length);
    await sheetsApi.spreadsheets.values.append({
      spreadsheetId: cfg.spreadsheetId,
      range: `${tabName}!A:${endCol}`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [rowValues] },
    });
    recordSyncState(null);
    return { synced: true, mode: 'oauth_v4' };
  } catch (err) {
    recordSyncState(err.message);
    console.warn(`[Sheets] Failed appending to ${tabName}:`, err.message);
    return { synced: false, error: err.message };
  }
}

export function appointmentToRow(b) {
  return [
    b.id,
    b.createdAt || new Date().toISOString(),
    b.patientName || '',
    b.phone || '',
    b.email || '',
    b.doctorId || '',
    b.doctorName || '',
    b.department || '',
    b.date || '',
    b.slot || '',
    b.status || 'Confirmed',
    b.consultType || 'In-Person OPD',
    b.reason || '',
    b.source || 'Web Portal',
    b.calendarEventId || '',
    b.fee || 0,
  ];
}

export async function logAppointmentToSheet(booking) {
  return appendSheetRow('Roy_Appointments', appointmentToRow(booking), {
    action: 'upsert_appointment',
    tab: 'Roy_Appointments',
    record: booking,
    row: appointmentToRow(booking),
  });
}

export async function updateAppointmentInSheet(booking) {
  const cfg = getSheetConfig();
  if (cfg.webAppUrl) {
    try {
      await postToAppsScript(cfg.webAppUrl, {
        action: 'upsert_appointment',
        tab: 'Roy_Appointments',
        record: booking,
        row: appointmentToRow(booking),
      });
    } catch (_) {}
  }

  const sheetsApi = getSheetsApi();
  if (!sheetsApi || !cfg.spreadsheetId) return false;
  try {
    await ensureOnce(sheetsApi, cfg.spreadsheetId);
    const res = await sheetsApi.spreadsheets.values.get({
      spreadsheetId: cfg.spreadsheetId,
      range: 'Roy_Appointments!A:P',
    });
    const rows = res.data.values || [];
    const rowIndex = rows.findIndex((r, i) => i > 0 && r[0] === booking.id);
    if (rowIndex > 0) {
      await sheetsApi.spreadsheets.values.update({
        spreadsheetId: cfg.spreadsheetId,
        range: `Roy_Appointments!A${rowIndex + 1}:P${rowIndex + 1}`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [appointmentToRow(booking)] },
      });
      recordSyncState(null);
      return true;
    }
    await logAppointmentToSheet(booking);
    return true;
  } catch (err) {
    recordSyncState(err.message);
    return false;
  }
}

export async function logEnquiryToSheet(enq) {
  const row = [
    enq.id,
    enq.createdAt || new Date().toISOString(),
    enq.name || '',
    enq.phone || '',
    enq.email || '',
    enq.subject || '',
    enq.message || '',
    enq.type || 'Enquiry',
    enq.status || 'Open',
  ];
  return appendSheetRow('Roy_Enquiries', row, { action: 'append_enquiry', tab: 'Roy_Enquiries', record: enq, row });
}

export async function logPrescriptionToSheet(rx) {
  const row = [
    rx.id,
    rx.createdAt || new Date().toISOString(),
    rx.patientName || '',
    rx.patientEmail || '',
    rx.doctorName || '',
    rx.diagnosis || '',
    JSON.stringify(rx.medicines || []),
    rx.notes || '',
  ];
  return appendSheetRow('Roy_Prescriptions', row, { action: 'append_prescription', tab: 'Roy_Prescriptions', record: rx, row });
}

export async function logCallToSheet(call) {
  const row = [
    call.id,
    call.timestamp || new Date().toISOString(),
    call.patientName || '',
    call.phone || '',
    call.callType || '',
    call.status || '',
    call.provider || '',
    call.durationSec || 0,
    JSON.stringify(call.transcriptLines || []),
  ];
  return appendSheetRow('Roy_Calls', row, { action: 'append_call', tab: 'Roy_Calls', record: call, row });
}

export async function logSmsToSheet(sms) {
  const row = [
    sms.id,
    sms.timestamp || new Date().toISOString(),
    sms.phone || '',
    sms.patientName || '',
    sms.message || '',
    sms.type || 'Reservation SMS',
    sms.provider || '',
    sms.status || '',
  ];
  return appendSheetRow('Roy_SMS', row, { action: 'append_sms', tab: 'Roy_SMS', record: sms, row });
}

export async function readAllFromGoogleSheets() {
  const cfg = getSheetConfig();
  if (cfg.webAppUrl) {
    const res = await fetch(`${cfg.webAppUrl}?action=read_all`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Apps Script read HTTP ${res.status}`);
    const data = await res.json();
    recordSyncState(null);
    return data;
  }

  const sheetsApi = getSheetsApi();
  if (!sheetsApi || !cfg.spreadsheetId) {
    throw new Error('Configure a Google Spreadsheet ID + OAuth (or Apps Script WebApp URL) first.');
  }

  await ensureOnce(sheetsApi, cfg.spreadsheetId);
  const ranges = ['Roy_Appointments!A:P', 'Roy_Enquiries!A:I', 'Roy_Prescriptions!A:H', 'Roy_Calls!A:I', 'Roy_SMS!A:H'];
  const resp = await sheetsApi.spreadsheets.values.batchGet({
    spreadsheetId: cfg.spreadsheetId,
    ranges,
  });

  const valueRanges = resp.data.valueRanges || [];
  const parseRows = (idx, mapFn) => {
    const values = valueRanges[idx]?.values || [];
    return values.length > 1 ? values.slice(1).map(mapFn).filter(Boolean) : [];
  };

  const bookings = parseRows(0, (r) =>
    r[0]
      ? {
          id: r[0],
          createdAt: r[1] || '',
          patientName: r[2] || '',
          phone: r[3] || '',
          email: r[4] || '',
          doctorId: r[5] || '',
          doctorName: r[6] || '',
          department: r[7] || '',
          date: r[8] || '',
          slot: r[9] || '',
          status: r[10] || 'Confirmed',
          consultType: r[11] || 'In-Person OPD',
          reason: r[12] || '',
          source: r[13] || 'Google Sheets',
          calendarEventId: r[14] || '',
          fee: Number(r[15] || 0),
        }
      : null
  );

  const enquiries = parseRows(1, (r) =>
    r[0]
      ? {
          id: r[0],
          createdAt: r[1] || '',
          name: r[2] || '',
          phone: r[3] || '',
          email: r[4] || '',
          subject: r[5] || '',
          message: r[6] || '',
          type: r[7] || 'Enquiry',
          status: r[8] || 'Open',
        }
      : null
  );

  const prescriptions = parseRows(2, (r) => {
    if (!r[0]) return null;
    let medicines = [];
    try {
      medicines = JSON.parse(r[6] || '[]');
    } catch (_) {}
    return {
      id: r[0],
      createdAt: r[1] || '',
      date: (r[1] || '').slice(0, 10),
      patientName: r[2] || '',
      patientEmail: r[3] || '',
      doctorName: r[4] || '',
      diagnosis: r[5] || '',
      medicines,
      notes: r[7] || '',
    };
  });

  const calls = parseRows(3, (r) => {
    if (!r[0]) return null;
    let transcriptLines = [];
    try {
      transcriptLines = JSON.parse(r[8] || '[]');
    } catch (_) {}
    return {
      id: r[0],
      timestamp: r[1] || '',
      patientName: r[2] || '',
      phone: r[3] || '',
      callType: r[4] || '',
      status: r[5] || '',
      provider: r[6] || '',
      durationSec: Number(r[7] || 0),
      transcriptLines,
    };
  });

  const smsLogs = parseRows(4, (r) =>
    r[0]
      ? {
          id: r[0],
          timestamp: r[1] || '',
          phone: r[2] || '',
          patientName: r[3] || '',
          message: r[4] || '',
          type: r[5] || 'SMS',
          provider: r[6] || '',
          status: r[7] || '',
        }
      : null
  );

  recordSyncState(null);
  return { bookings, enquiries, prescriptions, calls, smsLogs };
}

export async function pushAllToGoogleSheets(db) {
  const cfg = getSheetConfig();
  if (cfg.webAppUrl) {
    await postToAppsScript(cfg.webAppUrl, {
      action: 'sync_all',
      bookings: db.bookings,
      enquiries: db.enquiries,
      prescriptions: db.prescriptions,
      calls: db.calls,
      smsLogs: db.smsLogs,
    });
    return { synced: true, mode: 'apps_script', counts: { bookings: db.bookings.length } };
  }

  const sheetsApi = getSheetsApi();
  if (!sheetsApi || !cfg.spreadsheetId) {
    throw new Error('Configure a Google Spreadsheet ID + OAuth (or Apps Script WebApp URL) first.');
  }
  await ensureWorksheetTabs(sheetsApi, cfg.spreadsheetId);

  const updates = [
    {
      range: 'Roy_Appointments!A:P',
      values: [SHEET_HEADERS.Roy_Appointments, ...db.bookings.map(appointmentToRow)],
    },
    {
      range: 'Roy_Enquiries!A:I',
      values: [
        SHEET_HEADERS.Roy_Enquiries,
        ...db.enquiries.map((e) => [e.id, e.createdAt, e.name, e.phone, e.email || '', e.subject || '', e.message || '', e.type || '', e.status || 'Open']),
      ],
    },
    {
      range: 'Roy_Prescriptions!A:H',
      values: [
        SHEET_HEADERS.Roy_Prescriptions,
        ...db.prescriptions.map((p) => [p.id, p.createdAt, p.patientName, p.patientEmail || '', p.doctorName || '', p.diagnosis || '', JSON.stringify(p.medicines || []), p.notes || '']),
      ],
    },
    {
      range: 'Roy_Calls!A:I',
      values: [
        SHEET_HEADERS.Roy_Calls,
        ...db.calls.map((c) => [c.id, c.timestamp, c.patientName, c.phone, c.callType || '', c.status || '', c.provider || '', c.durationSec || 0, JSON.stringify(c.transcriptLines || [])]),
      ],
    },
    {
      range: 'Roy_SMS!A:H',
      values: [
        SHEET_HEADERS.Roy_SMS,
        ...(db.smsLogs || []).map((s) => [s.id, s.timestamp, s.phone, s.patientName || '', s.message || '', s.type || '', s.provider || '', s.status || '']),
      ],
    },
  ];

  for (const u of updates) {
    await sheetsApi.spreadsheets.values.clear({ spreadsheetId: cfg.spreadsheetId, range: u.range });
    await sheetsApi.spreadsheets.values.update({
      spreadsheetId: cfg.spreadsheetId,
      range: u.range.split(':')[0].replace('!A', '!A1'),
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: u.values },
    });
  }
  recordSyncState(null);
  return {
    synced: true,
    mode: 'oauth_v4',
    sheetUrl: `https://docs.google.com/spreadsheets/d/${cfg.spreadsheetId}`,
    counts: {
      bookings: db.bookings.length,
      enquiries: db.enquiries.length,
      prescriptions: db.prescriptions.length,
      calls: db.calls.length,
      smsLogs: (db.smsLogs || []).length,
    },
  };
}

export async function getSheetStatus() {
  const cfg = getSheetConfig();
  const sheetsApi = getSheetsApi();
  let mode = 'not_configured';
  if (cfg.webAppUrl) mode = 'apps_script';
  else if (sheetsApi && cfg.spreadsheetId) mode = 'oauth_v4';

  return {
    configured: mode !== 'not_configured',
    mode,
    spreadsheetId: cfg.spreadsheetId,
    sheetUrl: cfg.spreadsheetId ? `https://docs.google.com/spreadsheets/d/${cfg.spreadsheetId}` : '',
    webAppUrl: cfg.webAppUrl,
    autoSync: cfg.autoSync,
    lastSyncedAt: cfg.lastSyncedAt,
    lastSyncError: cfg.lastSyncError,
  };
}
