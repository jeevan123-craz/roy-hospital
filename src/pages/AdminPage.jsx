import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { computeMedguardAnalytics } from '../data/medguardStore';

export default function AdminPage({
  medguardState,
  gatewayStatus,
  onProbeGateway,
  onUpdateGatewayConfig,
  onPlaceOpenLineCall,
  onCancelAppointment,
  onSavePrescription,
  onOpenBookingDirectory,
}) {
  const [authed, setAuthed] = useState(
    () => sessionStorage.getItem('roy_admin_authed') === 'true'
  );
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [activeTab, setActiveTab] = useState('dashboard');
  const [logFilter, setLogFilter] = useState('all');
  const [rxTarget, setRxTarget] = useState(null);
  const [rxForm, setRxForm] = useState({
    patientName: '',
    patientEmail: '',
    doctorName: 'Dr. SWAPAN KUMAR PAUL',
    diagnosis: '',
    medicinesText: 'Paracetamol 500mg | 1 tab | 5 days | After meals\nVitamin C | 1 tab | 7 days | Morning',
    notes: 'Drink plenty of fluids and follow up after 5 days.',
  });

  const [dialName, setDialName] = useState('');
  const [dialPhone, setDialPhone] = useState('');
  const [dialReason, setDialReason] = useState('OPD Follow-up & Consultation Confirmation');
  const [toastMsg, setToastMsg] = useState('');
  const [showGatewayIframe, setShowGatewayIframe] = useState(false);

  const notify = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3600);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (
      username.trim().toLowerCase() === 'admin' &&
      (password === 'roy123' || password === 'medguard123')
    ) {
      sessionStorage.setItem('roy_admin_authed', 'true');
      setAuthed(true);
      setLoginError('');
    } else {
      setLoginError('Invalid credentials. Use admin / roy123 (or medguard123), or click Demo Sign-In.');
    }
  };

  const handleDemoLogin = () => {
    sessionStorage.setItem('roy_admin_authed', 'true');
    setAuthed(true);
    setLoginError('');
  };

  const handleLogout = () => {
    sessionStorage.removeItem('roy_admin_authed');
    setAuthed(false);
  };

  const playTranscriptAudio = (call) => {
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(call.transcript || `Call placed to ${call.patientName}`);
        window.speechSynthesis.speak(u);
      }
      notify(`Playing AI voice summary for ${call.patientName}`);
    } catch (_) {
      notify(call.transcript);
    }
  };

  const handleOpenRx = (apt = null) => {
    setRxTarget(apt || { id: 'manual' });
    setRxForm({
      patientName: apt?.patientName || '',
      patientEmail: apt?.email || '',
      doctorName: apt?.doctorName || 'Dr. SWAPAN KUMAR PAUL',
      diagnosis: '',
      medicinesText: 'Paracetamol 500mg | 1 tab | 5 days | After meals\nVitamin C | 1 tab | 7 days | Morning',
      notes: 'Drink plenty of water and review after 5 days.',
    });
  };

  const handleRxSubmit = (e) => {
    e.preventDefault();
    const medicines = rxForm.medicinesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, dosage, duration, instructions] = line.split('|').map((s) => (s || '').trim());
        return {
          name: name || 'Medication',
          dosage: dosage || '1 tab',
          duration: duration || '5 days',
          instructions: instructions || 'As directed',
        };
      });

    onSavePrescription?.({
      patientName: rxForm.patientName.trim(),
      patientEmail: rxForm.patientEmail.trim(),
      doctorName: rxForm.doctorName,
      diagnosis: rxForm.diagnosis.trim(),
      medicines,
      notes: rxForm.notes.trim(),
    });

    setRxTarget(null);
    notify(`Prescription published for ${rxForm.patientName}`);
  };

  const handleDialSubmit = async (e) => {
    e.preventDefault();
    if (!dialName.trim() || !dialPhone.trim()) return;
    const res = await onPlaceOpenLineCall?.({
      patientName: dialName.trim(),
      phone: dialPhone.trim(),
      reason: dialReason,
    });
    notify(`OpenLine call initiated to ${dialName.trim()} (${res?.callId || 'Logged'})`);
    setDialName('');
    setDialPhone('');
  };

  if (!authed) {
    return (
      <main className="admin-login-screen">
        <div className="admin-login-card">
          <div className="admin-login-badge">Roy Hospital · MedGuard AI</div>
          <h1>Admin &amp; OpenLine Portal</h1>
          <p>
            Manage OPD appointments, clinic analytics, digital prescriptions, and the OpenLine SIM
            Voice Gateway.
          </p>

          <form onSubmit={handleLogin} style={{ display: 'grid', gap: 12 }}>
            <div>
              <label className="slot-field-label">Username</label>
              <input
                type="text"
                className="ph-input"
                style={{ marginBottom: 0 }}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="slot-field-label">Password</label>
              <input
                type="password"
                className="ph-input"
                style={{ marginBottom: 0 }}
                placeholder="Enter roy123 or medguard123"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {loginError && (
              <div style={{ fontSize: 12.5, color: '#b90808', fontWeight: 600 }}>{loginError}</div>
            )}
            <button type="submit" className="btn1" style={{ width: '100%' }}>
              Sign In to Admin Dashboard
            </button>
          </form>

          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <button type="button" className="btn2" style={{ width: '100%' }} onClick={handleDemoLogin}>
              1-Click Demo Admin Sign-In
            </button>
          </div>
          <div style={{ textAlign: 'center', marginTop: 14 }}>
            <Link to="/" style={{ fontSize: 13, fontWeight: 600, color: '#193d81' }}>
              ← Back to Roy Hospital Website
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const analytics = computeMedguardAnalytics(medguardState.bookings);
  const maxTrend = Math.max(1, ...analytics.trend.map((t) => t.count));
  const filteredLogs =
    logFilter === 'all'
      ? medguardState.logs
      : medguardState.logs.filter((l) => l.type === logFilter);

  return (
    <main className="admin-shell">
      {toastMsg && <div className="admin-toast">{toastMsg}</div>}

      {/* Sidebar */}
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-icon">
            <i className="fa-solid fa-heart-pulse" />
          </div>
          <div>
            <h2>
              Roy <span>MedGuard</span>
            </h2>
            <small>Admin &amp; OpenLine v2.5</small>
          </div>
        </div>

        <nav className="admin-nav">
          <Link to="/" className="admin-nav-item">
            <i className="fa-solid fa-hospital" /> Hospital Website
          </Link>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <i className="fa-solid fa-chart-line" /> Dashboard
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'openline' ? 'active' : ''}`}
            onClick={() => setActiveTab('openline')}
          >
            <i className="fa-solid fa-tower-cell" /> OpenLine SIM Gateway
          </button>
          <button
            type="button"
            className={`admin-nav-item ${activeTab === 'prescriptions' ? 'active' : ''}`}
            onClick={() => setActiveTab('prescriptions')}
          >
            <i className="fa-solid fa-file-prescription" /> Prescriptions ({medguardState.prescriptions.length})
          </button>
        </nav>

        <button
          type="button"
          className="admin-call-cta"
          onClick={() => setActiveTab('openline')}
        >
          <i className="fa-solid fa-phone-volume" /> Call Patient via OpenLine
        </button>

        <div className="admin-status-stack">
          <div className="admin-status-box">
            <div className="admin-status-title">System Online</div>
            <div className="admin-status-sub">
              <span className="admin-dot green" /> Real-time MedGuard Sync
            </div>
          </div>

          <div
            className="admin-status-box"
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveTab('openline')}
          >
            <div className="admin-status-title">OpenLine SIM Gateway</div>
            <div className="admin-status-sub">
              <span className={`admin-dot ${gatewayStatus.online ? 'green' : 'amber'}`} />
              {gatewayStatus.online ? 'Hardware SIM Online' : 'Virtual Bridge Ready'}
            </div>
            <div className="admin-status-meta">Nothing Phone (2a) · JIO 4G</div>
          </div>

          <button type="button" className="admin-logout-btn" onClick={handleLogout}>
            <i className="fa-solid fa-right-from-bracket" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <section className="admin-main">
        {activeTab === 'dashboard' && (
          <>
            <header className="admin-header">
              <div>
                <div className="admin-header-tag">Live Intelligence &amp; MedGuard Operations</div>
                <h1>Appointments &amp; System Dashboard</h1>
                <p>
                  Synced with Roy Hospital OPD Directory, AI Receptionist &amp; OpenLine SIM Voice
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn2" onClick={onOpenBookingDirectory}>
                  + New Appointment
                </button>
                <button type="button" className="btn1" onClick={() => handleOpenRx(null)}>
                  + Write Prescription
                </button>
              </div>
            </header>

            {/* Stat Cards */}
            <div className="admin-stats-grid">
              <div className="admin-stat-card indigo">
                <span>Total Bookings</span>
                <strong>{analytics.totalBookings}</strong>
                <small>Active hospital appointments</small>
              </div>
              <div className="admin-stat-card emerald">
                <span>Today&apos;s Bookings</span>
                <strong>{analytics.todayBookings}</strong>
                <small>Scheduled for today</small>
              </div>
              <div className="admin-stat-card amber">
                <span>Upcoming</span>
                <strong>{analytics.upcomingBookings}</strong>
                <small>Future consultations</small>
              </div>
              <div className="admin-stat-card crimson">
                <span>OpenLine Voice Calls</span>
                <strong>{medguardState.calls.length}</strong>
                <small>Interactive AI SIM calls</small>
              </div>
            </div>

            {/* Analytics & Trends */}
            <div className="admin-panel" style={{ marginTop: 24 }}>
              <div className="admin-panel-head">
                <h3>📈 Clinic Analytics &amp; Trends</h3>
                <span className="admin-pill">{analytics.totalBookings} Active Records</span>
              </div>
              <div className="admin-analytics-grid">
                <div className="admin-chart-card">
                  <h4>Bookings — Last 7 Days</h4>
                  <div className="admin-bars-row">
                    {analytics.trend.map((t) => (
                      <div key={t.label} className="admin-bar-col">
                        <span className="admin-bar-val">{t.count}</span>
                        <div className="admin-bar-track">
                          <div
                            className="admin-bar-fill"
                            style={{ height: `${Math.max(12, (t.count / maxTrend) * 100)}%` }}
                          />
                        </div>
                        <span className="admin-bar-lbl">{t.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="admin-chart-card">
                  <h4>Bookings by Specialist</h4>
                  <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
                    {analytics.byDoctor.map((d) => (
                      <div key={d.name}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>{d.name}</span>
                          <strong style={{ color: '#193d81' }}>{d.count}</strong>
                        </div>
                        <div style={{ height: 7, background: '#edf2fb', borderRadius: 999 }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${Math.min(100, (d.count / Math.max(1, analytics.totalBookings)) * 100)}%`,
                              background: 'linear-gradient(90deg, #193d81, #003baa)',
                              borderRadius: 999,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="admin-chart-card">
                  <h4>Channel Split</h4>
                  <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                    {Object.entries(analytics.bySource).map(([channel, count]) => (
                      <div
                        key={channel}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          background: '#f8faff',
                          borderRadius: 8,
                          fontSize: 13,
                        }}
                      >
                        <span style={{ fontWeight: 600 }}>{channel}</span>
                        <span className="admin-pill">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Scheduled Appointments Table */}
            <div className="admin-panel" style={{ marginTop: 24 }}>
              <div className="admin-panel-head">
                <h3>📋 Scheduled Appointments</h3>
                <span className="admin-pill">{medguardState.bookings.length} Total</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Doctor &amp; Channel</th>
                      <th>Date &amp; Slot</th>
                      <th>Reason / Symptoms</th>
                      <th>Status &amp; Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {medguardState.bookings.map((apt) => (
                      <tr key={apt.id}>
                        <td>
                          <strong>{apt.patientName}</strong>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {apt.phone} · #{apt.id}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, color: '#193d81' }}>{apt.doctorName}</div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>
                            {apt.consultType} · {apt.source}
                          </div>
                        </td>
                        <td>
                          <div>{apt.date}</div>
                          <div style={{ fontSize: 12, color: '#64748b' }}>{apt.slot}</div>
                        </td>
                        <td>{apt.reason}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span
                              className={`admin-status-badge ${
                                apt.status === 'Cancelled' ? 'cancelled' : 'confirmed'
                              }`}
                            >
                              {apt.status}
                            </span>
                            <button
                              type="button"
                              className="admin-mini-btn call"
                              onClick={async () => {
                                const res = await onPlaceOpenLineCall?.({
                                  patientName: apt.patientName,
                                  phone: apt.phone,
                                  reason: `Confirm ${apt.doctorName} on ${apt.date} at ${apt.slot}`,
                                });
                                notify(`OpenLine calling ${apt.patientName} (${res?.callId})`);
                              }}
                            >
                              📞 Call
                            </button>
                            <button
                              type="button"
                              className="admin-mini-btn rx"
                              onClick={() => handleOpenRx(apt)}
                            >
                              Write Rx
                            </button>
                            {apt.status !== 'Cancelled' && (
                              <button
                                type="button"
                                className="admin-mini-btn cancel"
                                onClick={() => {
                                  onCancelAppointment?.(apt.id);
                                  notify(`Cancelled booking #${apt.id}`);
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
            </div>

            {/* SIM Voice Recordings */}
            <div className="admin-panel" style={{ marginTop: 24 }}>
              <div className="admin-panel-head">
                <h3>🎙️ OpenLine SIM Voice Recordings &amp; AI Phone Calls</h3>
                <span className="admin-pill">{medguardState.calls.length} Calls</span>
              </div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Phone</th>
                      <th>Call Type</th>
                      <th>Status</th>
                      <th>Voice Playback</th>
                    </tr>
                  </thead>
                  <tbody>
                    {medguardState.calls.map((c) => (
                      <tr key={c.id}>
                        <td><strong>{c.patientName}</strong></td>
                        <td>{c.phone}</td>
                        <td>
                          <div>{c.callType}</div>
                          <small style={{ color: '#64748b' }}>{c.provider}</small>
                        </td>
                        <td>
                          <span className="admin-status-badge confirmed">{c.status}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="admin-mini-btn rx"
                            onClick={() => playTranscriptAudio(c)}
                          >
                            ▶ Play AI Audio
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Activity Stream */}
            <div className="admin-panel" style={{ marginTop: 24 }}>
              <div className="admin-panel-head">
                <h3>📡 Live Activity Stream</h3>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { key: 'all', label: 'All Activity' },
                    { key: 'calls', label: '🎙️ SIM Calls' },
                    { key: 'user', label: '👤 Patients' },
                    { key: 'ai', label: '🤖 AI Receptionist' },
                    { key: 'rx', label: '💊 Prescriptions' },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      className={`dept-filter-pill ${logFilter === f.key ? 'active' : ''}`}
                      style={{ padding: '5px 12px', fontSize: 12 }}
                      onClick={() => setLogFilter(f.key)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="admin-logs-list">
                {filteredLogs.map((l) => (
                  <div key={l.id} className="admin-log-item">
                    <span className="admin-pill">{l.source}</span>
                    <div style={{ flex: 1 }}>
                      <strong>{l.title}:</strong> {l.message}
                    </div>
                    <span style={{ fontSize: 11.5, color: '#64748b' }}>
                      {new Date(l.timestamp).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'openline' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <div>
                <div className="admin-header-tag">Hardware SIM Telephony Bridge</div>
                <h2 style={{ fontSize: 30, color: '#193d81', margin: '4px 0' }}>
                  OpenLine / JK AutoLink Cellular Gateway
                </h2>
                <p style={{ margin: 0, fontSize: 13.5, color: '#64748b' }}>
                  Direct physical SIM calling via Nothing Phone (2a) · Gemini Live AI Voice · 16 kHz Full-Duplex PCM
                </p>
              </div>
              <button
                type="button"
                className="btn1"
                onClick={async () => {
                  const status = await onProbeGateway?.();
                  notify(
                    status?.online
                      ? 'Hardware SIM Gateway Connected (Port 8989)!'
                      : 'Local Port 8989 offline — Interactive Virtual SIM Mode active.'
                  );
                }}
              >
                🔄 Probe Gateway
              </button>
            </div>

            <div className="openline-chips-row" style={{ marginTop: 14 }}>
              <span className="openline-chip active">
                <span className="openline-dot-green" /> {gatewayStatus.device?.name || 'Nothing Phone (2a)'}
              </span>
              <span className="openline-chip">📶 {gatewayStatus.device?.carrier || 'JIO 4G'}</span>
              <span className="openline-chip">🔋 {gatewayStatus.device?.battery || 98}%</span>
              <span className="openline-chip">🎙️ 16 kHz PCM · Live AI</span>
              <span className="openline-chip">⚡ Port 8989</span>
            </div>

            <div className="admin-analytics-grid" style={{ marginTop: 20, gridTemplateColumns: '1fr 1fr' }}>
              <form onSubmit={handleDialSubmit} className="admin-chart-card">
                <h4 style={{ marginBottom: 12 }}>📞 Place Outbound OpenLine AI Call</h4>
                <input
                  type="text"
                  className="ph-input"
                  placeholder="Patient Name"
                  value={dialName}
                  onChange={(e) => setDialName(e.target.value)}
                  required
                />
                <input
                  type="tel"
                  className="ph-input"
                  placeholder="10-digit Mobile Number"
                  maxLength={10}
                  value={dialPhone}
                  onChange={(e) => setDialPhone(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="ph-input"
                  placeholder="Call Script / Reason"
                  value={dialReason}
                  onChange={(e) => setDialReason(e.target.value)}
                />
                <button type="submit" className="btn2" style={{ width: '100%' }}>
                  Dial Patient via OpenLine SIM
                </button>
              </form>

              <div className="admin-chart-card">
                <h4 style={{ marginBottom: 12 }}>⚙️ Gateway Connection Settings</h4>
                <label className="slot-field-label">OpenLine Server URL</label>
                <input
                  type="text"
                  className="ph-input"
                  value={medguardState.openlineUrl}
                  onChange={(e) =>
                    onUpdateGatewayConfig?.({
                      openlineUrl: e.target.value,
                      openlineApiKey: medguardState.openlineApiKey,
                    })
                  }
                />
                <label className="slot-field-label">Gateway Bearer Key</label>
                <input
                  type="password"
                  className="ph-input"
                  value={medguardState.openlineApiKey}
                  onChange={(e) =>
                    onUpdateGatewayConfig?.({
                      openlineUrl: medguardState.openlineUrl,
                      openlineApiKey: e.target.value,
                    })
                  }
                />
                <button
                  type="button"
                  className="btn1"
                  style={{ width: '100%' }}
                  onClick={() => setShowGatewayIframe((v) => !v)}
                >
                  {showGatewayIframe ? 'Hide Live Console Iframe' : 'Show Live Console Iframe (localhost:8989)'}
                </button>
              </div>
            </div>

            {showGatewayIframe && (
              <div style={{ marginTop: 20, borderRadius: 12, overflow: 'hidden', border: '1px solid #d5e0f5' }}>
                <iframe
                  title="OpenLine Web Control Console"
                  src={medguardState.openlineUrl}
                  style={{ width: '100%', height: 520, border: 'none', display: 'block' }}
                />
              </div>
            )}
          </div>
        )}

        {activeTab === 'prescriptions' && (
          <div className="admin-panel">
            <div className="admin-panel-head">
              <h3>💊 Digital Prescriptions ({medguardState.prescriptions.length})</h3>
              <button type="button" className="btn2" onClick={() => handleOpenRx(null)}>
                + Write New Prescription
              </button>
            </div>
            <div style={{ display: 'grid', gap: 16, marginTop: 14 }}>
              {medguardState.prescriptions.map((rx) => (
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
                    {rx.medicines.map((m, idx) => (
                      <div key={idx}>
                        <strong>{m.name}</strong> — {m.dosage} · {m.duration} ({m.instructions})
                      </div>
                    ))}
                  </div>
                  <p style={{ margin: '10px 0 0', fontSize: 13, color: '#474747' }}>
                    <strong>Doctor Notes:</strong> {rx.notes}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Write Prescription Modal */}
      {rxTarget && (
        <div className="ph-modal-backdrop" onClick={() => setRxTarget(null)}>
          <div className="ph-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="ph-modal-header">
              <h3>Write Digital Prescription</h3>
              <button type="button" className="ph-modal-close" onClick={() => setRxTarget(null)}>
                ✕
              </button>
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
                placeholder="Patient Email (optional)"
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
                Medicines (Name | Dosage | Duration | Instructions)
              </label>
              <textarea
                className="ph-textarea"
                value={rxForm.medicinesText}
                onChange={(e) => setRxForm({ ...rxForm, medicinesText: e.target.value })}
                required
              />
              <textarea
                className="ph-textarea"
                style={{ height: 74 }}
                placeholder="Doctor's Notes"
                value={rxForm.notes}
                onChange={(e) => setRxForm({ ...rxForm, notes: e.target.value })}
                required
              />
              <button type="submit" className="btn2" style={{ width: '100%' }}>
                Publish Prescription
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
