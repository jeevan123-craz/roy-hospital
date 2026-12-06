import cron from 'node-cron';
import { getEventsInWindow } from './calendar.js';
import { appendLog, readDb, writeDb } from './dbStore.js';
import { whatsappBot } from './whatsapp.js';

export function startCronJobs() {
  cron.schedule('0 * * * *', async () => {
    try {
      const events = await getEventsInWindow(23, 25);
      if (!events.length) return;
      const db = readDb();
      for (const ev of events) {
        const phone = ev.extendedProperties?.private?.patientPhone;
        const summary = ev.summary || 'Hospital Appointment';
        if (phone && whatsappBot.isReady) {
          await whatsappBot.sendDirectMessage(
            phone,
            `Reminder from Roy Hospital: ${summary} is scheduled within the next 24 hours.`
          );
        }
        appendLog(db, {
          source: 'Scheduler',
          type: 'calendar',
          title: '24h Appointment Reminder Checked',
          message: `${summary}${phone ? ` (${phone})` : ''}`,
        });
      }
      writeDb(db);
    } catch (err) {
      console.warn('[Cron]', err.message);
    }
  });
}
