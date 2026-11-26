import { useEffect } from 'react';
import { db } from '../db/schema';
import { patchSettings, todayISO, useSettings } from '../lib/hooks';

/** Browser notification for tasks due today, at the chosen time (while the app is open or installed). */
export function useReminders() {
  const s = useSettings();
  useEffect(() => {
    if (!s?.remindersEnabled || !s.reminderTime || typeof Notification === 'undefined') return;
    const check = async () => {
      if (Notification.permission !== 'granted') return;
      const today = todayISO();
      const fresh = await db.settings.get('settings');
      if (!fresh || fresh.lastReminderDate === today) return;
      const now = new Date();
      const [h, m] = s.reminderTime!.split(':').map(Number);
      if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
      const due = await db.tasks.filter((t) => !t.completed && !!t.date && t.date.start.slice(0, 10) <= today).toArray();
      await patchSettings({ lastReminderDate: today });
      if (!due.length) return;
      const body = due
        .slice(0, 5)
        .map((t) => `• ${t.title}${t.date!.start.slice(0, 10) < today ? ' (overdue)' : ''}`)
        .join('\n');
      const title = `🧸 ${due.length} task${due.length > 1 ? 's' : ''} due today`;
      try {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg) await reg.showNotification(title, { body, icon: '/icons/teddy-192.png', tag: 'daily' });
        else new Notification(title, { body, icon: '/icons/teddy-192.png' });
      } catch {
        new Notification(title, { body });
      }
    };
    check();
    const t = window.setInterval(check, 60_000);
    return () => window.clearInterval(t);
  }, [s?.remindersEnabled, s?.reminderTime]);
}
