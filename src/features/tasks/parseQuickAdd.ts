import { addDays, addWeeks, format, isValid, nextDay, parse, startOfWeek, type Day } from 'date-fns';
import type { DateValue, Option, Repeat } from '../../db/types';

export interface ParsedTask {
  title: string;
  date?: DateValue;
  subjectId?: string;
  types: string[];
  repeat?: Repeat;
}

const DAYS: Record<string, Day> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};
const DAY_RE = Object.keys(DAYS).sort((a, b) => b.length - a.length).join('|');
const MONTHS = 'jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december';

const iso = (d: Date) => format(d, 'yyyy-MM-dd');

function upcoming(day: Day, today: Date): Date {
  return today.getDay() === day ? today : nextDay(today, day);
}

/** Find the subject whose name best matches the text after '#'. */
function matchSubject(after: string, subjects: Option[]): { opt: Option; len: number } | undefined {
  const lower = after.toLowerCase();
  // 1) longest full-name prefix match: "#Dual Credit Economy"
  const full = subjects
    .filter((s) => lower.startsWith(s.label.toLowerCase()))
    .sort((a, b) => b.label.length - a.label.length)[0];
  if (full) return { opt: full, len: full.label.length };
  // 2) first word fuzzy: "#econ", "#stats", "#apes" (initials)
  const word = lower.match(/^[^\s#+]+/)?.[0];
  if (!word) return undefined;
  const initials = (s: string) => s.split(/[\s/]+/).map((w) => w[0]).join('').toLowerCase();
  const fuzzy =
    subjects.find((s) => s.label.toLowerCase().split(/[\s/]+/).some((w) => w.startsWith(word))) ??
    subjects.find((s) => s.label.toLowerCase().includes(word)) ??
    subjects.find((s) => initials(s.label) === word) ??
    subjects.find((s) =>
      s.label
        .toLowerCase()
        .split(/[\s/]+/)
        .some((w, i, ws) => w[0] === word[0] && isSubsequence(word, ws.slice(i).join(''))),
    );
  return fuzzy ? { opt: fuzzy, len: word.length } : undefined;
}

export function parseQuickAdd(input: string, subjects: Option[], types: Option[], todayISO: string): ParsedTask {
  const today = parse(todayISO, 'yyyy-MM-dd', new Date());
  let s = ` ${input} `;
  const out: ParsedTask = { title: '', types: [] };

  // --- subject: #Name ---
  const hash = s.indexOf('#');
  if (hash >= 0) {
    const m = matchSubject(s.slice(hash + 1), subjects);
    if (m) {
      out.subjectId = m.opt.id;
      s = s.slice(0, hash) + ' ' + s.slice(hash + 1 + m.len);
    }
  }

  // --- task types: +exam, +hw ---
  s = s.replace(/\s\+([\w/-]+)/g, (all, w: string) => {
    const t = types.find((o) => o.label.toLowerCase().split(/[\s/]+/).some((x) => x && x.startsWith(w.toLowerCase())));
    if (!t) return all;
    if (!out.types.includes(t.id)) out.types.push(t.id);
    return ' ';
  });

  // --- repeat ---
  const rep: [RegExp, Repeat, ((t: Date) => Date)?][] = [
    [/\s(every\s+a[\s-]?day)\b/i, 'A'],
    [/\s(every\s+b[\s-]?day)\b/i, 'B'],
    [/\s(every\s*weekday|weekdays)\b/i, 'weekdays'],
    [/\s(every\s*day|daily)\b/i, 'daily'],
    [/\s(every\s*week|weekly)\b/i, 'weekly'],
  ];
  for (const [re, r] of rep) {
    if (re.test(s)) {
      out.repeat = r;
      s = s.replace(re, ' ');
      break;
    }
  }
  const everyDay = s.match(new RegExp(`\\s(every\\s+(${DAY_RE}))\\b`, 'i'));
  let date: Date | undefined;
  if (everyDay) {
    out.repeat = 'weekly';
    date = upcoming(DAYS[everyDay[2].toLowerCase()], today);
    s = s.replace(everyDay[1], ' ');
  }

  // --- time: "at 3pm", "3:30pm", "15:00" ---
  let time: string | undefined;
  const tm = s.match(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ?? s.match(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (tm) {
    let h = Number(tm[1]);
    const min = Number(tm[2] ?? 0);
    const ap = tm[3]?.toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    time = `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    s = s.replace(tm[0], ' ');
  }

  // --- date ---
  if (!date) {
    const rules: [RegExp, (m: RegExpMatchArray) => Date | undefined][] = [
      [/\s(today|tod|tonight)\b/i, () => today],
      [/\s(tomorrow|tmrw|tmr|tom)\b/i, () => addDays(today, 1)],
      [/\s(next\s+week)\b/i, () => addDays(startOfWeek(addWeeks(today, 1)), 1)],
      [/\sin\s+(\d+)\s+(day|days|week|weeks)\b/i, (m) => (m[2].startsWith('week') ? addWeeks(today, +m[1]) : addDays(today, +m[1]))],
      [new RegExp(`\\snext\\s+(${DAY_RE})\\b`, 'i'), (m) => addDays(upcoming(DAYS[m[1].toLowerCase()], today), 7)],
      [new RegExp(`\\s(?:on\\s+|by\\s+|due\\s+)?(${DAY_RE})\\b`, 'i'), (m) => upcoming(DAYS[m[1].toLowerCase()], today)],
      [/\s(\d{4}-\d{2}-\d{2})\b/, (m) => parse(m[1], 'yyyy-MM-dd', today)],
      [/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m) => {
        let y = m[3] ? Number(m[3]) : today.getFullYear();
        if (y < 100) y += 2000;
        let d = new Date(y, Number(m[1]) - 1, Number(m[2]));
        if (!m[3] && d < today) d = new Date(y + 1, Number(m[1]) - 1, Number(m[2]));
        return d;
      }],
      [new RegExp(`\\s(${MONTHS})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'i'), (m) => monthDay(m[1], m[2], m[3], today)],
      [new RegExp(`\\s(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS})(?:\\s+(\\d{4}))?\\b`, 'i'), (m) => monthDay(m[2], m[1], m[3], today)],
    ];
    for (const [re, fn] of rules) {
      const m = s.match(re);
      if (m) {
        const d = fn(m);
        if (d && isValid(d)) {
          date = d;
          s = s.replace(m[0], ' ');
          break;
        }
      }
    }
  }
  if (!date && time) date = today;
  if (!date && out.repeat && out.repeat !== 'weekly') date = today;
  if (date) out.date = { start: time ? `${iso(date)}T${time}` : iso(date), hasTime: !!time };

  out.title = s.replace(/\s+/g, ' ').trim();
  return out;
}

function isSubsequence(needle: string, hay: string): boolean {
  let i = 0;
  for (const ch of hay) if (ch === needle[i]) i++;
  return i === needle.length;
}

function monthDay(mon: string, day: string, year: string | undefined, today: Date): Date | undefined {
  const y = year ? Number(year) : today.getFullYear();
  const d = parse(`${mon.slice(0, 3)} ${day} ${y}`, 'MMM d yyyy', today);
  if (!isValid(d)) return undefined;
  if (!year && d < today) return parse(`${mon.slice(0, 3)} ${day} ${y + 1}`, 'MMM d yyyy', today);
  return d;
}
