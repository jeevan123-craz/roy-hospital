import React, { useState } from 'react';
import {
  createHospitalSheetApi,
  saveGoogleCredentialsApi,
  syncSheetsPullApi,
  syncSheetsPushApi,
} from '../../data/medguardStore';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(data.tab || 'Appointments') || ss.insertSheet(data.tab || 'Appointments');
  if (data.action === 'sync_all') {
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  }
  if (data.row && data.row.length) sheet.appendRow(data.row);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Appointments');
  var rows = sheet ? sheet.getDataRange().getValues() : [];
  var bookings = rows.slice(1).map(function(r){ return { id:r[0], createdAt:r[1], patientName:r[2], phone:r[3], email:r[4], doctorId:r[5], doctorName:r[6], department:r[7], date:r[8], slot:r[9], status:r[10], consultType:r[11], reason:r[12], source:r[13], calendarEventId:r[14], fee:r[15] }; });
  return ContentService.createTextOutput(JSON.stringify({ bookings: bookings })).setMimeType(ContentService.MimeType.JSON);
}`;

export function GoogleSheetsTab({ googleConfig, googleAuthStatus, sheetStatus, bookings, notify, onReload }) {
  const [spreadsheetId, setSpreadsheetId] = useState(googleConfig?.spreadsheetId || '');
  const [webAppUrl, setWebAppUrl] = useState(googleConfig?.webAppUrl || '');
  const [calendarId, setCalendarId] = useState(googleConfig?.calendarId || 'primary');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [rawJson, setRawJson] = useState('');
  const [syncing, setSyncing] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await saveGoogleCredentialsApi({
        spreadsheetId,
        webAppUrl,
        calendarId,
        clientId,
        clientSecret,
        rawJson,
      });
      notify('Google Sheets & OAuth configuration saved!');
      setClientSecret('');
      setRawJson('');
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleCreateSheet = async () => {
    setSyncing(true);
    try {
      const res = await createHospitalSheetApi('Roy Hospital & MedGuard Operations');
      setSpreadsheetId(res.spreadsheetId);
      notify(`Created Google Spreadsheet ${res.spreadsheetId}!`);
      onReload();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSyncing(false);
    }
  };

  const handlePush = async () => {
    setSyncing(true);
    try {
      const res = await syncSheetsPushApi();
      notify(`Pushed ${res.counts?.bookings ?? 0} bookings to Google Sheets (${res.mode})`);
      onReload();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSyncing(false);
    }
  };

  const handlePull = async () => {
    setSyncing(true);
    try {
      const res = await syncSheetsPullApi();
      notify(`Synced ${(res.pulled?.bookings || []).length} rows from Google Sheets into Admin!`);
      onReload();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <div className="admin-panel">
        <div className="admin-panel-head">
          <div>
            <h3>📊 Google Sheets Bridge (Website ↔ Admin Database Sync)</h3>
            <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
              Connect your Google Sheet via OAuth2 (Calendar + Sheets + Gmail) OR via a simple Google Apps Script WebApp URL.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href="/api/google/auth/start" target="_blank" rel="noreferrer" className="btn2">
              {googleAuthStatus?.healthy ? 'Re-authenticate Google OAuth' : 'Connect Google Account'}
            </a>
            <button type="button" className="btn1" disabled={syncing} onClick={handleCreateSheet}>
              + Auto-Create Google Sheet
            </button>
          </div>
        </div>

        <div className="admin-stats-grid" style={{ marginBottom: 16 }}>
          <div className="admin-chart-card">
            <span style={{ fontSize: 12, color: '#64748b' }}>Google OAuth2</span>
            <div style={{ fontWeight: 700, fontSize: 16, color: googleAuthStatus?.healthy ? '#15803d' : '#b45309', marginTop: 4 }}>
              {googleAuthStatus?.healthy ? 'Connected & Healthy' : googleAuthStatus?.error || 'Not Connected'}
            </div>
          </div>
          <div className="admin-chart-card">
            <span style={{ fontSize: 12, color: '#64748b' }}>Sheets Bridge Mode</span>
            <div style={{ fontWeight: 700, fontSize: 16, color: sheetStatus?.configured ? '#15803d' : '#b45309', marginTop: 4 }}>
              {sheetStatus?.mode === 'oauth_v4'
                ? 'Google Sheets API v4 Live'
                : sheetStatus?.mode === 'apps_script'
                ? 'Apps Script WebApp Bridge'
                : 'Awaiting Sheet ID / URL'}
            </div>
          </div>
          <div className="admin-chart-card">
            <span style={{ fontSize: 12, color: '#64748b' }}>Last Synced</span>
            <div style={{ fontWeight: 700, fontSize: 14, color: '#193d81', marginTop: 4 }}>
              {sheetStatus?.lastSyncedAt ? new Date(sheetStatus.lastSyncedAt).toLocaleString('en-IN') : 'Never synced yet'}
            </div>
          </div>
          <div className="admin-chart-card">
            <span style={{ fontSize: 12, color: '#64748b' }}>Actions</span>
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button type="button" className="admin-mini-btn rx" disabled={syncing} onClick={handlePull}>Pull Sheet</button>
              <button type="button" className="admin-mini-btn info" disabled={syncing} onClick={handlePush}>Push All</button>
              {sheetStatus?.sheetUrl && (
                <a href={sheetStatus.sheetUrl} target="_blank" rel="noreferrer" className="admin-mini-btn wa">
                  Open Sheet ↗
                </a>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} style={{ display: 'grid', gap: 12 }}>
          <div className="admin-two-col">
            <div style={{ display: 'grid', gap: 10 }}>
              <label className="slot-field-label" style={{ margin: 0 }}>Google Spreadsheet ID</label>
              <input className="ph-input" style={{ marginBottom: 0 }} placeholder="e.g. 1AbC...xyz" value={spreadsheetId} onChange={(e) => setSpreadsheetId(e.target.value)} />

              <label className="slot-field-label" style={{ margin: 0 }}>Google Apps Script WebApp URL (Zero-OAuth option)</label>
              <input className="ph-input" style={{ marginBottom: 0 }} placeholder="https://script.google.com/macros/s/.../exec" value={webAppUrl} onChange={(e) => setWebAppUrl(e.target.value)} />

              <label className="slot-field-label" style={{ margin: 0 }}>Google Calendar ID</label>
              <input className="ph-input" style={{ marginBottom: 0 }} value={calendarId} onChange={(e) => setCalendarId(e.target.value)} />
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <label className="slot-field-label" style={{ margin: 0 }}>Google OAuth Client ID &amp; Secret (Optional if credentials.json already provided)</label>
              <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Google OAuth Client ID" value={clientId} onChange={(e) => setClientId(e.target.value)} />
              <input className="ph-input" type="password" style={{ marginBottom: 0 }} placeholder="Google OAuth Client Secret" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} />
              <textarea
                className="ph-textarea"
                style={{ height: 70, marginBottom: 0 }}
                placeholder="Or paste entire Google OAuth credentials.json content here..."
                value={rawJson}
                onChange={(e) => setRawJson(e.target.value)}
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn2">Save Google Sheets &amp; Calendar Configuration</button>
          </div>
        </form>
      </div>

      {/* Live Appointments Mirror View */}
      <div className="admin-panel">
        <div className="admin-panel-head">
          <h3>🧾 Live Synced Sheet Rows ({bookings.length} Appointments)</h3>
          <span className="admin-pill">Columns: Token · Time · Patient · Mobile · Doctor · Date · Slot · Status · Synced</span>
        </div>
        {bookings.length === 0 ? (
          <p style={{ fontSize: 13.5, color: '#64748b' }}>
            No appointment rows yet. Patient bookings from the website automatically sync to Google Sheets when configured.
          </p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Token ID</th>
                  <th>Patient</th>
                  <th>Doctor &amp; Dept</th>
                  <th>Slot</th>
                  <th>Source</th>
                  <th>Sheet Sync</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id}>
                    <td><strong>#{b.id}</strong></td>
                    <td>{b.patientName} ({b.phone})</td>
                    <td>{b.doctorName} · {b.department}</td>
                    <td>{b.date} {b.slot}</td>
                    <td>{b.source}</td>
                    <td>
                      <span className={`admin-status-badge ${b.sheetSynced ? 'confirmed' : 'cancelled'}`}>
                        {b.sheetSynced ? 'Synced to Sheet' : 'Local Cache Only'}
                      </span>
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
          <h3>⚡ Optional Apps Script Code (No OAuth Setup Required)</h3>
        </div>
        <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
          If you deploy without Google Cloud OAuth consent, open any Google Sheet → Extensions → Apps Script, paste this script, click Deploy → Web App (Anyone), and paste the `/exec` URL above:
        </p>
        <div className="admin-code-box">{APPS_SCRIPT_SNIPPET}</div>
      </div>
    </div>
  );
}
