import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { db } from '../../db/schema';
import { uid } from '../../db/crud';
import type { Habit, HabitDay } from '../../db/types';

const startOf = (h: Habit) => h.startedOn ?? format(new Date(h.createdAt), 'yyyy-MM-dd');

/** Habits that count for a given day (active then, or explicitly recorded that day). */
export function habitsForDay(habits: Habit[], day: HabitDay): Habit[] {
  return habits.filter((h) => {
    if (h.retiredAt && day.date >= h.retiredAt) return h.id in day.done;
    return h.id in day.done || startOf(h) <= day.date || day.date >= format(new Date(), 'yyyy-MM-dd');
  });
}

/** "Day Score" = done / habits that count that day. */
export function dayScore(day: HabitDay, habits: Habit[]): number {
  const list = habitsForDay(habits, day).filter((h) => h.active || h.id in day.done);
  if (!list.length) return 0;
  return list.filter((h) => day.done[h.id]).length / list.length;
}

/** Make sure today's card exists (replaces Notion's "@Today" template). */
export async function ensureToday(today: string) {
  const exists = await db.habitDays.where('date').equals(today).first();
  if (!exists) {
    try {
      await db.habitDays.add({ id: uid(), date: today, done: {}, createdAt: Date.now(), updatedAt: Date.now(), order: 0 });
    } catch {
      /* another tab created it */
    }
  }
}

export interface Streak {
  current: number;
  best: number;
}

export function streaks(habitId: string, days: HabitDay[], today: string): Streak {
  const doneDates = new Set(days.filter((d) => d.done[habitId]).map((d) => d.date));
  // current: count back from today (or yesterday if today not ticked yet)
  let cur = 0;
  let d = parseISO(today);
  if (!doneDates.has(today)) d = addDays(d, -1);
  while (doneDates.has(format(d, 'yyyy-MM-dd'))) {
    cur++;
    d = addDays(d, -1);
  }
  // best: longest run of consecutive dates
  const sorted = [...doneDates].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const s of sorted) {
    run = prev && differenceInCalendarDays(parseISO(s), parseISO(prev)) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = s;
  }
  return { current: cur, best: Math.max(best, cur) };
}
