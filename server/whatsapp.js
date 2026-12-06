import EventEmitter from 'events';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import QRCode from 'qrcode';
import { GoogleGenAI } from '@google/genai';
import { DATA_DIR, readDb, writeDb, appendLog } from './dbStore.js';
import { bookCalendarEvent } from './calendar.js';
import { logAppointmentToSheet } from './sheets.js';

const require = createRequire(import.meta.url);

class RoyWhatsAppBot extends EventEmitter {
  constructor() {
    super();
    this.client = null;
    this.qrCode = null;
    this.qrDataUrl = null;
    this.isReady = false;
    this.initializing = false;
    this.lastError = null;
    this.authPath = path.join(DATA_DIR, '.wwebjs_auth');
  }

  getStatus() {
    return {
      ready: this.isReady,
      initializing: this.initializing,
      hasQr: Boolean(this.qrDataUrl),
      qrDataUrl: this.qrDataUrl,
      qrRaw: this.qrCode,
      lastError: this.lastError,
    };
  }

  findSystemBrowser() {
    const candidates = [
      process.env.PUPPETEER_EXECUTABLE_PATH,
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
    ].filter(Boolean);
    return candidates.find((p) => fs.existsSync(p));
  }

  async generateAiReply(phoneNumber, incomingText) {
    const apiKey = process.env.GEMINI_API_KEY;
    const textLower = incomingText.toLowerCase();

    if (apiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey });
        const sysPrompt = `You are Priya, friendly receptionist at Roy Hospital (Kolkata · Tamil & English bilingual support).
Reply warmly in the caller's language (if Tamil, write natural spoken Tamil; otherwise crisp warm English) in 1-2 short sentences.
Hospital Phone: +91 98300 54108 | Address: 142 E.M. Bypass, Panchasayar, Kolkata 700094.
If patient clearly wants to book an appointment and gave Patient Name, Doctor/Dept, Date (YYYY-MM-DD), and Time Slot (e.g. 10:15 AM), end with [BOOK: PatientName|DoctorName|Department|Date|Slot|Reason].`;
        const resp = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: `Patient phone ${phoneNumber} says: "${incomingText}"`,
          config: { systemInstruction: sysPrompt, temperature: 0.6 },
        });
        return resp.text || 'Vanakkam! Roy Hospital desk here — how can we help with your OPD booking today?';
      } catch (err) {
        console.warn('[WhatsApp AI] Gemini fallback:', err.message);
      }
    }

    if (/(emergency|chest pain|accident|bleeding|ambulance|அவசர)/.test(textLower)) {
      return '24x7 Emergency & Ambulance Desk: Please call +91 98300 54108 immediately or visit 142 E.M. Bypass, Roy Hospital.';
    }
    if (/(\u0bb5\u0ba3\u0b95\u0bcd\u0b95\u0bae\u0bcd|\u0b9f\u0bbe\u0b95\u0bcd\u0b9f\u0bb0\u0bcd|\u0bae\u0bb0\u0bc1\u0ba4\u0bcd\u0ba4\u0bc1\u0bb5|tamil)/.test(textLower)) {
      return 'வணக்கம்! ராய் மருத்துவமனை வரவேற்பறை. OPD முன்பதிவு செய்ய உங்கள் பெயர், தேதி மற்றும் துறை விவரத்தை அனுப்புங்கள் — உடனே உறுதி செய்வோம்.';
    }
    return 'Welcome to Roy Hospital! Reply with your Name, Preferred Doctor/Department, and Date & Time to request an OPD slot, or call +91 98300 54108.';
  }

  async start() {
    if (this.initializing || this.isReady) return this.getStatus();
    const browserPath = this.findSystemBrowser();
    if (!browserPath) {
      this.lastError = 'No Chrome/Chromium executable found on host. Set PUPPETEER_EXECUTABLE_PATH to enable WhatsApp Web Bot.';
      return this.getStatus();
    }

    this.initializing = true;
    this.lastError = null;
    try {
      const { Client, LocalAuth } = require('whatsapp-web.js');
      if (this.client) {
        try { await this.client.destroy(); } catch (_) {}
      }

      this.client = new Client({
        authStrategy: new LocalAuth({ dataPath: this.authPath }),
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        puppeteer: {
          headless: process.platform !== 'win32',
          executablePath: browserPath,
          protocolTimeout: 120000,
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--disable-blink-features=AutomationControlled',
            '--no-first-run',
          ],
        },
      });

      this.client.on('qr', async (qr) => {
        this.qrCode = qr;
        this.isReady = false;
        this.initializing = false;
        try {
          this.qrDataUrl = await QRCode.toDataURL(qr, { width: 220, margin: 1 });
        } catch (_) {}
        this.emit('qr_received', this.getStatus());
      });

      this.client.on('ready', () => {
        this.isReady = true;
        this.initializing = false;
        this.qrCode = null;
        this.qrDataUrl = null;
        this.lastError = null;
        const db = readDb();
        appendLog(db, {
          source: 'WhatsApp Bot',
          type: 'whatsapp',
          title: 'WhatsApp Web Bot Connected',
          message: 'MedGuard WhatsApp client is paired and ready for automated replies & reservations.',
        });
        writeDb(db);
        this.emit('ready', this.getStatus());
      });

      this.client.on('auth_failure', (msg) => {
        this.isReady = false;
        this.initializing = false;
        this.lastError = `WhatsApp auth failed: ${msg}`;
        this.emit('error_state', this.getStatus());
      });

      this.client.on('disconnected', (reason) => {
        this.isReady = false;
        this.initializing = false;
        this.qrCode = null;
        this.qrDataUrl = null;
        this.lastError = `Disconnected: ${reason}`;
        this.emit('disconnected', this.getStatus());
      });

      this.client.on('message', async (msg) => {
        try {
          if (msg.isStatus || (msg.from && msg.from.endsWith('@g.us'))) return;
          const body = String(msg.body || '').trim();
          if (!body) return;
          const phone = '+' + String(msg.from || '').split('@')[0];

          const db = readDb();
          db.whatsappLogs.unshift({
            id: `WA-${Date.now()}`,
            direction: 'inbound',
            phone,
            message: body,
            timestamp: new Date().toISOString(),
          });
          if (db.whatsappLogs.length > 150) db.whatsappLogs.length = 150;
          appendLog(db, {
            source: 'WhatsApp',
            type: 'whatsapp',
            title: `Inbound WhatsApp (${phone})`,
            message: body,
          });
          writeDb(db);

          let replyText = await this.generateAiReply(phone, body);

          const bookMatch = replyText.match(/\[BOOK:\s*([^\]]+)\]/i);
          if (bookMatch) {
            const [patientName, doctorName, department, date, slot, reason] = bookMatch[1]
              .split('|')
              .map((s) => (s || '').trim());
            const db2 = readDb();
            const clean10 = phone.replace(/\D/g, '').slice(-10);
            const booking = {
              id: `RH-${Math.floor(100000 + Math.random() * 900000)}`,
              patientName: patientName || 'WhatsApp Patient',
              phone: clean10 || phone,
              email: '',
              doctorId: 'wa-assigned',
              doctorName: doctorName || 'Dr. SWAPAN KUMAR PAUL',
              department: department || 'GENERAL MEDICINE',
              date: date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
              slot: slot || '10:15 AM',
              reason: reason || body,
              consultType: 'In-Person OPD',
              fee: 800,
              source: 'WhatsApp Bot',
              status: 'Confirmed',
              createdAt: new Date().toISOString(),
            };
            db2.bookings.unshift(booking);
            appendLog(db2, {
              source: 'WhatsApp Bot',
              type: 'booking',
              title: `WhatsApp Booking #${booking.id}`,
              message: `Booked ${booking.patientName} with ${booking.doctorName} on ${booking.date} at ${booking.slot}.`,
            });
            writeDb(db2);
            void logAppointmentToSheet(booking).catch(() => {});
            void bookCalendarEvent(booking).catch(() => {});
            replyText = replyText.replace(/\[BOOK:\s*[^\]]+\]/i, '').trim();
            replyText += `\n\nToken: #${booking.id}`;
          }

          await msg.reply(replyText);

          const db3 = readDb();
          db3.whatsappLogs.unshift({
            id: `WA-${Date.now() + 1}`,
            direction: 'outbound',
            phone,
            message: replyText,
            timestamp: new Date().toISOString(),
          });
          writeDb(db3);
        } catch (err) {
          console.warn('[WhatsApp Message]', err.message);
        }
      });

      this.client.initialize().catch((err) => {
        this.isReady = false;
        this.initializing = false;
        this.lastError = err.message || 'WhatsApp initialization error';
      });
    } catch (err) {
      this.initializing = false;
      this.lastError = err.message || 'Failed starting WhatsApp client';
    }
    return this.getStatus();
  }

  async stop() {
    this.isReady = false;
    this.initializing = false;
    this.qrCode = null;
    this.qrDataUrl = null;
    if (this.client) {
      try { await this.client.destroy(); } catch (_) {}
      this.client = null;
    }
    return this.getStatus();
  }

  buildWaMeUrl(phone, message) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.length === 10) digits = `91${digits}`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  }

  async sendDirectMessage(phoneNumber, message) {
    const waMeUrl = this.buildWaMeUrl(phoneNumber, message);
    let digits = String(phoneNumber || '').replace(/\D/g, '');
    if (digits.length === 10) digits = `91${digits}`;

    if (!this.isReady || !this.client) {
      return {
        ok: false,
        waMeUrl,
        error: 'WhatsApp Web client is not paired yet. Scan QR code in Admin -> SMS & WhatsApp, or use the direct wa.me link.',
      };
    }

    try {
      const chatId = `${digits}@c.us`;
      await this.client.sendMessage(chatId, message);
      const db = readDb();
      db.whatsappLogs.unshift({
        id: `WA-${Date.now()}`,
        direction: 'outbound',
        phone: `+${digits}`,
        message,
        timestamp: new Date().toISOString(),
      });
      if (db.whatsappLogs.length > 150) db.whatsappLogs.length = 150;
      appendLog(db, {
        source: 'WhatsApp Bot',
        type: 'whatsapp',
        title: `WhatsApp Sent (+${digits})`,
        message,
      });
      writeDb(db);
      return { ok: true, waMeUrl, phone: `+${digits}` };
    } catch (err) {
      return { ok: false, waMeUrl, error: err.message || 'Failed to send WhatsApp message' };
    }
  }
}

export const whatsappBot = new RoyWhatsAppBot();
