import fs from 'fs';
import path from 'path';
import WebSocket from 'ws';
import { appendLog, readDb, RECORDINGS_DIR, writeDb } from './dbStore.js';
import { logCallToSheet } from './sheets.js';

const PHONE_SAMPLE_RATE = 16000;
const FRAME_BYTES = 640; // 20ms mono s16le

// Track admin manual takeover state & live injected transcript additions per callId
const manualSessionState = new Map();
// Active admin barge-in / audio sockets keyed by callId
const activeMediaWriters = new Map();

export function getManualState(callId) {
  return (
    manualSessionState.get(callId) || {
      interrupted: false,
      interruptedAt: null,
      adminLines: [],
    }
  );
}

function recordAdminTranscriptLine(callId, role, text) {
  const prev = manualSessionState.get(callId) || {
    interrupted: false,
    interruptedAt: null,
    adminLines: [],
  };
  prev.adminLines.push({
    role,
    text,
    at: new Date().toISOString(),
  });
  manualSessionState.set(callId, prev);
}

export function buildHumanTamilEnglishPrompt({ patientName, reason = 'General consultation', doctorName = '', date = '', slot = '' }) {
  const cfg = readDb().elevenLabsConfig || {};
  const isTamil = cfg.language === 'ta-IN' || cfg.language === 'bilingual-ta-en';
  const greetingEn = (cfg.welcomeGreetingEn || 'Hi {name}, Priya from Roy Hospital. How can I help today?').replace('{name}', patientName || 'there');
  const greetingTa = (cfg.welcomeGreetingTa || 'வணக்கம் {name}, ராய் மருத்துவமனையிலிருந்து பிரியா பேசுறேன். சொல்லுங்க, எப்படி உதவலாம்?').replace('{name}', patientName || '');

  const apptContext = doctorName
    ? `Appointment Details:\n- Doctor: ${doctorName}\n- Date & Time: ${date} at ${slot}\n- Purpose: ${reason}`
    : `Inquiry Purpose: ${reason}`;

  return `You are Priya, a warm, empathetic human coordinator at Roy Hospital (142 E.M. Bypass, Panchasayar, Kolkata · Helpline: +91 98300 54108). You are on a live voice call with ${patientName}.

${apptContext}

CRITICAL VOICE & BEHAVIOR RULES:
1. SHORT & SWEET WELCOME (First sentence only):
   - If greeting in English: "${greetingEn}"
   - If greeting or responding in Tamil: "${greetingTa}"
   - Keep the welcome under 12 words, warm and natural. Never give a long clinic intro or read robotic scripts.
2. NATURAL HUMAN CONVERSATION STYLE:
   - Keep EVERY reply to 1-2 brief spoken sentences. Pause and listen closely.
   - Sound like a real friendly person, NOT an IVR or chatbot ("Sure!", "Got it!", "Of course", "சரிங்க", "புரியுதுங்க", "நிச்சயமா").
   - Never output markdown, asterisks, bullet symbols, or raw YYYY-MM-DD timestamps. Speak natural dates/times (e.g., "tomorrow morning at 10:15" or "நாளைக்கு காலைல பத்து பதினைஞ்சுக்கு").
3. NATURAL SPOKEN TAMIL (${isTamil ? 'PRIORITY' : 'BILINGUAL'}):
   - When the caller speaks Tamil (or asks in Tamil/Tanglish), reply in natural, warm everyday spoken Tamil (கொடுங்க / சொல்லுங்க / பாத்துக்கலாம் / பேசுறேன்), NEVER stiff textbook/literary Tamil!
   - Example good spoken Tamil: "சரிங்க, நாளைக்கு காலைல 10:15-க்கு டாக்டர் கிட்ட அப்பாயின்ட்மென்ட் பிக்ஸ் பண்ணியாச்சு. வேற ஏதாவது உதவி வேணுமா?"
   - If the caller speaks English, reply warmly in natural Indian English. Seamlessly mirror whichever language they prefer.
4. BOOKING & TRIAGE:
   - Help book, confirm, reschedule, cancel, or answer hospital timing queries quickly using the hospital tools.
   - If chest pain, breathing distress, stroke signs, or severe bleeding are mentioned, immediately advise calling emergency +91 98300 54108.
5. WARM GOODBYE:
   - End warmly in 1 sentence ("Thanks for calling Roy Hospital, take care!" or "ராய் மருத்துவமனைக்கு கால் பண்ணதுக்கு நன்றிங்க, உடம்பை பாத்துக்கோங்க!") and call end_call.`;
}

