import React, { useCallback, useEffect, useState } from 'react';
import {
  CONSULTANTS,
  adminLoginApi,
  adminLogoutApi,
  cancelAppointmentApi,
  checkAdminSession,
  createPrescriptionApi,
  fetchAdminOverview,
  sendSmsApi,
  sendWhatsAppApi,
  triggerOpenLineCallApi,
  updateAppointmentApi,
  updateEnquiryApi,
} from '../data/medguardStore';
import { AdminCalendarTab } from '../components/admin/AdminCalendarTab';
import { LiveCallStudioTab } from '../components/admin/LiveCallStudioTab';
import { SmsWhatsAppTab } from '../components/admin/SmsWhatsAppTab';
import { GoogleSheetsTab } from '../components/admin/GoogleSheetsTab';
import { VoiceSettingsTab } from '../components/admin/VoiceSettingsTab';

export function AdminPage() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('dashboard');
  const [logFilter, setLogFilter] = useState('all');
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');

  const [overview, setOverview] = useState({
    bookings: [],
    prescriptions: [],
    calls: [],
    enquiries: [],
    smsLogs: [],
    whatsappLogs: [],
    logs: [],
    openlineConfig: { url: 'http://127.0.0.1:8989', apiKey: '' },
    googleConfig: { spreadsheetId: '', webAppUrl: '', calendarId: 'primary' },
    elevenLabsConfig: {},
    smsConfig: {},
    openlineStatus: { online: false, error: 'Checking...' },
    googleAuthStatus: { healthy: false },
    sheetStatus: { configured: false, mode: 'not_configured' },
    whatsappStatus: { ready: false },
    calendarEventsCount: 0,
    analytics: { totalBookings: 0, trend: [], byDepartment: [], bySource: [], byStatus: {} },
  });

  const [dossierBooking, setDossierBooking] = useState(null);
  const [dossierNotes, setDossierNotes] = useState('');

  const [rxTarget, setRxTarget] = useState(null);
  const [rxForm, setRxForm] = useState({
    patientName: '',
    patientEmail: '',
    doctorName: '',
    diagnosis: '',
    medicinesText: '',
    notes: '',
  });
  const [toast, setToast] = useState(null);

  const notify = (text, isError = false) => {
    setToast({ text, isError });
    setTimeout(() => setToast(null), 4200);
  };

  const loadDashboard = useCallback(async () => {
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
    } catch (err) {
      if (String(err.message).toLowerCase().includes('authentication')) {
        setAuthed(false);
      }
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await checkAdminSession();
        if (res.authenticated) {
          setAuthed(true);
          await loadDashboard();
        }
      } catch (_) {
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, [loadDashboard]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      await adminLoginApi(username.trim(), password);
      setAuthed(true);
      setPassword('');
      await loadDashboard();
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const handleLogout = async () => {
    await adminLogoutApi().catch(() => {});
    setAuthed(false);
  };

  const handleOpenRx = (apt = null) => {
    setRxTarget(apt || { id: 'manual' });
    setRxForm({
      patientName: apt?.patientName || '',
      patientEmail: apt?.email || '',
      doctorName: apt?.doctorName || 'Dr. SWAPAN KUMAR PAUL',
      diagnosis: '',
      medicinesText: '',
      notes: '',
    });
  };

  const handleRxSubmit = async (e) => {
    e.preventDefault();
    const medicines = rxForm.medicinesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, dosage, duration, instructions] = line.split('|').map((s) => (s || '').trim());
        return {
          name: name || line,
          dosage: dosage || '1 tab',
          duration: duration || '5 days',
          instructions: instructions || 'As directed',
        };
      });

    try {
      await createPrescriptionApi({
        patientName: rxForm.patientName.trim(),
        patientEmail: rxForm.patientEmail.trim(),
        doctorName: rxForm.doctorName,
        diagnosis: rxForm.diagnosis.trim(),
        medicines,
        notes: rxForm.notes.trim(),
      });
      setRxTarget(null);
      notify(`Prescription published & synced for ${rxForm.patientName}`);
      await loadDashboard();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handlePlaceCall = async ({ patientName, phone, reason }) => {
    try {
      const res = await triggerOpenLineCallApi({ patientName, phone, reason });
      notify(`OpenLine SIM call initiated to ${patientName} (${res.call?.id})`);
      setActiveTab('livecalls');
      await loadDashboard();
    } catch (err) {
      notify(err.message, true);
      await loadDashboard();
    }
  };

  const handleSendBookingSms = async (booking) => {
    try {
      const res = await sendSmsApi({
        bookingId: booking.id,
        language: overview.elevenLabsConfig?.language || 'ta-IN',
      });
      if (res.delivered) notify(`Reservation SMS sent to ${booking.phone}`);
      else notify(`SMS logged (${res.error})`, true);
      await loadDashboard();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleSendBookingWhatsApp = async (booking) => {
    try {
      const res = await sendWhatsAppApi({ bookingId: booking.id });
      if (res.ok) notify(`WhatsApp confirmation sent to ${booking.patientName}`);
      else {
        notify(res.error, true);
        if (res.waMeUrl) window.open(res.waMeUrl, '_blank', 'noopener,noreferrer');
      }
      await loadDashboard();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleSaveDossierNotes = async () => {
    if (!dossierBooking) return;
    try {
      await updateAppointmentApi(dossierBooking.id, { adminNotes: dossierNotes });
      notify(`Saved clinical dossier notes for #${dossierBooking.id}`);
      setDossierBooking(null);
      await loadDashboard();
    } catch (err) {
      notify(err.message, true);
    }
  };

  if (checkingAuth) {
    return (
      <main className="admin-auth-screen">
        <div className="admin-login-card">
          <h2>Checking Admin Session...</h2>
        </div>
      </main>
    );
  }

  if (!authed) {
    return (
      <main className="admin-auth-screen">
        <div className="admin-login-card">
          <div className="admin-login-badge">Roy Hospital · Standalone MedGuard Admin</div>
          <h2>Operations &amp; Telemetry Login</h2>
          <p>
            Isolated Staff Console (No public website links). Synced live with Google Sheets, Google Calendar, WhatsApp Bot &amp; OpenLine Voice.
          </p>
          <form onSubmit={handleLogin}>
            <input
              type="text"
              className="ph-input"
              placeholder="Username (admin)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <input
              type="password"
              className="ph-input"
              placeholder="Password (roy123)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {loginError && (
              <div style={{ color: '#b90808', fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                {loginError}
              </div>
            )}
            <button type="submit" className="btn1" style={{ width: '100%' }}>
              Sign In to Standalone Admin
            </button>
          </form>
        </div>
      </main>
    );
  }

  const {
    bookings,
    prescriptions,
    calls,
    enquiries,
    smsLogs,
    whatsappLogs,
    logs,
    openlineConfig,
    googleConfig,
    elevenLabsConfig,
    smsConfig,
    openlineStatus,
    googleAuthStatus,
    sheetStatus,
    whatsappStatus,
    calendarEventsCount,
    analytics,
  } = overview;

  const todayIso = new Date().toISOString().slice(0, 10);
  const activeBookings = bookings.filter((b) => b.status !== 'Cancelled');
  const todayBookingsCount = activeBookings.filter((b) => b.date === todayIso).length;
  const maxTrend = Math.max(1, ...(analytics.trend || []).map((t) => t.count));

  const filteredBookings = bookings.filter((b) => {
    const matchesStatus = bookingStatusFilter === 'all' || b.status === bookingStatusFilter;
    const q = bookingSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (b.id || '').toLowerCase().includes(q) ||
      (b.patientName || '').toLowerCase().includes(q) ||
      (b.phone || '').toLowerCase().includes(q) ||
      (b.doctorName || '').toLowerCase().includes(q) ||
      (b.department || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const filteredLogs = logs.filter((l) => (logFilter === 'all' ? true : l.type === logFilter));

  const navItems = [
    { key: 'dashboard', icon: 'fa-chart-line', label: 'Operations & Bookings' },
    { key: 'calendar', icon: 'fa-calendar-days', label: `Calendar Schedule (${activeBookings.length})` },
    { key: 'livecalls', icon: 'fa-headset', label: `Live Calls & Interrupt (${calls.length})` },
    { key: 'smswhatsapp', icon: 'fa-comment-sms', label: `SMS & WhatsApp (${smsLogs.length})` },
    { key: 'sheets', icon: 'fa-table', label: 'Google Sheets Sync' },
    { key: 'voice', icon: 'fa-wave-square', label: 'ElevenLabs & OpenLine' },
    { key: 'doctors', icon: 'fa-user-doctor', label: `Doctors (${CONSULTANTS.length})` },
    { key: 'prescriptions', icon: 'fa-prescription-bottle-medical', label: `Prescriptions (${prescriptions.length})` },
    { key: 'enquiries', icon: 'fa-envelope-open-text', label: `Enquiries (${enquiries.length})` },
  ];

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-logo">RH</div>
          <div>
            <h2>Roy <span>MedGuard</span></h2>
            <small>Enterprise Command Center</small>
          </div>
        </div>

        <nav className="admin-nav">
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`admin-nav-btn ${activeTab === item.key ? 'active' : ''}`}
              onClick={() => setActiveTab(item.key)}
            >
              <i className={`fa-solid ${item.icon}`} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="admin-status-box">
          <div className="admin-status-label">Google Sheets Bridge</div>
          <div className="admin-status-val">
            <span className={`admin-dot ${sheetStatus?.configured ? 'green' : 'red'}`} />
            {sheetStatus?.configured ? sheetStatus.mode : 'Awaiting Sheet / URL'}
          </div>
        </div>

        <div className="admin-status-box">
          <div className="admin-status-label">WhatsApp Web (`whatsapp.js`)</div>
          <div className="admin-status-val">
            <span className={`admin-dot ${whatsappStatus?.ready ? 'green' : 'red'}`} />
            {whatsappStatus?.ready ? 'Paired & Ready' : whatsappStatus?.hasQr ? 'QR Ready to Scan' : 'Standby'}
          </div>
        </div>

        <div className="admin-status-box">
          <div className="admin-status-label">OpenLine Cellular Gateway</div>
          <div className="admin-status-val">
            <span className={`admin-dot ${openlineStatus?.online ? 'green' : 'red'}`} />
            {openlineStatus?.online
              ? openlineStatus.device?.name || 'SIM Hardware Online'
              : 'Gateway Disconnected'}
          </div>
        </div>

        <div className="admin-sidebar-actions">
          <button type="button" className="admin-link-btn" onClick={() => handleOpenRx(null)}>
            + Write Digital Rx
          </button>
          <button type="button" className="admin-link-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      <section className="admin-main">
        {toast && (
          <div className="admin-toast" style={toast.isError ? { background: '#b90808' } : undefined}>
            {toast.text}
          </div>
        )}

        <header className="admin-header">
          <div>
            <div className="admin-header-tag">Zero Mock Data · Google Sheets + Calendar + ElevenLabs + OpenLine</div>
            <h1>
              {activeTab === 'dashboard' && 'Hospital Operations Dashboard'}
              {activeTab === 'calendar' && 'OPD Calendar & Google Calendar'}
              {activeTab === 'livecalls' && 'Live Call Monitor, Interrupt & Manual Speak'}
              {activeTab === 'smswhatsapp' && 'OpenLine Reservation SMS & WhatsApp Bot'}
              {activeTab === 'sheets' && 'Google Sheets Two-Way Database Sync'}
              {activeTab === 'voice' && 'ElevenLabs Tamil/Human Voice & OpenLine Setup'}
              {activeTab === 'doctors' && 'Roy Hospital Consultants & Slot Matrix'}
              {activeTab === 'prescriptions' && 'Digital Prescriptions'}
              {activeTab === 'enquiries' && 'Patient & Billing Enquiries'}
            </h1>
            <p>
              Bookings: {bookings.length} · Calendar Events: {calendarEventsCount} · SMS: {smsLogs.length} · Prescriptions: {prescriptions.length}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn1" onClick={loadDashboard}>
              🔄 Refresh Data
            </button>
          </div>
        </header>

        {activeTab === 'dashboard' && (
          <div style={{ display: 'grid', gap: 24 }}>
            <div className="admin-stats-grid">
              <div className="admin-stat-card">
                <span>Active OPD Bookings</span>
                <strong>{activeBookings.length}</strong>
                <small>{todayBookingsCount} today · {bookings.length - activeBookings.length} cancelled</small>
              </div>
              <div className="admin-stat-card crimson">
                <span>OpenLine Calls &amp; SMS</span>
                <strong>{calls.length + smsLogs.length}</strong>
                <small>{calls.length} voice calls · {smsLogs.length} SMS dispatches</small>
              </div>
              <div className="admin-stat-card">
                <span>Google Sheets &amp; Calendar</span>
                <strong>{bookings.filter((b) => b.sheetSynced).length}</strong>
                <small>{sheetStatus?.configured ? 'Auto-sync active' : 'Configure in Sheets tab'}</small>
              </div>
              <div className="admin-stat-card amber">
                <span>Enquiries &amp; Digital Rx</span>
                <strong>{enquiries.length + prescriptions.length}</strong>
                <small>{enquiries.filter((e) => e.status !== 'Resolved').length} open enquiries · {prescriptions.length} Rx</small>
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-panel-head">
                <h3>📊 Live OPD Analytics</h3>
                <span className="admin-pill">Zero Seeded Records</span>
              </div>
              <div className="admin-analytics-grid">
                <div className="admin-chart-card">
                  <h4>7-Day Booking Trend</h4>
                  <div className="admin-bars-row">
                    {(analytics.trend || []).map((day) => (
                      <div key={day.date} className="admin-bar-col">
                        <span className="admin-bar-val">{day.count}</span>
                        <div className="admin-bar-track">
                          <div className="admin-bar-fill" style={{ height: `${Math.round((day.count / maxTrend) * 100)}%` }} />
                        </div>
                        <span className="admin-bar-lbl">{day.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="admin-chart-card">
                  <h4>By Department</h4>
                  {(!analytics.byDepartment || analytics.byDepartment.length === 0) ? (
                    <p style={{ fontSize: 13, color: '#64748b', marginTop: 14 }}>No bookings recorded yet.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                      {analytics.byDepartment.map((dept) => (
                        <div key={dept.name}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                            <strong>{dept.name}</strong>
                            <span>{dept.count}</span>
                          </div>
                          <div style={{ height: 8, background: '#edf3ff', borderRadius: 999 }}>
                            <div
                              style={{
                                width: `${Math.round((dept.count / Math.max(1, bookings.length)) * 100)}%`,
                                height: '100%',
                                background: '#003baa',
                                borderRadius: 999,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="admin-chart-card">
                  <h4>By Channel Source</h4>
                  {(!analytics.bySource || analytics.bySource.length === 0) ? (
                    <p style={{ fontSize: 13, color: '#64748b', marginTop: 14 }}>No channel data yet.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                      {analytics.bySource.map((src) => (
                        <div
                          key={src.name}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            borderRadius: 8,
                            background: '#f5f8ff',
                            fontSize: 13,
                          }}
                        >
                          <span>{src.name}</span>
                          <strong>{src.count}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="admin-panel">
              <div className="admin-panel-head">
                <h3>📅 Patient Bookings &amp; Clinical Dossiers</h3>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="ph-input"
                    style={{ marginBottom: 0, width: 220, padding: '6px 12px', fontSize: 13 }}
                    placeholder="Search token, patient, mobile..."
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                  />
                  <select
                    className="dir-select"
                    value={bookingStatusFilter}
                    onChange={(e) => setBookingStatusFilter(e.target.value)}
                  >
                    <option value="all">All Status</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="CheckedIn">Checked In</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              {filteredBookings.length === 0 ? (
                <p style={{ fontSize: 14, color: '#64748b' }}>
                  No matching appointments yet. Patient bookings submitted on the public site appear here and sync automatically to Google Sheets.
                </p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Token / Source</th>
                        <th>Patient Details</th>
                        <th>Consultant &amp; Slot</th>
                        <th>Status / Sync</th>
                        <th>Quick Operations</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => (
                        <tr key={b.id}>
                          <td>
                            <strong>#{b.id}</strong>
                            <div style={{ fontSize: 11.5, color: '#64748b' }}>
                              {b.source} · {b.consultType}
                            </div>
                          </td>
                          <td>
                            <strong>{b.patientName}</strong>{' '}
                            {b.age ? <span style={{ fontSize: 11.5, color: '#64748b' }}>({b.age}y {b.gender})</span> : null}
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              {b.phone} {b.email ? `· ${b.email}` : ''}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#475569' }}>{b.reason}</div>
                          </td>
                          <td>
                            <strong>{b.doctorName}</strong>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              {b.department} · Fee: ₹{b.fee || 800}
                            </div>
                            <div style={{ fontSize: 12.5, fontWeight: 600, color: '#193d81' }}>
                              {b.date} · {b.slot}
                            </div>
                          </td>
                          <td>
                            <span className={`admin-status-badge ${b.status === 'Cancelled' ? 'cancelled' : 'confirmed'}`}>
                              {b.status}
                            </span>
                            <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                              {b.sheetSynced ? '✓ Google Sheet' : 'Local DB'}
                              {b.calendarEventId ? ' · ✓ GCal' : ''}
                            </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="admin-mini-btn info"
                                onClick={() => {
                                  setDossierBooking(b);
                                  setDossierNotes(b.adminNotes || '');
                                }}
                              >
                                Dossier
                              </button>
                              <button
                                type="button"
                                className="admin-mini-btn call"
                                onClick={() =>
                                  handlePlaceCall({
                                    patientName: b.patientName,
                                    phone: b.phone,
                                    reason: `Confirming ${b.doctorName} on ${b.date} at ${b.slot}`,
                                  })
                                }
                              >
                                Call
                              </button>
                              <button type="button" className="admin-mini-btn sms" onClick={() => handleSendBookingSms(b)}>
                                SMS
                              </button>
                              <button type="button" className="admin-mini-btn wa" onClick={() => handleSendBookingWhatsApp(b)}>
                                WA
                              </button>
                              <button type="button" className="admin-mini-btn rx" onClick={() => handleOpenRx(b)}>
                                Rx
                              </button>
                              {b.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  className="admin-mini-btn cancel"
                                  onClick={async () => {
                                    await cancelAppointmentApi(b.id);
                                    notify(`Cancelled appointment #${b.id}`);
                                    await loadDashboard();
                                  }}
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-panel">
              <div className="admin-panel-head">
                <h3>📝 System Activity Audit Log</h3>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {['all', 'booking', 'calls', 'sms', 'whatsapp', 'sheets', 'rx', 'enquiry'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`dir-tab-btn ${logFilter === f ? 'active' : ''}`}
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => setLogFilter(f)}
                    >
                      {f.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              {filteredLogs.length === 0 ? (
                <p style={{ fontSize: 14, color: '#64748b' }}>No live audit entries for this filter yet.</p>
              ) : (
                <div className="admin-logs-list">
                  {filteredLogs.slice(0, 20).map((log) => (
                    <div key={log.id} className="admin-log-item">
                      <span className="admin-pill">{log.source}</span>
                      <div style={{ flex: 1 }}>
                        <strong>{log.title}</strong> — {log.message}
                      </div>
                      <small>{new Date(log.timestamp).toLocaleTimeString('en-IN')}</small>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'calendar' && (
          <AdminCalendarTab
            bookings={bookings}
            notify={notify}
            onReload={loadDashboard}
            onOpenRx={handleOpenRx}
            onPlaceCall={handlePlaceCall}
            onSendSms={handleSendBookingSms}
            onSendWhatsApp={handleSendBookingWhatsApp}
          />
        )}

        {activeTab === 'livecalls' && (
          <LiveCallStudioTab callLogs={calls} notify={notify} onPlaceCall={handlePlaceCall} />
        )}

        {activeTab === 'smswhatsapp' && (
          <SmsWhatsAppTab
            bookings={bookings}
            smsLogs={smsLogs}
            whatsappLogs={whatsappLogs}
            whatsappStatus={whatsappStatus}
            smsConfig={smsConfig}
            notify={notify}
            onReload={loadDashboard}
          />
        )}

        {activeTab === 'sheets' && (
          <GoogleSheetsTab
            googleConfig={googleConfig}
            googleAuthStatus={googleAuthStatus}
            sheetStatus={sheetStatus}
            bookings={bookings}
            notify={notify}
            onReload={loadDashboard}
          />
        )}

        {activeTab === 'voice' && (
          <VoiceSettingsTab
            openlineConfig={openlineConfig}
            openlineStatus={openlineStatus}
            elevenLabsConfig={elevenLabsConfig}
            notify={notify}
            onReload={loadDashboard}
          />
        )}

        {activeTab === 'doctors' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <h3>🩺 Active Roy Hospital Consultants ({CONSULTANTS.length})</h3>
            </div>
            <div className="dir-list">
              {CONSULTANTS.map((doc) => {
                const bookedCount = activeBookings.filter((b) => b.doctorId === doc.id).length;
                return (
                  <div key={doc.id} className="dir-doctor-row">
                    <div className="dir-doctor-left">
                      <img src={doc.image} alt={doc.name} className="dir-doctor-avatar" />
                      <div>
                        <h4>{doc.name}</h4>
                        <div className="dir-doctor-spec">{doc.department} · {doc.location}</div>
                        <div className="dir-doctor-qual">{doc.schedule} · Fee: {doc.fee} · Active OPD Slots: {bookedCount}</div>
                      </div>
                    </div>
                    <span className="admin-pill">Slots: {(doc.slots || []).join(', ')}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'prescriptions' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <h3>💊 Digital Prescriptions ({prescriptions.length})</h3>
              <button type="button" className="btn2" onClick={() => handleOpenRx(null)}>
                + Write New Prescription
              </button>
            </div>
            {prescriptions.length === 0 ? (
              <p style={{ fontSize: 14, color: '#64748b' }}>
                No prescriptions published yet. Click &quot;+ Write New Prescription&quot; to issue one.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 16, marginTop: 14 }}>
                {prescriptions.map((rx) => (
                  <div key={rx.id} className="admin-chart-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
                      <div>
                        <strong style={{ fontSize: 17, color: '#193d81' }}>{rx.patientName}</strong>
                        <div style={{ fontSize: 12.5, color: '#64748b' }}>
                          {rx.doctorName} · {rx.date} · Ref #{rx.id}
                        </div>
                      </div>
                      <span className="admin-status-badge confirmed">{rx.diagnosis}</span>
                    </div>
                    <div style={{ display: 'grid', gap: 6, background: '#f8faff', padding: 12, borderRadius: 8, fontSize: 13 }}>
                      {(rx.medicines || []).map((m, idx) => (
                        <div key={idx}>
                          <strong>{m.name}</strong> — {m.dosage} · {m.duration} ({m.instructions})
                        </div>
                      ))}
                    </div>
                    {rx.notes && (
                      <p style={{ margin: '10px 0 0', fontSize: 13, color: '#474747' }}>
                        <strong>Notes:</strong> {rx.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'enquiries' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <h3>✉️ Patient &amp; Billing Enquiries ({enquiries.length})</h3>
            </div>
            {enquiries.length === 0 ? (
              <p style={{ fontSize: 14, color: '#64748b' }}>No patient enquiries submitted yet.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Type / Status</th>
                      <th>Name &amp; Contact</th>
                      <th>Subject / Message</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enquiries.map((enq) => (
                      <tr key={enq.id}>
                        <td>
                          <span className="admin-pill">{enq.type}</span>
                          <div style={{ marginTop: 4 }}>
                            <span className={`admin-status-badge ${enq.status === 'Resolved' ? 'confirmed' : 'cancelled'}`}>
                              {enq.status || 'Open'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <strong>{enq.name}</strong>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {enq.phone} {enq.email ? `· ${enq.email}` : ''}
                          </div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>{new Date(enq.createdAt).toLocaleString('en-IN')}</div>
                        </td>
                        <td>
                          <strong>{enq.subject}</strong>
                          <div style={{ fontSize: 12.5, color: '#474747' }}>{enq.message}</div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="admin-mini-btn call"
                              onClick={() => handlePlaceCall({ patientName: enq.name, phone: enq.phone, reason: enq.subject })}
                            >
                              Call
                            </button>
                            <button
                              type="button"
                              className="admin-mini-btn rx"
                              onClick={async () => {
                                await updateEnquiryApi(enq.id, { status: enq.status === 'Resolved' ? 'Open' : 'Resolved' });
                                await loadDashboard();
                              }}
                            >
                              {enq.status === 'Resolved' ? 'Reopen' : 'Resolve'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Expandable Patient Clinical Dossier Modal */}
      {dossierBooking && (
        <div className="ph-modal-backdrop" onClick={() => setDossierBooking(null)}>
          <div className="ph-modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <div className="ph-modal-header">
              <h3>Patient Dossier · #{dossierBooking.id}</h3>
              <button type="button" className="ph-modal-close" onClick={() => setDossierBooking(null)}>✕</button>
            </div>
            <div style={{ display: 'grid', gap: 10, fontSize: 13.5 }}>
              <div className="admin-chart-card">
                <strong>{dossierBooking.patientName}</strong> ({dossierBooking.age || 'Age N/A'} · {dossierBooking.gender || 'N/A'})<br />
                <span>Mobile: <strong>{dossierBooking.phone}</strong> · Email: {dossierBooking.email || '—'}</span><br />
                <span>Doctor: <strong>{dossierBooking.doctorName}</strong> ({dossierBooking.department})</span><br />
                <span>Schedule: <strong>{dossierBooking.date} at {dossierBooking.slot}</strong> · {dossierBooking.consultType}</span><br />
                <span>Sync: {dossierBooking.sheetSynced ? '✓ Google Sheet' : 'Local Only'} · {dossierBooking.calendarEventId ? `Calendar ID ${dossierBooking.calendarEventId}` : 'No GCal event ID'}</span>
              </div>
              <label className="slot-field-label" style={{ marginBottom: 0 }}>Staff / Coordinator Internal Notes</label>
              <textarea
                className="ph-textarea"
                style={{ height: 84, marginBottom: 0 }}
                value={dossierNotes}
                onChange={(e) => setDossierNotes(e.target.value)}
                placeholder="Arrival confirmation, diagnostic prep, follow-up notes..."
              />
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn2" onClick={handleSaveDossierNotes}>Save Dossier Notes</button>
                <button type="button" className="admin-mini-btn sms" onClick={() => handleSendBookingSms(dossierBooking)}>Send Reservation SMS</button>
                <button type="button" className="admin-mini-btn wa" onClick={() => handleSendBookingWhatsApp(dossierBooking)}>Send WhatsApp</button>
                <a href={`/api/appointments/${encodeURIComponent(dossierBooking.id)}/ics`} className="admin-mini-btn info" style={{ textDecoration: 'none' }}>Download .ics</a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Write Prescription Modal */}
      {rxTarget && (
        <div className="ph-modal-backdrop" onClick={() => setRxTarget(null)}>
          <div className="ph-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ph-modal-header">
              <h3>Write Digital Prescription</h3>
              <button type="button" className="ph-modal-close" onClick={() => setRxTarget(null)}>✕</button>
            </div>
            <form onSubmit={handleRxSubmit}>
              <input
                type="text"
                className="ph-input"
                placeholder="Patient Name"
                value={rxForm.patientName}
                onChange={(e) => setRxForm({ ...rxForm, patientName: e.target.value })}
                required
              />
              <input
                type="email"
                className="ph-input"
                placeholder="Patient Email (optional — auto-emails if Gmail OAuth connected)"
                value={rxForm.patientEmail}
                onChange={(e) => setRxForm({ ...rxForm, patientEmail: e.target.value })}
              />
              <input
                type="text"
                className="ph-input"
                placeholder="Diagnosis (e.g. Viral Fever)"
                value={rxForm.diagnosis}
                onChange={(e) => setRxForm({ ...rxForm, diagnosis: e.target.value })}
                required
              />
              <label className="slot-field-label">
                Medicines (one per line: Name | Dosage | Duration | Instructions)
              </label>
              <textarea
                className="ph-textarea"
                placeholder="Paracetamol 500mg | 1 tab | 5 days | After meals"
                value={rxForm.medicinesText}
                onChange={(e) => setRxForm({ ...rxForm, medicinesText: e.target.value })}
                required
              />
              <textarea
                className="ph-textarea"
                style={{ height: 74 }}
                placeholder="Doctor's Clinical Notes"
                value={rxForm.notes}
                onChange={(e) => setRxForm({ ...rxForm, notes: e.target.value })}
              />
              <button type="submit" className="btn2" style={{ width: '100%' }}>
                Publish &amp; Sync Prescription
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

export default AdminPage;
