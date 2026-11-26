import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { TopBar, usePageFont } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { useMediaQuery, useSettings } from '../lib/hooks';
import { Database } from '../components/database/Database';
import { tasksDef, useTaskViews } from '../features/tasks/tasksDb';
import { Banner } from '../features/home/Banner';
import { ToggleLists } from '../features/home/ToggleLists';
import { PixelPlants } from '../features/home/PixelPlants';
import { TodayCard } from '../features/home/TodayCard';
import { QuickLinks } from '../features/home/QuickLinks';
import { PartsOfMyLife } from '../features/home/PartsOfMyLife';

export function Home() {
  const s = useSettings();
  const font = usePageFont('/');
  const ui = useAppUI();
  const views = useTaskViews();
  const phone = useMediaQuery('(max-width: 719px)');
  const loc = useLocation();
  const name = s?.displayName ?? 'Simran';

  useEffect(() => {
    if (loc.hash === '#parts') document.getElementById('parts')?.scrollIntoView({ behavior: 'smooth' });
  }, [loc.hash]);

  const tasks = (
    <Database
      def={tasksDef}
      views={phone ? views.filter((v) => v.id !== 'calendar') : views}
      title="Tasks"
      expandTo="/tasks"
      newMenu={[
        { label: '⚡ Quick add (N)', onClick: () => ui.openQuickAdd() },
        { label: '⬆ Import Notion CSV…', onClick: () => ui.openImport('tasks') },
      ]}
    />
  );

  return (
    <div className={`page home font-page-${font}`}>
      <TopBar route="/" crumbs={[{ label: `${name}'s Life🧸` }]} />
      <Banner />
      <div className="home-inner">
        <h1 className="home-title">
          {name}’s Life<span className="teddy">🧸</span>
        </h1>
        <hr className="divider" />
        <div className="home-grid">
          <div className="col col-left">
            <div className="w-toggles">
              <ToggleLists />
            </div>
            <div className="w-plants">
              <PixelPlants />
            </div>
            <div className="w-newtask">
              <button type="button" className="ghost-btn new-task-btn" onClick={() => ui.openQuickAdd({ prefillToday: true })}>
                + New Task
              </button>
            </div>
            <div className="w-today">
              <TodayCard />
            </div>
            <div className="w-links">
              <QuickLinks />
            </div>
            <div className="w-spotify">
              <Spotify />
            </div>
          </div>
          <div className="col col-center w-tasks">{tasks}</div>
          <div className="col col-right w-parts">
            <PartsOfMyLife horizontal={phone} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Spotify() {
  const s = useSettings();
  if (!s?.spotifyEmbedUrl) return null;
  return (
    <iframe
      className="spotify"
      title="Lofi playlist"
      src={s.spotifyEmbedUrl}
      height={380}
      loading="lazy"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
    />
  );
}
