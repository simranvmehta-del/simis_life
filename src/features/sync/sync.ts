// Optional Supabase sync (PRD phase 7): row sync, last-write-wins per record.
// Uses Supabase's REST endpoints directly with fetch, so no extra dependency.
// Images (Blob fields) stay on each device and are not synced.
import { db, DATA_TABLES, tableOf } from '../../db/schema';

export interface SyncSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch seconds
  user_id: string;
  email: string;
}

const DIRTY_KEY = 'simrans-life.sync.dirty';
let applyingRemote = false;
const dirty = new Set<string>(loadDirty());

function loadDirty(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DIRTY_KEY) ?? '[]');
  } catch {
    return [];
  }
}
function saveDirty() {
  try {
    localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty]));
  } catch {
    /* storage unavailable */
  }
}
function mark(table: string, key: unknown) {
  if (applyingRemote || table === 'viewStates') return;
  if (table === 'settings') return; // device-specific (sync config, theme) – not synced
  dirty.add(`${table}:${String(key)}`);
  queueMicrotask(saveDirty);
}

let hooked = false;
/** Track local changes so only edited rows are pushed. */
export function installSyncHooks() {
  if (hooked) return;
  hooked = true;
  for (const name of DATA_TABLES) {
    const t = tableOf(name);
    t.hook('creating', (pk, obj) => mark(name, pk ?? (obj as any).id));
    t.hook('updating', (_m, pk) => mark(name, pk));
    t.hook('deleting', (pk) => mark(name, pk));
  }
}

// ---------------- auth (email one-time code) ----------------
type Cfg = { url: string; anonKey: string };
const headers = (c: Cfg, token?: string) => ({
  apikey: c.anonKey,
  'Content-Type': 'application/json',
  Authorization: `Bearer ${token ?? c.anonKey}`,
});

export async function sendCode(c: Cfg, email: string) {
  const r = await fetch(`${c.url}/auth/v1/otp`, { method: 'POST', headers: headers(c), body: JSON.stringify({ email, create_user: true }) });
  if (!r.ok) throw new Error(await r.text());
}

export async function verifyCode(c: Cfg, email: string, token: string): Promise<SyncSession> {
  const r = await fetch(`${c.url}/auth/v1/verify`, { method: 'POST', headers: headers(c), body: JSON.stringify({ type: 'email', email, token }) });
  if (!r.ok) throw new Error(await r.text());
  const j = await r.json();
  const s: SyncSession = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + j.expires_in, user_id: j.user.id, email };
  await db.kv.put({ id: 'sync.session', value: s });
  return s;
}

