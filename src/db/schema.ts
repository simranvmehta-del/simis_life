import Dexie, { type Table } from 'dexie';
import type {
  Book,
  Challenge,
  CheckIn,
  Contact,
  GoalArea,
  Habit,
  HabitDay,
  HistoryEntry,
  Intentions,
  KV,
  LifeArea,
  OptionList,
  PriorityRow,
  QuickLink,
  SchoolDay,
  Series,
  Settings,
  Subject,
  Task,
  Timetable,
  ToggleList,
  Tombstone,
  Transaction,
  ViewState,
} from './types';

export class LifeDB extends Dexie {
  tasks!: Table<Task, string>;
  subjects!: Table<Subject, string>;
  optionLists!: Table<OptionList, string>;
  schoolDays!: Table<SchoolDay, string>;
  toggleLists!: Table<ToggleList, string>;
  quickLinks!: Table<QuickLink, string>;
  lifeAreas!: Table<LifeArea, string>;
  settings!: Table<Settings, string>;
  habits!: Table<Habit, string>;
  habitDays!: Table<HabitDay, string>;
  intentions!: Table<Intentions, string>;
  books!: Table<Book, string>;
  series!: Table<Series, string>;
  challenges!: Table<Challenge, string>;
  goalAreas!: Table<GoalArea, string>;
  checkIns!: Table<CheckIn, string>;
  priorityRows!: Table<PriorityRow, string>;
  timetable!: Table<Timetable, string>;
  transactions!: Table<Transaction, string>;
  contacts!: Table<Contact, string>;
  kv!: Table<KV, string>;
  viewStates!: Table<ViewState, string>;
  history!: Table<HistoryEntry, number>;
  tombstones!: Table<Tombstone, string>;

  constructor() {
    super('simrans-life');
    this.version(1).stores({
      tasks: 'id, completed, subjectId, order, updatedAt',
      subjects: 'id, name, order, updatedAt',
      optionLists: 'id',
      schoolDays: 'id, date',
      toggleLists: 'id, order, updatedAt',
      quickLinks: 'id, order, updatedAt',
      lifeAreas: 'id, order, route, updatedAt',
      settings: 'id',
      habits: 'id, order, updatedAt',
      habitDays: 'id, &date, updatedAt',
      intentions: 'id',
      books: 'id, status, order, updatedAt',
      series: 'id, name, updatedAt',
      challenges: 'id, order, updatedAt',
      goalAreas: 'id, order, updatedAt',
      checkIns: 'id',
      priorityRows: 'id, order, updatedAt',
      timetable: 'id',
      transactions: 'id, kind, date, updatedAt',
      contacts: 'id, status, order, updatedAt',
      kv: 'id',
      viewStates: 'id',
      history: '++id, at, table',
      tombstones: 'id, at',
    });
  }
}

export const db = new LifeDB();

/** Tables that hold user data (backed up, synced). */
export const DATA_TABLES = [
  'tasks',
  'subjects',
  'optionLists',
  'schoolDays',
  'toggleLists',
  'quickLinks',
  'lifeAreas',
  'settings',
  'habits',
  'habitDays',
  'intentions',
  'books',
  'series',
  'challenges',
  'goalAreas',
  'checkIns',
  'priorityRows',
  'timetable',
  'transactions',
  'contacts',
  'kv',
  'viewStates',
] as const;
export type DataTableName = (typeof DATA_TABLES)[number];

export function tableOf(name: string): Table<any, any> {
  return (db as any)[name] as Table<any, any>;
}
