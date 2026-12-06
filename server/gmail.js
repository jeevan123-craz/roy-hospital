import { google } from 'googleapis';
import { getAuthClient } from './googleAuth.js';

function getGmailApi() {
  const auth = getAuthClient();
  if (!auth) return null;
  const creds = auth.credentials;
  if (!creds || (!creds.access_token && !creds.refresh_token)) return null;
  return google.gmail({ version: 'v1', auth });
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function base64url(input) {
  return Buffer.from(input, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function buildRawEmail({ to, subject, html }) {
  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf-8').toString('base64')}?=`;
  const raw = [
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    '',
    html,
  ].join('\r\n');
  return base64url(raw);
}

function wrapEmail(title, bodyHtml) {
  return `
  <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:580px;margin:0 auto;background:#fff;">
    <div style="background:linear-gradient(125deg,#193d81,#0d2759);color:#fff;padding:28px;border-radius:12px 12px 0 0;text-align:center;">
      <div style="font-size:22px;font-weight:700;">Roy Hospital · MedGuard Care</div>
      <div style="font-size:13px;opacity:0.85;margin-top:4px;">${title}</div>
    </div>
    <div style="border:1px solid #dce5f5;border-top:none;border-radius:0 0 12px 12px;padding:26px;color:#1e293b;">
      ${bodyHtml}
      <div style="margin-top:22px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        142 E.M. Bypass, Panchasayar, Kolkata 700094 · Helpline: +91 98300 54108
      </div>
    </div>
  </div>`;
}

async function sendRaw(to, subject, html) {
  const gmail = getGmailApi();
  if (!gmail || !isValidEmail(to)) return false;
  try {
    await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw: buildRawEmail({ to: to.trim(), subject, html }) },
    });
    return true;
  } catch (err) {
    console.warn(`[Gmail] Send to ${to} failed:`, err.message);
    return false;
  }
}

export async function sendAppointmentConfirmation(toEmail, booking) {
  const html = wrapEmail(
    'OPD Appointment Reservation Confirmed',
    `<p>Dear <strong>${booking.patientName}</strong>, your appointment at Roy Hospital is confirmed.</p>
     <div style="background:#f4f8ff;border:1px dashed #193d81;border-radius:10px;padding:14px;text-align:center;margin:16px 0;">
       <div style="font-size:11px;color:#64748b;text-transform:uppercase;">Booking Token</div>
       <div style="font-size:22px;font-weight:700;color:#193d81;">#${booking.id}</div>
     </div>
     <table style="width:100%;font-size:14px;">
       <tr><td style="padding:5px 0;color:#64748b;">Doctor</td><td><strong>${booking.doctorName}</strong> (${booking.department})</td></tr>
       <tr><td style="padding:5px 0;color:#64748b;">Date &amp; Time</td><td><strong>${booking.date} at ${booking.slot}</strong></td></tr>
       <tr><td style="padding:5px 0;color:#64748b;">Type</td><td>${booking.consultType || 'In-Person OPD'}</td></tr>
       <tr><td style="padding:5px 0;color:#64748b;">Notes</td><td>${booking.reason || 'General OPD Consultation'}</td></tr>
     </table>`
  );
  return sendRaw(toEmail, `Roy Hospital Appointment Confirmed (#${booking.id})`, html);
}

export async function sendPrescriptionEmail(toEmail, rx) {
  const rows = (rx.medicines || [])
    .map(
      (m) => `<tr>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${m.name || '—'}</td>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${m.dosage || '—'}</td>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${m.duration || '—'}</td>
      <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${m.instructions || '—'}</td>
    </tr>`
    )
    .join('');

  const html = wrapEmail(
    `Digital Prescription (#${rx.id})`,
    `<p>Hello <strong>${rx.patientName}</strong>, <strong>${rx.doctorName}</strong> has issued your digital prescription.</p>
     <p><strong>Diagnosis:</strong> ${rx.diagnosis}</p>
     <table style="width:100%;border-collapse:collapse;font-size:13px;margin:14px 0;">
       <thead><tr style="background:#f1f5f9;text-align:left;">
         <th style="padding:8px;">Medicine</th><th style="padding:8px;">Dosage</th><th style="padding:8px;">Duration</th><th style="padding:8px;">Instructions</th>
       </tr></thead>
       <tbody>${rows}</tbody>
     </table>
     ${rx.notes ? `<p style="background:#f8fafc;border-left:3px solid #193d81;padding:10px;"><strong>Notes:</strong> ${rx.notes}</p>` : ''}`
  );
  return sendRaw(toEmail, `Your Digital Prescription (#${rx.id}) — Roy Hospital`, html);
}
