import { db } from './schema';
import { uid } from './crud';
import { generateSchoolCalendar } from './schoolCalendar';
import type { NotionColor } from '../theme/notionColors';
import type { GoalArea, LifeArea, Option, OptionList, PriorityRow, Subject } from './types';

const SEED_VERSION = 2;

const opt = (label: string, color: NotionColor, id = label): Option => ({ id, label, color });

export const SUBJECTS: [string, NotionColor][] = [
  ['AP Statistics', 'yellow'],
  ['AP Environmental Science', 'green'],
  ['AP Art 3D', 'purple'],
  ['Dual Credit Literature', 'blue'],
  ['Dual Credit Economy', 'brown'],
  ['ISM', 'pink'],
  ['Architecture', 'gray'],
  ['College Apps', 'red'],
  ['Personal/Self care', 'default'],
  ['Social Event', 'orange'],
];

export const OPTION_LISTS: OptionList[] = [
  {
    id: 'task.types',
    options: [
      opt('Assignment / HW', 'blue'),
      opt('Exam / Quiz', 'red'),
      opt('Retake', 'green'),
      opt('Notes / Study', 'orange'),
      opt('Research / Prep', 'purple'),
      opt('Project / Creation', 'yellow'),
      opt('Event / Meeting', 'brown'),
      opt('Admin / Planning', 'gray'),
      opt('Errand / Chore', 'default'),
    ],
  },
  {
    id: 'task.repeat',
    options: [
      opt('Daily', 'blue', 'daily'),
      opt('Weekdays', 'green', 'weekdays'),
      opt('Weekly', 'purple', 'weekly'),
      opt('Every A day', 'red', 'A'),
      opt('Every B day', 'orange', 'B'),
    ],
  },
  {
    id: 'book.status',
    options: [
      opt('Not Read', 'red'),
      opt('TBR', 'blue'),
      opt('Future Publication', 'purple'),
      opt('Current Reading', 'orange'),
      opt('Read', 'green'),
    ],
  },
  {
    id: 'book.rating',
    options: [
      opt('⭐⭐⭐⭐⭐', 'yellow', '5'),
      opt('⭐⭐⭐⭐', 'yellow', '4'),
      opt('⭐⭐⭐', 'yellow', '3'),
      opt('⭐⭐', 'yellow', '2'),
      opt('⭐', 'yellow', '1'),
      opt('DNF', 'gray', 'DNF'),
    ],
  },
  {
    id: 'book.genres',
    options: (
      [
        ['Historical', 'brown'],
        ['Fantasy', 'purple'],
        ['Mystery', 'gray'],
        ['Thriller', 'red'],
        ['Horror', 'red'],
        ['Contemporary', 'blue'],
        ['SciFi', 'blue'],
        ['Romance', 'pink'],
        ['Non-Fiction', 'green'],
        ['Sports', 'orange'],
        ['Poetry', 'pink'],
        ['Essays', 'yellow'],
        ['Dystopian', 'gray'],
        ['Crime', 'brown'],
        ['Literary', 'green'],
      ] as [string, NotionColor][]
    ).map(([l, c]) => opt(l, c)),
  },
  { id: 'book.format', options: [opt('Hardback', 'brown'), opt('Paperback', 'yellow'), opt('Graphic Novel', 'pink'), opt('eBook', 'blue')] },
  { id: 'book.age', options: [opt('Young Adult', 'pink'), opt('New Adult', 'purple'), opt('Adult', 'blue'), opt('Middle Grade', 'green')] },
  {
    id: 'book.edition',
    options: [
      opt('Illumicrate', 'purple'),
      opt('Fairyloot', 'pink'),
      opt('GSFF', 'blue'),
      opt('Waterstones', 'gray'),
      opt('BOTM', 'orange'),
      opt('ARC', 'yellow'),
      opt('Indie', 'green'),
    ],
  },
  { id: 'book.rep', options: [opt('LGBTQIA+', 'purple'), opt('BIPOC', 'brown'), opt('Disability', 'blue')] },
  {
    id: 'budget.categories',
    options: [
      opt('Experiences', 'gray'),
      opt('Travel', 'green'),
      opt('Housing', 'yellow'),
      opt('Transportation', 'brown'),
      opt('Purchases', 'default'),
      opt('Groceries', 'purple'),
      opt('Eating out', 'red'),
      opt('Miscellaneous', 'blue'),
      opt('Books', 'orange'),
      opt('Makeup', 'pink'),
      opt('Fashion', 'blue'),
    ],
  },
  {
    id: 'job.status',
    options: [
      opt('Not started', 'default'),
      opt('Drafted', 'gray'),
      opt('Katie Check', 'orange'),
      opt('Need to reply', 'yellow'),
      opt('Drafted email', 'purple'),
      opt('Waiting reply', 'pink'),
      opt('Done', 'blue'),
      opt('Rejected', 'blue'),
      opt('Accepted', 'green'),
      opt('Ignored', 'gray'),
    ],
  },
  { id: 'job.relationship', options: [opt('Not started', 'default'), opt('Arranging', 'purple'), opt('Arranged', 'blue'), opt('Met', 'green')] },
  { id: 'job.areas', options: [opt('Immunology', 'orange'), opt('Illustration', 'green')] },
  { id: 'priority.understanding', options: [opt('Low', 'red'), opt('Medium', 'yellow'), opt('High', 'green')] },
  { id: 'priority.level', options: [opt('High', 'red'), opt('Medium', 'yellow'), opt('Low', 'green')] },
  {
    id: 'priority.type',
    options: [opt('Lecture', 'blue'), opt('Reading', 'purple'), opt('Practice', 'orange'), opt('Video', 'pink')],
  },
];

