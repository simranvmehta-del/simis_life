import Papa from 'papaparse';
import { db } from './schema';
import { addRow, uid } from './crud';
import { createOption } from '../lib/hooks';
import { parseLooseDate, parseNotionDateValue } from '../lib/dates';
import { textToHtml } from '../components/RichText';
import type { Book, BookRating, Contact, HabitDay, SchoolDay, SchoolDayKind, Task } from './types';

export type ImportKind = 'tasks' | 'books' | 'habits' | 'jobs' | 'schooldays' | 'challenges';

const norm = (s: string) => s.replace(/^﻿/, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Field → accepted Notion column names (matched case/punctuation-insensitively). */
const FIELDS: Record<ImportKind, Record<string, string[]>> = {
  tasks: {
    title: ['Title', 'Name', 'Task name'],
    completed: ['Completed', 'Done', 'Complete', 'Status'],
    date: ['Date', 'Due', 'Due Date', 'Due date'],
    subject: ['Unit/Subject', 'Subject', 'Unit', 'Class'],
    types: ['Task', 'Type', 'Tags', 'Task Type'],
    notes: ['Notes', 'Note', 'Description'],
  },
  books: {
    name: ['Name', 'Title', 'Book', 'Book Title'],
    author: ['Author', 'Authors', 'Author(s)'],
    status: ['Status', 'Reading Status'],
    rating: ['Rating', 'Stars'],
    genres: ['Genre(s)', 'Genre', 'Genres'],
    format: ['Format'],
    ageCategory: ['Age Category', 'Age'],
    edition: ['Edition', 'Editions', 'Special Edition'],
    representation: ['Representation', 'Rep'],
    pages: ['Pages', 'Total Pages', 'Page Count', 'Page Total'],
    currentPage: ['Current Page', 'Page', 'Pages Read', 'Current page'],
    dateRead: ['Date Read', 'Finished', 'Date Finished', 'Date Completed'],
    yearPublished: ['Year Published', 'Published', 'Publication Year', 'Year'],
    series: ['Series Title', 'Series'],
    cover: ['Cover', 'Book Cover', 'Image'],
    numberInSeries: ['Number in Series', '# in Series', 'Series Number', 'Book Number'],
    bookBox: ['Book Box', 'Bookbox'],
    dontOwn: ["Don't Own", 'Dont Own', 'Do not own'],
    toReread: ['To Reread', 'Reread', 'To Re-read'],
    triggerWarnings: ['Trigger Warnings', 'TW', 'Content Warnings'],
    readingChallenges: ['Reading Challenges', 'Reading Challenge', 'Challenges', 'Challenge'],
    review: ['Review', 'Notes', 'Thoughts'],
  },
  habits: {
    name: ['Name', 'Title', 'Day'],
    date: ['Date', 'Day Date'],
  },
  jobs: {
    company: ['Company', 'Organisation', 'Organization'],
    position: ['Position', 'Role', 'Title'],
    name: ['Name', 'Contact', 'Person'],
    status: ['Status'],
    relationship: ['Relationship'],
    date: ['Date', 'Contacted', 'Date Contacted'],
    areas: ['Area', 'Areas', 'Field'],
    notes: ['Notes'],
    email: ['Email', 'E-mail'],
    website: ['Website', 'URL', 'Link'],
    others: ['Others', 'Other'],
  },
  schooldays: {
    label: ['Day Type', 'Day', 'Label', 'Name'],
    date: ['Date'],
  },
  challenges: {
    name: ['Name', 'Challenge'],
    target: ['Reading Goal', 'Goal', 'Target'],
    books: ['Library', 'Books'],
    start: ['Start Date', 'Start'],
  },
};

const IGNORE_HABIT_COLS = ['name', 'title', 'day', 'date', 'dayscore', 'score', 'created', 'createdtime', 'lastedited', 'lasteditedtime', 'progress'];

export interface ImportPreview {
  kind: ImportKind;
  headers: string[];
  mapping: Record<string, string | undefined>; // field -> header
  unmapped: string[];
  rows: Record<string, string>[];
  habitColumns?: string[];
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const res = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), { header: true, skipEmptyLines: 'greedy' });
  return { headers: (res.meta.fields ?? []).map((h) => h.trim()), rows: res.data };
}

