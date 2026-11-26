import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { db } from '../db/schema';
import { restoreHistory } from '../db/crud';
import { downloadBackup, restoreBackup } from '../db/backup';
import { OPTION_LISTS } from '../db/seed';
import { generateSchoolCalendar } from '../db/schoolCalendar';
import type { PageFont } from '../db/types';
import { HOME_CRUMB, TopBar } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { patchSettings, updateOption, useOptions, useSettings } from '../lib/hooks';
import { useSchoolDays } from '../lib/school';
import { HeadingBar } from '../components/Blocks';
import { ImagePicker } from '../components/Pickers';
import { Pill } from '../components/Pill';
import { Popover, usePopover } from '../components/Popover';
import { useToast } from '../components/Toasts';
import { SchoolDayEditor } from '../features/home/TodayCard';
import { NOTION_COLORS, PILL } from '../theme/notionColors';
import { SyncSettings } from '../features/sync/SyncSettings';

const PAGES: [string, string][] = [
  ['/', '🧸 Home'],
  ['/academia', '📔 Academia'],
  ['/habits', '🌸 Habit Tracker'],
  ['/books', '📚 Book Tracker'],
  ['/goals', '🔥 Goals'],
  ['/budget', '💸 Budget'],
  ['/jobs', '💻 Internship/Job Hunt'],
];

const LIST_NAMES: Record<string, string> = {
  'task.types': 'Tasks · Task',
  'task.repeat': 'Tasks · Repeat',
  'book.status': 'Books · Status',
  'book.rating': 'Books · Rating',
  'book.genres': 'Books · Genre(s)',
  'book.format': 'Books · Format',
  'book.age': 'Books · Age Category',
  'book.edition': 'Books · Edition',
  'book.rep': 'Books · Representation',
  'budget.categories': 'Budget · Category',
  'job.status': 'Job Hunt · Status',
  'job.relationship': 'Job Hunt · Relationship',
  'job.areas': 'Job Hunt · Area',
  'priority.understanding': 'Academia · Level of Understanding',
  'priority.level': 'Academia · Priority Level',
  'priority.type': 'Academia · Type',
};

