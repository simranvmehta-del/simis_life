import { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { updateRow } from '../db/crud';
import type { PriorityRow, Subject } from '../db/types';
import { PageShell } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { HeadingBar, HintQuote } from '../components/Blocks';
import { Database } from '../components/database/Database';
import type { DatabaseDef, ViewDef } from '../components/database/types';
import { TodayCard } from '../features/home/TodayCard';
import { tasksDef, useTaskViews } from '../features/tasks/tasksDb';
import { Pill } from '../components/Pill';
import { EmojiPicker } from '../components/Pickers';
import { EditableText } from '../components/EditableText';
import { NOTION_COLORS, PILL, type NotionColor } from '../theme/notionColors';
import { DEFAULT_KV } from '../db/seed';

const priorityDef: DatabaseDef<PriorityRow> = {
  id: 'priority',
  table: db.priorityRows,
  titleKey: 'topic',
  open: 'edit',
  defaults: () => ({ topic: '', readWatched: false, completedNotes: false, notes: '' }),
  props: [
    { key: 'topic', name: 'Topic/lecture', type: 'title', width: 200 },
    { key: 'readWatched', name: 'Read/Watched Material', type: 'checkbox', width: 120 },
    { key: 'completedNotes', name: 'Completed Notes', type: 'checkbox', width: 110 },
    { key: 'understanding', name: 'Level of Understanding', type: 'select', options: 'priority.understanding', width: 160 },
    { key: 'type', name: 'Type', type: 'select', options: 'priority.type', width: 120 },
    { key: 'priority', name: 'Priority Level', type: 'select', options: 'priority.level', width: 120 },
    { key: 'whenToStudy', name: 'When to Study', type: 'date', width: 150 },
    { key: 'notes', name: 'Notes', type: 'text', width: 240 },
  ],
};
const allCols = priorityDef.props.map((p) => p.key);
const priorityViews: ViewDef<PriorityRow>[] = [
  { id: 'table', name: 'Table', type: 'table', visible: allCols },
  { id: 'priority', name: 'By priority', type: 'table', icon: '🔥', sort: [{ key: 'priority', dir: 'asc' }, { key: 'whenToStudy', dir: 'asc' }], visible: allCols },
];

const subjectsDef: DatabaseDef<Subject> = {
  id: 'subjects',
  table: db.subjects,
  titleKey: 'name',
  defaults: () => ({ name: 'New subject', color: 'default', archived: false, emoji: '📘' }),
  props: [
    { key: 'name', name: 'Name', type: 'title' },
    { key: 'archived', name: 'Archived', type: 'checkbox' },
  ],
};

const subjectViews: ViewDef<Subject>[] = [
  { id: 'active', name: 'Subjects', type: 'gallery', filter: (s) => !s.archived, visible: ['name'], card: { size: 'small', render: (s) => <SubjectCard s={s} /> } },
  { id: 'archived', name: 'Archived', type: 'gallery', filter: (s) => s.archived, visible: ['name'], card: { size: 'small', render: (s) => <SubjectCard s={s} /> } },
];

export function Academia() {
  const navigate = useNavigate();
  const subjDef = useMemo(() => ({ ...subjectsDef, onOpen: (s: Subject) => navigate(`/academia/subjects/${s.id}`) }), [navigate]);
  return (
    <PageShell route="/academia">
      <HintQuote kvKey="academia.hint" fallback={DEFAULT_KV['academia.hint'] as any} />
      <div className="academia-today">
        <TodayCard />
      </div>

      <HeadingBar>Prioritisation Table</HeadingBar>
      <HintQuote kvKey="academia.prioHint" fallback={DEFAULT_KV['academia.prioHint'] as any} />
      <Database def={priorityDef} views={priorityViews} />

      <HeadingBar>Timetable</HeadingBar>
      <TimetableGrid />

      <HeadingBar>Subjects</HeadingBar>
      <Database def={subjDef} views={subjectViews} sortableGallery />
    </PageShell>
  );
}

function SubjectCard({ s }: { s: Subject }) {
  const counts = useLiveQuery(async () => {
    const ts = await db.tasks.where('subjectId').equals(s.id).toArray();
    return { open: ts.filter((t) => !t.completed).length, done: ts.filter((t) => t.completed).length };
  }, [s.id]);
  return (
    <div className="subject-card">
      <div className="subject-emoji" aria-hidden>
        {s.emoji || '📘'}
      </div>
      <Pill color={s.color}>{s.name}</Pill>
      <div className="muted small">
        {counts ? `${counts.open} open · ${counts.done} done` : '…'}
      </div>
    </div>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function TimetableGrid() {
  const tt = useLiveQuery(() => db.timetable.get('timetable'), []);
  if (!tt) return null;
  const setCell = (day: string, i: number, v: string) => {
    const cells = { ...tt.cells, [day]: [...(tt.cells[day] ?? [])] };
    cells[day][i] = v;
    db.timetable.put({ ...tt, cells });
  };
  const addRowTT = () => db.timetable.put({ ...tt, rows: tt.rows + 1, cells: Object.fromEntries(DAYS.map((d) => [d, [...(tt.cells[d] ?? []), '']])) });
  const removeRow = (i: number) =>
    db.timetable.put({ ...tt, rows: tt.rows - 1, cells: Object.fromEntries(DAYS.map((d) => [d, (tt.cells[d] ?? []).filter((_, j) => j !== i)])) });
  return (
    <div className="table-scroll">
      <table className="timetable">
        <thead>
          <tr>
            {DAY_NAMES.map((d) => (
              <th key={d} scope="col">
                {d}
              </th>
            ))}
            <th aria-label="Row actions" />
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: tt.rows }, (_, i) => (
            <tr key={i}>
              {DAYS.map((d, j) => (
                <td key={d}>
                  <EditableText multiline value={tt.cells[d]?.[i] ?? ''} ariaLabel={`${DAY_NAMES[j]} slot ${i + 1}`} onCommit={(v) => setCell(d, i, v)} />
                </td>
              ))}
              <td className="tt-actions">
                {tt.rows > 1 && (
                  <button type="button" className="icon-btn hover-only" aria-label={`Remove row ${i + 1}`} onClick={() => removeRow(i)}>
                    ×
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="new-row" onClick={addRowTT}>
        <span className="plus">+</span> row
      </button>
    </div>
  );
}

export function SubjectPage() {
  const { id } = useParams();
  const s = useLiveQuery(() => (id ? db.subjects.get(id) : undefined), [id]);
  const counts = useLiveQuery(async () => {
    const ts = await db.tasks.where('subjectId').equals(id ?? '').toArray();
    return { open: ts.filter((t) => !t.completed).length, done: ts.filter((t) => t.completed).length };
  }, [id]);
  const views = useTaskViews();
  const ui = useAppUI();
  if (!s) return <PageShell route="/academia/subject" parentRoute="/academia" title="Subject">{s === undefined ? null : 'Not found'}</PageShell>;
  return (
    <PageShell route="/academia/subject" parentRoute="/academia" title={s.name} emoji={s.emoji || '📘'}>
      <div className="subject-meta">
        <EmojiPicker size="md" value={s.emoji || '📘'} onChange={(emoji) => updateRow(db.subjects, s.id, { emoji })} label="Subject icon" />
        <label className="subject-name">
          <span className="muted small">Name</span>
          <EditableText value={s.name} ariaLabel="Subject name" onCommit={(name) => name.trim() && updateRow(db.subjects, s.id, { name: name.trim() })} />
        </label>
        <div className="swatches inline" role="radiogroup" aria-label="Subject color">
          {NOTION_COLORS.map((c: NotionColor) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={s.color === c}
              className={`swatch ${s.color === c ? 'on' : ''}`}
              title={c}
              style={{ background: PILL[c].bg, color: PILL[c].text }}
              onClick={() => updateRow(db.subjects, s.id, { color: c })}
            >
              A
            </button>
          ))}
        </div>
        <label className="vs-check">
          <input type="checkbox" checked={s.archived} onChange={(e) => updateRow(db.subjects, s.id, { archived: e.target.checked })} /> Archived
        </label>
      </div>
      <div className="stat-tiles">
        <div className="stat-tile">
          <div className="stat-label">Open</div>
          <div className="stat-value">{counts?.open ?? 0}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Done</div>
          <div className="stat-value">{counts?.done ?? 0}</div>
        </div>
      </div>
      <Database
        def={tasksDef}
        views={views.filter((v) => v.id !== 'calendar')}
        instanceKey={`tasks-subject`}
        title="Tasks"
        extraFilter={(t) => t.subjectId === s.id}
        newDefaults={() => ({ subjectId: s.id })}
        newMenu={[{ label: '⚡ Quick add (N)', onClick: () => ui.openQuickAdd() }]}
      />
    </PageShell>
  );
}
