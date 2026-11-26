import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { db } from '../../db/schema';
import type { SchoolDay, SchoolDayKind } from '../../db/types';
import { useToday } from '../../lib/hooks';
import { useSchoolDay } from '../../lib/school';
import { Popover, usePopover } from '../../components/Popover';

/** "Today" card: today's school-day label (synced block on Home + Academia). Click to fix drift. */
export function TodayCard() {
  const today = useToday();
  const day = useSchoolDay(today);
  const pop = usePopover();
  return (
    <>
      <button type="button" className={`today-card ${day?.ab ? `ab-${day.ab}` : ''}`} onClick={(e) => pop.toggle(e.currentTarget)} aria-label="Today's school day (click to edit)">
        <span className="today-label">{day ? `${day.emoji} ${day.label}` : '☀️ No school today'}</span>
        <span className="today-date">{format(parseISO(today), 'EEEE, MMMM d')}</span>
      </button>
      <Popover anchor={pop.anchor} open={pop.open} onClose={pop.close} width={280}>
        <SchoolDayEditor date={today} day={day} onDone={pop.close} />
      </Popover>
    </>
  );
}

const KINDS: { kind: SchoolDayKind; emoji: string; label: string; ab?: 'A' | 'B' }[] = [
  { kind: 'A', emoji: '🅰️', label: 'A DAY', ab: 'A' },
  { kind: 'B', emoji: '🅱️', label: 'B DAY', ab: 'B' },
  { kind: 'holiday', emoji: '🏖️', label: 'Holiday' },
  { kind: 'makeup', emoji: '🌩️', label: 'Bad Weather Make-Up Day' },
  { kind: 'weekend', emoji: '📅', label: 'Weekend' },
  { kind: 'last', emoji: '🎓', label: 'Last Day of School' },
];

export function SchoolDayEditor({ date, day, onDone }: { date: string; day?: SchoolDay; onDone?: () => void }) {
  const [label, setLabel] = useState(day?.label ?? '');
  const save = async (patch: Partial<SchoolDay>) => {
    const base: SchoolDay = day ?? { id: date, date, label: '', kind: 'holiday', emoji: '🏖️' };
    await db.schoolDays.put({ ...base, ...patch });
  };
  return (
    <div className="sd-editor">
      <div className="menu-hint">Day type for {format(parseISO(date), 'MMM d, yyyy')}</div>
      <div className="sd-kinds">
        {KINDS.map((k) => (
          <button
            key={k.kind}
            type="button"
            className={`ghost-btn small ${day?.kind === k.kind ? 'on' : ''}`}
            onClick={() => {
              setLabel(k.label);
              save({ kind: k.kind, emoji: k.emoji, label: k.label, ab: k.ab });
            }}
          >
            {k.emoji} {k.label}
          </button>
        ))}
      </div>
      <label className="sd-label">
        Label
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={() => label !== day?.label && save({ label })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              save({ label });
              onDone?.();
            }
          }}
        />
      </label>
    </div>
  );
}
