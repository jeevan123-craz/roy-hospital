import { CONSULTANTS } from './hospitalData';

const STORAGE_KEY = 'roy_hospital_medguard_state_v1';

const DEFAULT_BOOKINGS = [
  {
    id: 'RH-482910',
    doctorId: 'swapan-kumar-paul',
    doctorName: 'Dr. SWAPAN KUMAR PAUL',
    department: 'CARDIOLOGY',
    date: new Date().toISOString().slice(0, 10),
    slot: '10:15 AM',
    consultType: 'In-Person OPD',
    patientName: 'Subrata Chatterjee',
    phone: '9830112233',
    email: 'subrata.c@example.com',
    reason: 'Routine cardiac evaluation & ECG review',
    source: 'Web OPD',
    status: 'Confirmed',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'RH-519044',
    doctorId: 'shaoni-parai',
    doctorName: 'Dr. SHAONI PARAI',
    department: 'ONCOLOGY',
    date: new Date().toISOString().slice(0, 10),
    slot: '11:30 AM',
    consultType: 'Teleconsultation',
    patientName: 'Anindita Sen',
    phone: '9831445566',
    email: 'anindita.sen@example.com',
    reason: 'PET-CT follow-up consultation',
    source: 'AI Receptionist',
    status: 'Confirmed',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'RH-603821',
    doctorId: 'chandramouli-bhattacharya',
    doctorName: 'Dr. CHANDRAMOULI BHATTACHARYA',
    department: 'GENERAL MEDICINE',
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    slot: '10:00 AM',
    consultType: 'In-Person OPD',
    patientName: 'Ritwik Mukherjee',
    phone: '9874556677',
    email: 'ritwik.m@example.com',
    reason: 'Persistent fever & fatigue',
    source: 'SIM Voice',
    status: 'Confirmed',
    createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
  },
  {
    id: 'RH-718392',
    doctorId: 'dhritabrata-das',
    doctorName: 'Dr. DHRITABRATA DAS',
    department: 'PAEDIATRICS',
    date: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    slot: '12:30 PM',
    consultType: 'In-Person OPD',
    patientName: 'Soham Dasgupta',
    phone: '9433221100',
    email: 'soham.d@example.com',
    reason: 'Paediatric cardiac screening',
    source: 'Web OPD',
    status: 'Confirmed',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
];

const DEFAULT_CALLS = [
  {
    id: 'OL-CALL-9012',
    patientName: 'Subrata Chatterjee',
    phone: '9830112233',
    callType: 'Appointment Confirmation · OpenLine AI',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    status: 'Completed (38s)',
    provider: 'Nothing Phone (2a) · JIO 4G',
    transcript:
      'Roy AI: Hello Subrata Chatterjee, this is Roy Hospital OpenLine assistant confirming your Cardiology OPD slot with Dr. Swapan Kumar Paul at 10:15 AM. Patient: Confirmed, thank you!',
  },
  {
    id: 'OL-CALL-9015',
    patientName: 'Ritwik Mukherjee',
    phone: '9874556677',
    callType: 'Inbound SIM Booking · OpenLine AI',
    timestamp: new Date(Date.now() - 3600000 * 1.5).toISOString(),
    status: 'Completed (1m 12s)',
    provider: 'Nothing Phone (2a) · JIO 4G',
    transcript:
      'Patient booked General Medicine OPD consultation for tomorrow at 10:00 AM via OpenLine AI Voice Receptionist.',
  },
];

const DEFAULT_PRESCRIPTIONS = [
  {
    id: 'RX-2026-101',
    patientName: 'Subrata Chatterjee',
    patientEmail: 'subrata.c@example.com',
    doctorName: 'Dr. SWAPAN KUMAR PAUL',
    date: new Date().toISOString().slice(0, 10),
    diagnosis: 'Essential Hypertension & Preventive Lipid Management',
    medicines: [
      { name: 'Telmisartan 40mg', dosage: '1 tab', duration: '30 days', instructions: 'Morning after breakfast' },
      { name: 'Atorvastatin 10mg', dosage: '1 tab', duration: '30 days', instructions: 'Night after dinner' },
    ],
    notes: 'Monitor blood pressure twice weekly. Low-sodium diet and 30-min brisk walk daily.',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
  },
];

const DEFAULT_LOGS = [
  {
    id: 'log-1',
    source: 'OpenLine',
    type: 'calls',
    title: 'SIM Voice Call Completed',
    message: 'Confirmed Cardiology OPD appointment for Subrata Chatterjee (9830112233) via JIO 4G SIM Bridge.',
    timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
  },
  {
    id: 'log-2',
    source: 'AI Receptionist',
    type: 'ai',
    title: 'Slot Booked via Roy CareBot',
    message: 'Booked Teleconsultation with Dr. Shaoni Parai for Anindita Sen at 11:30 AM.',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
  },
  {
    id: 'log-3',
    source: 'Patient Portal',
    type: 'user',
    title: 'Inbound OpenLine Booking',
    message: 'Ritwik Mukherjee scheduled General Medicine consultation for persistent fever.',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
  },
];

export function loadMedguardState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : DEFAULT_BOOKINGS,
        calls: Array.isArray(parsed.calls) ? parsed.calls : DEFAULT_CALLS,
        prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : DEFAULT_PRESCRIPTIONS,
        logs: Array.isArray(parsed.logs) ? parsed.logs : DEFAULT_LOGS,
        openlineUrl: parsed.openlineUrl || 'http://127.0.0.1:8989',
        openlineApiKey: parsed.openlineApiKey || 'medguard-secret-key-2026',
        medguardServerUrl: parsed.medguardServerUrl || 'http://127.0.0.1:3000',
      };
    }
  } catch (_) {}
  return {
    bookings: DEFAULT_BOOKINGS,
    calls: DEFAULT_CALLS,
    prescriptions: DEFAULT_PRESCRIPTIONS,
    logs: DEFAULT_LOGS,
    openlineUrl: 'http://127.0.0.1:8989',
    openlineApiKey: 'medguard-secret-key-2026',
    medguardServerUrl: 'http://127.0.0.1:3000',
  };
}

