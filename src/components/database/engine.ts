import type { FilterRule, Option, SortRule } from '../../db/types';
import type { DatabaseDef, GroupDef, PropDef, ViewCtx, ViewDef } from './types';
import { htmlToText } from '../RichText';
import { isTouched } from './cells';

export function getVal<T>(p: PropDef<T>, row: T): any {
  return p.get ? p.get(row) : (row as any)[p.key];
}
export function patchFor<T>(p: PropDef<T>, value: any, row: T): Partial<T> {
  return p.set ? p.set(value, row) : ({ [p.key]: value } as Partial<T>);
}

type OptionsMap = Record<string, Option[]>;

/** Comparable primitive for sorting. Selects sort by option order (so Priority High > Medium > Low works). */
export function sortKey<T>(p: PropDef<T>, row: T, opts: OptionsMap): string | number | null {
  const v = getVal(p, row);
  if (v === undefined || v === null || v === '') return null;
  switch (p.type) {
    case 'checkbox':
      return v ? 1 : 0;
    case 'number':
    case 'progress':
      return Number(v);
    case 'select': {
      const i = (opts[p.options!] ?? []).findIndex((o) => o.id === v);
      return i < 0 ? 999 : i;
    }
    case 'multi': {
      const arr = v as string[];
      if (!arr.length) return null;
      const list = opts[p.options!] ?? [];
      return list.find((o) => o.id === arr[0])?.label.toLowerCase() ?? String(arr[0]).toLowerCase();
    }
    case 'daterange':
      return (v as any).start ?? null;
    case 'rich':
      return htmlToText(v).toLowerCase();
    default:
      return typeof v === 'string' ? v.toLowerCase() : v;
  }
}

export function makeComparator<T>(rules: SortRule[], props: PropDef<T>[], opts: OptionsMap) {
  const resolved = rules.map((r) => ({ r, p: props.find((p) => p.key === r.key) })).filter((x) => x.p);
  return (a: T, b: T) => {
    for (const { r, p } of resolved) {
      const ka = sortKey(p!, a, opts);
      const kb = sortKey(p!, b, opts);
      if (ka === kb) continue;
      if (ka === null) return 1; // empties last
      if (kb === null) return -1;
      const c = ka < kb ? -1 : 1;
      return r.dir === 'asc' ? c : -c;
    }
    return ((a as any).order ?? 0) - ((b as any).order ?? 0);
  };
}

export function textOf<T>(p: PropDef<T>, row: T, opts: OptionsMap): string {
  const v = getVal(p, row);
  if (v === undefined || v === null) return '';
  switch (p.type) {
    case 'select':
      return (opts[p.options!] ?? []).find((o) => o.id === v)?.label ?? String(v);
    case 'multi':
      return (v as string[]).map((id) => (opts[p.options!] ?? []).find((o) => o.id === id)?.label ?? id).join(', ');
    case 'daterange':
      return v.start ?? '';
    case 'rich':
      return htmlToText(v);
    case 'checkbox':
      return v ? 'true' : 'false';
    default:
      return String(v);
  }
}

export function applyFilter<T>(rule: FilterRule, props: PropDef<T>[], row: T, opts: OptionsMap): boolean {
  const p = props.find((x) => x.key === rule.key);
  if (!p) return true;
  const v = getVal(p, row);
  const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
  switch (rule.op) {
    case 'empty':
      return empty;
    case 'not_empty':
      return !empty;
    case 'checked':
      return !!v;
    case 'unchecked':
      return !v;
    case 'is':
      if (p.type === 'multi') return (v as string[] | undefined)?.includes(rule.value ?? '') ?? false;
      if (p.type === 'select') return v === rule.value;
      return textOf(p, row, opts).toLowerCase() === (rule.value ?? '').toLowerCase();
    case 'is_not':
      if (p.type === 'multi') return !((v as string[] | undefined)?.includes(rule.value ?? '') ?? false);
      if (p.type === 'select') return v !== rule.value;
      return textOf(p, row, opts).toLowerCase() !== (rule.value ?? '').toLowerCase();
    case 'contains':
      return textOf(p, row, opts).toLowerCase().includes((rule.value ?? '').toLowerCase());
    case 'not_contains':
      return !textOf(p, row, opts).toLowerCase().includes((rule.value ?? '').toLowerCase());
  }
  return true;
}

/** Group by a select/multi/checkbox property chosen in view settings. */
export function groupByProp<T>(p: PropDef<T>, opts: OptionsMap): GroupDef<T> {
  if (p.type === 'checkbox') {
    return {
      by: (r) => (getVal(p, r) ? 'Checked' : 'Unchecked'),
      order: ['Unchecked', 'Checked'],
      newRowFor: (g) => ({ [p.key]: g === 'Checked' }) as any,
    };
  }
  const list = opts[p.options!] ?? [];
  const none = `No ${p.name}`;
  return {
    by: (r) => {
      const v = getVal(p, r);
      const id = Array.isArray(v) ? v[0] : v;
      return id && list.some((o) => o.id === id) ? id : none;
    },
    order: [...list.map((o) => o.id), none],
    hideEmpty: true,
    label: (id) => list.find((o) => o.id === id)?.label ?? id,
    newRowFor: (g) => (g === none ? {} : (patchFor(p, p.type === 'multi' ? [g] : g, {} as T) as any)),
  };
}

export interface Prepared<T> {
  rows: T[];
  groups: { id: string; rows: T[] }[] | null;
  group: GroupDef<T> | null;
}

export function prepareRows<T>(
  all: T[],
  def: DatabaseDef<T>,
  view: ViewDef<T>,
  state: { sort?: SortRule[]; filters?: FilterRule[]; groupKey?: string | null },
  ctx: ViewCtx,
  opts: OptionsMap,
  extraFilter?: (row: T) => boolean,
): Prepared<T> {
  let rows = all.filter((r) => (!extraFilter || extraFilter(r)) && (!view.filter || view.filter(r, ctx) || isTouched((r as any).id)));
  if (state.filters?.length) rows = rows.filter((r) => state.filters!.every((f) => applyFilter(f, def.props, r, opts)));
  const sort = state.sort?.length ? state.sort : view.sort;
  if (state.sort?.length || !view.compare) rows = [...rows].sort(makeComparator(sort ?? [], def.props, opts));
  else rows = [...rows].sort(view.compare);

  let group: GroupDef<T> | null = view.group ?? null;
  if (state.groupKey === null) group = null;
  else if (state.groupKey) {
    const p = def.props.find((x) => x.key === state.groupKey);
    group = p ? groupByProp(p, opts) : group;
  }
  if (!group) return { rows, groups: null, group: null };
  const buckets = new Map<string, T[]>(group.order.map((g) => [g, []]));
  for (const r of rows) {
    const g = group.by(r, ctx);
    if (!buckets.has(g)) buckets.set(g, []);
    buckets.get(g)!.push(r);
  }
  const groups = [...buckets.entries()].map(([id, rows]) => ({ id, rows })).filter((g) => !group!.hideEmpty || g.rows.length);
  return { rows, groups, group };
}
