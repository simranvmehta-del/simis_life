import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { updateRow } from '../db/crud';
import type { PageFont } from '../db/types';
import { patchSettings, useSettings } from '../lib/hooks';
import { BlobImg } from '../components/BlobImg';
import { EmojiPicker, ImagePicker } from '../components/Pickers';
import { Popover, usePopover } from '../components/Popover';
import { useAppUI } from './AppUI';
import { BackupReminder } from '../features/BackupReminder';
import { useReminders } from '../features/reminders';
import { SyncRunner } from '../features/sync/SyncSettings';

export function Layout() {
  const settings = useSettings();
  useReminders();
  useEffect(() => {
    if (settings) document.documentElement.dataset.theme = settings.theme;
  }, [settings?.theme]);
  return (
    <div className="app">
      <Outlet />
      <MobileTabBar />
      <BackupReminder />
      <SyncRunner />
    </div>
  );
}

export function usePageFont(route: string): PageFont {
  const s = useSettings();
  return s?.pageFonts?.[route] ?? (route === '/' ? 'mono' : 'sans');
}

export function TopBar({ crumbs, route }: { crumbs: { label: ReactNode; to?: string }[]; route: string }) {
  const menu = usePopover();
  const s = useSettings();
  const font = usePageFont(route);
  const ui = useAppUI();
  const navigate = useNavigate();
  return (
    <header className="topbar">
      <nav className="crumbs" aria-label="Breadcrumb">
        {crumbs.map((c, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="crumb-sep">/</span>}
            {c.to ? (
              <Link to={c.to} className="crumb">
                {c.label}
              </Link>
            ) : (
              <span className="crumb current" aria-current="page">
                {c.label}
              </span>
            )}
          </Fragment>
        ))}
      </nav>
      <span className="spacer" />
      <button type="button" className="icon-btn topbar-btn" onClick={() => ui.openQuickAdd()} aria-label="Quick add task (N)" title="Quick add task (N or Ctrl/⌘+K)">
        ＋
      </button>
      <button type="button" className="icon-btn topbar-btn" aria-label="Page options" title="Page options" onClick={(e) => menu.toggle(e.currentTarget)}>
        ⋯
      </button>
      <Popover anchor={menu.anchor} open={menu.open} onClose={menu.close} width={250} align="end">
        <div className="menu-hint">Style</div>
        <div className="font-choices" role="radiogroup" aria-label="Page font">
          {(['sans', 'serif', 'mono'] as PageFont[]).map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={font === f}
              className={`font-choice ${font === f ? 'on' : ''} font-page-${f}`}
              onClick={() => s && patchSettings({ pageFonts: { ...s.pageFonts, [route]: f } })}
            >
              <span className="font-ag">Ag</span>
              <span>{f === 'sans' ? 'Default' : f === 'serif' ? 'Serif' : 'Mono'}</span>
            </button>
          ))}
        </div>
        <div className="menu-list">
          <button type="button" className="menu-item" onClick={() => (menu.close(), ui.openImport())}>
            ⬆ Import Notion CSV…
          </button>
          <button type="button" className="menu-item" onClick={() => (menu.close(), ui.openShortcuts())}>
            ⌨ Keyboard shortcuts
          </button>
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              menu.close();
              s && patchSettings({ theme: s.theme === 'dark' ? 'light' : 'dark' });
            }}
          >
            {s?.theme === 'light' ? '🌙 Cherry Blossom Dark' : '🌷 Pastel Light'}
          </button>
          <button type="button" className="menu-item" onClick={() => (menu.close(), navigate('/settings'))}>
            ⚙ Settings &amp; backup
          </button>
        </div>
      </Popover>
    </header>
  );
}

export const HOME_CRUMB = (name: string) => ({ label: `${name}'s Life🧸`, to: '/' });

/** Shared shell for "Parts of My Life" pages: cover, overlapping emoji, title, breadcrumb, ~900px body. */
export function PageShell({
  route,
  title,
  emoji,
  children,
  wide,
  parentRoute,
}: {
  route: string;
  /** Override title (sub-subpages like Library). */
  title?: string;
  emoji?: string;
  children: ReactNode;
  wide?: boolean;
  /** Sub-subpages (Library, Series…) live under a life area and reuse its cover. */
  parentRoute?: string;
}) {
  const s = useSettings();
  const area = useLiveQuery(() => db.lifeAreas.where('route').equals(parentRoute ?? route).first(), [route, parentRoute]);
  const font = usePageFont(route);
  const name = title ?? area?.name ?? '';
  const icon = emoji ?? area?.emoji ?? '📄';
  const isArea = !!area && !parentRoute;
  const crumbs: { label: ReactNode; to?: string }[] = [HOME_CRUMB(s?.displayName ?? 'Simran'), { label: 'Parts of My Life', to: '/#parts' }];
  if (parentRoute && area) crumbs.push({ label: `${area.emoji} ${area.name}`, to: area.route });
  crumbs.push({ label: `${icon} ${name}` });
  return (
    <div className={`page font-page-${font}`}>
      <TopBar route={route} crumbs={crumbs} />
      <div className="cover">
        <BlobImg blob={area?.coverImage} fallback={area?.coverPath ?? '/covers/default.svg'} alt="" />
        {area && (
          <div className="cover-actions">
            <ImagePicker
              onPick={(b) => updateRow(db.lifeAreas, area.id, { coverImage: b })}
              onReset={() => updateRow(db.lifeAreas, area.id, { coverImage: undefined })}
            />
          </div>
        )}
      </div>
      <div className={`page-body ${wide ? 'wide' : ''}`}>
        <div className="page-icon">
          {isArea ? <EmojiPicker size="lg" value={icon} onChange={(e) => updateRow(db.lifeAreas, area!.id, { emoji: e })} /> : <span className="emoji-lg">{icon}</span>}
        </div>
        <h1 className="page-title">{name}</h1>
        {children}
      </div>
    </div>
  );
}

function MobileTabBar() {
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => setMore(false), [loc.pathname]);
  const tabs = [
    { to: '/', label: 'Home', icon: '🧸', end: true },
    { to: '/tasks', label: 'Tasks', icon: '☑️' },
    { to: '/habits', label: 'Habits', icon: '🌸' },
    { to: '/books', label: 'Books', icon: '📚' },
  ];
  return (
    <>
      <nav className="tabbar" aria-label="Main">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => `tab ${isActive ? 'on' : ''}`}>
            <span aria-hidden>{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
        <button type="button" className={`tab ${more ? 'on' : ''}`} onClick={() => setMore((m) => !m)} aria-expanded={more}>
          <span aria-hidden>⋯</span>More
        </button>
      </nav>
      {more && (
        <div className="more-sheet" role="menu">
          {[
            ['/academia', '📔 Academia'],
            ['/goals', '🔥 Goals'],
            ['/budget', '💸 Budget'],
            ['/jobs', '💻 Internship/Job Hunt'],
            ['/books/library', '📖 Library'],
            ['/settings', '⚙️ Settings'],
          ].map(([to, l]) => (
            <Link key={to} to={to} className="menu-item" role="menuitem">
              {l}
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