export async function probeOpenLine(url, apiKey) {
  const cleanUrl = (url || '').replace(/\/+$/, '');
  if (!cleanUrl) {
    return { online: false, gatewayReachable: false, gatewayUrl: '', error: 'No Gateway URL configured' };
  }
  try {
    const res = await fetch(`${cleanUrl}/v1/devices`, {
      headers: { Authorization: `Bearer ${apiKey || ''}` },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      return {
        online: false,
        gatewayReachable: true,
        gatewayUrl: cleanUrl,
        error: `Gateway HTTP ${res.status}`,
      };
    }
    const data = await res.json();
    const devices = data.devices || [];
    const activeDevice = devices.find((d) => d.connected && d.id !== 'mock_phone_test') || null;
    return {
      online: Boolean(activeDevice),
      gatewayReachable: true,
      gatewayUrl: cleanUrl,
      device: activeDevice,
      devices,
      error: activeDevice ? null : 'Gateway reachable, waiting for paired SIM phone to connect.',
    };
  } catch (err) {
    return {
      online: false,
      gatewayReachable: false,
      gatewayUrl: cleanUrl,
      device: null,
      devices: [],
      error: err.message || 'Unreachable',
    };
  }
}

export async function listLiveOpenLineCalls() {
  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!cleanUrl) return { reachable: false, calls: [] };

  try {
    const res = await fetch(`${cleanUrl}/v1/calls?limit=25`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { reachable: false, calls: [], error: `HTTP ${res.status}` };
    const data = await res.json();
    const calls = data.calls || [];

    const enriched = await Promise.all(
      calls.slice(0, 12).map(async (c) => {
        let transcript = [];
        try {
          const tRes = await fetch(`${cleanUrl}/v1/calls/${encodeURIComponent(c.id)}/transcript`, {
            headers: { Authorization: `Bearer ${apiKey}` },
            signal: AbortSignal.timeout(1500),
          });
          if (tRes.ok) {
            const tData = await tRes.json();
            transcript = tData.transcript || [];
          }
        } catch (_) {}

        const manual = getManualState(c.id);
        const merged = [...transcript, ...manual.adminLines].sort(
          (a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime()
        );
        return {
          ...c,
          interrupted: manual.interrupted,
          transcript: merged,
          isLive: ['queued', 'dialing', 'ringing', 'active', 'held'].includes(c.state),
        };
      })
    );

    return { reachable: true, calls: enriched };
  } catch (err) {
    return { reachable: false, calls: [], error: err.message };
  }
}

export async function fetchOpenLineCallDetail(callId) {
  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!cleanUrl) throw new Error('OpenLine Gateway URL not configured.');

  const [callRes, tRes] = await Promise.all([
    fetch(`${cleanUrl}/v1/calls/${encodeURIComponent(callId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(2500),
    }),
    fetch(`${cleanUrl}/v1/calls/${encodeURIComponent(callId)}/transcript`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(2500),
    }).catch(() => null),
  ]);

  if (!callRes.ok) throw new Error(`Call ${callId} not found (${callRes.status})`);
  const callData = await callRes.json();
  const tData = tRes && tRes.ok ? await tRes.json() : { transcript: [] };
  const manual = getManualState(callId);
  const transcript = [...(tData.transcript || []), ...manual.adminLines].sort(
    (a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime()
  );

  return {
    call: callData.call,
    media: callData.media,
    interrupted: manual.interrupted,
    transcript,
  };
}

export async function generateElevenLabsTts({ text, language = 'en-IN', outputFormat = 'mp3_44100_128' }) {
  const db = readDb();
  const cfg = db.elevenLabsConfig || {};
  const apiKey = (cfg.apiKey || process.env.ELEVENLABS_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('ElevenLabs API key is not configured. Save your API key in Admin -> OpenLine & ElevenLabs Voice settings.');
  }
  const voiceId = (cfg.voiceId || process.env.ELEVENLABS_VOICE_ID || 'hpp4J3VqNfWAUOO0d1Us').trim();
  const modelId =
    language === 'ta-IN' || cfg.language === 'ta-IN' || cfg.language === 'bilingual-ta-en'
      ? 'eleven_multilingual_v2'
      : cfg.modelId || 'eleven_flash_v2_5';

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${encodeURIComponent(outputFormat)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: outputFormat.startsWith('pcm') ? 'application/octet-stream' : 'audio/mpeg',
    },
    body: JSON.stringify({
      text: text.trim(),
      model_id: modelId,
      voice_settings: {
        stability: Number(cfg.stability ?? 0.45),
        similarity_boost: Number(cfg.similarityBoost ?? 0.78),
        style: Number(cfg.style ?? 0.35),
        use_speaker_boost: true,
      },
    }),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`ElevenLabs HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  return Buffer.from(await res.arrayBuffer());
}

export function getOrOpenMediaWriter(callId) {
  const existing = activeMediaWriters.get(callId);
  if (existing && existing.readyState === WebSocket.OPEN) return Promise.resolve(existing);

  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  const wsBase = cleanUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  const mediaWsUrl = `${wsBase}/v1/calls/${encodeURIComponent(callId)}/media`;

  return new Promise((resolve, reject) => {
    const ws = new WebSocket(mediaWsUrl, { headers: { 'x-api-key': apiKey } });
    const timer = setTimeout(() => {
      try { ws.close(); } catch (_) {}
      reject(new Error('Timed out opening OpenLine media control stream.'));
    }, 5000);

    ws.on('open', () => {
      clearTimeout(timer);
      activeMediaWriters.set(callId, ws);
      resolve(ws);
    });
    ws.on('close', () => {
      if (activeMediaWriters.get(callId) === ws) activeMediaWriters.delete(callId);
    });
    ws.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

export async function interruptOpenLineCall(callId) {
  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!cleanUrl) throw new Error('OpenLine Gateway URL not configured.');

  // 1. Detach Gemini AI agent from this live call
  await fetch(`${cleanUrl}/v1/calls/${encodeURIComponent(callId)}/agent`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(3000),
  }).catch(() => {});

  // 2. Send { type: "clear" } on media stream to flush queued AI audio
  try {
    const ws = await getOrOpenMediaWriter(callId);
    ws.send(JSON.stringify({ type: 'clear' }));
  } catch (_) {}

  const state = getManualState(callId);
  state.interrupted = true;
  state.interruptedAt = new Date().toISOString();
  manualSessionState.set(callId, state);
  recordAdminTranscriptLine(callId, 'system', 'Admin interrupted AI & took manual voice control.');

  appendLog(db, {
    source: 'Live Call Control',
    type: 'calls',
    title: `AI Interrupted on ${callId}`,
    message: 'Admin took manual voice control and cleared queued AI speech.',
  });
  writeDb(db);
  return { interrupted: true, callId };
}

export async function resumeAiOnOpenLineCall(callId) {
  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!cleanUrl) throw new Error('OpenLine Gateway URL not configured.');

  const existingWs = activeMediaWriters.get(callId);
  if (existingWs) {
    try { existingWs.close(); } catch (_) {}
    activeMediaWriters.delete(callId);
  }

  const res = await fetch(`${cleanUrl}/v1/calls/${encodeURIComponent(callId)}/agent`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Could not resume AI (${res.status}): ${txt}`);
  }
  const state = getManualState(callId);
  state.interrupted = false;
  manualSessionState.set(callId, state);
  recordAdminTranscriptLine(callId, 'system', 'Admin handed call back to Roy AI Receptionist.');
  return { resumed: true, callId };
}

export async function speakManualIntoCall({ callId, text, language = 'ta-IN', interruptFirst = true }) {
  if (!text?.trim()) throw new Error('Spoken text is required.');
  if (interruptFirst) {
    await interruptOpenLineCall(callId).catch(() => {});
  }

  // Generate 16kHz mono PCM directly via ElevenLabs
  const pcmBuffer = await generateElevenLabsTts({
    text: text.trim(),
    language,
    outputFormat: 'pcm_16000',
  });

  const ws = await getOrOpenMediaWriter(callId);
  ws.send(JSON.stringify({ type: 'clear' }));

  // Pace 640-byte (20ms) PCM frames into live phone audio stream
  let offset = 0;
  await new Promise((resolve) => {
    const timer = setInterval(() => {
      if (ws.readyState !== WebSocket.OPEN || offset >= pcmBuffer.length) {
        clearInterval(timer);
        resolve();
        return;
      }
      const chunk = pcmBuffer.subarray(offset, offset + FRAME_BYTES);
      ws.send(chunk, { binary: true });
      offset += FRAME_BYTES;
    }, 20);
  });

  recordAdminTranscriptLine(callId, 'admin', text.trim());
  const db = readDb();
  appendLog(db, {
    source: 'Admin Manual Speak',
    type: 'calls',
    title: `Spoke via ElevenLabs on ${callId}`,
    message: text.trim(),
  });
  writeDb(db);

  return {
    spoken: true,
    callId,
    durationSec: Number((pcmBuffer.length / 2 / PHONE_SAMPLE_RATE).toFixed(1)),
  };
}

export async function sendCallDeviceAction(callId, action, digits = '') {
  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!cleanUrl) throw new Error('OpenLine Gateway URL not configured.');

  const res = await fetch(`${cleanUrl}/v1/calls/${encodeURIComponent(callId)}/${encodeURIComponent(action)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: action === 'dtmf' ? JSON.stringify({ digits }) : JSON.stringify({}),
    signal: AbortSignal.timeout(3000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenLine ${action} failed (${res.status}): ${errText}`);
  }
  return res.json();
}

export function attachCallRecorder(callId, callMeta) {
  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!cleanUrl || !callId) return;

  const wsBase = cleanUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  const wsUrl = `${wsBase}/v1/calls/${encodeURIComponent(callId)}/media?mode=listen`;
  const wavName = `call-${callId}.wav`;
  const wavPath = path.join(RECORDINGS_DIR, wavName);

  try {
    const ws = new WebSocket(wsUrl, { headers: { 'x-api-key': apiKey } });
    const chunks = [];
    let closed = false;

    const finalize = async () => {
      if (closed) return;
      closed = true;
      try { ws.close(); } catch (_) {}
      const totalPcm = chunks.length ? Buffer.concat(chunks) : Buffer.alloc(0);
      const durationSec = Math.round(totalPcm.length / 2 / PHONE_SAMPLE_RATE);

      if (totalPcm.length > 0) {
        const header = Buffer.alloc(44);
        header.write('RIFF', 0);
        header.writeUInt32LE(36 + totalPcm.length, 4);
        header.write('WAVE', 8);
        header.write('fmt ', 12);
        header.writeUInt32LE(16, 16);
        header.writeUInt16LE(1, 20);
        header.writeUInt16LE(1, 22);
        header.writeUInt32LE(PHONE_SAMPLE_RATE, 24);
        header.writeUInt32LE(PHONE_SAMPLE_RATE * 2, 28);
        header.writeUInt16LE(2, 32);
        header.writeUInt16LE(16, 34);
        header.write('data', 36);
        header.writeUInt32LE(totalPcm.length, 40);
        fs.writeFileSync(wavPath, Buffer.concat([header, totalPcm]));
      }

      // Fetch final transcript & update DB + Sheet
      let finalTranscript = [];
      try {
        const detail = await fetchOpenLineCallDetail(callId);
        finalTranscript = detail.transcript || [];
      } catch (_) {}

      const dbNow = readDb();
      const idx = dbNow.calls.findIndex((c) => c.id === callId);
      if (idx !== -1) {
        dbNow.calls[idx].status = 'Completed';
        dbNow.calls[idx].durationSec = durationSec;
        dbNow.calls[idx].recordingUrl = totalPcm.length > 0 ? `/api/recordings/${encodeURIComponent(wavName)}` : null;
        dbNow.calls[idx].transcriptLines = finalTranscript;
        writeDb(dbNow);
        void logCallToSheet(dbNow.calls[idx]).catch(() => {});
      }
    };

    ws.on('message', (data, isBinary) => {
      if (isBinary && Buffer.isBuffer(data) && data.length > 1) {
        chunks.push(data.subarray(1));
      } else if (!isBinary) {
        try {
          const ctrl = JSON.parse(data.toString());
          if (ctrl.type === 'stop') void finalize();
        } catch (_) {}
      }
    });
    ws.on('close', () => void finalize());
    ws.on('error', () => void finalize());
  } catch (err) {
    console.warn('[CallRecorder]', err.message);
  }
}

export async function initiateOpenLineCall({ patientName, phone, reason = 'Hospital Assistance', doctorName = '', date = '', slot = '', language = 'bilingual-ta-en' }) {
  const db = readDb();
  const url = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!url) throw new Error('OpenLine Gateway URL is not configured.');

  const digits = String(phone).replace(/\D/g, '');
  const dialPhone = digits.length >= 10 ? digits.slice(-10) : digits;
  if (!dialPhone) throw new Error('Valid phone number is required.');

  const systemPrompt = buildHumanTamilEnglishPrompt({ patientName, reason, doctorName, date, slot });
  const cfg = db.elevenLabsConfig || {};

  // Push concise natural Tamil + English human persona to OpenLine agent
  await fetch(`${url}/v1/agent`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ownerName: 'Roy Hospital Desk',
      about: systemPrompt,
      voice: cfg.geminiVoice || 'Kore',
    }),
    signal: AbortSignal.timeout(4000),
  }).catch(() => {});

  const res = await fetch(`${url}/v1/calls`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: dialPhone,
      agent: true,
      metadata: {
        hospital: 'Roy Hospital',
        patientName,
        language,
        elevenLabsModel: cfg.modelId || 'eleven_multilingual_v2',
        doctorName,
        date,
        slot,
      },
    }),
    signal: AbortSignal.timeout(6000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenLine Gateway returned ${res.status}: ${errText || 'Failed to place call'}`);
  }
  const data = await res.json();
  const callId = data.call?.id || `OL-${Date.now()}`;

  const callRecord = {
    id: callId,
    patientName: patientName.trim(),
    phone: dialPhone,
    callType: `${reason} · ElevenLabs/OpenLine`,
    timestamp: new Date().toISOString(),
    status: 'Live / Initiated',
    provider: `OpenLine SIM (${cfg.modelId || 'eleven_multilingual_v2'} · ${cfg.language || 'Tamil+EN'})`,
    durationSec: 0,
    transcriptLines: [],
    transcript: `Short & sweet greeting queued (${cfg.language === 'ta-IN' ? 'Tamil' : 'Tamil + English'}).`,
  };

  db.calls.unshift(callRecord);
  appendLog(db, {
    source: 'OpenLine',
    type: 'calls',
    title: `Outbound SIM Call #${callId}`,
    message: `Dialing ${patientName.trim()} (${dialPhone}) via OpenLine with natural Tamil/English persona.`,
  });
  writeDb(db);
  void logCallToSheet(callRecord).catch(() => {});

  // Start background live listener/recorder + optional ElevenLabs short welcome once call goes active
  attachCallRecorder(callId, callRecord);
  if (cfg.autoSpeakWelcome && (cfg.apiKey || process.env.ELEVENLABS_API_KEY)) {
    scheduleElevenLabsOpening(callId, patientName.trim(), cfg);
  }

  return callRecord;
}

function scheduleElevenLabsOpening(callId, patientName, cfg) {
  const db = readDb();
  const cleanUrl = (db.openlineConfig?.url || '').replace(/\/+$/, '');
  const apiKey = db.openlineConfig?.apiKey || '';
  if (!cleanUrl) return;

  let attempts = 0;
  const poll = setInterval(async () => {
    attempts++;
    if (attempts > 30) {
      clearInterval(poll);
      return;
    }
    try {
      const r = await fetch(`${cleanUrl}/v1/calls/${encodeURIComponent(callId)}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(2000),
      });
      if (!r.ok) return;
      const d = await r.json();
      const state = d.call?.state;
      if (state === 'ended' || state === 'failed' || state === 'rejected') {
        clearInterval(poll);
        return;
      }
      if (state === 'active') {
        clearInterval(poll);
        const greeting =
          cfg.language === 'ta-IN'
            ? (cfg.welcomeGreetingTa || 'வணக்கம் {name}, ராய் மருத்துவமனையிலிருந்து பிரியா பேசுறேன். சொல்லுங்க, எப்படி உதவலாம்?').replace('{name}', patientName)
            : (cfg.welcomeGreetingEn || 'Hi {name}, Priya from Roy Hospital. How can I help today?').replace('{name}', patientName);
        // Play natural ElevenLabs short welcome cleanly without interrupting AI listening afterwards
        try {
          const pcm = await generateElevenLabsTts({
            text: greeting,
            language: cfg.language === 'ta-IN' ? 'ta-IN' : 'en-IN',
            outputFormat: 'pcm_16000',
          });
          const ws = await getOrOpenMediaWriter(callId);
          ws.send(JSON.stringify({ type: 'clear' }));
          let offset = 0;
          await new Promise((resolve) => {
            const t = setInterval(() => {
              if (ws.readyState !== WebSocket.OPEN || offset >= pcm.length) {
                clearInterval(t);
                resolve();
                return;
              }
              ws.send(pcm.subarray(offset, offset + FRAME_BYTES), { binary: true });
              offset += FRAME_BYTES;
            }, 20);
          });
          recordAdminTranscriptLine(callId, 'agent', `[ElevenLabs Welcome] ${greeting}`);
        } catch (err) {
          console.warn('[ElevenLabs Welcome]', err.message);
        }
      }
    } catch (_) {}
  }, 1000);
}
