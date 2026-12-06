import { appendLog, readDb, writeDb } from './dbStore.js';
import { logSmsToSheet } from './sheets.js';

export function buildReservationSmsText({ patientName, doctorName, department, date, slot, bookingId, language = 'en' }) {
  if (language === 'ta' || language === 'ta-IN') {
    return `ராய் மருத்துவமனை: வணக்கம் ${patientName}, ${doctorName}${department ? ` (${department})` : ''} சந்திப்பு ${date}, ${slot}-க்கு உறுதி செய்யப்பட்டது. டோக்கன்: #${bookingId}. உதவிக்கு: +91 98300 54108.`;
  }
  return `Roy Hospital Reservation Confirmed: Dear ${patientName}, your OPD visit with ${doctorName}${department ? ` (${department})` : ''} is booked for ${date} at ${slot}. Token: #${bookingId}. Desk: +91 98300 54108.`;
}

function normalizeDialPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length > 10 && !String(phone).startsWith('+')) return `+${digits}`;
  return digits ? `+${digits}` : '';
}

export async function dispatchOpenLineOrSms({ phone, patientName = '', message, type = 'Reservation SMS' }) {
  const dialPhone = normalizeDialPhone(phone);
  const short10 = String(phone || '').replace(/\D/g, '').slice(-10);
  if (!dialPhone || !message?.trim()) {
    throw new Error('Recipient phone number and SMS message are required.');
  }

  const db = readDb();
  const openlineUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const openlineKey = db.openlineConfig?.apiKey || '';
  const smsCfg = db.smsConfig || {};

  let delivered = false;
  let provider = 'None (Offline)';
  let status = 'Failed';
  let failureReason = '';

  // 1. Try OpenLine Cellular Gateway SMS endpoint (/v1/sms) if gateway supports it
  if (openlineUrl) {
    try {
      const olRes = await fetch(`${openlineUrl}/v1/sms`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openlineKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to: short10 || dialPhone, message: message.trim() }),
        signal: AbortSignal.timeout(4000),
      });
      if (olRes.ok) {
        delivered = true;
        provider = 'OpenLine SIM Gateway (/v1/sms)';
        status = 'Sent';
      } else if (olRes.status !== 404) {
        const errBody = await olRes.text().catch(() => '');
        failureReason = `OpenLine SMS returned HTTP ${olRes.status}: ${errBody.slice(0, 100)}`;
      }
    } catch (err) {
      failureReason = `OpenLine Gateway unreachable (${err.message})`;
    }
  }

  // 2. Try configured Custom SMS Webhook (e.g. Android HTTP SMS Gateway app on Nothing Phone)
  if (!delivered && smsCfg.webhookUrl?.trim()) {
    try {
      const hookRes = await fetch(smsCfg.webhookUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: dialPhone, phone: short10, patientName, message: message.trim(), type }),
        signal: AbortSignal.timeout(6000),
      });
      if (hookRes.ok) {
        delivered = true;
        provider = 'OpenLine / Android SMS Webhook';
        status = 'Sent';
      } else {
        failureReason = `SMS Webhook HTTP ${hookRes.status}`;
      }
    } catch (err) {
      failureReason = `SMS Webhook failed (${err.message})`;
    }
  }

  // 3. Try configured Twilio REST API (uses native fetch — zero extra bundle bloat)
  if (!delivered && smsCfg.twilioSid && smsCfg.twilioToken && smsCfg.twilioFrom) {
    try {
      const params = new URLSearchParams({
        To: dialPhone,
        From: smsCfg.twilioFrom,
        Body: message.trim(),
      });
      const authHeader = Buffer.from(`${smsCfg.twilioSid}:${smsCfg.twilioToken}`).toString('base64');
      const twRes = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(smsCfg.twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
          signal: AbortSignal.timeout(6000),
        }
      );
      if (twRes.ok) {
        delivered = true;
        provider = `Twilio SMS (${smsCfg.twilioFrom})`;
        status = 'Sent';
      } else {
        const errJson = await twRes.json().catch(() => ({}));
        failureReason = errJson.message || `Twilio HTTP ${twRes.status}`;
      }
    } catch (err) {
      failureReason = `Twilio SMS failed (${err.message})`;
    }
  }

  if (!delivered && !failureReason) {
    failureReason = 'No active SMS gateway detected (configure OpenLine /v1/sms, Android SMS Webhook URL, or Twilio SMS credentials in Admin).';
  }

  const smsRecord = {
    id: `SMS-${Math.floor(10000 + Math.random() * 90000)}`,
    timestamp: new Date().toISOString(),
    phone: dialPhone,
    patientName: patientName.trim() || 'Patient',
    message: message.trim(),
    type,
    provider,
    status: delivered ? 'Sent' : `Failed: ${failureReason}`,
    smsUri: `sms:${short10 || dialPhone}?body=${encodeURIComponent(message.trim())}`,
  };

  db.smsLogs.unshift(smsRecord);
  if (db.smsLogs.length > 200) db.smsLogs.length = 200;
  appendLog(db, {
    source: 'SMS Gateway',
    type: 'sms',
    title: delivered ? `Reservation SMS Sent (${dialPhone})` : `SMS Attempt Logged (${dialPhone})`,
    message: delivered ? `${message.trim()} [via ${provider}]` : `${failureReason}`,
  });
  writeDb(db);
  void logSmsToSheet(smsRecord).catch(() => {});

  return { delivered, sms: smsRecord, error: delivered ? null : failureReason };
}
