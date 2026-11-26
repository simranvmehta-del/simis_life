import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { addRow, putRecord, uid, updateRow } from '../db/crud';
import type { Option, Settings } from '../db/types';
import { NOTION_COLORS, type NotionColor } from '../theme/notionColors';

// ---------------- settings ----------------
export function useSettings(): Settings | undefined {
  return useLiveQuery(() => db.settings.get('settings'), []);
}
export async function patchSettings(patch: Partial<Settings>) {
  const s = await db.settings.get('settings');
  if (s) await putRecord(db.settings as any, { ...s, ...patch });
}

// ---------------- key/value blocks ----------------
export function useKV<T>(key: string, fallback: T): [T, (v: T) => void] {
  const row = useLiveQuery(() => db.kv.get(key), [key]);
  const value = (row?.value as T | undefined) ?? fallback;
  const set = useCallback((v: T) => void db.kv.put({ id: key, value: v }), [key]);
  return [value, set];
}

// ---------------- option sources ----------------
type OptionsMap = Record<string, Option[] & { hiddenIds?: Set<string> }>;
const OptionsCtx = createContext<OptionsMap>({});

export function OptionsProvider({ children }: { children: ReactNode }) {
  const map = useLiveQuery(async () => {
    const [lists, subjects, series, challenges] = await Promise.all([
      db.optionLists.toArray(),
      db.subjects.orderBy('order').toArray(),
      db.series.toArray(),
      db.challenges.orderBy('order').toArray(),
    ]);
    const m: OptionsMap = {};
    for (const l of lists) m[l.id] = l.options;
    const subj = subjects.map((s) => ({ id: s.id, label: s.name, color: s.color })) as OptionsMap[string];
    subj.hiddenIds = new Set(subjects.filter((s) => s.archived).map((s) => s.id));
    m.subjects = subj;
    m.series = series.sort((a, b) => a.name.localeCompare(b.name)).map((s) => ({ id: s.id, label: s.name, color: 'default' as NotionColor }));
    m.challenges = challenges.map((c) => ({ id: c.name, label: c.name, color: 'purple' as NotionColor }));
    return m;
  }, []);
  return <OptionsCtx.Provider value={map ?? {}}>{children}</OptionsCtx.Provider>;
}

export function useOptions(key: string | undefined): Option[] {
  const m = useContext(OptionsCtx);
  return (key && m[key]) || [];
}
export function useOptionsMap() {
  return useContext(OptionsCtx);
}

function randomColor(): NotionColor {
  const c = NOTION_COLORS.filter((x) => x !== 'default');
  return c[Math.floor(Math.random() * c.length)];
}

/** "Create option" from a select dropdown. Returns the stored value. */
export async function createOption(key: string, label: string): Promise<Option> {
  label = label.trim();
  if (key === 'subjects') {
    const s = await addRow(db.subjects as any, { name: label, color: randomColor(), archived: false } as any);
    return { id: (s as any).id, label, color: (s as any).color };
  }
  if (key === 'series') {
    const s = await addRow(db.series as any, { name: label } as any);
    return { id: (s as any).id, label, color: 'default' };
  }
  if (key === 'challenges') {
    await addRow(db.challenges as any, { name: label } as any);
    return { id: label, label, color: 'purple' };
  }
  const list = (await db.optionLists.get(key)) ?? { id: key, options: [] };
  const existing = list.options.find((o) => o.label.toLowerCase() === label.toLowerCase());
  if (existing) return existing;
  const o: Option = { id: label, label, color: randomColor() };
  await db.optionLists.put({ ...list, options: [...list.options, o] });
  return o;
}

export async function updateOption(key: string, id: string, patch: Partial<Option>) {
  if (key === 'subjects') {
    const p: any = {};
    if (patch.label !== undefined) p.name = patch.label;
    if (patch.color) p.color = patch.color;
    return updateRow(db.subjects as any, id, p);
  }
  if (key === 'series') return patch.label !== undefined ? updateRow(db.series as any, id, { name: patch.label } as any) : undefined;
  const list = await db.optionLists.get(key);
  if (!list) return;
  // list options keep their stored id (so existing rows keep matching) and only change label/color.
  await db.optionLists.put({ ...list, options: list.options.map((o) => (o.id === id ? { ...o, ...patch, id: o.id } : o)) });
}

// ---------------- misc hooks ----------------
export function useDebouncedCallback<A extends unknown[]>(fn: (...a: A) => void, ms = 400) {
  const t = useRef<number>();
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => () => window.clearTimeout(t.current), []);
  return useCallback((...a: A) => {
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => f.current(...a), ms);
  }, [ms]);
}

export function useMediaQuery(q: string) {
  const [m, setM] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(q).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(q);
    const h = () => setM(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [q]);
  return m;
}

export function useObjectUrl(blob: Blob | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

export function useToday(): string {
  const [d, setD] = useState(() => todayISO());
  useEffect(() => {
    const t = window.setInterval(() => setD(todayISO()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return d;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export { uid };
