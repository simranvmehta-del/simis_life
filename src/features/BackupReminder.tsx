import { downloadBackup } from '../db/backup';
import { patchSettings, useSettings } from '../lib/hooks';

const WEEK = 7 * 864e5;

/** Weekly "back up your data" nudge. */
export function BackupReminder() {
  const s = useSettings();
  if (!s) return null;
  const now = Date.now();
  const last = s.lastBackupAt ?? s.installedAt;
  const snoozed = s.backupReminderSnoozedAt && now - s.backupReminderSnoozedAt < WEEK;
  if (now - last < WEEK || snoozed) return null;
  return (
    <div className="backup-nudge" role="status">
      <span>💾 It’s been a week. Back up your data?</span>
      <button type="button" className="primary-btn small" onClick={() => downloadBackup()}>
        Download backup
      </button>
      <button type="button" className="ghost-btn small" onClick={() => patchSettings({ backupReminderSnoozedAt: now })}>
        Later
      </button>
    </div>
  );
}
