import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import { db } from '../db/schema';
import { addRow, mutateRow, uid, updateRow } from '../db/crud';
import type { Habit, HabitDay, Intentions } from '../db/types';
import { PageShell } from '../app/Layout';
import { GrayBlock, HeadingBar, HintQuote } from '../components/Blocks';
import { Database } from '../components/database/Database';
import type { DatabaseDef, PropDef, ViewDef } from '../components/database/types';
import { Checkbox } from '../components/Checkbox';
import { ProgressBar } from '../components/ProgressBar';
import { EditableText } from '../components/EditableText';
import { Modal } from '../components/Modal';
import { EmojiPicker } from '../components/Pickers';
import { useToday } from '../lib/hooks';
import { toISODate } from '../lib/dates';
import { dayScore, ensureToday, streaks } from '../features/habits/habits';
import { DEFAULT_KV } from '../db/seed';

const PINK = 'var(--pink)';

export function HabitTracker() {
  const today = useToday();
  useEffect(() => {
    ensureToday(today);
  }, [today]);
  const habits = useLiveQuery(() => db.habits.orderBy('order').toArray(), []) ?? [];
  const days = useLiveQuery(() => db.habitDays.toArray(), []) ?? [];
  const intentions = useLiveQuery(() => db.intentions.get('2027'), []);
  const [editOpen, setEditOpen] = useState(false);
  const active = habits.filter((h) => h.active);
  const todayRow = days.find((d) => d.date === today);
  const allDone = !!todayRow && active.length > 0 && dayScore(todayRow, habits) === 1;

  const { def, views } = useHabitDb(habits, today);

  return (
    <PageShell route="/habits">
      <HintQuote kvKey="habits.hint" fallback={DEFAULT_KV['habits.hint'] as any} />
      {intentions && <IntentionsBlock it={intentions} allDone={allDone} />}

      <div className="habit-stats">
        <h2 className="db-title">Habit streaks</h2>
        <div className="streaks">
          {active.map((h) => {
            const s = streaks(h.id, days, today);
            return (
              <div key={h.id} className="streak-card">
                <div className="streak-name">
                  {h.emoji} {h.name}
                </div>
                <div className="streak-nums">
                  <span title="Current streak">🔥 {s.current}</span>
                  <span className="muted" title="Best streak">
                    ⭐ best {s.best}
                  </span>
                </div>
              </div>
            );
          })}
          <button type="button" className="ghost-btn small" onClick={() => setEditOpen(true)}>
            ✎ Edit habits
          </button>
        </div>
        <Heatmap days={days} habits={habits} today={today} />
      </div>

      <Database
        def={def}
        views={views}
        title="Habits (Simple Stats)"
        hideNewButton
        headerExtra={
          <button
            type="button"
            className="ghost-btn small"
            onClick={async () => {
              // add the most recent missing day
              const have = new Set(days.map((d) => d.date));
              let d = parseISO(today);
              while (have.has(toISODate(d))) d = new Date(d.getTime() - 864e5);
              await db.habitDays.add({ id: uid(), date: toISODate(d), done: {}, createdAt: Date.now(), updatedAt: Date.now(), order: 0 });
            }}
          >
            + Add missing day
          </button>
        }
      />
      <EditHabits open={editOpen} onClose={() => setEditOpen(false)} habits={habits} today={today} />
    </PageShell>
  );
}

function IntentionsBlock({ it, allDone }: { it: Intentions; allDone: boolean }) {
  const save = (patch: Partial<Intentions>) => db.intentions.put({ ...it, ...patch });
  const list = (key: 'welcome' | 'remove') =>
    [0, 1, 2].map((i) => (
      <GrayBlock key={i}>
        <EditableText
          multiline
          value={it[key][i] ?? ''}
          placeholder="Write it here…"
          ariaLabel={`${key === 'welcome' ? 'Welcome' : 'Remove'} ${i + 1}`}
          onCommit={(v) => {
            const arr = [...it[key]];
            arr[i] = v;
            save({ [key]: arr } as Partial<Intentions>);
          }}
        />
      </GrayBlock>
    ));
  return (
    <>
      <HeadingBar>
        <span className={allDone ? 'bounce' : ''} key={String(allDone)}>
          🧸
        </span>{' '}
        My main goal for {it.year}
      </HeadingBar>
      <GrayBlock>
        <EditableText multiline value={it.mainGoal} ariaLabel="Main goal" onCommit={(mainGoal) => save({ mainGoal })} />
      </GrayBlock>
      <HeadingBar>🍰 3 things I want to welcome into my life</HeadingBar>
      {list('welcome')}
      <HeadingBar>🥐 3 things I want to remove from my life</HeadingBar>
      {list('remove')}
    </>
  );
}