export const LIFE_AREAS: Omit<LifeArea, 'id' | 'createdAt' | 'updatedAt' | 'order'>[] = [
  { name: 'Academia', emoji: '📔', route: '/academia', coverPath: '/covers/cover-academia.jpg' },
  { name: 'Habit Tracker', emoji: '🌸', route: '/habits', coverPath: '/covers/cover-habits.jpg' },
  { name: 'Book Tracker', emoji: '📚', route: '/books', coverPath: '/covers/cover-books.jpg' },
  { name: 'Goals', emoji: '🔥', route: '/goals', coverPath: '/covers/cover-goals.jpg' },
  { name: 'Budget', emoji: '💸', route: '/budget', coverPath: '/covers/cover-budget.jpg' },
  { name: 'Internship/Job Hunt', emoji: '💻', route: '/jobs', coverPath: '/covers/cover-jobs.jpg' },
];

const GOALS: [string, string, NotionColor, string, string, string[]][] = [
  ['Personal Development', '🌱', 'purple', 'Becoming is better than being.', 'Carol Dweck', [
    'Use Pomodoro to prevent Procrastination',
    'Start a place to write 1 mini blog per day',
    'Fixed Sleep Schedule',
  ]],
  ['Career and/or Academic Growth', '📚', 'blue', 'The secret of getting ahead is getting started.', 'Mark Twain', [
    'Finish Assignments 2 days before due date',
    'Read 10 Books',
    'Create a Public Portfolio',
  ]],
  ['Health & Wellness', '💪', 'green', 'It is health that is real wealth.', 'Mahatma Gandhi', [
    'Be able to do a handstand, 5 pull ups, and L-sit for 3 minutes',
    'Establish Night Time routine',
    'Cook 5 balanced meals from memory',
  ]],
  ['Financial Goals', '💰', 'orange', 'Do not save what is left after spending, but spend what is left after saving.', 'Warren Buffett', [
    'Save $500 by the end of the year',
    'Save for and buy a gaming PC (may change)',
    'Set up your bank account',
  ]],
  ['Hobbies', '❤️', 'pink', 'Make time to follow your passion and never let your hobbies and interests take a back seat.', 'Richa Dwivedi', [
    'Start YouTube Channel',
    'Plan and Start Development on Video Game',
    'Become a Minecraft Combat Master',
  ]],
  ['Travel & Adventure', '✈️', 'red', 'Jobs fill your pockets, but adventures fill your soul.', 'Jaime Lyn Beatty', [
    'Visit India on your own before college',
    'Go on road trip without parents',
    'Take a solo half-day excursion',
  ]],
];

// Copied from her Notion pages (Nov 26, 2026).
export const DEFAULT_KV: Record<string, unknown> = {
  'academia.hint': {
    text: 'If you’re struggling with studying, I highly recommend watching my “How to Study” video as it covers all the fundamental techniques you need.',
    url: 'https://youtu.be/cojBl15Q0pM',
    linkText: 'Click here',
  },
  'academia.prioHint': {
    text: 'This table helps you organise and prioritise your tasks. To learn how to use it, click below.',
    url: 'https://www.youtube.com/watch?v=aWCL2iyPKUM&t=272s',
    linkText: 'Click here',
  },
  'habits.hint': { text: 'Tick your habits every night: your Day Score, streaks and heatmap update on their own. Small wins, 1% per day.' },
  'books.quote': { text: '“With love come lose son. Its a art of the deal. Sometimes it hurts, but, in the end, it’s all worth it.” - Stoick the Vast' },
  'books.canvaUrl': 'https://www.canva.com/design/DAFQEfysRDE/jP9F6AdncWnhjFw27EBVUg/view?utm_content=DAFQEfysRDE&utm_campaign=designshare&utm_medium=link&utm_source=publishsharelink&mode=preview',
};

