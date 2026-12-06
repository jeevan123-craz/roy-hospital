import React, { useEffect, useRef, useState } from 'react';
import {
  fetchLiveOpenLineCalls,
  interruptOpenLineCallApi,
  resumeAiCallApi,
  sendCallActionApi,
  speakManualCallApi,
} from '../../data/medguardStore';

const TAMIL_ENGLISH_QUICK_PHRASES = [
  { label: 'Tamil Hold', lang: 'ta-IN', text: 'ஒரு நிமிஷம் லைன்ல இருங்க, டாக்டர் ஷெட்யூல் செக் பண்ணி சொல்றேன்.' },
  { label: 'Tamil Confirm', lang: 'ta-IN', text: 'உங்க அப்பாயின்ட்மென்ட் உறுதி பண்ணியாச்சுங்க, பத்து நிமிஷம் முன்னாடியே வந்துடுங்க.' },
  { label: 'Tamil Transfer', lang: 'ta-IN', text: 'வணக்கம், நான் ராய் மருத்துவமனை அட்மின் பேசுறேன், சொல்லுங்க என்ன உதவி வேணும்?' },
  { label: 'EN Intro', lang: 'en-IN', text: 'Hi, this is the senior coordinator from Roy Hospital jumping on the line to help directly.' },
  { label: 'EN Hold', lang: 'en-IN', text: 'Please hold just a moment while I verify that slot directly with the consultant desk.' },
];

