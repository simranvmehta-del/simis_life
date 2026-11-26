import {
  addDays,
  addWeeks,
  differenceInCalendarDays,
  endOfWeek,
  format,
  isValid,
  parse,
  parseISO,
  startOfWeek,
} from 'date-fns';
import type { DateValue } from '../db/types';

export const WEEK_START = 0 as const; // Notion default: Sunday

export function toISODate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}
export function fromISO(s: string): Date {
  return parseISO(s);
}
export function datePart(s: string | undefined): string | undefined {
  return s ? s.slice(0, 10) : undefined;
}

/** Human date like Notion: "November 26, 2026" (+ time). */
export function formatDateValue(v: DateValue | undefined): string {
  if (!v?.start) return '';
  const f = (s: string) => {
    const d = parseISO(s);
    if (!isValid(d)) return s;
    return v.hasTime && s.length > 10 ? format(d, 'MMMM d, yyyy h:mm a') : format(d, 'MMMM d, yyyy');
  };
  return v.end ? `${f(v.start)} → ${f(v.end)}` : f(v.start);
}

export function formatShort(iso: string | undefined, pattern = 'MMMM d, yyyy'): string {
  if (!iso) return '';
  const d = parseISO(iso);
  return isValid(d) ? format(d, pattern) : iso;
}

export type RelGroup = 'Overdue' | 'Today' | 'Tomorrow' | 'This week' | 'Next week' | 'Later' | 'No date';
export const REL_GROUPS: RelGroup[] = ['Overdue', 'Today', 'Tomorrow', 'This week', 'Next week', 'Later', 'No date'];

export function relativeGroup(iso: string | undefined, today: string): RelGroup {
  if (!iso) return 'No date';
  const d = parseISO(iso.slice(0, 10));
  const t = parseISO(today);
  const diff = differenceInCalendarDays(d, t);
  if (diff < 0) return 'Overdue';
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (d <= endOfWeek(t, { weekStartsOn: WEEK_START })) return 'This week';
  const nextStart = startOfWeek(addWeeks(t, 1), { weekStartsOn: WEEK_START });
  if (d <= endOfWeek(nextStart, { weekStartsOn: WEEK_START })) return 'Next week';
  return 'Later';
}

/** Default date for "+ New page" in a relative group. */
export function dateForGroup(g: RelGroup, today: string): string | undefined {
  const t = parseISO(today);
  switch (g) {
    case 'Today':
      return today;
    case 'Tomorrow':
      return toISODate(addDays(t, 1));
    case 'This week': {
      const d = addDays(t, 2);
      return d <= endOfWeek(t, { weekStartsOn: WEEK_START }) ? toISODate(d) : today;
    }
    case 'Next week':
      return toISODate(addDays(startOfWeek(addWeeks(t, 1), { weekStartsOn: WEEK_START }), 1));
    case 'Later':
      return toISODate(addDays(startOfWeek(addWeeks(t, 2), { weekStartsOn: WEEK_START }), 1));
    default:
      return undefined;
  }
}

const NOTION_FORMATS = [
  'MMMM d, yyyy h:mm a',
  'MMMM d, yyyy',
  'MMM d, yyyy h:mm a',
  'MMM d, yyyy',
  'MM/dd/yyyy h:mm a',
  'MM/dd/yyyy',
  'M/d/yyyy',
  'yyyy-MM-dd HH:mm',
  'yyyy-MM-dd',
  'yyyy/MM/dd',
  'd MMMM yyyy',
];

/** Parse a single Notion CSV date string. Returns ISO (date or date+time) or undefined. */
export function parseLooseDate(raw: string): { iso: string; hasTime: boolean } | undefined {
  let s = raw.trim().replace(/^@/, '').replace(/\s*\([A-Z]{2,5}\)\s*$/, '').replace(/\s+GMT[+-]\d+$/, '');
  if (!s) return undefined;
  for (const f of NOTION_FORMATS) {
    const d = parse(s, f, new Date());
    if (isValid(d)) {
      const hasTime = /h|H/.test(f);
      return { iso: hasTime ? format(d, "yyyy-MM-dd'T'HH:mm") : format(d, 'yyyy-MM-dd'), hasTime };
    }
  }
  const d = new Date(s);
  if (isValid(d)) return { iso: format(d, 'yyyy-MM-dd'), hasTime: false };
  return undefined;
}

export function parseNotionDateValue(raw: string): DateValue | undefined {
  if (!raw?.trim()) return undefined;
  const [a, b] = raw.split('→').map((x) => x.trim());
  const s = parseLooseDate(a);
  if (!s) return undefined;
  const e = b ? parseLooseDate(b) : undefined;
  return { start: s.iso, end: e?.iso, hasTime: s.hasTime };
}
