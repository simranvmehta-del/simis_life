import type { NotionColor } from '../theme/notionColors';

export type ISODate = string; // yyyy-MM-dd
export type RichText = string; // HTML produced by Tiptap

export interface BaseRow {
  id: string;
  createdAt: number;
  updatedAt: number;
  order: number;
}

export interface Option {
  id: string; // stored value
  label: string;
  color: NotionColor;
}

export interface OptionList {
  id: string; // e.g. 'task.types'
  options: Option[];
}

// ---------- Home ----------
export interface DateValue {
  start: string; // yyyy-MM-dd or yyyy-MM-ddTHH:mm
  end?: string;
  hasTime: boolean;
}

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'A' | 'B';

export interface Task extends BaseRow {
  title: string;
  completed: boolean;
  date?: DateValue;
  subjectId?: string;
  types: string[];
  notes: RichText;
  repeat?: Repeat;
}

export interface Subject extends BaseRow {
  name: string;
  color: NotionColor;
  emoji?: string;
  archived: boolean;
}

export type SchoolDayKind = 'A' | 'B' | 'weekend' | 'holiday' | 'makeup' | 'first' | 'last';
export interface SchoolDay {
  id: ISODate; // the date
  date: ISODate;
  label: string; // "Day Type"
  kind: SchoolDayKind;
  ab?: 'A' | 'B';
  emoji: string;
}

export interface ToggleItem {
  id: string;
  text: string;
  done: boolean;
}
export interface ToggleList extends BaseRow {
  title: string;
  items: ToggleItem[];
  collapsed: boolean;
}

export interface QuickLink extends BaseRow {
  label: string;
  url: string;
}

export interface LifeArea extends BaseRow {
  name: string;
  emoji: string;
  coverImage?: Blob;
  coverPath?: string; // default placeholder in public/covers
  route: string;
  body?: RichText; // for user-created free-form pages
}

export type PageFont = 'mono' | 'sans' | 'serif';
export interface Settings {
  id: 'settings';
  displayName: string;
  bannerImage?: Blob;
  bannerCaption: string;
  pageFonts: Record<string, PageFont>;
  spotifyEmbedUrl: string;
  plantGif?: Blob;
  theme: 'dark' | 'light';
  reminderTime?: string; // HH:mm
  remindersEnabled?: boolean;
  lastReminderDate?: ISODate;
  lastBackupAt?: number;
  installedAt: number;
  backupReminderSnoozedAt?: number;
  sync?: { url: string; anonKey: string; enabled: boolean; lastPulledAt?: string };
}

// ---------- Habits ----------
export interface Habit extends BaseRow {
  name: string;
  emoji?: string;
  active: boolean;
  retiredAt?: ISODate;
  startedOn?: ISODate;
}

export interface HabitDay extends BaseRow {
  date: ISODate;
  done: Record<string, boolean>;
}

export interface Intentions {
  id: string; // year as string
  year: number;
  mainGoal: string;
  welcome: string[];
  remove: string[];
}

// ---------- Books ----------
export type BookRating = '5' | '4' | '3' | '2' | '1' | 'DNF';
export interface Book extends BaseRow {
  name: string;
  author: string;
  cover?: Blob;
  status: string;
  rating?: BookRating;
  genres: string[];
  format?: string;
  ageCategory?: string;
  edition: string[];
  representation: string[];
  pages?: number;
  currentPage?: number;
  dateRead?: ISODate;
  yearPublished?: number;
  seriesId?: string;
  numberInSeries?: number;
  bookBox: boolean;
  dontOwn: boolean;
  toReread: boolean;
  triggerWarnings: string;
  readingChallenges: string[];
  review: RichText;
}

export interface Series extends BaseRow {
  name: string;
  totalBooks?: number;
}

export interface Challenge extends BaseRow {
  name: string;
  year?: number;
  target?: number;
}

// ---------- Goals ----------
export interface GoalItem {
  id: string;
  text: string;
  done: boolean;
}
export interface GoalArea extends BaseRow {
  name: string;
  emoji: string;
  color: NotionColor;
  quote: string;
  quoteAuthor: string;
  items: GoalItem[];
}

export interface CheckIn {
  id: 'current' | 'sixMonth' | 'endOfYear';
  kind: 'current' | 'sixMonth' | 'endOfYear';
  answers: Record<string, RichText>;
}

// ---------- Academia ----------
export interface PriorityRow extends BaseRow {
  topic: string;
  readWatched: boolean;
  completedNotes: boolean;
  understanding?: string;
  type?: string;
  priority?: string;
  whenToStudy?: ISODate;
  notes: string;
}

export interface Timetable {
  id: 'timetable';
  rows: number;
  cells: Record<string, string[]>; // Mon..Sun
}

// ---------- Budget ----------
export interface Transaction extends BaseRow {
  kind: 'income' | 'expense';
  item: string;
  amount: number;
  categories: string[];
  date: ISODate;
}

// ---------- Job hunt ----------
export interface Contact extends BaseRow {
  company: string;
  position: string;
  name: string;
  status: string;
  relationship: string;
  date?: ISODate;
  areas: string[];
  notes: string;
  email: string;
  website: string;
  others: string;
}

// ---------- misc ----------
export interface KV {
  id: string;
  value: unknown;
}

export interface ViewState {
  id: string; // `${dbId}:${viewId}`
  widths?: Record<string, number>;
  visible?: string[];
  sort?: SortRule[];
  filters?: FilterRule[];
  groupKey?: string | null;
}

export interface SortRule {
  key: string;
  dir: 'asc' | 'desc';
}

export type FilterOp = 'is' | 'is_not' | 'contains' | 'not_contains' | 'empty' | 'not_empty' | 'checked' | 'unchecked';
export interface FilterRule {
  key: string;
  op: FilterOp;
  value?: string;
}

export interface HistoryEntry {
  id?: number;
  table: string;
  key: string;
  action: 'update' | 'delete';
  before: unknown;
  at: number;
  label: string;
}

export interface Tombstone {
  id: string; // `${table}:${key}`
  table: string;
  key: string;
  at: number;
}
