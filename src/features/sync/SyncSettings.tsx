import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { patchSettings, useSettings } from '../../lib/hooks';
import { useToast } from '../../components/Toasts';
import { markAllDirty, sendCode, SETUP_SQL, signOut, startSyncLoop, stopSyncLoop, verifyCode, type SyncSession } from './sync';

export function SyncSettings() {
  const s = useSettings();
  const session = useLiveQuery(() => db.kv.get('sync.session'), [])?.value as SyncSession | undefined;
  const status = useSyncStatus();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const toast = useToast();
  if (!s) return null;
  const cfg = s.sync ?? { url: '', anonKey: '', enabled: false };
  const setCfg = (p: Partial<typeof cfg>) => patchSettings({ sync: { ...cfg, ...p } });

  return (
    <div className="sync">
      <p className="muted small">
        Off by default: the app is fully local. To share data between phone and laptop, create a free Supabase project, run the SQL below in its SQL editor, then paste the project URL and anon key here on each device. Images stay on each device.
      </p>
      <details>
        <summary className="small">Setup SQL</summary>
        <pre className="sql">{SETUP_SQL}</pre>
      </details>
      <div className="settings-grid">
        <label>
          Supabase project URL
          <input defaultValue={cfg.url} placeholder="https://xxxx.supabase.co" onBlur={(e) => setCfg({ url: e.target.value.trim().replace(/\/$/, '') })} />
        </label>
        <label>
          Anon (public) key
          <input defaultValue={cfg.anonKey} placeholder="eyJ…" onBlur={(e) => setCfg({ anonKey: e.target.value.trim() })} />
        </label>
      </div>
      {cfg.url && cfg.anonKey && !session && (
        <div className="row-gap">
          {!sent ? (
            <>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Email for sign-in code" />
              <button
                type="button"
                className="ghost-btn"
                disabled={!email}
                onClick={() =>
                  sendCode(cfg, email)
                    .then(() => (setSent(true), toast('Check your email for a 6-digit code')))
                    .catch((e) => toast(`Could not send code: ${e.message}`))
                }
              >
                Email me a code
              </button>
            </>
          ) : (
            <>
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" aria-label="Sign-in code" inputMode="numeric" />
              <button
                type="button"
                className="primary-btn small"
                onClick={() =>
                  verifyCode(cfg, email, code.trim())
                    .then(async () => {
                      await markAllDirty();
                      toast('Signed in ✨');
                    })
                    .catch((e) => toast(`Sign-in failed: ${e.message}`))
                }
              >
                Sign in
              </button>
            </>
          )}
        </div>
      )}
      {session && (
        <div className="row-gap">
          <span className="small">Signed in as {session.email}</span>
          <label className="vs-check">
            <input type="checkbox" checked={!!cfg.enabled} onChange={(e) => setCfg({ enabled: e.target.checked })} /> Sync every 5 seconds
          </label>
          <button type="button" className="ghost-btn small" onClick={() => signOut().then(() => setCfg({ enabled: false }))}>
            Sign out
          </button>
        </div>
      )}
      {cfg.enabled && <p className="muted small">{status}</p>}
    </div>
  );
}

let listeners: ((s: string) => void)[] = [];
let lastStatus = 'Sync is off';
export function SyncRunner() {
  const s = useSettings();
  const enabled = !!s?.sync?.enabled;
  useEffect(() => {
    if (!enabled) {
      stopSyncLoop();
      return;
    }
    startSyncLoop((st) => {
      lastStatus = st;
      listeners.forEach((l) => l(st));
    });
    return stopSyncLoop;
  }, [enabled, s?.sync?.url, s?.sync?.anonKey]);
  return null;
}
function useSyncStatus() {
  const [st, setSt] = useState(lastStatus);
  useEffect(() => {
    listeners.push(setSt);
    return () => {
      listeners = listeners.filter((l) => l !== setSt);
    };
  }, []);
  return st;
}
