import { google } from 'googleapis';
import { getAuthClient } from './googleAuth.js';
import { readDb } from './dbStore.js';

function getCalendarApi() {
  const auth = getAuthClient();
  if (!auth) return null;
  const creds = auth.credentials;
  if (!creds || (!creds.access_token && !creds.refresh_token)) return null;
  return google.calendar({ version: 'v3', auth });
}

function getCalendarId() {
  const db = readDb();
  return db.googleConfig?.calendarId || process.env.GOOGLE_CALENDAR_ID || 'primary';
}

export function parseSlotToDates(dateStr, slotStr) {
  try {
    const cleanDate = String(dateStr || '').trim();
    const match = String(slotStr || '10:00 AM').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!cleanDate || !match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const meridiem = match[3].toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;

    const pad = (n) => String(n).padStart(2, '0');
    const startIso = `${cleanDate}T${pad(hours)}:${pad(minutes)}:00+05:30`;
    const start = new Date(startIso);
    if (Number.isNaN(start.getTime())) return null;
    const end = new Date(start.getTime() + 45 * 60 * 1000);
    return { start, end };
  } catch (_) {
    return null;
  }
}

export function buildGoogleCalendarUrl(booking) {
  const parsed = parseSlotToDates(booking.date, booking.slot);
  if (!parsed) return '';
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `OPD Appointment: ${booking.doctorName} — Roy Hospital`,
    dates: `${fmt(parsed.start)}/${fmt(parsed.end)}`,
    details: `Token: #${booking.id}\nPatient: ${booking.patientName} (${booking.phone})\nDepartment: ${booking.department}\nType: ${booking.consultType}\nNotes: ${booking.reason || 'OPD Consultation'}`,
    location: 'Roy Hospital, 142 E.M. Bypass, Panchasayar, Kolkata 700094',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildIcsContent(booking) {
  const parsed = parseSlotToDates(booking.date, booking.slot);
  const start = parsed?.start || new Date();
  const end = parsed?.end || new Date(start.getTime() + 45 * 60000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const esc = (s) => String(s || '').replace(/[\r\n]+/g, '\\n').replace(/[,;]/g, '\\$&');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Roy Hospital//MedGuard OPD Calendar//EN',
    'BEGIN:VEVENT',
    `UID:${booking.id}@royhospital.org`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(`Roy Hospital OPD — ${booking.doctorName} (${booking.patientName})`)}`,
    `DESCRIPTION:${esc(`Token #${booking.id} | ${booking.department} | ${booking.consultType} | ${booking.reason || ''}`)}`,
    'LOCATION:Roy Hospital\\, 142 E.M. Bypass\\, Panchasayar\\, Kolkata',
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export async function bookCalendarEvent(booking) {
  const calendar = getCalendarApi();
  if (!calendar) return { synced: false, reason: 'Google OAuth not connected' };
  const parsed = parseSlotToDates(booking.date, booking.slot);
  if (!parsed) return { synced: false, reason: 'Invalid date/slot' };

  try {
    const res = await calendar.events.insert({
      calendarId: getCalendarId(),
      requestBody: {
        summary: `Appointment with ${booking.doctorName}: ${booking.patientName} (#${booking.id})`,
        description: `Department: ${booking.department}\nPhone: ${booking.phone}\nConsult Type: ${booking.consultType}\nReason: ${booking.reason || 'Consultation'}`,
        location: 'Roy Hospital, Kolkata',
        start: { dateTime: parsed.start.toISOString(), timeZone: 'Asia/Kolkata' },
        end: { dateTime: parsed.end.toISOString(), timeZone: 'Asia/Kolkata' },
        extendedProperties: {
          private: {
            royBookingId: booking.id,
            patientEmail: booking.email || '',
            patientPhone: booking.phone || '',
          },
        },
      },
    });
    return { synced: true, eventId: res.data.id, htmlLink: res.data.htmlLink };
  } catch (err) {
    console.warn('[Calendar] Insert error:', err.message);
    return { synced: false, reason: err.message };
  }
}

export async function cancelCalendarEvent(eventId) {
  const calendar = getCalendarApi();
  if (!calendar || !eventId) return { synced: false };
  try {
    await calendar.events.delete({ calendarId: getCalendarId(), eventId });
    return { synced: true };
  } catch (err) {
    console.warn('[Calendar] Cancel error:', err.message);
    return { synced: false, reason: err.message };
  }
}

export async function getUpcomingCalendarEvents(daysAhead = 30) {
  const calendar = getCalendarApi();
  if (!calendar) return { connected: false, events: [] };
  const timeMin = new Date();
  timeMin.setDate(timeMin.getDate() - 7);
  const timeMax = new Date();
  timeMax.setDate(timeMax.getDate() + daysAhead);

  try {
    const res = await calendar.events.list({
      calendarId: getCalendarId(),
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
      maxResults: 100,
    });
    const events = (res.data.items || []).map((ev) => ({
      id: ev.id,
      summary: ev.summary || 'Calendar Event',
      description: ev.description || '',
      start: ev.start?.dateTime || ev.start?.date || '',
      end: ev.end?.dateTime || ev.end?.date || '',
      htmlLink: ev.htmlLink || '',
      royBookingId: ev.extendedProperties?.private?.royBookingId || null,
    }));
    return { connected: true, events };
  } catch (err) {
    return { connected: false, events: [], error: err.message };
  }
}

export async function getEventsInWindow(hoursFromNowStart, hoursFromNowEnd) {
  const calendar = getCalendarApi();
  if (!calendar) return [];
  try {
    const timeMin = new Date(Date.now() + hoursFromNowStart * 3600000);
    const timeMax = new Date(Date.now() + hoursFromNowEnd * 3600000);
    const res = await calendar.events.list({
      calendarId: getCalendarId(),
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });
    return res.data.items || [];
  } catch (_) {
    return [];
  }
}