function useHabitDb(habits: Habit[], today: string) {
  return useMemo(() => {
    const active = habits.filter((h) => h.active);
    const habitProps: PropDef<HabitDay>[] = habits.map((h) => ({
      key: `h_${h.id}`,
      name: h.name,
      type: 'checkbox',
      width: 64,
      narrow: true,
      get: (d) => !!d.done[h.id],
      set: (v, d) => ({ done: { ...d.done, [h.id]: v } }),
    }));
    const def: DatabaseDef<HabitDay> = {
      id: 'habitDays',
      table: db.habitDays,
      titleKey: 'name',
      open: 'peek',
      defaults: () => ({ date: today, done: {} }),
      emptyText: 'No days yet. Today’s card appears automatically 🌸',
      props: [
        { key: 'name', name: 'Name', type: 'title', width: 210, readOnly: true, get: (d) => `☀️ ${format(parseISO(d.date), 'MMMM d, yyyy')}` },
        { key: 'date', name: 'Date', type: 'date', width: 150 },
        ...habitProps,
        {
          key: 'score',
          name: 'Day Score',
          type: 'formula',
          width: 170,
          get: (d) => dayScore(d, habits),
          render: (d) => {
            const s = dayScore(d, habits);
            return <ProgressBar value={s} color={s === 1 ? PINK : undefined} />;
          },
        },
      ],
    };
    const views: ViewDef<HabitDay>[] = [
      {
        id: 'gallery',
        name: 'Gallery',
        type: 'gallery',
        compare: (a, b) => b.date.localeCompare(a.date),
        visible: ['name'],
        card: { render: (d) => <HabitCard day={d} habits={active} all={habits} today={today} /> },
      },
      {
        id: 'table',
        name: 'Table',
        type: 'table',
        compare: (a, b) => b.date.localeCompare(a.date),
        visible: ['name', ...active.map((h) => `h_${h.id}`), 'score'],
      },
    ];
    return { def, views };
  }, [habits, today]);
}

function HabitCard({ day, habits, all, today }: { day: HabitDay; habits: Habit[]; all: Habit[]; today: string }) {
  const score = dayScore(day, all);
  const list = habits.filter((h) => h.id in day.done || h.active);
  const full = score === 1 && list.length > 0;
  return (
    <div className={`habit-card ${day.date === today ? 'is-today' : ''}`}>
      <div className="card-title">
        ☀️ {format(parseISO(day.date), 'MMMM d, yyyy')}
        {day.date === today && <span className="today-tag">Today</span>}
      </div>
      <div className="habit-progress">
        <ProgressBar value={score} color={full ? PINK : undefined} />
        {full && (
          <span className="bounce" aria-label="All habits done!">
            🧸
          </span>
        )}
      </div>
      {list.map((h) => (
        <label key={h.id} className="habit-check" onClick={(e) => e.stopPropagation()}>
          <Checkbox checked={!!day.done[h.id]} onChange={(v) => mutateRow(db.habitDays, day.id, (cur) => ({ done: { ...cur.done, [h.id]: v } }))} label={h.name} />
          <span>{h.name}</span>
        </label>
      ))}
    </div>
  );
}

function Heatmap({ days, habits, today }: { days: HabitDay[]; habits: Habit[]; today: string }) {
  const [month, setMonth] = useState(() => startOfMonth(parseISO(today)));
  const byDate = new Map(days.map((d) => [d.date, d]));
  const cells = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
  const weeks: Date[][] = [];
  cells.forEach((d, i) => (i % 7 === 0 ? weeks.push([d]) : weeks[weeks.length - 1].push(d)));
  const level = (s: number) => (s <= 0 ? 0 : s < 0.34 ? 1 : s < 0.67 ? 2 : s < 1 ? 3 : 4);
  return (
    <div className="heatmap-wrap">
      <div className="cal-head">
        <span className="cal-title">Day Score · {format(month, 'MMMM yyyy')}</span>
        <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
          ‹
        </button>
        <button type="button" className="icon-btn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
          ›
        </button>
      </div>
      <div className="heatmap" role="grid" aria-label="Day score heatmap">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <span key={i} className="hm-dow" style={{ gridRow: i + 1, gridColumn: 1 }}>
            {d}
          </span>
        ))}
        {weeks.map((w, wi) =>
          w.map((d, di) => {
            const iso = toISODate(d);
            const rec = byDate.get(iso);
            const s = rec ? dayScore(rec, habits) : 0;
            const inMonth = isSameMonth(d, month);
            return (
              <span
                key={iso}
                role="gridcell"
                className={`hm-cell lv-${inMonth ? level(s) : 'x'} ${iso === today ? 'today' : ''}`}
                style={{ gridRow: di + 1, gridColumn: wi + 2 }}
                title={`${format(d, 'MMM d')}: ${rec ? Math.round(s * 100) + '%' : 'no record'}`}
              />
            );
          }),
        )}
      </div>
      <div className="hm-legend muted small">
        Less <span className="hm-cell lv-0" /> <span className="hm-cell lv-1" /> <span className="hm-cell lv-2" /> <span className="hm-cell lv-3" /> <span className="hm-cell lv-4" /> More
      </div>
    </div>
  );
}

function EditHabits({ open, onClose, habits, today }: { open: boolean; onClose: () => void; habits: Habit[]; today: string }) {
  const [name, setName] = useState('');
  return (
    <Modal open={open} onClose={onClose} title="Edit habits">
      <p className="muted small">Retiring a habit hides it from new days but keeps all its history and streaks.</p>
      <div className="habit-edit-list">
        {habits.map((h) => (
          <div key={h.id} className={`habit-edit ${h.active ? '' : 'retired'}`}>
            <EmojiPicker size="sm" value={h.emoji ?? '•'} onChange={(emoji) => updateRow(db.habits, h.id, { emoji })} />
            <EditableText value={h.name} ariaLabel="Habit name" onCommit={(n) => n.trim() && updateRow(db.habits, h.id, { name: n.trim() })} />
            <button
              type="button"
              className="ghost-btn small"
              onClick={() => updateRow(db.habits, h.id, h.active ? { active: false, retiredAt: today } : { active: true, retiredAt: undefined })}
            >
              {h.active ? 'Retire' : 'Bring back'}
            </button>
          </div>
        ))}
      </div>
      <form
        className="row-gap"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await addRow(db.habits, { name: name.trim(), active: true, startedOn: today });
          setName('');
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New habit" aria-label="New habit name" />
        <button type="submit" className="primary-btn small">
          Add habit
        </button>
      </form>
    </Modal>
  );
}