async function session(c: Cfg): Promise<SyncSession | null> {
  const s = (await db.kv.get('sync.session'))?.value as SyncSession | undefined;
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s;
  const r = await fetch(`${c.url}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: headers(c), body: JSON.stringify({ refresh_token: s.refresh_token }) });
  if (!r.ok) return null;
  const j = await r.json();
  const ns = { ...s, access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + j.expires_in };
  await db.kv.put({ id: 'sync.session', value: ns });
  return ns;
}

export async function signOut() {
  await db.kv.delete('sync.session');
}

// ---------------- push / pull ----------------
const stripBlobs = (o: any) => {
  const out: any = {};
  for (const [k, v] of Object.entries(o ?? {})) if (!(v instanceof Blob)) out[k] = v;
  return out;
};
const stampOf = (o: any) => (typeof o?.updatedAt === 'number' ? o.updatedAt : 0);

export async function pushChanges(c: Cfg, s: SyncSession) {
  if (!dirty.size) return 0;
  const keys = [...dirty];
  const rows: any[] = [];
  for (const k of keys) {
    const i = k.indexOf(':');
    const tbl = k.slice(0, i);
    const key = k.slice(i + 1);
    const rec = await tableOf(tbl).get(key);
    rows.push({
      user_id: s.user_id,
      tbl,
      key,
      data: rec ? stripBlobs(rec) : null,
      deleted: !rec,
      client_updated: rec ? stampOf(rec) || Date.now() : Date.now(),
    });
  }
  const r = await fetch(`${c.url}/rest/v1/records?on_conflict=user_id,tbl,key`, {
    method: 'POST',
    headers: { ...headers(c, s.access_token), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });
  if (!r.ok) throw new Error(await r.text());
  keys.forEach((k) => dirty.delete(k));
  saveDirty();
  return rows.length;
}

export async function pullChanges(c: Cfg, s: SyncSession) {
  const st = await db.settings.get('settings');
  const since = st?.sync?.lastPulledAt ?? '1970-01-01T00:00:00Z';
  const r = await fetch(`${c.url}/rest/v1/records?select=tbl,key,data,deleted,client_updated,updated_at&updated_at=gt.${encodeURIComponent(since)}&order=updated_at.asc&limit=1000`, {
    headers: headers(c, s.access_token),
  });
  if (!r.ok) throw new Error(await r.text());
  const rows: { tbl: string; key: string; data: any; deleted: boolean; client_updated: number; updated_at: string }[] = await r.json();
  if (!rows.length) return 0;
  applyingRemote = true;
  try {
    for (const row of rows) {
      if (!(DATA_TABLES as readonly string[]).includes(row.tbl) || dirty.has(`${row.tbl}:${row.key}`)) continue;
      const t = tableOf(row.tbl);
      const local = await t.get(row.key);
      if (row.deleted) {
        if (local && stampOf(local) <= row.client_updated) await t.delete(row.key);
        continue;
      }
      // last write wins: keep the newer copy; keep local images
      if (!local || stampOf(local) <= row.client_updated) {
        const blobs = Object.fromEntries(Object.entries(local ?? {}).filter(([, v]) => v instanceof Blob));
        await t.put({ ...row.data, ...blobs });
      }
    }
  } finally {
    applyingRemote = false;
  }
  const latest = rows[rows.length - 1].updated_at;
  const cur = await db.settings.get('settings');
  if (cur?.sync) await db.settings.put({ ...cur, sync: { ...cur.sync, lastPulledAt: latest } });
  return rows.length;
}

/** Mark every local row dirty (first sync on a device that already has data). */
export async function markAllDirty() {
  for (const name of DATA_TABLES) {
    if (name === 'settings' || name === 'viewStates') continue;
    for (const k of await tableOf(name).toCollection().primaryKeys()) dirty.add(`${name}:${String(k)}`);
  }
  saveDirty();
}

let timer: number | undefined;
export function startSyncLoop(onStatus: (s: string) => void) {
  stopSyncLoop();
  const tick = async () => {
    const st = await db.settings.get('settings');
    const c = st?.sync;
    if (!c?.enabled || !c.url || !c.anonKey) return onStatus('Sync is off');
    if (!navigator.onLine) return onStatus('Offline: changes will sync when you reconnect');
    try {
      const s = await session(c);
      if (!s) return onStatus('Signed out');
      const pushed = await pushChanges(c, s);
      const pulled = await pullChanges(c, s);
      onStatus(`Synced ${new Date().toLocaleTimeString()}${pushed || pulled ? ` · ↑${pushed} ↓${pulled}` : ''}`);
    } catch (e) {
      onStatus(`Sync error: ${(e as Error).message.slice(0, 120)}`);
    }
  };
  tick();
  timer = window.setInterval(tick, 5000);
}
export function stopSyncLoop() {
  if (timer) window.clearInterval(timer);
  timer = undefined;
}

export const SETUP_SQL = `create table public.records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  tbl text not null,
  key text not null,
  data jsonb,
  deleted boolean not null default false,
  client_updated bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, tbl, key)
);
alter table public.records enable row level security;
create policy "own rows" on public.records for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index records_updated on public.records (user_id, updated_at);
-- last write wins + server timestamp
create or replace function public.records_lww() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.client_updated < old.client_updated then return old; end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger records_lww before insert or update on public.records
  for each row execute function public.records_lww();`;
