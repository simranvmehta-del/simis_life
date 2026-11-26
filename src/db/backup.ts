import { db, DATA_TABLES, tableOf } from './schema';

const BLOB_TAG = '__blob__';

async function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}
function dataUrlToBlob(u: string): Blob {
  const [head, data] = u.split(',');
  const mime = head.match(/data:([^;]+)/)?.[1] ?? 'application/octet-stream';
  const bin = atob(data);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

async function encode(v: unknown): Promise<unknown> {
  if (v instanceof Blob) return { [BLOB_TAG]: await blobToDataUrl(v) };
  if (Array.isArray(v)) return Promise.all(v.map(encode));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = await encode(x);
    return out;
  }
  return v;
}
function decode(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decode);
  if (v && typeof v === 'object') {
    if (BLOB_TAG in (v as any)) return dataUrlToBlob((v as any)[BLOB_TAG]);
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = decode(x);
    return out;
  }
  return v;
}

export interface BackupFile {
  app: 'simrans-life';
  version: 1;
  exportedAt: string;
  tables: Record<string, unknown[]>;
}

export async function exportBackup(): Promise<Blob> {
  const tables: Record<string, unknown[]> = {};
  for (const t of DATA_TABLES) tables[t] = (await encode(await tableOf(t).toArray())) as unknown[];
  const file: BackupFile = { app: 'simrans-life', version: 1, exportedAt: new Date().toISOString(), tables };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

export async function downloadBackup() {
  const blob = await exportBackup();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `simrans-life-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  const s = await db.settings.get('settings');
  if (s) await db.settings.put({ ...s, lastBackupAt: Date.now() });
}

/** Replace all local data with the backup's contents. */
export async function restoreBackup(file: File | Blob): Promise<{ tables: number; rows: number }> {
  const json = JSON.parse(await file.text()) as BackupFile;
  if (json.app !== 'simrans-life' || !json.tables) throw new Error('This is not a Simran’s Life backup file.');
  let rows = 0;
  const names = DATA_TABLES.filter((t) => t in json.tables);
  await db.transaction('rw', names.map((n) => tableOf(n)), async () => {
    for (const n of names) {
      const t = tableOf(n);
      await t.clear();
      const data = decode(json.tables[n]) as any[];
      await t.bulkPut(data);
      rows += data.length;
    }
  });
  return { tables: names.length, rows };
}