export function detectKind(headers: string[]): ImportKind {
  const h = new Set(headers.map(norm));
  if (h.has('daytype')) return 'schooldays';
  if (h.has('readinggoal')) return 'challenges';
  if (h.has('company') || h.has('relationship')) return 'jobs';
  if (h.has('author') || h.has('genres') || h.has('daterend') || h.has('dateread')) return 'books';
  if (h.has('unitsubject') || h.has('completed') || h.has('task')) return 'tasks';
  if (h.has('dayscore') || headers.some((x) => /night time routine|typing practice|gallon/i.test(x))) return 'habits';
  return 'tasks';
}

export function buildPreview(text: string, kind?: ImportKind): ImportPreview {
  const { headers, rows } = parseCsv(text);
  const k = kind ?? detectKind(headers);
  const mapping: Record<string, string | undefined> = {};
  const used = new Set<string>();
  for (const [field, aliases] of Object.entries(FIELDS[k])) {
    const hit = aliases.map(norm).map((a) => headers.find((h) => norm(h) === a && !used.has(h))).find(Boolean);
    if (hit) used.add(hit);
    mapping[field] = hit;
  }
  const unmapped = headers.filter((h) => !used.has(h));
  const preview: ImportPreview = { kind: k, headers, mapping, unmapped, rows };
  if (k === 'habits') preview.habitColumns = unmapped.filter((h) => !IGNORE_HABIT_COLS.includes(norm(h)));
  return preview;
}

// ---------- value parsers ----------
const truthy = (v: string | undefined) => /^(yes|true|checked|✓|✔|x|1|__yes__|done|complete|completed)$/i.test((v ?? '').trim());
/** Notion relations look like "Name (https://www.notion.so/…)" or "Name (Name%20abc123.md)". */
const stripRelation = (v: string) =>
  v
    .replace(/\s*\((?:https?:\/\/|[^)]*\.md\b)[^)]*\)/g, '')
    .replace(/%[0-9A-F]{2}/gi, (m) => {
      try {
        return decodeURIComponent(m);
      } catch {
        return m;
      }
    })
    .trim();
const splitMulti = (v: string | undefined) =>
  (v ?? '')
    .split(/,(?![^(]*\))/)
    .map((s) => stripRelation(s).trim())
    .filter((s) => s && s !== 'Untitled');

/** Book covers exported from Notion are bundled in /books/; load one as a Blob if it exists. */
async function coverBlob(file: string): Promise<Blob | undefined> {
  const name = file.split(',')[0].trim().split('/').pop();
  if (!name || !/\.(png|jpe?g|gif|webp)$/i.test(name)) return undefined;
  try {
    const r = await fetch(`/books/${encodeURIComponent(decodeURIComponent(name))}`);
    if (!r.ok || !(r.headers.get('content-type') ?? '').startsWith('image/')) return undefined;
    return await r.blob();
  } catch {
    return undefined;
  }
}

const SCHOOL_KIND: [RegExp, SchoolDayKind][] = [
  [/first day/i, 'first'],
  [/last day/i, 'last'],
  [/make-?up/i, 'makeup'],
  [/weekend/i, 'weekend'],
  [/\bA DAY\b/i, 'A'],
  [/\bB DAY\b/i, 'B'],
];
const num = (v: string | undefined) => {
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return v && String(v).trim() !== '' && isFinite(n) ? n : undefined;
};

const SUBJECT_FIXES: Record<string, string> = { 'dual credit liturature': 'Dual Credit Literature' };

