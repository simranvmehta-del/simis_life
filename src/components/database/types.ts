import type { ReactNode } from 'react';
import type { Table } from 'dexie';
import type { SortRule } from '../../db/types';

export type PropType =
  | 'title'
  | 'text'
  | 'checkbox'
  | 'select'
  | 'multi'
  | 'date' // ISO yyyy-MM-dd string
  | 'daterange' // DateValue {start,end,hasTime}
  | 'number'
  | 'url'
  | 'email'
  | 'rich'
  | 'progress'
  | 'formula';

export interface PropDef<T = any> {
  key: string;
  /** Exact Notion property name, shown as the column header. */
  name: string;
  type: PropType;
  width?: number;
  /** Option source key for select / multi. */
  options?: string;
  get?: (row: T) => any;
  set?: (value: any, row: T) => Partial<T>;
  readOnly?: boolean;
  format?: 'usd' | 'mmddyyyy' | 'percent';
  /** Extra inline badge(s) after the value (e.g. A/B day, "follow up"). */
  extra?: (row: T) => ReactNode;
  /** Render the date in --hint-red. */
  danger?: (row: T) => boolean;
  /** Custom display for formula props. */
  render?: (row: T) => ReactNode;
  icon?: string;
  /** Narrow centered column (habit checkboxes). */
  narrow?: boolean;
}

export interface ViewCtx {
  today: string;
}

export interface GroupDef<T> {
  by: (row: T, ctx: ViewCtx) => string;
  order: string[];
  hideEmpty?: boolean;
  label?: (id: string) => ReactNode;
  /** Defaults for a row created via the group's "+ New page"; null hides the button. */
  newRowFor?: (groupId: string, ctx: ViewCtx) => Partial<T> | null;
}

export interface CardDef<T> {
  coverKey?: string;
  coverFit?: 'cover' | 'contain';
  size?: 'small' | 'medium' | 'large';
  /** Fully custom card body (habit day cards, currently-reading cards). */
  render?: (row: T) => ReactNode;
  titlePrefix?: string;
}

export interface ViewDef<T = any> {
  id: string;
  name: string;
  type: 'table' | 'gallery' | 'calendar' | 'kanban';
  icon?: string;
  filter?: (row: T, ctx: ViewCtx) => boolean;
  sort?: SortRule[];
  compare?: (a: T, b: T) => number;
  group?: GroupDef<T>;
  visible: string[];
  calendarKey?: string;
  /** Calendar / kanban pill color for a row (e.g. colored by subject). */
  pillColor?: (row: T) => import('../../theme/notionColors').NotionColor | undefined;
  kanbanKey?: string;
  card?: CardDef<T>;
  aggregates?: Record<string, 'sum' | 'count' | 'checked'>;
}

export interface DatabaseDef<T = any> {
  id: string;
  table: Table<T, string>;
  props: PropDef<T>[];
  titleKey: string;
  /** New-row defaults. */
  defaults: () => Partial<T>;
  /** What clicking the title does. */
  open?: 'peek' | 'edit';
  /** Rich-text field shown as page body in the side peek. */
  bodyKey?: string;
  bodyPlaceholder?: string;
  /** Called after a value changes (recurring tasks, etc.). */
  onChange?: (row: T, patch: Partial<T>) => void | Promise<void>;
  emptyText?: string;
  /** Fade a row to 60% (completed tasks). */
  dim?: (row: T) => boolean;
  /** Override what "open" does (e.g. books open the Review Template page). */
  onOpen?: (row: T) => void;
}