/** Old v1 defaults, used to update untouched values in place without overwriting her edits. */
const V1_KV: Record<string, string> = {
  'academia.hint': '“Watch the How to Study video before filling in the table: it explains how to prioritise.”',
  'academia.prioHint': '“Rank every topic by priority and understanding, then study the red ones first.”',
  'habits.hint': '“Tick your habits every night. Small wins add up: improve 1% per day.”',
  'books.quote': '“A reader lives a thousand lives before he dies. The man who never reads lives only one.” — George R.R. Martin',
};
const GOAL_FIXES: Record<string, { emoji: string; quote?: string; oldQuote?: string }> = {
  'Personal Development': { emoji: '🌱' },
  'Career and/or Academic Growth': { emoji: '📚' },
  'Health & Wellness': { emoji: '💪' },
  'Financial Goals': { emoji: '💰' },
  Hobbies: {
    emoji: '❤️',
    quote: 'Make time to follow your passion and never let your hobbies and interests take a back seat.',
    oldQuote: 'Paste your Richa Dwivedi quote here (click to edit).',
  },
  'Travel & Adventure': { emoji: '✈️' },
};
const V1_EMOJI: Record<string, string> = { 'Career and/or Academic Growth': '🎓', 'Health & Wellness': '🧘', Hobbies: '🎨' };

export async function seedIfNeeded(): Promise<void> {
  const meta = await db.kv.get('seedVersion');
  const v = (meta?.value as number) ?? 0;
  if (v >= SEED_VERSION) return;
  if (v === 0) await seedAll();
  else await migrateToV2();
  await db.kv.put({ id: 'seedVersion', value: SEED_VERSION });
}

/** v1 → v2: swap placeholder art/quotes for her real Notion content, only where she hasn't edited them. */
async function migrateToV2() {
  await db.transaction('rw', db.tables, async () => {
    for (const a of await db.lifeAreas.toArray()) {
      const real = LIFE_AREAS.find((x) => x.route === a.route);
      if (real && a.coverPath?.endsWith('.svg')) await db.lifeAreas.put({ ...a, coverPath: real.coverPath });
    }
    for (const [k, old] of Object.entries(V1_KV)) {
      const row = await db.kv.get(k);
      if (!row || (row.value as any)?.text === old) await db.kv.put({ id: k, value: DEFAULT_KV[k] });
    }
    const canva = await db.kv.get('books.canvaUrl');
    if (!canva || canva.value === 'https://www.canva.com/') await db.kv.put({ id: 'books.canvaUrl', value: DEFAULT_KV['books.canvaUrl'] });
    for (const g of await db.goalAreas.toArray()) {
      const fix = GOAL_FIXES[g.name];
      if (!fix) continue;
      const patch: Partial<typeof g> = {};
      if (V1_EMOJI[g.name] === g.emoji) patch.emoji = fix.emoji;
      if (fix.oldQuote && g.quote === fix.oldQuote) patch.quote = fix.quote;
      if (Object.keys(patch).length) await db.goalAreas.put({ ...g, ...patch });
    }
    const s = await db.settings.get('settings');
    if (s && s.bannerCaption === 'Success is a series of small wins.') await db.settings.put({ ...s, bannerCaption: '' });
  });
}

