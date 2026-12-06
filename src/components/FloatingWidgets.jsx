import React, { useState, useEffect, useRef } from 'react';
import { CONSULTANTS, LOCATIONS } from '../data/hospitalData';
import {
  fetchDoctorTakenSlots,
  lookupPatientAppointments,
  createAppointmentApi,
  cancelAppointmentApi,
  submitEnquiryApi,
  fetchPatientPrescriptions,
  triggerOpenLineCallApi,
} from '../data/medguardStore';
import { PixiHealthBadge } from './BrandSvg';

export function StickyAppointmentTab({ onBookClick }) {
  return (
    <div className="reg-now-tab">
      <button type="button" className="reg-now-btn" onClick={onBookClick}>
        Book an Appointment
      </button>
    </div>
  );
}

export function PixiHealthChatbot({ onBookClick, onOpenOpenLine }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [voiceActive, setVoiceActive] = useState(false);
  const [showQuickBook, setShowQuickBook] = useState(false);
  const [qbDoctorId, setQbDoctorId] = useState(CONSULTANTS[0].id);
  const [qbDate, setQbDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const qbDoctor = CONSULTANTS.find((c) => c.id === qbDoctorId) || CONSULTANTS[0];
  const qbSlots = qbDoctor.slots || ['09:30 AM', '10:15 AM', '11:00 AM', '12:00 PM'];
  const [qbSlot, setQbSlot] = useState(qbSlots[0]);
  const [qbTakenSlots, setQbTakenSlots] = useState([]);
  const [qbName, setQbName] = useState('');
  const [qbPhone, setQbPhone] = useState('');
  const [qbReason, setQbReason] = useState('');
  const [qbError, setQbError] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => {
    const doc = CONSULTANTS.find((c) => c.id === qbDoctorId) || CONSULTANTS[0];
    const list = doc.slots || ['09:30 AM', '10:15 AM', '11:00 AM', '12:00 PM'];
    let cancelled = false;
    fetchDoctorTakenSlots(qbDoctorId, qbDate)
      .then((taken) => {
        if (cancelled) return;
        setQbTakenSlots(taken || []);
        const firstFree = list.find((s) => !(taken || []).includes(s));
        setQbSlot(firstFree || list[0]);
      })
      .catch(() => {
        if (!cancelled) {
          setQbTakenSlots([]);
          setQbSlot(list[0]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [qbDoctorId, qbDate, open]);

  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! I am CareBot (MedGuard AI Receptionist) at Roy Hospital. Ask me about doctors, book a real OPD slot directly here, check bookings with your phone/token (RH-...), or request an OpenLine call!',
    },
  ]);

  const quickReplies = [
    'Quick Book OPD Slot',
    'Lookup My Booking',
    'OpenLine AI Call',
    'Emergency Helpline',
  ];

  const speakReply = (text) => {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.rate = 1.02;
      window.speechSynthesis.speak(utt);
    } catch (_) {}
  };

  const replyForQuery = async (q) => {
    const trimmed = q.trim();
    const lower = trimmed.toLowerCase();

    const tokenMatch = trimmed.match(/\bRH-\d+\b/i);
    const phoneMatch = trimmed.match(/\b\d{10}\b/);
    if (tokenMatch || phoneMatch) {
      const key = (tokenMatch ? tokenMatch[0] : phoneMatch[0]).toUpperCase();
      try {
        const list = await lookupPatientAppointments(key);
        if (!list.length) {
          return `No Roy Hospital appointments found matching "${key}".`;
        }
        const summary = list
          .slice(0, 3)
          .map((a) => `#${a.id} · ${a.doctorName} on ${a.date} at ${a.slot} (${a.status})`)
          .join(' | ');
        return `Live Booking Records (${list.length}): ${summary}`;
      } catch (err) {
        return `Unable to reach appointment lookup right now: ${err.message}`;
      }
    }

    if (
      lower.includes('lookup') ||
      lower.includes('my booking') ||
      lower.includes('check appointment') ||
      lower.includes('status') ||
      lower.includes('find booking') ||
      lower.includes('token')
    ) {
      return 'Please type your 10-digit mobile number or Booking Token (e.g. RH-123456) and I will fetch your live appointment from Roy Hospital database.';
    }
    if (lower.includes('openline') || lower.includes('call back') || lower.includes('voice')) {
      return 'Click "OpenLine AI Call" to dial via our physical SIM telephony gateway when connected!';
    }
    if (lower.includes('emergency') || lower.includes('ambulance')) {
      return 'For 24x7 Emergency & Ambulance assistance in Kolkata, dial +91 98300 54108 immediately.';
    }
    if (lower.includes('report') || lower.includes('lab')) {
      return 'You can look up issued prescriptions and consultation records on the Reports Download page.';
    }
    if (lower.includes('book') || lower.includes('appointment') || lower.includes('slot') || lower.includes('doctor')) {
      setShowQuickBook(true);
      return 'I have opened our real-time OPD booking form below. Choose a specialist, date, and free slot to save directly to Roy Hospital!';
    }
    return 'Thank you for contacting Roy Hospital (142 E.M. Bypass, Panchasayar, Kolkata · 033 2450 7700). Share a 10-digit phone or RH-token to check a booking, or tap Quick Book OPD Slot.';
  };

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed === 'OpenLine AI Call') {
      setOpen(false);
      onOpenOpenLine?.();
      return;
    }
    setInput('');
    setMessages((prev) => [...prev, { sender: 'user', text: trimmed }]);
    const botText = await replyForQuery(trimmed);
    setMessages((prev) => [...prev, { sender: 'bot', text: botText }]);
    if (voiceActive) speakReply(botText);
  };

  const toggleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        { sender: 'bot', text: 'Voice microphone requires a browser supporting Web Speech API.' },
      ]);
      return;
    }
    if (voiceActive && recognitionRef.current) {
      recognitionRef.current.stop();
      setVoiceActive(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript || '';
      if (spoken) sendMessage(spoken);
    };
    rec.onend = () => setVoiceActive(false);
    rec.onerror = () => setVoiceActive(false);
    recognitionRef.current = rec;
    setVoiceActive(true);
    rec.start();
  };

  const handleQuickBookSubmit = async (e) => {
    e.preventDefault();
    setQbError('');
    const doc = CONSULTANTS.find((c) => c.id === qbDoctorId) || CONSULTANTS[0];
    try {
      const data = await createAppointmentApi({
        doctorId: doc.id,
        doctorName: doc.name,
        department: doc.department,
        date: qbDate,
        slot: qbSlot,
        patientName: qbName.trim(),
        phone: qbPhone.trim(),
        reason: qbReason.trim() || 'AI Receptionist OPD Consultation',
        consultType: 'In-Person OPD',
        source: 'AI Receptionist',
      });
      const confirmMsg = `Confirmed! Token #${data.booking.id} with ${doc.name} on ${qbDate} at ${qbSlot} for ${qbName.trim()}. Saved in hospital database!`;
      setMessages((prev) => [...prev, { sender: 'bot', text: confirmMsg }]);
      if (voiceActive) speakReply(confirmMsg);
      setShowQuickBook(false);
      setQbName('');
      setQbPhone('');
      setQbReason('');
    } catch (err) {
      setQbError(err.message);
    }
  };

  return (
    <>
      <button
        type="button"
        className="ph-chatbot-launcher"
        onClick={() => setOpen(true)}
        aria-label="Open Roy CareBot Virtual Support"
      >
        <PixiHealthBadge size={54} />
      </button>

      {open && (
        <aside className="ph-chat-drawer" aria-label="Roy CareBot Chatbot">
          <div
            style={{
              background: 'linear-gradient(120deg, #193d81 0%, #0d2a5c 100%)',
              color: '#fff',
              padding: '18px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <PixiHealthBadge size={44} />
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}>
                  Roy CareBot · MedGuard AI
                </div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>
                  Real-Time OPD &amp; Voice Receptionist
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={toggleVoiceInput}
                title="Voice Microphone Input"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.4)',
                  background: voiceActive ? '#e32227' : 'rgba(255,255,255,0.14)',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <i className={`fa-solid ${voiceActive ? 'fa-microphone-lines' : 'fa-microphone'}`} />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.4)',
                  background: '#193d81',
                  color: '#fff',
                  fontSize: 16,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                ✕
              </button>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 18,
              background: '#f5f8ff',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '86%',
                  padding: '11px 14px',
                  borderRadius: msg.sender === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                  background: msg.sender === 'user' ? '#193d81' : '#ffffff',
                  color: msg.sender === 'user' ? '#ffffff' : '#263245',
                  fontSize: 13.5,
                  lineHeight: 1.5,
                  boxShadow: '0 2px 10px rgba(25, 61, 129, 0.08)',
                }}
              >
                {msg.text}
              </div>
            ))}

            {showQuickBook && (
              <form
                onSubmit={handleQuickBookSubmit}
                style={{
                  background: '#ffffff',
                  border: '1.5px solid #c6d6f5',
                  borderRadius: 12,
                  padding: 14,
                  display: 'grid',
                  gap: 8,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13.5, color: '#193d81' }}>
                  Instant MedGuard OPD Booking
                </div>
                <select
                  className="ph-input"
                  style={{ marginBottom: 0, padding: '8px 10px', fontSize: 13 }}
                  value={qbDoctorId}
                  onChange={(e) => setQbDoctorId(e.target.value)}
                >
                  {CONSULTANTS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.specialtyFilter})
                    </option>
                  ))}
                </select>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input
                    type="date"
                    className="ph-input"
                    style={{ marginBottom: 0, padding: '8px 10px', fontSize: 13 }}
                    value={qbDate}
                    onChange={(e) => setQbDate(e.target.value)}
                    required
                  />
                  <select
                    className="ph-input"
                    style={{ marginBottom: 0, padding: '8px 10px', fontSize: 13 }}
                    value={qbSlot}
                    onChange={(e) => setQbSlot(e.target.value)}
                  >
                    {qbSlots.map((slotOpt) => {
                      const taken = qbTakenSlots.includes(slotOpt);
                      return (
                        <option key={slotOpt} value={slotOpt} disabled={taken}>
                          {slotOpt}{taken ? ' (Booked)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <input
                  type="text"
                  className="ph-input"
                  style={{ marginBottom: 0, padding: '8px 10px', fontSize: 13 }}
                  placeholder="Patient Full Name"
                  value={qbName}
                  onChange={(e) => setQbName(e.target.value)}
                  required
                />
                <input
                  type="tel"
                  className="ph-input"
                  style={{ marginBottom: 0, padding: '8px 10px', fontSize: 13 }}
                  placeholder="Mobile Number (10 digits)"
                  maxLength={10}
                  value={qbPhone}
                  onChange={(e) => setQbPhone(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="ph-input"
                  style={{ marginBottom: 0, padding: '8px 10px', fontSize: 13 }}
                  placeholder="Visit Reason / Symptoms"
                  value={qbReason}
                  onChange={(e) => setQbReason(e.target.value)}
                />
                {qbError && (
                  <div style={{ fontSize: 12, color: '#b90808', fontWeight: 600 }}>{qbError}</div>
                )}
                <button type="submit" className="btn2" style={{ padding: '8px 14px', fontSize: 13 }}>
                  Confirm Instant Booking
                </button>
              </form>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
              {quickReplies.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => sendMessage(chip)}
                  style={{
                    background: '#fff',
                    border: '1px solid #193d81',
                    color: '#193d81',
                    borderRadius: 999,
                    padding: '6px 12px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {chip}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onBookClick();
                }}
                style={{
                  background: '#e4a400',
                  border: '1px solid #e4a400',
                  color: '#fff',
                  borderRadius: 999,
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Full Directory →
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            style={{
              padding: '12px 16px',
              borderTop: '1px solid #dfe7f6',
              display: 'flex',
              gap: 10,
              background: '#fff',
            }}
          >
            <input
              type="text"
              placeholder={voiceActive ? 'Listening...' : 'Ask or type "book appointment"...'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{
                flex: 1,
                border: '1px solid #ccd6eb',
                borderRadius: 999,
                padding: '10px 16px',
                fontSize: 13.5,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              style={{
                background: '#193d81',
                color: '#fff',
                border: 'none',
                borderRadius: 999,
                padding: '0 20px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Send
            </button>
          </form>
        </aside>
      )}
    </>
  );
}

export function OpenLineModal({ open, onClose, gatewayStatus, onRefreshStatus }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('OPD Appointment Confirmation & Booking');
  const [language, setLanguage] = useState('bilingual-ta-en');
  const [calling, setCalling] = useState(false);
  const [callResult, setCallResult] = useState(null);
  const [callError, setCallError] = useState('');

  if (!open) return null;

  const handleCallSubmit = async (e) => {
    e.preventDefault();
    setCalling(true);
    setCallError('');
    setCallResult(null);
    try {
      const res = await triggerOpenLineCallApi({
        patientName: name.trim(),
        phone: phone.trim(),
        reason,
        language,
      });
      setCallResult(res.call);
      setName('');
      setPhone('');
    } catch (err) {
      setCallError(err.message);
    } finally {
      setCalling(false);
    }
  };

  return (
    <div className="ph-modal-backdrop" onClick={onClose}>
      <div
        className="dir-modal-card"
        style={{ maxWidth: 620 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="OpenLine Cellular AI Telephony"
      >
        <div className="dir-modal-header" style={{ background: 'linear-gradient(120deg, #122c5c 0%, #193d81 100%)' }}>
          <div>
            <h3>OpenLine · Live Cellular SIM Voice Line</h3>
            <p>
              {gatewayStatus?.online
                ? `Connected to ${gatewayStatus.activeDevice?.name || 'SIM Gateway'} (${gatewayStatus.url})`
                : `Gateway Offline (${gatewayStatus?.url || 'http://127.0.0.1:8989'})`}
            </p>
          </div>
          <button type="button" className="dir-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="dir-modal-body">
          <div className="openline-chips-row">
            <span className={`openline-chip ${gatewayStatus?.online ? 'active' : ''}`}>
              <span
                className="openline-dot-green"
                style={!gatewayStatus?.online ? { background: '#f59e0b', boxShadow: 'none' } : undefined}
              />
              {gatewayStatus?.online ? 'Hardware SIM Online' : 'Hardware Offline'}
            </span>
            <span className="openline-chip">URL: {gatewayStatus?.url || 'http://127.0.0.1:8989'}</span>
            <button
              type="button"
              onClick={onRefreshStatus}
              style={{
                background: 'none',
                border: '1px solid #cbd9f6',
                borderRadius: 999,
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: 700,
                color: '#193d81',
                cursor: 'pointer',
              }}
            >
              🔄 Check Status
            </button>
          </div>

          {!gatewayStatus?.online && gatewayStatus?.error && (
            <div
              style={{
                background: '#fff6e0',
                border: '1px solid #f5d78c',
                borderRadius: 10,
                padding: '10px 14px',
                fontSize: 12.5,
                color: '#6e4e00',
                marginBottom: 14,
              }}
            >
              <strong>Gateway Notice:</strong> {gatewayStatus.error}. For 24x7 emergency help, call +91 98300 54108 directly.
            </div>
          )}

          {callResult ? (
            <div className="openline-active-box">
              <div className="openline-pulse-ring">
                <i className="fa-solid fa-phone-volume" />
              </div>
              <h4>Call Initiated to {callResult.patientName}</h4>
              <p>
                Call ID: <strong>{callResult.id}</strong> · Dialed {callResult.phone} via {callResult.provider}.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14 }}>
                <button type="button" className="btn1" onClick={() => setCallResult(null)}>
                  Place Another Call
                </button>
                <button type="button" className="btn2" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCallSubmit} style={{ display: 'grid', gap: 12 }}>
              <div className="slot-patient-grid">
                <div>
                  <div className="slot-field-label">Patient Name</div>
                  <input
                    type="text"
                    className="ph-input"
                    style={{ marginBottom: 0 }}
                    placeholder="e.g. Subrata Chatterjee"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <div className="slot-field-label">Mobile Number</div>
                  <input
                    type="tel"
                    className="ph-input"
                    style={{ marginBottom: 0 }}
                    placeholder="10-digit mobile number"
                    maxLength={12}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="slot-patient-grid">
                <div>
                  <div className="slot-field-label">Call Purpose</div>
                  <select
                    className="ph-input"
                    style={{ marginBottom: 0 }}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  >
                    <option>OPD Appointment Confirmation &amp; Booking</option>
                    <option>Emergency &amp; Ambulance Priority Triage</option>
                    <option>Lab Report &amp; Prescription Notification</option>
                    <option>Post-Discharge Care Follow-up</option>
                  </select>
                </div>
                <div>
                  <div className="slot-field-label">Preferred Call Language</div>
                  <select
                    className="ph-input"
                    style={{ marginBottom: 0 }}
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    <option value="bilingual-ta-en">Tamil + English (Natural)</option>
                    <option value="ta-IN">தமிழ் (Spoken Tamil)</option>
                    <option value="en-IN">English (Warm Indian Voice)</option>
                  </select>
                </div>
              </div>
              {callError && (
                <div style={{ fontSize: 12.5, color: '#b90808', fontWeight: 600 }}>
                  {callError}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: 4 }}>
                <button type="submit" className="btn2" disabled={calling}>
                  {calling ? 'Dialing...' : 'Dial via OpenLine SIM'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function EnquireNowModal({ open, onClose }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await submitEnquiryApi({ ...form, type: 'International Helpdesk' });
      setSent(true);
      setTimeout(() => {
        setSent(false);
        setForm({ name: '', email: '', phone: '', message: '' });
        onClose();
      }, 1800);
    } catch (error) {
      setErr(error.message);
    }
  };

  return (
    <div className="ph-modal-backdrop" onClick={onClose}>
      <div className="ph-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="ph-modal-header">
          <h3>Enquire Now</h3>
          <button type="button" className="ph-modal-close" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {sent ? (
          <div style={{ textAlign: 'center', padding: '24px 10px' }}>
            <i className="fa-solid fa-circle-check" style={{ fontSize: 40, color: '#193d81', marginBottom: 10 }} />
            <h4 style={{ fontSize: 22, color: '#193d81', marginBottom: 6 }}>Enquiry Saved</h4>
            <p style={{ margin: 0, fontSize: 14 }}>
              Our International Patient Desk will contact you shortly.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <input
              type="text"
              className="ph-input"
              placeholder="Full Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              type="email"
              className="ph-input"
              placeholder="Email Id"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <input
              type="tel"
              className="ph-input"
              placeholder="Phone No"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              required
            />
            <textarea
              className="ph-textarea"
              placeholder="Messages"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              required
            />
            {err && <div style={{ color: '#b90808', fontSize: 12.5, marginBottom: 8 }}>{err}</div>}
            <div style={{ textAlign: 'center' }}>
              <button type="submit" className="btn1">
                Submit
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function DoctorAndAppointmentModal({
  open,
  initialSpecialty = 'All Specialities',
  initialDoctor = null,
  onClose,
}) {
  const [tab, setTab] = useState('directory');
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState(initialSpecialty);
  const [locationFilter, setLocationFilter] = useState('All Locations');
  const [selectedDoctor, setSelectedDoctor] = useState(initialDoctor);
  const [consultType, setConsultType] = useState('In-Person OPD');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [takenSlots, setTakenSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('10:00 AM');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Female');
  const [reason, setReason] = useState('');
  const [requestVoiceCall, setRequestVoiceCall] = useState(false);
  const [requestSms, setRequestSms] = useState(true);
  const [bookingError, setBookingError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const [lookupQuery, setLookupQuery] = useState('');
  const [myBookings, setMyBookings] = useState([]);
  const [myPrescriptions, setMyPrescriptions] = useState([]);
  const [lookupMsg, setLookupMsg] = useState('');

  useEffect(() => {
    if (open) {
      setSpecialty(initialSpecialty || 'All Specialities');
      setSelectedDoctor(initialDoctor || null);
      setConfirmedBooking(null);
      setBookingError('');
      setTab('directory');
    }
  }, [open, initialSpecialty, initialDoctor]);

  useEffect(() => {
    if (!open || !selectedDoctor) return;
    let active = true;
    fetchDoctorTakenSlots(selectedDoctor.id, date)
      .then((slots) => {
        if (!active) return;
        setTakenSlots(slots);
        const allSlots = selectedDoctor.slots || ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'];
        const firstFree = allSlots.find((s) => !slots.includes(s));
        if (firstFree) setSelectedSlot(firstFree);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, selectedDoctor, date]);

  if (!open) return null;

  const specialtyOptions = [
    'All Specialities',
    ...Array.from(new Set(CONSULTANTS.map((c) => c.specialtyFilter))).sort(),
  ];

  const filteredDoctors = CONSULTANTS.filter((doc) => {
    const matchesSpec =
      specialty === 'All Specialities' ||
      doc.specialtyFilter.toLowerCase() === specialty.toLowerCase() ||
      doc.department.toLowerCase().includes(specialty.toLowerCase());
    const matchesLoc =
      locationFilter === 'All Locations' || doc.location === locationFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      doc.name.toLowerCase().includes(q) ||
      doc.department.toLowerCase().includes(q) ||
      doc.specialtyFilter.toLowerCase().includes(q) ||
      doc.specialInterests.some((s) => s.toLowerCase().includes(q));
    return matchesSpec && matchesLoc && matchesQuery;
  });

  const handleLookup = async (e) => {
    e?.preventDefault();
    setLookupMsg('');
    try {
      const list = await lookupPatientAppointments(lookupQuery);
      setMyBookings(list);
      if (list[0]?.patientName) {
        const rxs = await fetchPatientPrescriptions(list[0].patientName).catch(() => []);
        setMyPrescriptions(rxs);
      }
      if (list.length === 0) setLookupMsg('No appointments found for that mobile/reference.');
    } catch (err) {
      setLookupMsg(err.message);
    }
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setBookingError('');
    try {
      const res = await createAppointmentApi({
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        department: selectedDoctor.department,
        consultType,
        date,
        slot: selectedSlot,
        patientName: patientName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        age: age.trim(),
        gender,
        reason: reason.trim() || `${selectedDoctor.specialtyFilter} OPD Consultation`,
        source: consultType === 'Teleconsultation' ? 'AI Receptionist' : 'Web OPD',
        triggerCall: requestVoiceCall,
        sendSms: requestSms,
      });
      setConfirmedBooking(res);
      setLookupQuery(phone.trim());
      setMyBookings((prev) => [res.booking, ...prev]);
      setPatientName('');
      setPhone('');
      setEmail('');
      setAge('');
      setReason('');
    } catch (err) {
      setBookingError(err.message);
    }
  };

  const doctorAllSlots = selectedDoctor?.slots || ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'];

  return (
    <div className="ph-modal-backdrop" onClick={onClose}>
      <div
        className="dir-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={selectedDoctor ? 'Consultant Profile & Slot Booking' : 'Find a Consultant & Book Appointment'}
      >
        <div className="dir-modal-header">
          <div>
            <h3>
              {selectedDoctor
                ? 'Consultant Profile & MedGuard Slot Booking'
                : 'Find a Consultant & Book Appointment'}
            </h3>
            <p>
              {selectedDoctor
                ? `${selectedDoctor.specialtyFilter} · Roy Hospital`
                : 'Roy Hospital & Medical Research Centre — Live OPD Directory'}
            </p>
          </div>
          <button type="button" className="dir-modal-close" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {!selectedDoctor ? (
          <div className="dir-modal-body">
            <div className="dir-tabs-bar">
              <div className="dir-tabs-left">
                <button
                  type="button"
                  className={`dir-tab-btn ${tab === 'directory' ? 'active' : ''}`}
                  onClick={() => setTab('directory')}
                >
                  Consultant Directory ({CONSULTANTS.length})
                </button>
                <button
                  type="button"
                  className={`dir-tab-btn ${tab === 'appointments' ? 'active' : ''}`}
                  onClick={() => setTab('appointments')}
                >
                  Lookup My Appointments ({myBookings.length})
                </button>
              </div>
              <span className="dir-showing-count">
                Showing {filteredDoctors.length} of {CONSULTANTS.length} specialists
              </span>
            </div>

            {tab === 'directory' ? (
              <>
                <div className="dir-filter-row">
                  <div className="dir-search-wrap">
                    <i className="fa-solid fa-magnifying-glass" />
                    <input
                      type="text"
                      placeholder="Search doctor name, specialty, or condition..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <select
                    className="dir-select"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                  >
                    {specialtyOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <select
                    className="dir-select"
                    value={locationFilter}
                    onChange={(e) => setLocationFilter(e.target.value)}
                  >
                    <option value="All Locations">All Locations</option>
                    {LOCATIONS.map((loc) => (
                      <option key={loc.id} value={loc.name}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dir-list">
                  {filteredDoctors.map((doc) => (
                    <div key={doc.id} className="dir-doctor-row">
                      <div className="dir-doctor-left">
                        <img src={doc.image} alt={doc.name} className="dir-doctor-avatar" />
                        <div>
                          <h4>{doc.name}</h4>
                          <div className="dir-doctor-spec">
                            {doc.specialtyFilter} · {doc.location}
                          </div>
                          <div className="dir-doctor-qual">{doc.qualification}</div>
                          <div className="dir-doctor-meta">
                            {doc.schedule} · Consultation: <strong>{doc.fee}</strong>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn2 dir-book-slot-btn"
                        onClick={() => {
                          setSelectedDoctor(doc);
                          setConfirmedBooking(null);
                        }}
                      >
                        Book Slot
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div>
                <form onSubmit={handleLookup} style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
                  <input
                    type="text"
                    className="ph-input"
                    style={{ marginBottom: 0, flex: 1 }}
                    placeholder="Enter 10-digit mobile number or Booking Ref (e.g. RH-123456)"
                    value={lookupQuery}
                    onChange={(e) => setLookupQuery(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn1" style={{ padding: '8px 20px' }}>
                    Find
                  </button>
                </form>

                {lookupMsg && (
                  <p style={{ fontSize: 13.5, color: '#64748b', marginBottom: 12 }}>{lookupMsg}</p>
                )}

                <div className="dir-list">
                  {myBookings.map((apt) => (
                    <div key={apt.id} className="dir-doctor-row">
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: apt.status === 'Cancelled' ? '#b90808' : '#16a34a' }}>
                          {apt.status} · Ref #{apt.id} ({apt.consultType})
                        </div>
                        <h4>{apt.doctorName}</h4>
                        <div className="dir-doctor-qual">
                          Patient: <strong>{apt.patientName}</strong> ({apt.phone}) · {apt.reason}
                        </div>
                        <div className="dir-doctor-meta">
                          Date: <strong>{apt.date}</strong> · Slot: <strong>{apt.slot}</strong>
                        </div>
                      </div>
                      {apt.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await cancelAppointmentApi(apt.id);
                            setMyBookings((prev) =>
                              prev.map((b) => (b.id === apt.id ? { ...b, status: 'Cancelled' } : b))
                            );
                          }}
                          style={{
                            background: '#ffe4e4',
                            color: '#b90808',
                            border: '1px solid #f7c0c0',
                            borderRadius: 6,
                            padding: '7px 14px',
                            fontWeight: 600,
                            fontSize: 13,
                            cursor: 'pointer',
                          }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  ))}
                  {myPrescriptions.map((rx) => (
                    <div key={rx.id} className="dir-doctor-row" style={{ background: '#f5f8ff' }}>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#193d81' }}>
                          💊 Digital Prescription #{rx.id} · {rx.date}
                        </div>
                        <h4>{rx.diagnosis}</h4>
                        <div style={{ fontSize: 12.5, color: '#474747' }}>
                          {rx.medicines.map((m) => `${m.name} (${m.dosage}, ${m.duration})`).join(' · ')}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="dir-modal-body">
            {confirmedBooking ? (
              <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                <i className="fa-solid fa-circle-check" style={{ fontSize: 48, color: '#16a34a', marginBottom: 14 }} />
                <h4 style={{ fontSize: 28, color: '#193d81', marginBottom: 8 }}>
                  Appointment Confirmed!
                </h4>
                <p style={{ fontSize: 14.5, color: '#474747', marginBottom: 12 }}>
                  Token <strong>#{confirmedBooking.booking.id}</strong> for{' '}
                  <strong>{confirmedBooking.booking.patientName}</strong> with{' '}
                  <strong>{confirmedBooking.booking.doctorName}</strong> on{' '}
                  <strong>{confirmedBooking.booking.date}</strong> at{' '}
                  <strong>{confirmedBooking.booking.slot}</strong>.
                </p>
                {(confirmedBooking.openlineCall || confirmedBooking.openlineError) && (
                  <p style={{ fontSize: 13, color: confirmedBooking.openlineCall ? '#16a34a' : '#b90808', marginBottom: 10 }}>
                    {confirmedBooking.openlineCall
                      ? `OpenLine SIM call initiated (${confirmedBooking.openlineCall.id}).`
                      : `OpenLine call skipped (${confirmedBooking.openlineError}).`}
                  </p>
                )}
                {confirmedBooking.smsResult && (
                  <p style={{ fontSize: 12.5, color: confirmedBooking.smsResult.delivered ? '#16a34a' : '#785600', marginBottom: 14 }}>
                    {confirmedBooking.smsResult.delivered
                      ? `Reservation SMS delivered via ${confirmedBooking.smsResult.sms?.provider}.`
                      : `SMS logged (${confirmedBooking.smsResult.error})`}
                  </p>
                )}
                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn1"
                    onClick={() => {
                      setSelectedDoctor(null);
                      setConfirmedBooking(null);
                      setTab('appointments');
                    }}
                  >
                    View My Booking
                  </button>
                  {confirmedBooking.booking.calendarUrl && (
                    <a
                      href={confirmedBooking.booking.calendarUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn2"
                    >
                      <i className="fa-regular fa-calendar-plus" style={{ marginRight: 6 }} />
                      Add to Google Calendar
                    </a>
                  )}
                  <a
                    href={`/api/appointments/${encodeURIComponent(confirmedBooking.booking.id)}/ics`}
                    className="btn2"
                    style={{ background: '#193d81', borderColor: '#193d81' }}
                  >
                    Download Calendar (.ics)
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleConfirmBooking}>
                <div className="slot-profile-header">
                  <img
                    src={selectedDoctor.image}
                    alt={selectedDoctor.name}
                    className="slot-profile-avatar"
                  />
                  <div>
                    <h4>{selectedDoctor.name}</h4>
                    <div className="slot-profile-desig">
                      {selectedDoctor.designation} · {selectedDoctor.experience}
                    </div>
                    <div className="slot-profile-qual">{selectedDoctor.qualification}</div>
                    <div className="slot-profile-fee">
                      {selectedDoctor.schedule} · Fee: <strong>{selectedDoctor.fee}</strong>
                    </div>
                  </div>
                </div>

                <p className="slot-bio">{selectedDoctor.bio}</p>

                <div className="slot-interests-row">
                  <span style={{ fontSize: 12.5, fontWeight: 600, color: '#64748b' }}>
                    Special Interests:
                  </span>
                  {selectedDoctor.specialInterests.map((tag) => (
                    <span key={tag} className="slot-interest-pill">
                      {tag}
                    </span>
                  ))}
                </div>

                <div className="slot-field-label">Consultation Type</div>
                <div className="slot-type-grid">
                  {[
                    { label: 'In-Person OPD', icon: 'fa-hospital-user' },
                    { label: 'Teleconsultation', icon: 'fa-video' },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      className={`slot-type-btn ${consultType === item.label ? 'active' : ''}`}
                      onClick={() => setConsultType(item.label)}
                    >
                      <i className={`fa-solid ${item.icon}`} />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>

                <div className="slot-date-slots-grid">
                  <div>
                    <div className="slot-field-label">Preferred Date</div>
                    <input
                      type="date"
                      className="ph-input"
                      style={{ marginBottom: 0 }}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <div className="slot-field-label">Live Database OPD Slots</div>
                    <div className="slot-pills-row">
                      {doctorAllSlots.map((slot) => {
                        const isBooked = takenSlots.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={isBooked}
                            className={`slot-time-pill ${selectedSlot === slot ? 'active' : ''}`}
                            style={isBooked ? { opacity: 0.45, textDecoration: 'line-through', cursor: 'not-allowed' } : undefined}
                            onClick={() => !isBooked && setSelectedSlot(slot)}
                          >
                            {slot} {isBooked ? '(Booked)' : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="slot-patient-grid">
                  <div>
                    <div className="slot-field-label">Patient Full Name</div>
                    <input
                      type="text"
                      className="ph-input"
                      placeholder="e.g. Subrata Chatterjee"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <div className="slot-field-label">Mobile Number</div>
                    <input
                      type="tel"
                      className="ph-input"
                      placeholder="10-digit mobile number"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="slot-patient-grid">
                  <div>
                    <div className="slot-field-label">Reason / Symptoms</div>
                    <input
                      type="text"
                      className="ph-input"
                      placeholder="e.g. Fever, routine checkup..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </div>
                  <div>
                    <div className="slot-field-label">Email Address</div>
                    <input
                      type="email"
                      className="ph-input"
                      placeholder="patient@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="slot-patient-grid">
                  <div>
                    <div className="slot-field-label">Age (Optional)</div>
                    <input
                      type="number"
                      min="0"
                      max="120"
                      className="ph-input"
                      placeholder="e.g. 34"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                    />
                  </div>
                  <div>
                    <div className="slot-field-label">Gender</div>
                    <select
                      className="ph-input"
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 6, marginBottom: 12 }}>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#193d81',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={requestSms}
                      onChange={(e) => setRequestSms(e.target.checked)}
                    />
                    Send reservation confirmation via OpenLine SMS (when SMS gateway is active)
                  </label>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#193d81',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={requestVoiceCall}
                      onChange={(e) => setRequestVoiceCall(e.target.checked)}
                    />
                    Trigger live OpenLine AI confirmation call (Natural ElevenLabs Tamil/English voice)
                  </label>
                </div>

                {bookingError && (
                  <div style={{ color: '#b90808', fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                    {bookingError}
                  </div>
                )}

                <div className="slot-footer-actions">
                  <button
                    type="button"
                    className="slot-back-link"
                    onClick={() => setSelectedDoctor(null)}
                  >
                    ← Choose a different consultant
                  </button>
                  <button type="submit" className="btn2">
                    Confirm Appointment
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function NoticeModal({ notice, onClose }) {
  if (!notice) return null;
  return (
    <div className="ph-modal-backdrop" onClick={onClose}>
      <div className="ph-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="ph-modal-header">
          <h3>Official Notice</h3>
          <button type="button" className="ph-modal-close" onClick={onClose}>
            ✕
          </button>
        </div>
        <span
          style={{
            display: 'inline-block',
            background: '#d8eaff',
            color: '#193d81',
            fontSize: 12,
            fontWeight: 700,
            padding: '4px 10px',
            borderRadius: 999,
            marginBottom: 10,
          }}
        >
          {notice.category} • {notice.date}
        </span>
        <h4 style={{ fontSize: 20, color: '#193d81', marginBottom: 10 }}>{notice.text}</h4>
        <p style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>{notice.summary}</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn1" onClick={onClose}>
            Close Notice
          </button>
        </div>
      </div>
    </div>
  );
}
