import React, { useState } from 'react';
import {
  saveSmsConfigApi,
  sendSmsApi,
  sendWhatsAppApi,
  startWhatsAppApi,
  stopWhatsAppApi,
} from '../../data/medguardStore';

export function SmsWhatsAppTab({
  bookings,
  smsLogs,
  whatsappLogs,
  whatsappStatus,
  smsConfig,
  notify,
  onReload,
}) {
  const [smsPhone, setSmsPhone] = useState('');
  const [smsName, setSmsName] = useState('');
  const [smsText, setSmsText] = useState('');
  const [smsBookingId, setSmsBookingId] = useState('');
  const [smsLang, setSmsLang] = useState('ta-IN');

  const [waPhone, setWaPhone] = useState('');
  const [waMsg, setWaMsg] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(smsConfig?.webhookUrl || '');
  const [twilioSid, setTwilioSid] = useState(smsConfig?.twilioSid || '');
  const [twilioToken, setTwilioToken] = useState('');
  const [twilioFrom, setTwilioFrom] = useState(smsConfig?.twilioFrom || '');

  const handleSendSms = async (e) => {
    e.preventDefault();
    try {
      const res = await sendSmsApi({
        phone: smsPhone,
        patientName: smsName,
        message: smsText,
        bookingId: smsBookingId || undefined,
        language: smsLang,
      });
      if (res.delivered) notify(`SMS Sent via ${res.sms.provider}`);
      else notify(`SMS logged (${res.error})`, true);
      setSmsText('');
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleSaveSmsSettings = async (e) => {
    e.preventDefault();
    try {
      await saveSmsConfigApi({ webhookUrl, twilioSid, twilioToken, twilioFrom });
      notify('SMS Gateway settings saved');
      setTwilioToken('');
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleSendWhatsApp = async (e) => {
    e.preventDefault();
    try {
      const res = await sendWhatsAppApi({ phone: waPhone, message: waMsg });
      if (res.ok) notify(`WhatsApp reservation sent to ${res.phone}`);
      else {
        notify(res.error, true);
        if (res.waMeUrl) window.open(res.waMeUrl, '_blank', 'noopener,noreferrer');
      }
      setWaMsg('');
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <div className="admin-two-col">
        {/* Left: OpenLine SMS & Reservation Sender */}
        <div className="admin-panel">
          <div className="admin-panel-head">
            <h3>✉️ OpenLine Reservation SMS Provision</h3>
            <span className="admin-pill">{smsLogs.length} Sent/Logged</span>
          </div>

          <form onSubmit={handleSendSms} style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
              <select
                className="ph-input"
                style={{ marginBottom: 0 }}
                value={smsBookingId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSmsBookingId(id);
                  const b = bookings.find((x) => x.id === id);
                  if (b) {
                    setSmsPhone(b.phone);
                    setSmsName(b.patientName);
                    setSmsText(
                      smsLang === 'ta-IN'
                        ? `ராய் மருத்துவமனை: வணக்கம் ${b.patientName}, ${b.doctorName} சந்திப்பு ${b.date}, ${b.slot}-க்கு உறுதி செய்யப்பட்டது. டோக்கன்: #${b.id}.`
                        : `Roy Hospital Reservation: Dear ${b.patientName}, OPD visit with ${b.doctorName} confirmed for ${b.date} at ${b.slot}. Token #${b.id}.`
                    );
                  }
                }}
              >
                <option value="">-- Optional: Fill from Confirmed Booking --</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    #{b.id} · {b.patientName} ({b.date} {b.slot})
                  </option>
                ))}
              </select>
              <select className="dir-select" value={smsLang} onChange={(e) => setSmsLang(e.target.value)}>
                <option value="ta-IN">Tamil Reservation Template</option>
                <option value="en-IN">English Reservation Template</option>
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Patient Name" value={smsName} onChange={(e) => setSmsName(e.target.value)} />
              <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Mobile Number" value={smsPhone} onChange={(e) => setSmsPhone(e.target.value)} required />
            </div>
            <textarea
              className="ph-textarea"
              style={{ height: 84, marginBottom: 0 }}
              placeholder="Reservation SMS or custom notification text..."
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              required
            />
            <button type="submit" className="btn1">
              Dispatch SMS via OpenLine / SMS Gateway
            </button>
          </form>

          <hr style={{ margin: '18px 0', borderColor: '#e2eaf8' }} />
          <form onSubmit={handleSaveSmsSettings} style={{ display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 13.5, color: '#193d81' }}>SMS Transport Settings (Android SMS Webhook or Twilio)</strong>
            <input
              className="ph-input"
              style={{ marginBottom: 0 }}
              placeholder="OpenLine / Android SMS Webhook URL (optional)"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
              <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Twilio Account SID" value={twilioSid} onChange={(e) => setTwilioSid(e.target.value)} />
              <input className="ph-input" type="password" style={{ marginBottom: 0 }} placeholder="Twilio Auth Token" value={twilioToken} onChange={(e) => setTwilioToken(e.target.value)} />
              <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Twilio From Number" value={twilioFrom} onChange={(e) => setTwilioFrom(e.target.value)} />
            </div>
            <button type="submit" className="btn2" style={{ justifySelf: 'start', padding: '7px 14px', fontSize: 12.5 }}>
              Save SMS Gateway Config
            </button>
          </form>
        </div>

        {/* Right: MedGuard WhatsApp Web Bot (whatsapp.js) */}
        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h3>💬 MedGuard WhatsApp Bot (`whatsapp.js`)</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
                {whatsappStatus?.ready
                  ? 'Connected & Auto-Replying via Chrome LocalAuth'
                  : whatsappStatus?.initializing
                  ? 'Starting WhatsApp Web Browser...'
                  : 'Standby (Click Start WhatsApp Bot to generate live QR)'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn2"
                style={{ padding: '7px 14px', fontSize: 12.5 }}
                onClick={async () => {
                  const res = await startWhatsAppApi();
                  notify(res.lastError ? res.lastError : 'WhatsApp Bot initialization started. Scan QR when ready.', Boolean(res.lastError));
                  onReload();
                }}
              >
                Start Bot / QR
              </button>
              <button
                type="button"
                className="admin-mini-btn cancel"
                onClick={async () => {
                  await stopWhatsAppApi();
                  notify('WhatsApp Bot stopped.');
                  onReload();
                }}
              >
                Stop
              </button>
            </div>
          </div>

          {whatsappStatus?.qrDataUrl && !whatsappStatus.ready && (
            <div style={{ textAlign: 'center', background: '#f8faff', border: '1px solid #d5e2f7', borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <div style={{ fontWeight: 700, color: '#193d81', marginBottom: 8 }}>Scan QR Code with Hospital WhatsApp</div>
              <img src={whatsappStatus.qrDataUrl} alt="WhatsApp Pair QR Code" style={{ width: 190, height: 190, borderRadius: 8, background: '#fff', padding: 6 }} />
            </div>
          )}

          {whatsappStatus?.lastError && (
            <div style={{ background: '#fff6e0', border: '1px solid #f5d78c', borderRadius: 8, padding: '8px 12px', fontSize: 12.5, color: '#785600', marginBottom: 12 }}>
              {whatsappStatus.lastError}
            </div>
          )}

          <form onSubmit={handleSendWhatsApp} style={{ display: 'grid', gap: 10 }}>
            <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Patient WhatsApp Mobile (e.g. +919830011223)" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} required />
            <textarea
              className="ph-textarea"
              style={{ height: 74, marginBottom: 0 }}
              placeholder="Send reservation confirmation or directions on WhatsApp..."
              value={waMsg}
              onChange={(e) => setWaMsg(e.target.value)}
              required
            />
            <button type="submit" className="btn1">
              Send WhatsApp Message (Auto fallback wa.me if offline)
            </button>
          </form>

          {whatsappLogs.length > 0 && (
            <div className="admin-logs-list" style={{ marginTop: 14, maxHeight: 160 }}>
              {whatsappLogs.slice(0, 8).map((w) => (
                <div key={w.id} className="admin-log-item">
                  <span className="admin-pill">{w.direction}</span>
                  <div style={{ flex: 1 }}>
                    <strong>{w.phone}</strong> · {w.message}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SMS Log Table */}
      <div className="admin-panel">
        <div className="admin-panel-head">
          <h3>📨 Reservation &amp; Outbound SMS Ledger ({smsLogs.length})</h3>
        </div>
        {smsLogs.length === 0 ? (
          <p style={{ fontSize: 13.5, color: '#64748b' }}>No SMS dispatches logged yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Patient &amp; Mobile</th>
                  <th>Message</th>
                  <th>Provider</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {smsLogs.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.id}</strong></td>
                    <td>{s.patientName} ({s.phone})</td>
                    <td>{s.message}</td>
                    <td>{s.provider}</td>
                    <td>
                      <span className={`admin-status-badge ${s.status === 'Sent' ? 'confirmed' : 'cancelled'}`}>
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
