import React, { useEffect, useState } from 'react';
import { CONSULTANTS } from '../../data/medguardStore';
import { fetchCalendarEventsApi, updateAppointmentApi } from '../../data/medguardStore';

export function AdminCalendarTab({
  bookings,
  notify,
  onReload,
  onOpenRx,
  onPlaceCall,
  onSendSms,
  onSendWhatsApp,
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [googleEvents, setGoogleEvents] = useState([]);
  const [googleCalConnected, setGoogleCalConnected] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState(todayIso);
  const [newSlot, setNewSlot] = useState('10:00 AM');

  const loadCalendarEvents = async () => {
    try {
      const res = await fetchCalendarEventsApi(45);
      setGoogleCalConnected(Boolean(res.connected));
      setGoogleEvents(res.events || []);
    } catch (_) {}
  };

  useEffect(() => {
    loadCalendarEvents();
  }, []);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthCells = [];
  for (let i = 0; i < firstWeekday; i++) monthCells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    monthCells.push(iso);
  }

  const bookingsByDate = bookings.reduce((acc, b) => {
    const d = b.date || '';
    if (!acc[d]) acc[d] = [];
    acc[d].push(b);
    return acc;
  }, {});

  const dayBookings = bookingsByDate[selectedDate] || [];

  const handleStatusChange = async (id, status) => {
    try {
      await updateAppointmentApi(id, { status });
      notify(`Updated booking #${id} to ${status}`);
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleRescheduleSave = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      await updateAppointmentApi(rescheduleTarget.id, { date: newDate, slot: newSlot, status: 'Confirmed' });
      notify(`Rescheduled #${rescheduleTarget.id} to ${newDate} at ${newSlot}`);
      setRescheduleTarget(null);
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <div className="admin-two-col">
        {/* Left: Month Calendar */}
        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h3>📅 OPD &amp; Calendar Facility</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
                {viewMonth.toLocaleString('en-IN', { month: 'long', year: 'numeric' })} · Click any date to inspect schedule
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="admin-mini-btn info"
                onClick={() => setViewMonth(new Date(year, month - 1, 1))}
              >
                ← Prev
              </button>
              <button
                type="button"
                className="admin-mini-btn info"
                onClick={() => {
                  const d = new Date();
                  setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
                  setSelectedDate(todayIso);
                }}
              >
                Today
              </button>
              <button
                type="button"
                className="admin-mini-btn info"
                onClick={() => setViewMonth(new Date(year, month + 1, 1))}
              >
                Next →
              </button>
            </div>
          </div>

          <div className="admin-cal-grid">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((wd) => (
              <div key={wd} className="admin-cal-weekday">{wd}</div>
            ))}
            {monthCells.map((iso, idx) => {
              if (!iso) return <div key={`empty-${idx}`} className="admin-cal-day empty" />;
              const items = (bookingsByDate[iso] || []).filter((x) => x.status !== 'Cancelled');
              const calItems = googleEvents.filter((ev) => (ev.start || '').startsWith(iso));
              return (
                <button
                  key={iso}
                  type="button"
                  className={`admin-cal-day ${selectedDate === iso ? 'selected' : ''} ${iso === todayIso ? 'today' : ''}`}
                  onClick={() => setSelectedDate(iso)}
                >
                  <span className="admin-cal-num">{Number(iso.slice(-2))}</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {items.length > 0 && <span className="admin-cal-count">{items.length} OPD</span>}
                    {calItems.length > 0 && (
                      <span style={{ fontSize: 10, color: '#0369a1', fontWeight: 700 }}>
                        {calItems.length} GCal
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Day Details + Google Calendar Feed */}
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="admin-panel">
            <div className="admin-panel-head">
              <h3>Schedule for {selectedDate}</h3>
              <span className="admin-pill">{dayBookings.length} Appointments</span>
            </div>

            {dayBookings.length === 0 ? (
              <p style={{ fontSize: 13.5, color: '#64748b' }}>
                No OPD appointments scheduled for {selectedDate}.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {dayBookings.map((b) => (
                  <div key={b.id} className="admin-chart-card" style={{ padding: 13 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ color: '#193d81', fontSize: 14.5 }}>
                        {b.slot} · {b.patientName} (#{b.id})
                      </strong>
                      <span className={`admin-status-badge ${b.status === 'Cancelled' ? 'cancelled' : 'confirmed'}`}>
                        {b.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>
                      {b.doctorName} ({b.department}) · {b.phone}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{b.reason}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                      <button type="button" className="admin-mini-btn rx" onClick={() => handleStatusChange(b.id, 'CheckedIn')}>
                        Check In
                      </button>
                      <button
                        type="button"
                        className="admin-mini-btn info"
                        onClick={() => {
                          setRescheduleTarget(b);
                          setNewDate(b.date);
                          setNewSlot(b.slot);
                        }}
                      >
                        Reschedule
                      </button>
                      <button type="button" className="admin-mini-btn sms" onClick={() => onSendSms(b)}>
                        Reservation SMS
                      </button>
                      <button type="button" className="admin-mini-btn wa" onClick={() => onSendWhatsApp(b)}>
                        WhatsApp
                      </button>
                      <button
                        type="button"
                        className="admin-mini-btn call"
                        onClick={() => onPlaceCall({ patientName: b.patientName, phone: b.phone, reason: `Confirming ${b.date} ${b.slot}` })}
                      >
                        OpenLine Call
                      </button>
                      <button type="button" className="admin-mini-btn rx" onClick={() => onOpenRx(b)}>
                        Write Rx
                      </button>
                      <a
                        href={`/api/appointments/${encodeURIComponent(b.id)}/ics`}
                        className="admin-mini-btn info"
                        style={{ textDecoration: 'none' }}
                      >
                        .ics Invite
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="admin-panel">
            <div className="admin-panel-head">
              <h3>📆 Google Calendar Live Sync</h3>
              <button type="button" className="admin-mini-btn info" onClick={loadCalendarEvents}>
                Refresh Events
              </button>
            </div>
            <p style={{ fontSize: 12.5, color: googleCalConnected ? '#15803d' : '#785600', marginTop: 0 }}>
              {googleCalConnected
                ? `Connected to primary Google Calendar (${googleEvents.length} upcoming events)`
                : 'Google Calendar OAuth not linked yet — connect Google OAuth in the Google Sheets & Sync tab to sync live Calendar events automatically.'}
            </p>
            {googleEvents.length > 0 && (
              <div style={{ display: 'grid', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                {googleEvents.slice(0, 12).map((ev) => (
                  <div key={ev.id} className="admin-log-item" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <strong>{ev.summary}</strong>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        {new Date(ev.start).toLocaleString('en-IN')}
                      </div>
                    </div>
                    {ev.htmlLink && (
                      <a href={ev.htmlLink} target="_blank" rel="noreferrer" className="admin-mini-btn info">
                        Open →
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="ph-modal-backdrop" onClick={() => setRescheduleTarget(null)}>
          <div className="ph-modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="ph-modal-header">
              <h3>Reschedule #{rescheduleTarget.id}</h3>
              <button type="button" className="ph-modal-close" onClick={() => setRescheduleTarget(null)}>
                ✕
              </button>
            </div>
            <form onSubmit={handleRescheduleSave}>
              <label className="slot-field-label">New Date</label>
              <input type="date" className="ph-input" value={newDate} onChange={(e) => setNewDate(e.target.value)} required />
              <label className="slot-field-label">New Time Slot</label>
              <select className="ph-input" value={newSlot} onChange={(e) => setNewSlot(e.target.value)}>
                {(CONSULTANTS.find((c) => c.id === rescheduleTarget.doctorId)?.slots || [
                  '09:30 AM', '10:15 AM', '11:00 AM', '12:00 PM', '03:00 PM', '04:30 PM',
                ]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <button type="submit" className="btn2" style={{ width: '100%' }}>
                Save Rescheduled Slot
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
