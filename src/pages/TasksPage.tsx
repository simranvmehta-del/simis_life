import { HOME_CRUMB, TopBar, usePageFont } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { useSettings } from '../lib/hooks';
import { Database } from '../components/database/Database';
import { tasksDef, useTaskViews } from '../features/tasks/tasksDb';
import { TodayCard } from '../features/home/TodayCard';

/** Full-page Tasks (expand icon on Home, "Tasks" tab on phone). */
export function TasksPage() {
  const s = useSettings();
  const ui = useAppUI();
  const views = useTaskViews();
  const font = usePageFont('/tasks');
  return (
    <div className={`page font-page-${font}`}>
      <TopBar route="/tasks" crumbs={[HOME_CRUMB(s?.displayName ?? 'Simran'), { label: '☑️ Tasks' }]} />
      <div className="page-body wide no-cover">
        <h1 className="page-title">☑️ Tasks</h1>
        <div className="row-gap">
          <TodayCard />
        </div>
        <Database
          def={tasksDef}
          views={views}
          newMenu={[
            { label: '⚡ Quick add (N)', onClick: () => ui.openQuickAdd() },
            { label: '⬆ Import Notion CSV…', onClick: () => ui.openImport('tasks') },
          ]}
        />
      </div>
    </div>
  );
}
