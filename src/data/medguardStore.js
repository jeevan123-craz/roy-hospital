import { CONSULTANTS } from './hospitalData';

export { CONSULTANTS };

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchDoctorTakenSlots(doctorId, date) {
  const q = new URLSearchParams({ doctorId, date }).toString();
  const data = await apiJson(`/api/slots?${q}`);
  return data.takenSlots || [];
}

export async function lookupPatientAppointments(phoneOrToken) {
  const cleaned = String(phoneOrToken || '').trim();
  if (!cleaned) return [];
  const isToken = /^RH-/i.test(cleaned);
  const q = new URLSearchParams(isToken ? { token: cleaned } : { phone: cleaned }).toString();
  const data = await apiJson(`/api/appointments?${q}`);
  return data.appointments || [];
}

export async function createAppointmentApi(payload) {
  return apiJson('/api/appointments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function cancelAppointmentApi(id) {
  return apiJson(`/api/appointments/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  });
}

export async function submitEnquiryApi(payload) {
  return apiJson('/api/enquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchPatientPrescriptions(patientName) {
  if (!patientName?.trim()) return [];
  const q = new URLSearchParams({ patientName: patientName.trim() }).toString();
  const data = await apiJson(`/api/prescriptions?${q}`);
  return data.prescriptions || [];
}

export async function fetchOpenLineStatus() {
  return apiJson('/api/openline/status');
}

export async function triggerOpenLineCallApi(payload) {
  return apiJson('/api/openline/call', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ==================== ADMIN APIs ====================
export async function checkAdminSession() {
  return apiJson('/api/admin/session');
}

export async function adminLoginApi(username, password) {
  return apiJson('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function adminLogoutApi() {
  return apiJson('/api/admin/logout', { method: 'POST' });
}

export async function fetchAdminOverview() {
  return apiJson('/api/admin/overview');
}

export async function updateOpenLineConfigApi(url, apiKey) {
  return apiJson('/api/openline/config', {
    method: 'PUT',
    body: JSON.stringify({ url, apiKey }),
  });
}

export async function createPrescriptionApi(payload) {
  return apiJson('/api/prescriptions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAppointmentApi(id, payload) {
  return apiJson(`/api/appointments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function updateEnquiryApi(id, payload) {
  return apiJson(`/api/enquiries/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

// ==================== LIVE CALLS, INTERRUPT, MANUAL SPEAK & ELEVENLABS ====================
export async function fetchLiveOpenLineCalls() {
  return apiJson('/api/openline/calls');
}

export async function fetchOpenLineCallDetail(callId) {
  return apiJson(`/api/openline/calls/${encodeURIComponent(callId)}`);
}

export async function interruptOpenLineCallApi(callId) {
  return apiJson(`/api/openline/calls/${encodeURIComponent(callId)}/interrupt`, {
    method: 'POST',
  });
}

export async function resumeAiCallApi(callId) {
  return apiJson(`/api/openline/calls/${encodeURIComponent(callId)}/resume-ai`, {
    method: 'POST',
  });
}

export async function speakManualCallApi(callId, { text, language = 'ta-IN', interruptFirst = true }) {
  return apiJson(`/api/openline/calls/${encodeURIComponent(callId)}/speak`, {
    method: 'POST',
    body: JSON.stringify({ text, language, interruptFirst }),
  });
}

export async function sendCallActionApi(callId, action, digits = '') {
  return apiJson(`/api/openline/calls/${encodeURIComponent(callId)}/action`, {
    method: 'POST',
    body: JSON.stringify({ action, digits }),
  });
}

export async function saveElevenLabsConfigApi(payload) {
  return apiJson('/api/voice/elevenlabs-config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function previewElevenLabsTtsApi(text, language = 'ta-IN') {
  const res = await fetch('/api/voice/elevenlabs-tts', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `ElevenLabs preview failed (${res.status})`);
  }
  return res.blob();
}

// ==================== SMS & WHATSAPP ====================
export async function sendSmsApi(payload) {
  return apiJson('/api/sms/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveSmsConfigApi(payload) {
  return apiJson('/api/sms/config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchWhatsAppStatusApi() {
  return apiJson('/api/whatsapp/status');
}

export async function startWhatsAppApi() {
  return apiJson('/api/whatsapp/start', { method: 'POST' });
}

export async function stopWhatsAppApi() {
  return apiJson('/api/whatsapp/stop', { method: 'POST' });
}

export async function sendWhatsAppApi(payload) {
  return apiJson('/api/whatsapp/send', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// ==================== GOOGLE SHEETS & CALENDAR ====================
export async function fetchGoogleStatusApi() {
  return apiJson('/api/google/status');
}

export async function saveGoogleCredentialsApi(payload) {
  return apiJson('/api/google/credentials', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createHospitalSheetApi(title) {
  return apiJson('/api/google/sheets/create', {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
}

export async function syncSheetsPullApi() {
  return apiJson('/api/google/sheets/sync-pull', { method: 'POST' });
}

export async function syncSheetsPushApi() {
  return apiJson('/api/google/sheets/sync-push', { method: 'POST' });
}

export async function fetchCalendarEventsApi(days = 30) {
  return apiJson(`/api/calendar/events?days=${encodeURIComponent(days)}`);
}
