import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CONSULTANTS, LOCATIONS } from '../data/hospitalData';
import { getDoctorSlotsWithAvailability } from '../data/medguardStore';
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

export function PixiHealthChatbot({
  onBookClick,
  onOpenOpenLine,
  onQuickBook,
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [voiceActive, setVoiceActive] = useState(false);
  const [showQuickBook, setShowQuickBook] = useState(false);
  const [qbDoctorId, setQbDoctorId] = useState(CONSULTANTS[0].id);
  const [qbDate, setQbDate] = useState(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [qbSlot, setQbSlot] = useState('10:00 AM');
  const [qbName, setQbName] = useState('');
  const [qbPhone, setQbPhone] = useState('');
  const [qbReason, setQbReason] = useState('');
  const recognitionRef = useRef(null);

  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! I am CareBot (MedGuard AI Receptionist) at Roy Hospital. Ask me about doctors, book an OPD slot directly here, or request an OpenLine AI voice call!',
    },
  ]);

  const quickReplies = [
    'Quick Book OPD Slot',
    'OpenLine AI Call',
    'Emergency Helpline',
    'Download Lab Reports',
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

  const replyForQuery = (q) => {
    const lower = q.toLowerCase();
    if (lower.includes('openline') || lower.includes('call back') || lower.includes('voice')) {
      return 'OpenLine Cellular AI Gateway is active! Click "Launch OpenLine Call" below or enter your phone in the OpenLine dialer for an instant AI voice callback.';
    }
    if (lower.includes('emergency') || lower.includes('ambulance')) {
      return 'For 24x7 Emergency & Ambulance assistance in Kolkata, please dial +91 98300 54108 immediately. Our Trauma Care wing is open round the clock.';
    }
    if (lower.includes('report') || lower.includes('lab')) {
      return 'You can download NABL diagnostic & pathology reports directly from our Reports Download portal using your UHID and Lab Reference Number.';
    }
    if (lower.includes('international')) {
      return 'Our International Patient Helpdesk is reachable on +91 98300 62450 (WhatsApp, 9am–6pm) or globaldesk@royhospital.org for visa assistance, airport transfers, and packages.';
    }
    if (lower.includes('book') || lower.includes('appointment') || lower.includes('slot') || lower.includes('doctor')) {
      setShowQuickBook(true);
      return 'I have opened our MedGuard Instant Slot Booking card below! Pick a specialist, date, and available time slot, or open the full Specialist Directory.';
    }
    return 'Thank you for your query! Our patient care team at 142 E.M. Bypass, Panchasayar, Kolkata (033 2450 7700) can guide you with specialist schedules, health check-ups, and inpatient billing.';
  };

  const sendMessage = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed === 'OpenLine AI Call') {
      setOpen(false);
      onOpenOpenLine?.();
      return;
    }
    const botText = replyForQuery(trimmed);
    setMessages((prev) => [
      ...prev,
      { sender: 'user', text: trimmed },
      { sender: 'bot', text: botText },
    ]);
    if (voiceActive) speakReply(botText);
    setInput('');
  };

  const toggleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'bot',
          text: 'Voice mic requires Chrome/Edge Web Speech API, or you can type below / launch OpenLine SIM Voice Call!',
        },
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

  const handleQuickBookSubmit = (e) => {
    e.preventDefault();
    const doc = CONSULTANTS.find((c) => c.id === qbDoctorId) || CONSULTANTS[0];
    if (!qbName.trim() || !qbPhone.trim()) return;
    const booking = onQuickBook?.({
      doctor: doc,
      date: qbDate,
      slot: qbSlot,
      patientName: qbName.trim(),
      phone: qbPhone.trim(),
      email: '',
      reason: qbReason.trim() || 'AI Receptionist OPD Consultation',
      consultType: 'In-Person OPD',
      source: 'AI Receptionist',
    });
    const confirmMsg = `Confirmed! Ref #${booking?.id || 'RH-BOOKED'} with ${doc.name} on ${qbDate} at ${qbSlot} for ${qbName.trim()}. Synced to Admin Dashboard!`;
    setMessages((prev) => [...prev, { sender: 'bot', text: confirmMsg }]);
    if (voiceActive) speakReply(confirmMsg);
    setShowQuickBook(false);
    setQbName('');
    setQbPhone('');
    setQbReason('');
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
                  AI Voice &amp; Instant Booking Receptionist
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
                  boxShadow: '0 6px 18px rgba(25,61,129,0.08)',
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
                    <option>09:00 AM</option>
                    <option>10:00 AM</option>
                    <option>11:30 AM</option>
                    <option>02:00 PM</option>
                    <option>04:00 PM</option>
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

export function OpenLineModal({
  open,
  onClose,
  gatewayStatus,
  onPlaceCall,
  recentCalls = [],
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('OPD Appointment Confirmation');
  const [callState, setCallState] = useState(null);

  if (!open) return null;

  const handleCallSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setCallState({ status: 'dialing', patientName: name.trim(), phone: phone.trim() });
    const res = await onPlaceCall?.({
      patientName: name.trim(),
      phone: phone.trim(),
      reason,
    });
    setTimeout(() => {
      setCallState({
        status: 'connected',
        patientName: name.trim(),
        phone: phone.trim(),
        callId: res?.callId || 'OL-CALL',
        provider: res?.provider || 'OpenLine SIM Bridge',
      });
    }, 900);
  };

  return (
    <div className="ph-modal-backdrop" onClick={onClose}>
      <div
        className="dir-modal-card"
        style={{ maxWidth: 640 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="OpenLine Cellular AI Telephony"
      >
        <div className="dir-modal-header" style={{ background: 'linear-gradient(120deg, #122c5c 0%, #193d81 100%)' }}>
          <div>
            <h3>OpenLine · Cellular AI Reception Line</h3>
            <p>
              Physical SIM Voice Bridge ({gatewayStatus?.online ? 'Hardware Online' : 'Interactive Virtual Bridge'}) · Port 8989
            </p>
          </div>
          <button type="button" className="dir-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="dir-modal-body">
          <div className="openline-chips-row">
            <span className="openline-chip active">
              <span className="openline-dot-green" /> {gatewayStatus?.device?.name || 'Nothing Phone (2a)'}
            </span>
            <span className="openline-chip">{gatewayStatus?.device?.carrier || 'JIO 4G SIM'}</span>
            <span className="openline-chip">16 kHz Full-Duplex PCM</span>
            <span className="openline-chip">MedGuard AI Voice</span>
          </div>

          {callState ? (
            <div className="openline-active-box">
              <div className="openline-pulse-ring">
                <i className="fa-solid fa-phone-volume" />
              </div>
              <h4>
                {callState.status === 'dialing'
                  ? `Dialing ${callState.phone} via OpenLine SIM...`
                  : `AI Voice Call Active with ${callState.patientName}`}
              </h4>
              <p>
                {callState.status === 'dialing'
                  ? 'Bridging cellular audio stream with Roy Hospital AI Receptionist...'
                  : `Ref ${callState.callId} · ${callState.provider} · Logged in Admin SIM Recordings.`}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14 }}>
                <button
                  type="button"
                  className="btn1"
                  onClick={() => {
                    setCallState(null);
                    setName('');
                    setPhone('');
                  }}
                >
                  Place Another Call
                </button>
                <Link to="/admin" className="btn2" onClick={onClose}>
                  View Call in Admin →
                </Link>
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
                  <div className="slot-field-label">Mobile Number (10 digits)</div>
                  <input
                    type="tel"
                    className="ph-input"
                    style={{ marginBottom: 0 }}
                    placeholder="e.g. 9830054108"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <div className="slot-field-label">Call Purpose / AI Script</div>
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                <Link to="/admin" onClick={onClose} style={{ fontSize: 13, fontWeight: 700, color: '#193d81' }}>
                  Open Admin SIM Gateway Console →
                </Link>
                <button type="submit" className="btn2">
                  <i className="fa-solid fa-phone" style={{ marginRight: 8 }} />
                  Connect OpenLine Call
                </button>
              </div>
            </form>
          )}

          {recentCalls.length > 0 && (
            <div style={{ marginTop: 20, borderTop: '1px solid #e5ebf7', paddingTop: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#193d81', marginBottom: 8 }}>
                Recent OpenLine SIM Calls ({recentCalls.length})
              </div>
              <div style={{ display: 'grid', gap: 8 }}>
                {recentCalls.slice(0, 3).map((c) => (
                  <div
                    key={c.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 12.5,
                      background: '#f8faff',
                      padding: '8px 12px',
                      borderRadius: 8,
                    }}
                  >
                    <span>
                      <strong>{c.patientName}</strong> ({c.phone}) · {c.callType}
                    </span>
                    <span style={{ color: '#16a34a', fontWeight: 700 }}>{c.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function EnquireNowModal({ open, onClose }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' });
  const [sent, setSent] = useState(false);

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
    setTimeout(() => {
      setSent(false);
      setForm({ name: '', email: '', phone: '', message: '' });
      onClose();
    }, 1800);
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
            <h4 style={{ fontSize: 22, color: '#193d81', marginBottom: 6 }}>Enquiry Submitted</h4>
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
  appointments = [],
  prescriptions = [],
  onAddAppointment,
  onCancelAppointment,
  onTriggerOpenLineCall,
  onClose,
}) {
  const [tab, setTab] = useState('directory');
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState(initialSpecialty);
  const [locationFilter, setLocationFilter] = useState('All Locations');
  const [selectedDoctor, setSelectedDoctor] = useState(initialDoctor);
  const [consultType, setConsultType] = useState('In-Person OPD');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [selectedSlot, setSelectedSlot] = useState('10:00 AM');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [requestVoiceCall, setRequestVoiceCall] = useState(true);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  useEffect(() => {
    if (open) {
      setSpecialty(initialSpecialty || 'All Specialities');
      setSelectedDoctor(initialDoctor || null);
      setSelectedSlot((initialDoctor?.slots && initialDoctor.slots[0]) || '10:00 AM');
      setConfirmedBooking(null);
      setTab('directory');
    }
  }, [open, initialSpecialty, initialDoctor]);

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

  const doctorSlotStates = selectedDoctor
    ? getDoctorSlotsWithAvailability(selectedDoctor, date, appointments)
    : [];

  const handleBookSlotClick = (doc) => {
    setSelectedDoctor(doc);
    const states = getDoctorSlotsWithAvailability(doc, date, appointments);
    const firstFree = states.find((s) => s.available)?.slot || doc.slots?.[0] || '10:00 AM';
    setSelectedSlot(firstFree);
    setConfirmedBooking(null);
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedDoctor || !patientName.trim() || !phone.trim()) return;
    const booking = onAddAppointment?.({
      doctor: selectedDoctor,
      consultType,
      date,
      slot: selectedSlot,
      patientName: patientName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      reason: reason.trim() || `${selectedDoctor.specialtyFilter} OPD Consultation`,
      source: consultType === 'Teleconsultation' ? 'AI Receptionist' : 'Web OPD',
    });
    if (requestVoiceCall) {
      await onTriggerOpenLineCall?.({
        patientName: patientName.trim(),
        phone: phone.trim(),
        reason: `Confirm ${selectedDoctor.name} on ${date} at ${selectedSlot}`,
      });
    }
    setConfirmedBooking(booking);
    setPatientName('');
    setPhone('');
    setEmail('');
    setReason('');
  };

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
                : 'Roy Hospital & Medical Research Centre — Real-Time MedGuard OPD Directory'}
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
                  My Appointments ({appointments.length})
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
                    aria-label="Filter by speciality"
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
                    aria-label="Filter by location"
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
                  {filteredDoctors.length === 0 ? (
                    <div className="dir-empty-state">
                      No consultants matched your current filter. Try selecting{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setSpecialty('All Specialities');
                          setLocationFilter('All Locations');
                          setSearch('');
                        }}
                      >
                        All Specialities
                      </button>
                      .
                    </div>
                  ) : (
                    filteredDoctors.map((doc) => (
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
                          onClick={() => handleBookSlotClick(doc)}
                        >
                          Book Slot
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <div className="dir-list">
                {appointments.length === 0 ? (
                  <div className="dir-empty-state">
                    You have no scheduled appointments yet. Choose a specialist from the{' '}
                    <button type="button" onClick={() => setTab('directory')}>
                      Consultant Directory
                    </button>{' '}
                    to book an OPD or Teleconsultation slot.
                  </div>
                ) : (
                  appointments.map((apt) => {
                    const rx = prescriptions.find(
                      (p) => p.patientName.toLowerCase() === apt.patientName.toLowerCase()
                    );
                    return (
                      <div key={apt.id} className="dir-doctor-row">
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: apt.status === 'Cancelled' ? '#b90808' : '#16a34a' }}>
                            {apt.status} · Ref #{apt.id} ({apt.consultType} · {apt.source})
                          </div>
                          <h4>{apt.doctorName}</h4>
                          <div className="dir-doctor-qual">
                            Patient: <strong>{apt.patientName}</strong> ({apt.phone}) · {apt.reason}
                          </div>
                          <div className="dir-doctor-meta">
                            Date: <strong>{apt.date}</strong> · Slot: <strong>{apt.slot}</strong>
                          </div>
                          {rx && (
                            <div style={{ fontSize: 12, color: '#193d81', fontWeight: 600, marginTop: 4 }}>
                              💊 Prescription Issued: {rx.diagnosis}
                            </div>
                          )}
                        </div>
                        {apt.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => onCancelAppointment?.(apt.id)}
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
                    );
                  })
                )}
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
                <p style={{ fontSize: 14.5, color: '#474747', marginBottom: 18 }}>
                  Token <strong>#{confirmedBooking.id}</strong> for{' '}
                  <strong>{confirmedBooking.patientName}</strong> with{' '}
                  <strong>{confirmedBooking.doctorName}</strong> ({confirmedBooking.consultType}) on{' '}
                  <strong>{confirmedBooking.date}</strong> at <strong>{confirmedBooking.slot}</strong>.
                  {requestVoiceCall && ' An OpenLine AI confirmation call has been triggered.'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn1"
                    onClick={() => {
                      setSelectedDoctor(null);
                      setConfirmedBooking(null);
                      setTab('appointments');
                    }}
                  >
                    View My Appointments ({appointments.length})
                  </button>
                  <Link to="/admin" className="btn2" onClick={onClose}>
                    View in Admin Portal →
                  </Link>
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
                    <div className="slot-field-label">Real-Time OPD Slots</div>
                    <div className="slot-pills-row">
                      {doctorSlotStates.map(({ slot, available }) => (
                        <button
                          key={slot}
                          type="button"
                          disabled={!available}
                          className={`slot-time-pill ${selectedSlot === slot ? 'active' : ''}`}
                          style={!available ? { opacity: 0.45, textDecoration: 'line-through', cursor: 'not-allowed' } : undefined}
                          onClick={() => available && setSelectedSlot(slot)}
                        >
                          {slot} {!available ? '(Booked)' : ''}
                        </button>
                      ))}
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

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#193d81',
                    marginBottom: 14,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={requestVoiceCall}
                    onChange={(e) => setRequestVoiceCall(e.target.checked)}
                  />
                  Trigger instant OpenLine AI confirmation call to patient&apos;s mobile
                </label>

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
