import { createContext, useContext, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import type { SchoolDay } from '../db/types';

const Ctx = createContext<Map<string, SchoolDay>>(new Map());

export function SchoolDaysProvider({ children }: { children: ReactNode }) {
  const map = useLiveQuery(async () => new Map((await db.schoolDays.toArray()).map((d) => [d.date, d])), []);
  return <Ctx.Provider value={map ?? new Map()}>{children}</Ctx.Provider>;
}

export function useSchoolDays() {
  return useContext(Ctx);
}

export function useSchoolDay(date: string | undefined) {
  const m = useContext(Ctx);
  return date ? m.get(date.slice(0, 10)) : undefined;
}

/** Small A/B badge next to dates on school days. */
export function ABBadge({ date }: { date: string | undefined }) {
  const d = useSchoolDay(date);
  if (!d?.ab) return null;
  return (
    <span className={`ab-badge ab-${d.ab}`} title={`${d.ab} day`}>
      {d.ab}
    </span>
  );
}