async function optionId(source: string, label: string, cache: Map<string, string>): Promise<string> {
  const key = `${source}:${label.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key)!;
  let id: string | undefined;
  if (source === 'subjects') {
    const s = (await db.subjects.toArray()).find((x) => x.name.toLowerCase() === label.toLowerCase());
    id = s?.id;
  } else if (source === 'series') {
    id = (await db.series.toArray()).find((x) => x.name.toLowerCase() === label.toLowerCase())?.id;
  } else if (source === 'challenges') {
    id = (await db.challenges.toArray()).find((x) => x.name.toLowerCase() === label.toLowerCase())?.name;
  } else {
    id = (await db.optionLists.get(source))?.options.find((o) => o.label.toLowerCase() === label.toLowerCase() || o.id.toLowerCase() === label.toLowerCase())?.id;
  }
  if (!id) id = (await createOption(source, label)).id;
  cache.set(key, id);
  return id;
}

function parseRating(v: string | undefined): BookRating | undefined {
  if (!v?.trim()) return undefined;
  if (/dnf/i.test(v)) return 'DNF';
  const stars = (v.match(/[⭐★]/g) ?? []).length;
  if (stars >= 1 && stars <= 5) return String(stars) as BookRating;
  const n = parseInt(v, 10);
  if (n >= 1 && n <= 5) return String(n) as BookRating;
  return undefined;
}

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
}

export async function runImport(p: ImportPreview): Promise<ImportResult> {
  const m = p.mapping;
  const get = (r: Record<string, string>, f: string) => (m[f] ? (r[m[f]!] ?? '').trim() : '');
  const cache = new Map<string, string>();
  const res: ImportResult = { added: 0, updated: 0, skipped: 0 };

  if (p.kind === 'tasks') {
    const existing = await db.tasks.toArray();
    const seen = new Set(existing.map((t) => `${t.title.toLowerCase()}|${t.date?.start ?? ''}`));
    for (const r of p.rows) {
      const title = get(r, 'title');
      if (!title) {
        res.skipped++;
        continue;
      }
      const date = parseNotionDateValue(get(r, 'date'));
      const sig = `${title.toLowerCase()}|${date?.start ?? ''}`;
      if (seen.has(sig)) {
        res.skipped++;
        continue;
      }
      seen.add(sig);
      let subjectId: string | undefined;
      const subj = stripRelation(get(r, 'subject'));
      if (subj) subjectId = await optionId('subjects', SUBJECT_FIXES[subj.toLowerCase()] ?? subj, cache);
      const types: string[] = [];
      for (const t of splitMulti(get(r, 'types'))) types.push(await optionId('task.types', t, cache));
      const task: Partial<Task> = {
        title,
        completed: truthy(get(r, 'completed')),
        date,
        subjectId,
        types,
        notes: textToHtml(get(r, 'notes')),
      };
      await addRow(db.tasks, task);
      res.added++;
    }
  }

  if (p.kind === 'books') {
    const existing = await db.books.toArray();
    const key = (n: string, a: string) => `${n.toLowerCase()}|${a.toLowerCase()}`;
    const byKey = new Map(existing.map((b) => [key(b.name, b.author), b]));
    for (const r of p.rows) {
      const name = stripRelation(get(r, 'name'));
      if (!name) {
        res.skipped++;
        continue;
      }
      const multi = async (field: string, source: string) => {
        const out: string[] = [];
        for (const x of splitMulti(get(r, field))) out.push(await optionId(source, x, cache));
        return out;
      };
      const single = async (field: string, source: string) => {
        const v = stripRelation(get(r, field));
        return v ? optionId(source, v, cache) : undefined;
      };
      const seriesName = splitMulti(get(r, 'series'))[0];
      const book: Partial<Book> = {
        name,
        author: stripRelation(get(r, 'author')),
        status: (await single('status', 'book.status')) ?? 'Not Read',
        rating: parseRating(get(r, 'rating')),
        genres: await multi('genres', 'book.genres'),
        format: await single('format', 'book.format'),
        ageCategory: await single('ageCategory', 'book.age'),
        edition: await multi('edition', 'book.edition'),
        representation: await multi('representation', 'book.rep'),
        pages: num(get(r, 'pages')),
        currentPage: num(get(r, 'currentPage')),
        dateRead: parseLooseDate(get(r, 'dateRead').split('→')[0] ?? '')?.iso.slice(0, 10),
        yearPublished: num(get(r, 'yearPublished')),
        seriesId: seriesName ? await optionId('series', seriesName, cache) : undefined,
        numberInSeries: num(get(r, 'numberInSeries')),
        bookBox: truthy(get(r, 'bookBox')),
        dontOwn: truthy(get(r, 'dontOwn')),
        toReread: truthy(get(r, 'toReread')),
        triggerWarnings: get(r, 'triggerWarnings'),
        readingChallenges: await multi('readingChallenges', 'challenges'),
        review: textToHtml(get(r, 'review')),
      };
      const cover = get(r, 'cover') ? await coverBlob(get(r, 'cover')) : undefined;
      if (cover) book.cover = cover;
      const prev = byKey.get(key(name, book.author ?? ''));
      if (prev) {
        await db.books.put({ ...prev, ...book, cover: prev.cover ?? cover, updatedAt: Date.now() } as Book);
        res.updated++;
      } else {
        await addRow(db.books, book);
        res.added++;
      }
    }
  }

  if (p.kind === 'habits') {
    const habits = await db.habits.toArray();
    const colToHabit = new Map<string, string>();
    for (const col of p.habitColumns ?? []) {
      // only treat as a habit column if it looks like a checkbox column
      const vals = p.rows.map((r) => (r[col] ?? '').trim()).filter(Boolean);
      if (vals.length && !vals.every((v) => /^(yes|no|true|false|__yes__|__no__|✓|✔|x)$/i.test(v))) continue;
      let h = habits.find((x) => norm(x.name) === norm(col));
      if (!h) {
        h = await addRow(db.habits, { name: col, active: true });
        habits.push(h);
      }
      colToHabit.set(col, h.id);
    }
    for (const r of p.rows) {
      const raw = get(r, 'date') || get(r, 'name').replace(/^[^\p{L}\p{N}@]+/u, '');
      const d = parseLooseDate(raw)?.iso.slice(0, 10);
      if (!d) {
        res.skipped++;
        continue;
      }
      const done: Record<string, boolean> = {};
      for (const [col, hid] of colToHabit) done[hid] = truthy(r[col]);
      const prev = await db.habitDays.where('date').equals(d).first();
      if (prev) {
        await db.habitDays.put({ ...prev, done: { ...prev.done, ...done }, updatedAt: Date.now() });
        res.updated++;
      } else {
        await db.habitDays.put({ id: uid(), date: d, done, createdAt: Date.now(), updatedAt: Date.now(), order: 0 } as HabitDay);
        res.added++;
      }
    }
  }

  if (p.kind === 'schooldays') {
    // Her Notion school calendar (e.g. "🅰️ A DAY (First Day of School)") replaces the generated day for each date.
    for (const r of p.rows) {
      const raw = get(r, 'label');
      const date = parseLooseDate(get(r, 'date'))?.iso.slice(0, 10);
      if (!raw || !date) {
        res.skipped++;
        continue;
      }
      const m = raw.match(/^(\p{Extended_Pictographic}️?|[\u{1F170}-\u{1F171}]️?)\s*(.*)$/u);
      const emoji = m?.[1] ?? '📅';
      const label = (m?.[2] ?? raw).trim();
      const kind: SchoolDayKind = SCHOOL_KIND.find(([re]) => re.test(label))?.[1] ?? 'holiday';
      const ab = /\bA DAY\b/i.test(label) ? 'A' : /\bB DAY\b/i.test(label) ? 'B' : undefined;
      const prev = await db.schoolDays.get(date);
      const day: SchoolDay = { id: date, date, label, kind, emoji, ab };
      await db.schoolDays.put(day);
      prev ? res.updated++ : res.added++;
    }
  }

  if (p.kind === 'challenges') {
    // Notion's "yearly archive": Name, Reading Goal, Library (relation to the books counted).
    const key = (s: string) => s.toLowerCase().replace(/\s*challenge\s*$/, '').trim();
    for (const r of p.rows) {
      const name = stripRelation(get(r, 'name'));
      if (!name) {
        res.skipped++;
        continue;
      }
      const target = num(get(r, 'target'));
      const year = /^\d{4}$/.test(name) ? Number(name) : undefined;
      const existing = (await db.challenges.toArray()).find((c) => key(c.name) === key(name));
      const challengeName = existing?.name ?? name;
      if (existing) await db.challenges.put({ ...existing, target: target ?? existing.target, year: existing.year ?? year, updatedAt: Date.now() });
      else await addRow(db.challenges, { name, target, year });
      existing ? res.updated++ : res.added++;
      // tag the linked books so the challenge counts them
      const titles = splitMulti(get(r, 'books')).map((t) => t.toLowerCase());
      if (titles.length) {
        for (const b of await db.books.toArray()) {
          if (titles.includes(b.name.toLowerCase()) && !b.readingChallenges.includes(challengeName))
            await db.books.put({ ...b, readingChallenges: [...b.readingChallenges, challengeName], updatedAt: Date.now() });
        }
      }
    }
  }

  if (p.kind === 'jobs') {
    for (const r of p.rows) {
      const company = get(r, 'company');
      const name = get(r, 'name');
      if (!company && !name) {
        res.skipped++;
        continue;
      }
      const status = get(r, 'status');
      const rel = get(r, 'relationship');
      const areas: string[] = [];
      for (const a of splitMulti(get(r, 'areas'))) areas.push(await optionId('job.areas', a, cache));
      const c: Partial<Contact> = {
        company,
        position: get(r, 'position'),
        name,
        status: status ? await optionId('job.status', status, cache) : 'Not started',
        relationship: rel ? await optionId('job.relationship', rel, cache) : 'Not started',
        date: parseLooseDate(get(r, 'date').split('→')[0] ?? '')?.iso.slice(0, 10),
        areas,
        notes: get(r, 'notes'),
        email: get(r, 'email'),
        website: get(r, 'website'),
        others: get(r, 'others'),
      };
      await addRow(db.contacts, c);
      res.added++;
    }
  }
  return res;
}