export function SettingsPage() {
  const s = useSettings();
  const ui = useAppUI();
  const toast = useToast();
  const restoreRef = useRef<HTMLInputElement>(null);
  if (!s) return null;
  const fontOf = (r: string): PageFont => s.pageFonts[r] ?? (r === '/' ? 'mono' : 'sans');

  return (
    <div className="page font-page-sans">
      <TopBar route="/settings" crumbs={[HOME_CRUMB(s.displayName), { label: '⚙️ Settings' }]} />
      <div className="page-body no-cover settings">
        <h1 className="page-title">⚙️ Settings</h1>

        <HeadingBar color="purple">💾 Backup &amp; import</HeadingBar>
        <p className="muted small">
          Everything lives in this browser (IndexedDB). Download a backup regularly; it holds every page, row and image in one JSON file.
          {s.lastBackupAt ? ` Last backup ${formatDistanceToNow(s.lastBackupAt)} ago.` : ' No backup yet.'}
        </p>
        <div className="row-gap">
          <button type="button" className="primary-btn" onClick={() => downloadBackup().then(() => toast('Backup downloaded 💾'))}>
            Download backup (.json)
          </button>
          <button type="button" className="ghost-btn" onClick={() => restoreRef.current?.click()}>
            Restore from backup…
          </button>
          <input
            ref={restoreRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (!confirm('Restoring replaces ALL data in this browser with the backup. Continue?')) return;
              try {
                const r = await restoreBackup(f);
                toast(`Restored ${r.rows} records ✨`);
              } catch (err) {
                toast(`Restore failed: ${(err as Error).message}`);
              }
            }}
          />
        </div>
        <div className="row-gap">
          <span>Import Notion CSV:</span>
          <button type="button" className="ghost-btn small" onClick={() => ui.openImport('tasks')}>
            Tasks
          </button>
          <button type="button" className="ghost-btn small" onClick={() => ui.openImport('books')}>
            Library
          </button>
          <button type="button" className="ghost-btn small" onClick={() => ui.openImport('habits')}>
            Habits
          </button>
          <button type="button" className="ghost-btn small" onClick={() => ui.openImport('jobs')}>
            Job Hunt
          </button>
        </div>

        <HeadingBar color="purple">🎨 Look &amp; feel</HeadingBar>
        <div className="settings-grid">
          <label>
            Your name
            <input defaultValue={s.displayName} onBlur={(e) => e.target.value.trim() && patchSettings({ displayName: e.target.value.trim() })} />
          </label>
          <label>
            Theme
            <select value={s.theme} onChange={(e) => patchSettings({ theme: e.target.value as 'dark' | 'light' })}>
              <option value="dark">🌸 Cherry Blossom Dark</option>
              <option value="light">🌷 Pastel Light</option>
            </select>
          </label>
          <label>
            Banner caption
            <input defaultValue={s.bannerCaption} onBlur={(e) => patchSettings({ bannerCaption: e.target.value })} />
          </label>
          <div className="settings-field">
            Banner image
            <div className="row-gap">
              <ImagePicker className="ghost-btn small" label="Change banner" onPick={(b) => patchSettings({ bannerImage: b })} onReset={() => patchSettings({ bannerImage: undefined })} />
            </div>
          </div>
          <div className="settings-field">
            Pixel plants
            <div className="row-gap">
              <ImagePicker className="ghost-btn small" label={s.plantGif ? 'Replace plant GIF' : 'Use my own GIF'} onPick={(b) => patchSettings({ plantGif: b })} onReset={() => patchSettings({ plantGif: undefined })} />
            </div>
          </div>
          <label>
            Spotify embed URL
            <input
              defaultValue={s.spotifyEmbedUrl}
              placeholder="https://open.spotify.com/embed/playlist/…"
              onBlur={(e) => {
                let u = e.target.value.trim();
                // accept a normal share link and turn it into an embed link
                const m = u.match(/open\.spotify\.com\/(playlist|album|track|show|episode)\/([A-Za-z0-9]+)/);
                if (m && !u.includes('/embed/')) u = `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0`;
                patchSettings({ spotifyEmbedUrl: u });
              }}
            />
          </label>
        </div>
        <h3>Page fonts</h3>
        <div className="font-table">
          {PAGES.map(([r, label]) => (
            <div key={r} className="row-gap">
              <span className="font-page-label">{label}</span>
              {(['sans', 'serif', 'mono'] as PageFont[]).map((f) => (
                <button key={f} type="button" className={`ghost-btn small font-page-${f} ${fontOf(r) === f ? 'on' : ''}`} onClick={() => patchSettings({ pageFonts: { ...s.pageFonts, [r]: f } })}>
                  {f === 'sans' ? 'Default' : f === 'serif' ? 'Serif' : 'Mono'}
                </button>
              ))}
            </div>
          ))}
        </div>

        <HeadingBar color="purple">🔔 Reminders</HeadingBar>
        <div className="row-gap">
          <label className="vs-check">
            <input
              type="checkbox"
              checked={!!s.remindersEnabled}
              onChange={async (e) => {
                if (e.target.checked && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
                  const p = await Notification.requestPermission();
                  if (p !== 'granted') return toast('Notifications are blocked in this browser.');
                }
                patchSettings({ remindersEnabled: e.target.checked, lastReminderDate: undefined });
              }}
            />
            Notify me about tasks due today at
          </label>
          <input type="time" aria-label="Reminder time" value={s.reminderTime ?? '07:30'} onChange={(e) => patchSettings({ reminderTime: e.target.value, lastReminderDate: undefined })} />
        </div>
        <p className="muted small">Works while the app is open or installed and running in the background.</p>

        <HeadingBar color="purple">🏷 Option colors</HeadingBar>
        <p className="muted small">Rename or recolor any select option. Subjects are edited on Academia → Subjects.</p>
        {OPTION_LISTS.map((l) => (
          <OptionListEditor key={l.id} id={l.id} name={LIST_NAMES[l.id] ?? l.id} />
        ))}

        <HeadingBar color="purple">🏫 School calendar 2026–27</HeadingBar>
        <SchoolCalendarEditor />

        <HeadingBar color="purple">🕘 Version history</HeadingBar>
        <History />

        <HeadingBar color="purple">☁️ Sync (optional)</HeadingBar>
        <SyncSettings />

        <HeadingBar color="purple">⌨ Shortcuts</HeadingBar>
        <button type="button" className="ghost-btn" onClick={ui.openShortcuts}>
          Show keyboard shortcuts
        </button>
      </div>
    </div>
  );
}