export async function seedAll(): Promise<void> {
  const now = Date.now();
  const base = (order: number) => ({ id: uid(), createdAt: now, updatedAt: now, order });

  await db.transaction('rw', db.tables, async () => {
    if ((await db.subjects.count()) === 0) {
      const subjects: Subject[] = SUBJECTS.map(([name, color], i) => ({ ...base(i + 1), name, color, archived: false }));
      await db.subjects.bulkPut(subjects);
    }
    for (const l of OPTION_LISTS) if (!(await db.optionLists.get(l.id))) await db.optionLists.put(l);

    if ((await db.schoolDays.count()) === 0) await db.schoolDays.bulkPut(generateSchoolCalendar());

    if ((await db.toggleLists.count()) === 0) {
      const mk = (title: string, items: string[], order: number) => ({
        ...base(order),
        title,
        collapsed: false,
        items: items.map((text) => ({ id: uid(), text, done: false })),
      });
      await db.toggleLists.bulkPut([
        mk('Thanksgiving To-Do', ['Dolphin Keychains', 'Crochet Pumpkins', 'College Honors/Scholarships', 'Clay Sardine Tin', 'Mini Clay Crafts', 'Start Video Game creation', 'Finish Tarot Cards'], 1),
        mk('Art Market Ideas', ['Jewelry Holder', 'Chopsticks/paintbrush holder', 'Tic Tac Toe Board', 'Picture Holders', 'Magnets', 'Desk organizer'], 2),
      ]);
    }

    if ((await db.quickLinks.count()) === 0) {
      await db.quickLinks.bulkPut([
        { ...base(1), label: 'Google Drive', url: 'https://drive.google.com/' },
        { ...base(2), label: 'Workout Zoom Link #1', url: '' },
        { ...base(3), label: 'Workout Zoom Link #2', url: '' },
        { ...base(4), label: 'Google Calendar', url: 'https://calendar.google.com/calendar/u/0/r/week' },
      ]);
    }

    if ((await db.lifeAreas.count()) === 0) {
      await db.lifeAreas.bulkPut(LIFE_AREAS.map((a, i) => ({ ...base(i + 1), ...a })));
    }

    if (!(await db.settings.get('settings'))) {
      await db.settings.put({
        id: 'settings',
        displayName: 'Simran',
        bannerCaption: '', // her banner image already has the caption painted in
        pageFonts: { '/': 'mono' },
        spotifyEmbedUrl: 'https://open.spotify.com/embed/playlist/0vvXsWCC9xrXsKd4FyS8kM?theme=0',
        theme: 'dark',
        reminderTime: '07:30',
        remindersEnabled: false,
        installedAt: now,
      });
    }

    if ((await db.habits.count()) === 0) {
      await db.habits.bulkPut(
        ['Night Time Routine', 'Typing Practice', 'One Gallon Water'].map((name, i) => ({
          ...base(i + 1),
          name,
          active: true,
          emoji: ['🌙', '⌨️', '💧'][i],
        })),
      );
    }

    if (!(await db.intentions.get('2027'))) {
      await db.intentions.put({
        id: '2027',
        year: 2027,
        mainGoal: 'Improve myself 1% per day',
        welcome: [
          'Drink a gallon of water per day',
          '15 minutes of daily stretching and Stair Master 3 times a week minimum',
          '15 Minutes Typing practice per day',
        ],
        remove: ['Procrastination of even the smallest of tasks', 'Youtube shorts use', 'Skipping my Night time routine'],
      });
    }

    if ((await db.goalAreas.count()) === 0) {
      const areas: GoalArea[] = GOALS.map(([name, emoji, color, quote, quoteAuthor, items], i) => ({
        ...base(i + 1),
        name,
        emoji,
        color,
        quote,
        quoteAuthor,
        items: items.map((text) => ({ id: uid(), text, done: false })),
      }));
      await db.goalAreas.bulkPut(areas);
    }

    for (const kind of ['current', 'sixMonth', 'endOfYear'] as const)
      if (!(await db.checkIns.get(kind))) await db.checkIns.put({ id: kind, kind, answers: {} });

    if ((await db.challenges.count()) === 0) {
      await db.challenges.bulkPut([
        { ...base(1), name: '2026', year: 2026, target: 10 },
        { ...base(2), name: 'A to Z', target: 26 },
        { ...base(3), name: 'Citadel Readathon' },
      ]);
    }

    if ((await db.priorityRows.count()) === 0) {
      const rows: PriorityRow[] = Array.from({ length: 8 }, (_, i) => ({
        ...base(i + 1),
        topic: '',
        readWatched: false,
        completedNotes: false,
        notes: '',
      }));
      await db.priorityRows.bulkPut(rows);
    }

    if (!(await db.timetable.get('timetable'))) {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      await db.timetable.put({ id: 'timetable', rows: 4, cells: Object.fromEntries(days.map((d) => [d, ['', '', '', '']])) });
    }

    for (const [k, v] of Object.entries(DEFAULT_KV)) if (!(await db.kv.get(k))) await db.kv.put({ id: k, value: v });

    await db.kv.put({ id: 'seedVersion', value: SEED_VERSION });
  });
}