export function saveMedguardState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (_) {}
}

export function getDoctorSlotsWithAvailability(doctor, date, bookings) {
  const baseSlots = doctor?.slots || ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '04:00 PM'];
  return baseSlots.map((slot) => {
    const taken = bookings.some(
      (b) =>
        b.status !== 'Cancelled' &&
        (b.doctorId === doctor?.id || b.doctorName === doctor?.name) &&
        b.date === date &&
        b.slot === slot
    );
    return { slot, available: !taken };
  });
}

export async function probeOpenLineGateway(openlineUrl, apiKey) {
  try {
    const resp = await fetch(`${openlineUrl}/v1/devices`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(1800),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const device = (data.devices || []).find((d) => d.connected && d.id !== 'mock_phone_test');
    return {
      online: Boolean(device),
      mode: device ? 'live-hardware' : 'gateway-no-device',
      device: device || null,
    };
  } catch (_) {
    return {
      online: false,
      mode: 'simulation',
      device: {
        name: 'Nothing Phone (2a)',
        carrier: 'JIO 4G',
        battery: 98,
        audio: '16 kHz PCM · Live AI',
      },
    };
  }
}

export async function triggerOpenLineOutboundCall({
  patientName,
  phone,
  reason = 'Appointment Follow-up & Assistance',
  openlineUrl = 'http://127.0.0.1:8989',
  apiKey = 'medguard-secret-key-2026',
}) {
  const cleanDigits = String(phone || '').replace(/\D/g, '');
  const dialPhone = cleanDigits.length > 10 ? cleanDigits.slice(-10) : cleanDigits;

  // Attempt live OpenLine hardware gateway first
  try {
    await fetch(`${openlineUrl}/v1/agent`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ownerName: 'Roy Hospital Reception',
        about: `You are CareBot, the virtual AI receptionist for Roy Hospital & Medical Research Centre (142 E.M. Bypass, Kolkata) calling ${patientName}. Assist with: ${reason}. Keep responses concise and warm.`,
      }),
      signal: AbortSignal.timeout(1800),
    }).catch(() => {});

    const res = await fetch(`${openlineUrl}/v1/calls`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ to: dialPhone, agent: true }),
      signal: AbortSignal.timeout(2500),
    });

    if (res.ok) {
      const data = await res.json();
      return {
        live: true,
        callId: data.call?.id || `OL-LIVE-${Date.now().toString().slice(-4)}`,
        provider: 'Nothing Phone (2a) · JIO 4G Hardware SIM',
        dialPhone,
      };
    }
  } catch (_) {
    // Graceful interactive simulation fallback when gateway isn't running locally
  }

  return {
    live: false,
    callId: `OL-SIM-${Date.now().toString().slice(-4)}`,
    provider: 'OpenLine Virtual SIM Bridge (Interactive Mode)',
    dialPhone,
  };
}

export function computeMedguardAnalytics(bookings) {
  const active = bookings.filter((b) => b.status !== 'Cancelled');
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayBookings = active.filter((b) => b.date === todayStr).length;
  const upcomingBookings = active.filter((b) => b.date > todayStr).length;

  // 7-day trend
  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const count = active.filter((b) => (b.createdAt || '').slice(0, 10) === iso || b.date === iso).length;
    trend.push({ label, count });
  }

  // By Doctor
  const docMap = {};
  active.forEach((b) => {
    docMap[b.doctorName] = (docMap[b.doctorName] || 0) + 1;
  });
  const byDoctor = Object.entries(docMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  // By Channel
  const bySource = { 'Web OPD': 0, 'AI Receptionist': 0, 'SIM Voice': 0 };
  active.forEach((b) => {
    const key = bySource[b.source] !== undefined ? b.source : 'Web OPD';
    bySource[key]++;
  });

  return {
    totalBookings: active.length,
    todayBookings,
    upcomingBookings,
    trend,
    byDoctor,
    bySource,
  };
}

export { CONSULTANTS };
