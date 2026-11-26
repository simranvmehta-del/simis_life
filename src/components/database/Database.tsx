import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onTouch } from './cells';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db } from '../../db/schema';
import { addRow } from '../../db/crud';
import type { ViewState } from '../../db/types';
import { useKV, useOptionsMap, useToday } from '../../lib/hooks';
import { Popover, usePopover } from '../Popover';
import { CalendarView } from './CalendarView';
import { DatabaseTable } from './DatabaseTable';
import { prepareRows } from './engine';
import { GalleryView } from './GalleryView';
import { KanbanView } from './KanbanView';
import { SidePeek } from './SidePeek';
import type { DatabaseDef, ViewCtx, ViewDef } from './types';
import { ViewSettings } from './ViewSettings';

const VIEW_ICON = { table: '▦', gallery: '▣', calendar: '🗓', kanban: '▥' } as const;

export interface DatabaseProps<T> {
  def: DatabaseDef<T>;
  views: ViewDef<T>[];
  title?: ReactNode;
  titleTag?: 'h2' | 'h3';
  /** Pre-filter (e.g. subject page, budget month, income vs expense). */
  extraFilter?: (row: T) => boolean;
  /** Extra defaults for new rows (e.g. subjectId, kind, month date). */
  newDefaults?: () => Partial<T>;
  /** Route for the expand icon. */
  expandTo?: string;
  newMenu?: { label: string; onClick: () => void }[];
  headerExtra?: ReactNode;
  /** Unique key when the same def is shown twice on one page (view state + active view). */
  instanceKey?: string;
  hideViewTabs?: boolean;
  hideNewButton?: boolean;
  emptyText?: string;
  sortableGallery?: boolean;
  className?: string;
}

export function Database<T extends { id: string; order: number }>(p: DatabaseProps<T>) {
  const { def, views } = p;
  const key = p.instanceKey ?? def.id;
  const today = useToday();
  const ctx: ViewCtx = useMemo(() => ({ today }), [today]);
  const opts = useOptionsMap();
  const navigate = useNavigate();
  const [activeId, setActiveId] = useKV<string>(`activeView:${key}`, views[0].id);
  const view = views.find((v) => v.id === activeId) ?? views[0];
  const stateId = `${key}:${view.id}`;
  const state: ViewState = useLiveQuery(() => db.viewStates.get(stateId), [stateId]) ?? { id: stateId };
  const all = useLiveQuery(() => def.table.toArray(), [def.table]);
  const [peekId, setPeekId] = useState<string | null>(null);
  const [newRowId, setNewRowId] = useState<string | null>(null);
  const settings = usePopover();
  const newMenu = usePopover();

  const patchState = useCallback(
    async (patch: Partial<ViewState>) => {
      const cur = (await db.viewStates.get(stateId)) ?? { id: stateId };
      await db.viewStates.put({ ...cur, ...patch });
    },
    [stateId],
  );

  const [tick, setTick] = useState(0);
  useEffect(() => onTouch(() => setTick((t) => t + 1)), []);
  const prepared = useMemo(
    () => prepareRows(all ?? [], def, view, state, ctx, opts as any, p.extraFilter),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, def, view, state, ctx, opts, p.extraFilter, tick],
  );

  const visibleKeys = state.visible ?? view.visible;
  const visibleProps = visibleKeys.map((k) => def.props.find((x) => x.key === k)).filter(Boolean) as typeof def.props;
  const widths = state.widths ?? {};

  const open = (row: T) => {
    if (def.onOpen) def.onOpen(row);
    else if (def.open !== 'edit') setPeekId(row.id);
  };

  const create = async (defaults: Partial<T>) => {
    const row = await addRow(def.table as any, { ...def.defaults(), ...(p.newDefaults?.() ?? {}), ...defaults } as any);
    if (view.type === 'table') setNewRowId((row as any).id);
    else open(row as unknown as T);
  };

  const filtersActive = (state.filters?.length ?? 0) > 0 || !!state.sort?.length;

  return (
    <section className={`database ${p.className ?? ''}`} aria-label={typeof p.title === 'string' ? p.title : def.id}>
      <div className="db-header">
        {p.title && (p.titleTag === 'h3' ? <h3 className="db-title">{p.title}</h3> : <h2 className="db-title">{p.title}</h2>)}
        <div className="db-toolbar">
          {!p.hideViewTabs && (
            <div className="view-tabs" role="tablist" aria-label="Views">
              {views.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={v.id === view.id}
                  className={`view-tab ${v.id === view.id ? 'on' : ''}`}
                  onClick={() => setActiveId(v.id)}
                >
                  <span aria-hidden>{v.icon ?? VIEW_ICON[v.type]}</span> {v.name}
                </button>
              ))}
            </div>
          )}
          <span className="spacer" />
          {p.headerExtra}
          {p.expandTo && (
            <button type="button" className="icon-btn" aria-label="Open as full page" title="Open as full page" onClick={() => navigate(p.expandTo!)}>
              ⤢
            </button>
          )}
          <button
            type="button"
            className={`icon-btn ${filtersActive ? 'active' : ''}`}
            aria-label="Filter, sort and view settings"
            title="Filter, sort, group, properties"
            onClick={(e) => settings.toggle(e.currentTarget)}
          >
            ⚙︎
          </button>
          <Popover anchor={settings.anchor} open={settings.open} onClose={settings.close} width={340} align="end">
            <ViewSettings props={def.props} view={view} state={state} onChange={patchState} />
          </Popover>
          {!p.hideNewButton && (
            <div className="split-btn">
              <button type="button" className="split-main" onClick={() => create({})}>
                New
              </button>
              {p.newMenu && p.newMenu.length > 0 && (
                <>
                  <button type="button" className="split-arrow" aria-label="More ways to add" onClick={(e) => newMenu.toggle(e.currentTarget)}>
                    ▾
                  </button>
                  <Popover anchor={newMenu.anchor} open={newMenu.open} onClose={newMenu.close} width={220} align="end">
                    <div className="menu-list">
                      {p.newMenu.map((m) => (
                        <button key={m.label} type="button" className="menu-item" onClick={() => (newMenu.close(), m.onClick())}>
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </Popover>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {all === undefined ? (
        <div className="empty-state">Loading…</div>
      ) : view.type === 'table' ? (
        <DatabaseTable
          def={def}
          view={view}
          prepared={prepared}
          props={visibleProps}
          widths={widths}
          onResize={(k, w) => patchState({ widths: { ...widths, [k]: w } })}
          onOpen={open}
          onNew={create}
          newRowId={newRowId}
          clearNewRow={() => setNewRowId(null)}
          ctx={ctx}
          emptyText={p.emptyText ?? def.emptyText}
          hideNew={p.hideNewButton}
        />
      ) : view.type === 'gallery' ? (
        <GalleryView
          def={def}
          view={view}
          prepared={prepared}
          props={visibleProps}
          onOpen={open}
          onNew={create}
          ctx={ctx}
          sortable={!!p.sortableGallery && !state.sort?.length}
          emptyText={p.emptyText ?? def.emptyText}
          hideNew={p.hideNewButton}
        />
      ) : view.type === 'calendar' ? (
        <CalendarView def={def} view={view} rows={prepared.rows} onOpen={open} onNew={create} ctx={ctx} />
      ) : (
        <KanbanView def={def} view={view} rows={prepared.rows} props={visibleProps} onOpen={open} onNew={create} />
      )}

      <SidePeek def={def} id={peekId} onClose={() => setPeekId(null)} />
    </section>
  );
}