function OptionListEditor({ id, name }: { id: string; name: string }) {
  const opts = useOptions(id);
  return (
    <div className="option-list">
      <div className="option-list-name">{name}</div>
      <div className="option-list-items">
        {opts.map((o) => (
          <OptionChip key={o.id} listId={id} id={o.id} label={o.label} color={o.color} />
        ))}
      </div>
    </div>
  );
}

function OptionChip({ listId, id, label, color }: { listId: string; id: string; label: string; color: any }) {
  const pop = usePopover();
  const [name, setName] = useState(label);
  return (
    <>
      <button type="button" onClick={(e) => pop.toggle(e.currentTarget)} aria-label={`Edit ${label}`}>
        <Pill color={color}>{label}</Pill>
      </button>
      <Popover anchor={pop.anchor} open={pop.open} onClose={pop.close} width={230}>
        <div className="option-editor">
          <input value={name} aria-label="Option name" onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== label && updateOption(listId, id, { label: name.trim() })} />
          <div className="swatches">
            {NOTION_COLORS.map((c) => (
              <button key={c} type="button" className={`swatch ${c === color ? 'on' : ''}`} title={c} aria-label={`Color ${c}`} style={{ background: PILL[c].bg, color: PILL[c].text }} onClick={() => updateOption(listId, id, { color: c })}>
                A
              </button>
            ))}
          </div>
        </div>
      </Popover>
    </>
  );
}

function SchoolCalendarEditor() {
  const school = useSchoolDays();
  const months = [...new Set([...school.keys()].map((d) => d.slice(0, 7)))].sort();
  const [month, setMonth] = useState(() => {
    const now = new Date().toISOString().slice(0, 7);
    return months.includes(now) ? now : months[0] ?? now;
  });
  const days = [...school.values()].filter((d) => d.date.startsWith(month) && d.kind !== 'weekend').sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div>
      <div className="row-gap">
        <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
          {months.map((m) => (
            <option key={m} value={m}>
              {format(parseISO(`${m}-01`), 'MMMM yyyy')}
            </option>
          ))}
        </select>
        <span className="spacer" />
        <button
          type="button"
          className="ghost-btn small danger"
          onClick={async () => {
            if (!confirm('Regenerate the whole 2026–27 calendar? Your manual fixes will be lost.')) return;
            await db.schoolDays.clear();
            await db.schoolDays.bulkPut(generateSchoolCalendar());
          }}
        >
          Regenerate calendar
        </button>
      </div>
      <div className="school-list">
        {days.map((d) => (
          <SchoolRow key={d.date} date={d.date} />
        ))}
      </div>
    </div>
  );
}

function SchoolRow({ date }: { date: string }) {
  const school = useSchoolDays();
  const d = school.get(date);
  const pop = usePopover();
  return (
    <>
      <button type="button" className="school-row" onClick={(e) => pop.toggle(e.currentTarget)}>
        <span className="muted">{format(parseISO(date), 'EEE MMM d')}</span>
        <span>
          {d?.emoji} {d?.label}
        </span>
      </button>
      <Popover anchor={pop.anchor} open={pop.open} onClose={pop.close} width={280}>
        <SchoolDayEditor date={date} day={d} onDone={pop.close} />
      </Popover>
    </>
  );
}

function History() {
  const entries = useLiveQuery(() => db.history.orderBy('at').reverse().limit(60).toArray(), []) ?? [];
  const toast = useToast();
  if (!entries.length) return <p className="muted small">No changes yet. Every edit and delete is kept here (last 3,000) so you can roll back.</p>;
  return (
    <div className="history">
      {entries.map((e) => (
        <div key={e.id} className="history-row">
          <span className="muted small">{formatDistanceToNow(e.at)} ago</span>
          <span className="history-what">
            {e.action === 'delete' ? '🗑 Deleted' : '✎ Edited'} <b>{e.label || 'Untitled'}</b> <span className="muted">in {e.table}</span>
          </span>
          <button type="button" className="ghost-btn small" onClick={() => restoreHistory(e.id!).then(() => toast('Restored previous version ↺'))}>
            Restore this version
          </button>
        </div>
      ))}
    </div>
  );
}
