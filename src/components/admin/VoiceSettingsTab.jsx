import React, { useState } from 'react';
import {
  previewElevenLabsTtsApi,
  saveElevenLabsConfigApi,
  updateOpenLineConfigApi,
} from '../../data/medguardStore';

export function VoiceSettingsTab({
  openlineConfig,
  openlineStatus,
  elevenLabsConfig,
  notify,
  onReload,
}) {
  const [gwUrl, setGwUrl] = useState(openlineConfig?.url || 'http://127.0.0.1:8989');
  const [gwKey, setGwKey] = useState(openlineConfig?.apiKey || '');
  const [showConsole, setShowConsole] = useState(false);

  const [elApiKey, setElApiKey] = useState('');
  const [voiceId, setVoiceId] = useState(elevenLabsConfig?.voiceId || 'hpp4J3VqNfWAUOO0d1Us');
  const [modelId, setModelId] = useState(elevenLabsConfig?.modelId || 'eleven_multilingual_v2');
  const [language, setLanguage] = useState(elevenLabsConfig?.language || 'bilingual-ta-en');
  const [welcomeGreetingEn, setWelcomeGreetingEn] = useState(
    elevenLabsConfig?.welcomeGreetingEn || 'Hi {name}, Priya from Roy Hospital. How can I help today?'
  );
  const [welcomeGreetingTa, setWelcomeGreetingTa] = useState(
    elevenLabsConfig?.welcomeGreetingTa || 'வணக்கம் {name}, ராய் மருத்துவமனையிலிருந்து பிரியா பேசுறேன். சொல்லுங்க, எப்படி உதவலாம்?'
  );
  const [stability, setStability] = useState(elevenLabsConfig?.stability ?? 0.45);
  const [similarityBoost, setSimilarityBoost] = useState(elevenLabsConfig?.similarityBoost ?? 0.78);
  const [style, setStyle] = useState(elevenLabsConfig?.style ?? 0.35);
  const [autoSpeakWelcome, setAutoSpeakWelcome] = useState(elevenLabsConfig?.autoSpeakWelcome !== false);

  const [previewText, setPreviewText] = useState('வணக்கம், ராய் மருத்துவமனையிலிருந்து பிரியா பேசுறேன். சொல்லுங்க, எப்படி உதவலாம்?');
  const [previewLang, setPreviewLang] = useState('ta-IN');
  const [previewAudioUrl, setPreviewAudioUrl] = useState('');
  const [testingVoice, setTestingVoice] = useState(false);

  const handleSaveGateway = async (e) => {
    e.preventDefault();
    try {
      const res = await updateOpenLineConfigApi(gwUrl, gwKey);
      notify(
        res.openlineStatus?.online
          ? `OpenLine Connected to ${res.openlineStatus.device?.name || gwUrl}!`
          : `Saved OpenLine URL (${gwUrl}) — Gateway currently offline`
      );
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleSaveElevenLabs = async (e) => {
    e.preventDefault();
    try {
      await saveElevenLabsConfigApi({
        apiKey: elApiKey,
        voiceId,
        modelId,
        language,
        welcomeGreetingEn,
        welcomeGreetingTa,
        stability,
        similarityBoost,
        style,
        autoSpeakWelcome,
      });
      notify('ElevenLabs Tamil & Human Voice Settings Saved!');
      setElApiKey('');
      onReload();
    } catch (err) {
      notify(err.message, true);
    }
  };

  const handleTestVoice = async () => {
    setTestingVoice(true);
    try {
      const blob = await previewElevenLabsTtsApi(previewText, previewLang);
      if (previewAudioUrl) URL.revokeObjectURL(previewAudioUrl);
      const url = URL.createObjectURL(blob);
      setPreviewAudioUrl(url);
      notify('ElevenLabs Voice Preview Ready!');
    } catch (err) {
      notify(err.message, true);
    } finally {
      setTestingVoice(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <div className="admin-two-col">
        {/* ElevenLabs Human + Better Tamil Settings */}
        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h3>🗣️ ElevenLabs Human &amp; Tamil Voice Studio</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
                {elevenLabsConfig?.hasApiKey
                  ? `API Key Configured (${elevenLabsConfig.apiKeyMasked})`
                  : 'Enter your ElevenLabs API Key to enable lifelike Tamil & English speech.'}
              </p>
            </div>
            <span className="admin-pill">{modelId}</span>
          </div>

          <form onSubmit={handleSaveElevenLabs} style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="slot-field-label" style={{ margin: 0 }}>ElevenLabs API Key</label>
                <input
                  type="password"
                  className="ph-input"
                  style={{ marginBottom: 0 }}
                  placeholder={elevenLabsConfig?.hasApiKey ? 'Leave blank to keep saved key' : 'sk_...'}
                  value={elApiKey}
                  onChange={(e) => setElApiKey(e.target.value)}
                />
              </div>
              <div>
                <label className="slot-field-label" style={{ margin: 0 }}>ElevenLabs Voice ID</label>
                <input
                  className="ph-input"
                  style={{ marginBottom: 0 }}
                  value={voiceId}
                  onChange={(e) => setVoiceId(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <label className="slot-field-label" style={{ margin: 0 }}>ElevenLabs Model</label>
                <select className="ph-input" style={{ marginBottom: 0 }} value={modelId} onChange={(e) => setModelId(e.target.value)}>
                  <option value="eleven_multilingual_v2">eleven_multilingual_v2 (Best Realistic Tamil + EN)</option>
                  <option value="eleven_flash_v2_5">eleven_flash_v2_5 (Ultra Low Latency)</option>
                </select>
              </div>
              <div>
                <label className="slot-field-label" style={{ margin: 0 }}>Default Call Language</label>
                <select className="ph-input" style={{ marginBottom: 0 }} value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="bilingual-ta-en">Natural Spoken Tamil + English</option>
                  <option value="ta-IN">Tamil First (தமிழ்)</option>
                  <option value="en-IN">Warm Indian English</option>
                </select>
              </div>
            </div>

            <label className="slot-field-label" style={{ margin: 0 }}>Short &amp; Sweet Welcome (English)</label>
            <input className="ph-input" style={{ marginBottom: 0 }} value={welcomeGreetingEn} onChange={(e) => setWelcomeGreetingEn(e.target.value)} />

            <label className="slot-field-label" style={{ margin: 0 }}>Short &amp; Sweet Welcome (Natural Spoken Tamil)</label>
            <input className="ph-input" style={{ marginBottom: 0 }} value={welcomeGreetingTa} onChange={(e) => setWelcomeGreetingTa(e.target.value)} />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              <div>
                <label className="slot-field-label" style={{ margin: 0 }}>Stability ({stability})</label>
                <input type="range" min="0" max="1" step="0.05" value={stability} onChange={(e) => setStability(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div>
                <label className="slot-field-label" style={{ margin: 0 }}>Clarity ({similarityBoost})</label>
                <input type="range" min="0" max="1" step="0.05" value={similarityBoost} onChange={(e) => setSimilarityBoost(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
              <div>
                <label className="slot-field-label" style={{ margin: 0 }}>Expressive Style ({style})</label>
                <input type="range" min="0" max="1" step="0.05" value={style} onChange={(e) => setStyle(Number(e.target.value))} style={{ width: '100%' }} />
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: '#193d81', cursor: 'pointer' }}>
              <input type="checkbox" checked={autoSpeakWelcome} onChange={(e) => setAutoSpeakWelcome(e.target.checked)} />
              Speak short ElevenLabs welcome greeting automatically when OpenLine call is answered
            </label>

            <button type="submit" className="btn2">Save ElevenLabs Voice Settings</button>
          </form>

          <hr style={{ margin: '18px 0', borderColor: '#e2eaf8' }} />
          <div style={{ display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 13.5, color: '#193d81' }}>Test Natural Tamil / English ElevenLabs Output</strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="ph-input" style={{ marginBottom: 0, flex: 1 }} value={previewText} onChange={(e) => setPreviewText(e.target.value)} />
              <select className="dir-select" value={previewLang} onChange={(e) => setPreviewLang(e.target.value)}>
                <option value="ta-IN">Tamil (v2)</option>
                <option value="en-IN">English</option>
              </select>
              <button type="button" className="btn1" disabled={testingVoice} onClick={handleTestVoice}>
                {testingVoice ? 'Generating...' : '▶ Test Voice'}
              </button>
            </div>
            {previewAudioUrl && <audio controls autoPlay src={previewAudioUrl} style={{ width: '100%', height: 36 }} />}
          </div>
        </div>

        {/* OpenLine Cellular Gateway Config */}
        <div className="admin-panel">
          <div className="admin-panel-head">
            <div>
              <h3>📡 OpenLine SIM Gateway Settings</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: '#64748b' }}>
                {openlineStatus?.online
                  ? `Hardware Online: ${openlineStatus.device?.name || 'Android Phone'} (${openlineStatus.device?.health?.carrier || 'SIM Active'})`
                  : `Offline (${openlineStatus?.error || gwUrl})`}
              </p>
            </div>
            <button type="button" className="btn1" style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={() => setShowConsole((s) => !s)}>
              {showConsole ? 'Hide Console Frame' : 'Show OpenLine Console'}
            </button>
          </div>

          <form onSubmit={handleSaveGateway} style={{ display: 'grid', gap: 10 }}>
            <label className="slot-field-label" style={{ margin: 0 }}>Gateway Server URL (from start-all-servers.bat)</label>
            <input className="ph-input" style={{ marginBottom: 0 }} value={gwUrl} onChange={(e) => setGwUrl(e.target.value)} required />

            <label className="slot-field-label" style={{ margin: 0 }}>OpenLine HTTP Gateway API Key</label>
            <input className="ph-input" style={{ marginBottom: 0 }} value={gwKey} onChange={(e) => setGwKey(e.target.value)} />

            <button type="submit" className="btn2">Save &amp; Probe Gateway</button>
          </form>

          {showConsole && (
            <div style={{ marginTop: 16 }}>
              <iframe
                title="OpenLine Console"
                src={gwUrl}
                style={{ width: '100%', height: 420, border: '1px solid #cbd9f6', borderRadius: 12, background: '#0b152a' }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
