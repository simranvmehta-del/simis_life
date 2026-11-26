import type { Table } from 'dexie';
import { db } from './schema';
import type { BaseRow } from './types';

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

const MAX_HISTORY = 3000;

function labelOf(row: any): string {
  if (!row) return '';
  return String(row.title ?? row.name ?? row.item ?? row.topic ?? row.label ?? row.company ?? row.date ?? row.id ?? '');
}

/** Insert a row with id/createdAt/updatedAt/order filled in. */
export async function addRow<T extends BaseRow>(table: Table<T, string>, partial: Partial<T>): Promise<T> {
  const now = Date.now();
  let order = partial.order;
  if (order === undefined) {
    const hasOrder = table.schema.indexes.some((i) => i.name === 'order');
    const last = hasOrder ? await table.orderBy('order').last() : undefined;
    order = hasOrder ? ((last as any)?.order ?? 0) + 1 : now;
  }
  const row = { id: uid(), createdAt: now, updatedAt: now, ...partial, order } as T;
  await table.put(row);
  return row;
}

/** Update with a local version-history entry (the "version history (local)" upgrade). */
export async function updateRow<T extends { id: string }>(
  table: Table<T, string>,
  id: string,
  patch: Partial<T>,
): Promise<void> {
  await db.transaction('rw', table, db.history, async () => {
    const before = await table.get(id);
    if (!before) return;
    await table.put({ ...before, ...patch, updatedAt: Date.now() } as T);
    await db.history.add({ table: table.name, key: id, action: 'update', before, at: Date.now(), label: labelOf(before) });
  });
  trimHistory();
}

/** Read-modify-write: compute the patch from the stored row (safe for rapid successive edits). */
export async function mutateRow<T extends { id: string }>(table: Table<T, string>, id: string, fn: (cur: T) => Partial<T>): Promise<void> {
  await db.transaction('rw', table, db.history, async () => {
    const cur = await table.get(id);
    if (cur) await updateRow(table, id, fn(cur));
  });
}

export async function deleteRow<T extends { id: string }>(table: Table<T, string>, id: string): Promise<void> {
  await db.transaction('rw', table, db.history, db.tombstones, async () => {
    const before = await table.get(id);
    if (!before) return;
    await table.delete(id);
    await db.history.add({ table: table.name, key: id, action: 'delete', before, at: Date.now(), label: labelOf(before) });
    await db.tombstones.put({ id: `${table.name}:${id}`, table: table.name, key: id, at: Date.now() });
  });
  trimHistory();
}

/** Put a whole record (singletons like settings), stamping updatedAt. */
export async function putRecord<T extends { id: string }>(table: Table<T, string>, rec: T): Promise<void> {
  await table.put({ ...rec, updatedAt: Date.now() } as T);
}

let trimming = false;
async function trimHistory() {
  if (trimming) return;
  trimming = true;
  try {
    const n = await db.history.count();
    if (n > MAX_HISTORY) {
      const old = await db.history.orderBy('at').limit(n - MAX_HISTORY).primaryKeys();
      await db.history.bulkDelete(old);
    }
  } finally {
    trimming = false;
  }
}

export async function restoreHistory(entryId: number) {
  const e = await db.history.get(entryId);
  if (!e) return;
  const t = (db as any)[e.table] as Table<any, string>;
  await t.put({ ...(e.before as any), updatedAt: Date.now() });
  await db.tombstones.delete(`${e.table}:${e.key}`);
}
