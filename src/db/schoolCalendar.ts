// Generates the 2026–27 school calendar (PRD section 8). Pure functions, no deps.
import type { SchoolDay, SchoolDayKind } from './types';

export const SCHOOL_START = '2026-08-12';
export const SCHOOL_END = '2027-05-14';

type Exception = { label: string; kind: SchoolDayKind; emoji: string };

const HOLIDAY = '🏖️';
function range(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = parse(from); d <= parse(to); d = addDays(d, 1)) out.push(fmt(d));
  return out;
}

function buildExceptions(): Map<string, Exception> {
  const m = new Map<string, Exception>();
  const add = (dates: string[], label: string, kind: SchoolDayKind = 'holiday', emoji = HOLIDAY) =>
    dates.forEach((d) => {
      const dow = parse(d).getUTCDay();
      if (dow !== 0 && dow !== 6) m.set(d, { label, kind, emoji });
    });
  add(['2026-10-09', '2026-10-13'], 'Student Holiday');
  add(['2026-10-12'], 'Columbus Day / Holiday');
  add(range('2026-11-23', '2026-11-27'), 'Thanksgiving Break');
  add(range('2026-12-21', '2027-01-04'), 'Winter Break');
  add(['2027-01-18'], 'MLK Day / No School');
  add(['2027-02-12', '2027-02-15'], 'Professional Development');
  add(range('2027-03-15', '2027-03-19'), 'Spring Break');
  add(['2027-03-26', '2027-04-16'], 'Bad Weather Make-Up Day', 'makeup', '🌩️');
  add(['2027-04-30'], 'Student Holiday');
  add(['2027-05-14'], 'Last Day of School', 'last', '🎓');
  return m;
}

/** Anchors reset the A/B count. */
const ANCHORS: Record<string, { ab: 'A' | 'B'; label: string; kind: SchoolDayKind }> = {
  '2026-08-12': { ab: 'A', label: 'First Day of School', kind: 'first' },
  '2027-01-05': { ab: 'B', label: 'Classes Resume', kind: 'B' },
};

export const AB_EMOJI = { A: '🅰️', B: '🅱️' } as const;

export function generateSchoolCalendar(from = SCHOOL_START, to = SCHOOL_END): SchoolDay[] {
  const exceptions = buildExceptions();
  const days: SchoolDay[] = [];
  let next: 'A' | 'B' = 'A';
  for (let d = parse(from); d <= parse(to); d = addDays(d, 1)) {
    const iso = fmt(d);
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6) {
      days.push({ id: iso, date: iso, label: `Weekend (${dow === 6 ? 'Saturday' : 'Sunday'})`, kind: 'weekend', emoji: '📅' });
      continue;
    }
    const ex = exceptions.get(iso);
    if (ex) {
      days.push({ id: iso, date: iso, label: ex.label, kind: ex.kind, emoji: ex.emoji });
      continue; // exceptions do not advance the A/B count
    }
    const anchor = ANCHORS[iso];
    if (anchor) next = anchor.ab;
    const ab: 'A' | 'B' = next;
    days.push({
      id: iso,
      date: iso,
      label: anchor ? `${ab} DAY · ${anchor.label}` : `${ab} DAY`,
      kind: anchor?.kind === 'first' ? 'first' : ab,
      ab,
      emoji: AB_EMOJI[ab],
    });
    next = ab === 'A' ? 'B' : 'A';
  }
  return days;
}

export function schoolDayText(d: SchoolDay | undefined): string {
  if (!d) return '';
  return `${d.emoji} ${d.label}`;
}

export function isDayOff(d: SchoolDay | undefined): boolean {
  return !!d && (d.kind === 'holiday' || d.kind === 'weekend');
}

// --- tiny UTC date helpers (avoid TZ drift) ---
function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}
function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86400000);
}
function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}
