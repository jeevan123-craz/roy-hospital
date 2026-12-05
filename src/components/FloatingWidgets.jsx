import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CONSULTANTS, LOCATIONS } from '../data/hospitalData';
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

export function PixiHealthChatbot({ onBookClick }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! I am CareBot, your Smart Virtual Health Assistant at Roy Hospital. How may I assist you today?',
    },
  ]);

  const quickReplies = [
    'Book OPD Appointment',
    'Emergency Helpline',
    'Download Lab Reports',
    'International Helpdesk',
  ];

  const replyForQuery = (q) => {
    const lower = q.toLowerCase();
    if (lower.includes('emergency') || lower.includes('ambulance')) {
      return 'For 24x7 Emergency & Ambulance assistance in Kolkata, please dial +91 98300 54108 immediately. Our Trauma Care wing is open round the clock.';
    }
    if (lower.includes('report') || lower.includes('lab')) {
      return 'You can download NABL diagnostic & pathology reports directly from our Reports Download portal using your UHID and Lab Reference Number.';
    }
    if (lower.includes('international')) {
      return 'Our International Patient Helpdesk is reachable on +91 98300 62450 (WhatsApp, 9am–6pm) or globaldesk@royhospital.org for visa assistance, airport transfers, and packages.';
    }
    if (lower.includes('book') || lower.includes('appointment') || lower.includes('doctor')) {
      return 'You can browse 30+ departments and book an appointment online on our Our Doctors page, or call 033 2450 8800.';
    }
    return 'Thank you for your query! Our patient care team at 142 E.M. Bypass, Panchasayar, Kolkata (033 2450 7700) can guide you with specialist schedules, health check-ups, and inpatient billing.';
  };

  const sendMessage = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const next = [...messages, { sender: 'user', text: trimmed }];
    setMessages([
      ...next,
      { sender: 'bot', text: replyForQuery(trimmed) },
    ]);
    setInput('');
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
          {/* Header */}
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
                  Roy CareBot - Smart Virtual Health Support
                </div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>
                  Smart Health AI Assistant of Roy Hospital
                </div>
              </div>
            </div>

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

          {/* Chat Body */}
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
                  maxWidth: '84%',
                  padding: '11px 14px',
                  borderRadius: msg.sender === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                  background: msg.sender === 'user' ? '#193d81' : '#ffffff',
                  color: msg.sender === 'user' ? '#ffffff' : '#263245',
                  fontSize: 14,
                  lineHeight: 1.5,
                  boxShadow: '0 2px 10px rgba(25, 61, 129, 0.08)',
                }}
              >
                {msg.text}
              </div>
            ))}

            {/* Quick Suggestion Chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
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
                    fontSize: 12.5,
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
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Open Appointment Form →
              </button>
            </div>
          </div>

          {/* Input Bar */}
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
              placeholder="Ask about doctors, reports, emergency..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{
                flex: 1,
                border: '1px solid #ccd6eb',
                borderRadius: 999,
                padding: '10px 16px',
                fontSize: 14,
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
  onAddAppointment,
  onCancelAppointment,
  onClose,
}) {
  const [tab, setTab] = useState('directory');
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState(initialSpecialty);
  const [locationFilter, setLocationFilter] = useState('All Locations');
  const [selectedDoctor, setSelectedDoctor] = useState(initialDoctor);
  const [consultType, setConsultType] = useState('In-Person OPD');
  const [date, setDate] = useState('2026-12-08');
  const [selectedSlot, setSelectedSlot] = useState('10:00 AM');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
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

  const handleBookSlotClick = (doc) => {
    setSelectedDoctor(doc);
    setSelectedSlot(doc.slots?.[0] || '10:00 AM');
    setConfirmedBooking(null);
  };

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    if (!selectedDoctor || !patientName.trim() || !phone.trim()) return;
    const booking = {
      id: `RH-${Math.floor(100000 + Math.random() * 900000)}`,
      doctor: selectedDoctor,
      consultType,
      date,
      slot: selectedSlot,
      patientName: patientName.trim(),
      phone: phone.trim(),
      email: email.trim(),
    };
    onAddAppointment?.(booking);
    setConfirmedBooking(booking);
    setPatientName('');
    setPhone('');
    setEmail('');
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
        {/* Navy Modal Header */}
        <div className="dir-modal-header">
          <div>
            <h3>
              {selectedDoctor
                ? 'Consultant Profile & Slot Booking'
                : 'Find a Consultant & Book Appointment'}
            </h3>
            <p>
              {selectedDoctor
                ? `${selectedDoctor.specialtyFilter} · Roy Hospital`
                : 'Roy Hospital & Medical Research Centre — Specialist OPD Directory'}
            </p>
          </div>
          <button
            type="button"
            className="dir-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Sub-view 1: Consultant Directory / My Appointments */}
        {!selectedDoctor ? (
          <div className="dir-modal-body">
            {/* Tabs Strip */}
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
                {/* Search, Specialty & Location Filter Row */}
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

                {/* Specialist Cards List */}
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
                  appointments.map((apt) => (
                    <div key={apt.id} className="dir-doctor-row">
                      <div className="dir-doctor-left">
                        <img
                          src={apt.doctor.image}
                          alt={apt.doctor.name}
                          className="dir-doctor-avatar"
                        />
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 700, color: '#16a34a' }}>
                            Confirmed · Ref #{apt.id} ({apt.consultType})
                          </div>
                          <h4>{apt.doctor.name}</h4>
                          <div className="dir-doctor-qual">
                            Patient: <strong>{apt.patientName}</strong> ({apt.phone})
                          </div>
                          <div className="dir-doctor-meta">
                            Date: <strong>{apt.date}</strong> · Slot: <strong>{apt.slot}</strong>
                          </div>
                        </div>
                      </div>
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
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        ) : (
          /* Sub-view 2: Consultant Profile & Slot Booking */
          <div className="dir-modal-body">
            {confirmedBooking ? (
              <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                <i
                  className="fa-solid fa-circle-check"
                  style={{ fontSize: 48, color: '#16a34a', marginBottom: 14 }}
                />
                <h4 style={{ fontSize: 28, color: '#193d81', marginBottom: 8 }}>
                  Appointment Confirmed!
                </h4>
                <p style={{ fontSize: 14.5, color: '#474747', marginBottom: 18 }}>
                  Booking Reference <strong>#{confirmedBooking.id}</strong> for{' '}
                  <strong>{confirmedBooking.patientName}</strong> with{' '}
                  <strong>{confirmedBooking.doctor.name}</strong> ({confirmedBooking.consultType}) on{' '}
                  <strong>{confirmedBooking.date}</strong> at <strong>{confirmedBooking.slot}</strong>.
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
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
                  <button type="button" className="btn2" onClick={onClose}>
                    Done
                  </button>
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

                {/* Consultation Type Toggle */}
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

                {/* Preferred Date & Slots */}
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
                    <div className="slot-field-label">Available OPD Slots</div>
                    <div className="slot-pills-row">
                      {(selectedDoctor.slots || ['10:00 AM', '10:45 AM', '11:30 AM', '12:15 PM']).map(
                        (sl) => (
                          <button
                            key={sl}
                            type="button"
                            className={`slot-time-pill ${selectedSlot === sl ? 'active' : ''}`}
                            onClick={() => setSelectedSlot(sl)}
                          >
                            {sl}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>

                {/* Patient Info Inputs */}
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

                <div className="slot-field-label">Email Address</div>
                <input
                  type="email"
                  className="ph-input"
                  placeholder="patient@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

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
