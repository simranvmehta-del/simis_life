import { useMemo } from 'react';
import { addDays, parseISO } from 'date-fns';
import { db } from '../../db/schema';
import { addRow } from '../../db/crud';
import type { Task } from '../../db/types';
import type { DatabaseDef, ViewDef } from '../../components/database/types';
import { dateForGroup, REL_GROUPS, relativeGroup, toISODate, type RelGroup } from '../../lib/dates';
import { useOptions } from '../../lib/hooks';
import { ABBadge } from '../../lib/school';

export const tasksDef: DatabaseDef<Task> = {
  id: 'tasks',
  table: db.tasks,
  titleKey: 'title',
  open: 'peek',
  bodyKey: 'notes',
  bodyPlaceholder: 'Notes… paste emails, links, anything',
  emptyText: 'No tasks here. Press N to add one 🧸',
  defaults: () => ({ title: '', completed: false, types: [], notes: '' }),
  dim: (t) => t.completed,
  props: [
    { key: 'completed', name: 'Completed', type: 'checkbox', width: 53 },
    { key: 'subjectId', name: 'Unit/Subject', type: 'select', options: 'subjects', width: 107 },
    {
      key: 'title',
      name: 'Title',
      type: 'title',
      width: 205,
      extra: (t) => (t.repeat && t.repeat !== 'none' ? <span className="mini-badge" title={`Repeats: ${t.repeat}`}>🔁</span> : null),
    },
    {
      key: 'date',
      name: 'Date',
      type: 'daterange',
      width: 123,
      danger: (t) => !t.completed && !!t.date && t.date.start.slice(0, 10) < todayStr(),
      extra: (t) => <ABBadge date={t.date?.start} />,
    },
    { key: 'types', name: 'Task', type: 'multi', options: 'task.types', width: 114 },
    { key: 'notes', name: 'Notes', type: 'rich', width: 660 },
    { key: 'repeat', name: 'Repeat', type: 'select', options: 'task.repeat', width: 120 },
  ],
  onChange: async (row, patch) => {
    if (patch.completed === true && row.repeat && row.repeat !== 'none') await spawnNextOccurrence(row);
  },
};

function todayStr() {
  const d = new Date();
  return toISODate(d);
}

/** Recurring tasks: when one is completed, create the next occurrence. */
export async function spawnNextOccurrence(t: Task) {
  const start = t.date?.start ?? todayStr();
  const base = parseISO(start.slice(0, 10));
  let next: Date | undefined;
  switch (t.repeat) {
    case 'daily':
      next = addDays(base, 1);
      break;
    case 'weekdays':
      next = addDays(base, 1);
      while (next.getDay() === 0 || next.getDay() === 6) next = addDays(next, 1);
      break;
    case 'weekly':
      next = addDays(base, 7);
      break;
    case 'A':
    case 'B': {
      const days = await db.schoolDays.where('date').above(start.slice(0, 10)).sortBy('date');
      const hit = days.find((d) => d.ab === t.repeat);
      next = hit ? parseISO(hit.date) : undefined;
      break;
    }
  }
  if (!next) return;
  const iso = toISODate(next);
  const shift = (s: string) => iso + s.slice(10);
  const exists = await db.tasks.filter((x) => x.title === t.title && !x.completed && x.date?.start.slice(0, 10) === iso).count();
  if (exists) return;
  await addRow(db.tasks, {
    title: t.title,
    completed: false,
    subjectId: t.subjectId,
    types: t.types,
    repeat: t.repeat,
    notes: '',
    date: t.date ? { ...t.date, start: shift(t.date.start), end: t.date.end ? toISODate(addDays(next, (parseISO(t.date.end.slice(0, 10)).getTime() - base.getTime()) / 864e5)) + t.date.end.slice(10) : undefined } : { start: iso, hasTime: false },
  });
}

export function useTaskViews(): ViewDef<Task>[] {
  const subjects = useOptions('subjects');
  return useMemo(() => {
    const colorOf = (t: Task) => subjects.find((s) => s.id === t.subjectId)?.color;
    const cols = ['completed', 'subjectId', 'title', 'date', 'types', 'notes'];
    return [
      {
        id: 'coming',
        name: 'Coming up...',
        type: 'table',
        icon: '⏳',
        filter: (t) => !t.completed,
        sort: [{ key: 'date', dir: 'asc' }],
        group: {
          by: (t, ctx) => relativeGroup(t.date?.start, ctx.today),
          order: REL_GROUPS,
          hideEmpty: true,
          newRowFor: (g, ctx) => {
            if (g === 'Overdue') return null;
            const d = dateForGroup(g as RelGroup, ctx.today);
            return d ? { date: { start: d, hasTime: false } } : {};
          },
        },
        visible: cols,
      },
      {
        id: 'calendar',
        name: 'Calendar',
        type: 'calendar',
        icon: '🗓',
        sort: [{ key: 'date', dir: 'asc' }],
        calendarKey: 'date',
        pillColor: colorOf,
        visible: ['title'],
      },
      {
        id: 'all',
        name: 'Table',
        type: 'table',
        icon: '▦',
        sort: [{ key: 'date', dir: 'desc' }],
        visible: cols,
      },
    ];
  }, [subjects]);
}