export function LiveCallStudioTab({ callLogs, notify, onPlaceCall }) {
  const [liveFeed, setLiveFeed] = useState({ reachable: false, calls: [] });
  const [selectedCallId, setSelectedCallId] = useState('');
  const [speakText, setSpeakText] = useState('');
  const [speakLang, setSpeakLang] = useState('ta-IN');
  const [speaking, setSpeaking] = useState(false);
  const [dialName, setDialName] = useState('');
  const [dialPhone, setDialPhone] = useState('');
  const [dialReason, setDialReason] = useState('OPD Appointment & Patient Followup');

  const [listeningLive, setListeningLive] = useState(false);
  const [micLive, setMicLive] = useState(false);
  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const processorRef = useRef(null);
  const streamRef = useRef(null);

  const pollCalls = async () => {
    try {
      const data = await fetchLiveOpenLineCalls();
      setLiveFeed(data);
      if (data.calls?.length && !selectedCallId) {
        const liveFirst = data.calls.find((c) => c.isLive) || data.calls[0];
        if (liveFirst) setSelectedCallId(liveFirst.id);
      }
    } catch (_) {}
  };

  useEffect(() => {
    pollCalls();
    const timer = setInterval(pollCalls, 2200);
    return () => clearInterval(timer);
  }, [selectedCallId]);

  useEffect(() => {
    return () => stopAudioStreams();
  }, []);

  const stopAudioStreams = () => {
    setListeningLive(false);
    setMicLive(false);
    try { wsRef.current?.close(); } catch (_) {}
    wsRef.current = null;
    try { processorRef.current?.disconnect(); } catch (_) {}
    processorRef.current = null;
    try { streamRef.current?.getTracks().forEach((t) => t.stop()); } catch (_) {}
    streamRef.current = null;
    try { audioCtxRef.current?.close(); } catch (_) {}
    audioCtxRef.current = null;
  };

  const selectedCall = liveFeed.calls.find((c) => c.id === selectedCallId) || liveFeed.calls[0] || null;

  const handleInterrupt = async () => {
    if (!selectedCall) return;
    try {
      await interruptOpenLineCallApi(selectedCall.id);
      notify('AI Interrupted! You now have manual voice control over this call.');
      pollCalls();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleResumeAi = async () => {
    if (!selectedCall) return;
    try {
      await resumeAiCallApi(selectedCall.id);
      notify('Handed call back to Roy AI Receptionist.');
      pollCalls();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleSpeakSubmit = async (e) => {
    e?.preventDefault();
    if (!selectedCall || !speakText.trim()) return;
    setSpeaking(true);
    try {
      const res = await speakManualCallApi(selectedCall.id, {
        text: speakText.trim(),
        language: speakLang,
        interruptFirst: true,
      });
      notify(`Spoke into call (${res.durationSec}s via ElevenLabs)`);
      setSpeakText('');
      pollCalls();
    } catch (err) {
      notify(err.message, true);
    } finally {
      setSpeaking(false);
    }
  };

  const handleCallAction = async (action) => {
    if (!selectedCall) return;
    try {
      await sendCallActionApi(selectedCall.id, action);
      notify(`Sent "${action}" command to phone SIM call.`);
      pollCalls();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const startLiveAudioMonitor = async (enableMic = false) => {
    if (!selectedCall) return;
    stopAudioStreams();

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/admin-call?callId=${encodeURIComponent(selectedCall.id)}`);
    ws.binaryType = 'arraybuffer';
    wsRef.current = ws;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx({ sampleRate: 16000 });
    audioCtxRef.current = ctx;
    let nextPlayTime = ctx.currentTime;

    ws.onopen = async () => {
      ws.send(JSON.stringify({ type: 'listen', callId: selectedCall.id }));
      setListeningLive(true);

      if (enableMic && navigator.mediaDevices?.getUserMedia) {
        try {
          ws.send(JSON.stringify({ type: 'start-mic', callId: selectedCall.id }));
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          streamRef.current = stream;
          const src = ctx.createMediaStreamSource(stream);
          const proc = ctx.createScriptProcessor(1024, 1, 1);
          processorRef.current = proc;
          proc.onaudioprocess = (ev) => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const input = ev.inputBuffer.getChannelData(0);
            const pcm = new Int16Array(input.length);
            for (let i = 0; i < input.length; i++) {
              const s = Math.max(-1, Math.min(1, input[i]));
              pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
            }
            ws.send(pcm.buffer);
          };
          src.connect(proc);
          proc.connect(ctx.destination);
          setMicLive(true);
          notify('Live Microphone Active — AI paused & speaking directly to caller.');
        } catch (err) {
          notify(`Microphone access error: ${err.message}`, true);
        }
      }
    };

    ws.onmessage = (event) => {
      if (typeof event.data === 'string') return;
      const bytes = new Uint8Array(event.data);
      if (bytes.length < 3) return;
      // Byte 0 is channel prefix (0x01 caller, 0x02 AI/admin); convert remaining s16le 16kHz PCM
      const pcmView = new Int16Array(event.data.slice(1));
      const floatBuf = ctx.createBuffer(1, pcmView.length, 16000);
      const ch = floatBuf.getChannelData(0);
      for (let i = 0; i < pcmView.length; i++) ch[i] = pcmView[i] / 32768;
      const srcNode = ctx.createBufferSource();
      srcNode.buffer = floatBuf;
      srcNode.connect(ctx.destination);
      const startAt = Math.max(ctx.currentTime, nextPlayTime);
      srcNode.start(startAt);
      nextPlayTime = startAt + floatBuf.duration;
    };

    ws.onclose = () => {
      setListeningLive(false);
      setMicLive(false);
    };
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      {/* Quick Place Outbound Call Bar */}
      <div className="admin-panel">
        <div className="admin-panel-head">
          <h3>📞 Place Live OpenLine Cellular Call (Short &amp; Sweet Tamil/English AI)</h3>
          <span className="admin-pill">
            {liveFeed.reachable ? `Gateway Poll Connected (${liveFeed.calls.length} calls)` : 'Gateway Offline'}
          </span>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!dialName.trim() || !dialPhone.trim()) return;
            onPlaceCall({ patientName: dialName.trim(), phone: dialPhone.trim(), reason: dialReason });
            setDialName('');
            setDialPhone('');
          }}
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr auto', gap: 10, alignItems: 'center' }}
        >
          <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Patient Name" value={dialName} onChange={(e) => setDialName(e.target.value)} required />
          <input className="ph-input" style={{ marginBottom: 0 }} placeholder="10-digit SIM Mobile" value={dialPhone} onChange={(e) => setDialPhone(e.target.value)} required />
          <input className="ph-input" style={{ marginBottom: 0 }} placeholder="Call Reason" value={dialReason} onChange={(e) => setDialReason(e.target.value)} />
          <button type="submit" className="btn2">Dial SIM Call</button>
        </form>
      </div>

      {/* Split Studio: Left Active Calls, Right Live Transcript + Interrupt + Manual Speak */}
      <div className="admin-two-col">
        <div className="admin-panel">
          <div className="admin-panel-head">
            <h3>📡 OpenLine Call Sessions</h3>
            <button type="button" className="admin-mini-btn info" onClick={pollCalls}>Refresh</button>
          </div>
          {liveFeed.calls.length === 0 ? (
            <p style={{ fontSize: 13.5, color: '#64748b' }}>
              {liveFeed.reachable
                ? 'OpenLine Gateway is reachable, with 0 calls in the session log.'
                : 'OpenLine Gateway (port 8989) is currently offline. Start OpenLine to see live calls, live transcripts, interrupt & manual speech.'}
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {liveFeed.calls.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCallId(c.id)}
                  style={{
                    textAlign: 'left',
                    padding: 12,
                    borderRadius: 10,
                    border: selectedCall?.id === c.id ? '2px solid #003baa' : '1px solid #dbe5f6',
                    background: selectedCall?.id === c.id ? '#edf3ff' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ color: '#193d81', fontSize: 14 }}>{c.remoteNumber || c.id}</strong>
                    <span className={`admin-status-badge ${c.isLive ? 'confirmed' : 'cancelled'}`}>
                      {c.state} {c.interrupted ? '· Manual' : ''}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                    {c.direction} · Turns: {c.transcript?.length || 0} · {new Date(c.createdAt).toLocaleTimeString('en-IN')}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h3>🗣️ Live Conversation &amp; Manual Interrupt</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
                {selectedCall
                  ? `Session ${selectedCall.id} · State: ${selectedCall.state} ${selectedCall.interrupted ? '(Admin Manual Takeover)' : '(AI Active)'}`
                  : 'Select a call on the left to inspect conversation & take manual control.'}
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button type="button" className="admin-mini-btn cancel" disabled={!selectedCall} onClick={handleInterrupt}>
                ✋ Interrupt AI
              </button>
              <button type="button" className="admin-mini-btn rx" disabled={!selectedCall} onClick={handleResumeAi}>
                🤖 Resume AI
              </button>
              <button type="button" className="admin-mini-btn info" disabled={!selectedCall} onClick={() => handleCallAction('hold')}>
                Hold
              </button>
              <button type="button" className="admin-mini-btn info" disabled={!selectedCall} onClick={() => handleCallAction('unhold')}>
                Unhold
              </button>
              <button type="button" className="admin-mini-btn cancel" disabled={!selectedCall} onClick={() => handleCallAction('hangup')}>
                Hang Up
              </button>
            </div>
          </div>

          <div className="admin-transcript-box">
            {!selectedCall || !selectedCall.transcript?.length ? (
              <div style={{ textAlign: 'center', padding: 20, opacity: 0.75, fontSize: 13 }}>
                No live conversation turns yet for this session. When caller or AI speaks on OpenLine, turns stream here in real time.
              </div>
            ) : (
              selectedCall.transcript.map((line, i) => (
                <div key={i} className={`admin-turn ${line.role || 'system'}`}>
                  <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.8, marginBottom: 2 }}>
                    {line.role === 'caller'
                      ? 'Caller / Patient'
                      : line.role === 'agent'
                      ? 'Priya (Roy AI)'
                      : line.role === 'admin'
                      ? 'Admin (Manual ElevenLabs Voice)'
                      : 'Control Event'}{' '}
                    · {line.at ? new Date(line.at).toLocaleTimeString('en-IN') : ''}
                  </div>
                  <div>{line.text}</div>
                </div>
              ))
            )}
          </div>

          <div style={{ marginTop: 16, display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {!listeningLive ? (
                <button type="button" className="btn1" disabled={!selectedCall} style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={() => startLiveAudioMonitor(false)}>
                  🎧 Listen Live Call Audio
                </button>
              ) : (
                <button type="button" className="btn2" style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={stopAudioStreams}>
                  ⏹ Stop Live Audio
                </button>
              )}
              {!micLive ? (
                <button type="button" className="btn2" disabled={!selectedCall} style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={() => startLiveAudioMonitor(true)}>
                  🎤 Interrupt &amp; Talk via Browser Mic
                </button>
              ) : (
                <button type="button" className="admin-mini-btn cancel" onClick={stopAudioStreams}>
                  Mute Live Mic
                </button>
              )}
            </div>

            <form onSubmit={handleSpeakSubmit} style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <label className="slot-field-label" style={{ margin: 0 }}>
                  Manual Voice Injection (Interrupt AI + Speak ElevenLabs Tamil/English)
                </label>
                <select className="dir-select" value={speakLang} onChange={(e) => setSpeakLang(e.target.value)}>
                  <option value="ta-IN">Tamil (ElevenLabs Multilingual v2)</option>
                  <option value="en-IN">English (Warm Indian Voice)</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="ph-input"
                  style={{ marginBottom: 0, flex: 1 }}
                  placeholder="Type anything in தமிழ் or English for ElevenLabs to speak manually into the call..."
                  value={speakText}
                  onChange={(e) => setSpeakText(e.target.value)}
                />
                <button type="submit" className="btn2" disabled={!selectedCall || speaking || !speakText.trim()}>
                  {speaking ? 'Speaking...' : 'Speak into Call'}
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {TAMIL_ENGLISH_QUICK_PHRASES.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="admin-mini-btn info"
                    onClick={() => {
                      setSpeakLang(p.lang);
                      setSpeakText(p.text);
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Stored Call History & Audio Playback */}
      <div className="admin-panel">
        <div className="admin-panel-head">
          <h3>🎙️ Recorded Calls &amp; Transcript Archive ({callLogs.length})</h3>
        </div>
        {callLogs.length === 0 ? (
          <p style={{ fontSize: 13.5, color: '#64748b' }}>No recorded calls yet.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Call ID</th>
                  <th>Patient</th>
                  <th>Mobile</th>
                  <th>Provider &amp; Model</th>
                  <th>Duration</th>
                  <th>Recording</th>
                </tr>
              </thead>
              <tbody>
                {callLogs.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.id}</strong></td>
                    <td>{c.patientName}</td>
                    <td>{c.phone}</td>
                    <td>{c.provider}</td>
                    <td>{c.durationSec ? `${c.durationSec}s` : '—'}</td>
                    <td>
                      {c.recordingUrl ? (
                        <audio controls preload="none" src={c.recordingUrl} style={{ height: 30, width: 210 }} />
                      ) : (
                        <span style={{ fontSize: 12, color: '#64748b' }}>{c.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
