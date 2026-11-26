// Run with `npm test` (Node's built-in test runner; Node 22.6+ strips the TypeScript types).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSchoolCalendar } from '../src/db/schoolCalendar.ts';
import { parseQuickAdd } from '../src/features/tasks/parseQuickAdd.ts';
import { dateForGroup, parseNotionDateValue, relativeGroup } from '../src/lib/dates.ts';

const cal = new Map(generateSchoolCalendar().map((d) => [d.date, d]));

test('school calendar matches her Notion A/B days (PRD checks)', () => {
  assert.equal(cal.get('2026-11-26')?.label, 'Thanksgiving Break');
  assert.equal(cal.get('2027-05-13')?.ab, 'A');
  assert.equal(cal.get('2027-05-12')?.ab, 'B');
  assert.equal(cal.get('2027-04-15')?.ab, 'A');
  assert.equal(cal.get('2027-04-19')?.ab, 'B');
  assert.equal(cal.get('2026-08-12')?.kind, 'first');
  assert.equal(cal.get('2027-01-05')?.ab, 'B');
  assert.equal(cal.get('2027-05-14')?.kind, 'last');
  assert.equal(cal.get('2026-11-28')?.kind, 'weekend');
  assert.equal(cal.size, 276);
});

test('every school weekday alternates A/B, skipping holidays', () => {
  let prev: string | undefined;
  for (const d of generateSchoolCalendar()) {
    if (!d.ab) continue;
    if (d.date === '2027-01-05') prev = undefined; // anchor resets the count
    if (prev) assert.notEqual(d.ab, prev, `${d.date} repeats ${prev}`);
    prev = d.ab;
  }
});

const subjects = ['AP Statistics', 'AP Environmental Science', 'AP Art 3D', 'Dual Credit Literature', 'Dual Credit Economy', 'ISM', 'Architecture', 'College Apps', 'Personal/Self care', 'Social Event'].map(
  (label, i) => ({ id: `s${i}`, label, color: 'gray' as const }),
);
const types = ['Assignment / HW', 'Exam / Quiz', 'Retake', 'Notes / Study'].map((label) => ({ id: label, label, color: 'gray' as const }));
const qa = (s: string) => parseQuickAdd(s, subjects, types, '2026-11-26'); // a Thursday

test('quick add: the PRD example', () => {
  const p = qa('econ exam fri #Dual Credit Economy');
  assert.equal(p.title, 'econ exam');
  assert.equal(p.subjectId, 's4');
  assert.deepEqual(p.date, { start: '2026-11-27', hasTime: false });
});

test('quick add: abbreviations, types, times and repeats', () => {
  assert.equal(qa('hw #stats').subjectId, 's0');
  assert.equal(qa('quiz #apes').subjectId, 's1');
  assert.deepEqual(qa('stats hw tmr +hw').types, ['Assignment / HW']);
  assert.deepEqual(qa('essay 12/5 at 3pm').date, { start: '2026-12-05T15:00', hasTime: true });
  assert.equal(qa('clay dec 14').date?.start, '2026-12-14');
  const rep = qa('Lit replies every wednesday');
  assert.equal(rep.repeat, 'weekly');
  assert.equal(rep.date?.start, '2026-12-02');
  assert.equal(qa('stretch every A day').repeat, 'A');
  assert.equal(qa('read ch 4').date, undefined);
});

test('relative date groups for "Coming up..."', () => {
  const t = '2026-11-26';
  assert.equal(relativeGroup('2026-11-25', t), 'Overdue');
  assert.equal(relativeGroup('2026-11-26T09:00', t), 'Today');
  assert.equal(relativeGroup('2026-11-27', t), 'Tomorrow');
  assert.equal(relativeGroup('2026-11-28', t), 'This week');
  assert.equal(relativeGroup('2026-12-01', t), 'Next week');
  assert.equal(relativeGroup('2026-12-20', t), 'Later');
  assert.equal(relativeGroup(undefined, t), 'No date');
  assert.equal(dateForGroup('Tomorrow', t), '2026-11-27');
});

test('Notion CSV date formats', () => {
  assert.deepEqual(parseNotionDateValue('November 26, 2026'), { start: '2026-11-26', end: undefined, hasTime: false });
  assert.equal(parseNotionDateValue('November 27, 2026 3:00 PM')?.start, '2026-11-27T15:00');
  assert.equal(parseNotionDateValue('November 23, 2026 → November 27, 2026')?.end, '2026-11-27');
  assert.equal(parseNotionDateValue('@October 21, 2026')?.start, '2026-10-21');
  assert.equal(parseNotionDateValue('01/01/2023')?.start, '2023-01-01');
  assert.equal(parseNotionDateValue(''), undefined);
});
