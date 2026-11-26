import { useRef, useState, type ReactNode } from 'react';
import { addRow, deleteRow } from '../../db/crud';
import { Popover, usePopover } from '../Popover';
import { Cell, fmtNumber } from './cells';
import { getVal, type Prepared } from './engine';
import type { DatabaseDef, PropDef, ViewCtx, ViewDef } from './types';

interface Props<T> {
  def: DatabaseDef<T>;
  view: ViewDef<T>;
  prepared: Prepared<T>;
  props: PropDef<T>[];
  widths: Record<string, number>;
  onResize: (key: string, w: number) => void;
  onOpen: (row: T) => void;
  onNew: (defaults: Partial<T>) => Promise<void>;
  newRowId: string | null;
  clearNewRow: () => void;
  ctx: ViewCtx;
  emptyText?: string;
  hideNew?: boolean;
}

export function DatabaseTable<T extends { id: string }>(p: Props<T>) {
  const { prepared, props, widths } = p;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const total = props.reduce((s, x) => s + (widths[x.key] ?? x.width ?? 160), 0) + 34;

  const header = (
    <div className="tr th-row" role="row">
      <div className="td gutter" aria-hidden />
      {props.map((x) => (
        <HeaderCell key={x.key} prop={x} width={widths[x.key] ?? x.width ?? 160} onResize={(w) => p.onResize(x.key, w)} />
      ))}
    </div>
  );

  const rows = (list: T[]) =>
    list.map((r) => (
      <Row
        key={r.id}
        row={r}
        def={p.def}
        props={props}
        widths={widths}
        onOpen={p.onOpen}
        autoEdit={p.newRowId === r.id}
        onEditDone={p.clearNewRow}
      />
    ));

  const newRow = (defaults: Partial<T> | null, label = 'New page') =>
    defaults === null || p.hideNew ? null : (
      <button type="button" className="tr new-row" onClick={() => p.onNew(defaults)}>
        <span className="plus">+</span> {label}
      </button>
    );

  const footer = (list: T[]) =>
    p.view.aggregates ? (
      <div className="tr foot-row" role="row">
        <div className="td gutter" />
        {props.map((x) => {
          const agg = p.view.aggregates![x.key];
          let txt: ReactNode = null;
          if (agg === 'sum') txt = <><span className="muted">SUM</span> {fmtNumber(x, list.reduce((s, r) => s + (Number(getVal(x, r)) || 0), 0)) || '$0.00'}</>;
          if (agg === 'count') txt = <><span className="muted">COUNT</span> {list.length}</>;
          if (agg === 'checked') txt = <><span className="muted">CHECKED</span> {list.filter((r) => getVal(x, r)).length}</>;
          return (
            <div key={x.key} className={`td ${x.type === 'number' ? 'cell-num' : ''}`} style={{ width: widths[x.key] ?? x.width ?? 160 }}>
              {txt}
            </div>
          );
        })}
      </div>
    ) : null;

  return (
    <div className="table-scroll">
      <div className="table" role="table" style={{ minWidth: total }}>
        {header}
        {prepared.groups && prepared.groups.length === 0 ? (
          <>
            <div className="empty-state">{p.emptyText ?? 'Nothing here yet ✨'}</div>
            {newRow(prepared.group?.newRowFor ? (prepared.group.newRowFor('Today', p.ctx) as Partial<T> | null) ?? {} : {})}
          </>
        ) : prepared.groups ? (
          prepared.groups.map((g) => (
            <div key={g.id} className="group" role="rowgroup">
              <button
                type="button"
                className="group-head"
                aria-expanded={!collapsed[g.id]}
                onClick={() => setCollapsed((c) => ({ ...c, [g.id]: !c[g.id] }))}
              >
                <span className={`caret ${collapsed[g.id] ? '' : 'open'}`}>▸</span>
                <span className="group-label">{prepared.group?.label ? prepared.group.label(g.id) : g.id}</span>
                <span className="group-count">{g.rows.length}</span>
              </button>
              {!collapsed[g.id] && (
                <>
                  {rows(g.rows)}
                  {newRow(prepared.group?.newRowFor ? (prepared.group.newRowFor(g.id, p.ctx) as Partial<T> | null) : {})}
                  {footer(g.rows)}
                </>
              )}
            </div>
          ))
        ) : (
          <>
            {prepared.rows.length === 0 && <div className="empty-state">{p.emptyText ?? 'Nothing here yet ✨'}</div>}
            {rows(prepared.rows)}
            {newRow({})}
            {footer(prepared.rows)}
          </>
        )}
      </div>
    </div>
  );
}

function HeaderCell({ prop, width, onResize }: { prop: PropDef; width: number; onResize: (w: number) => void }) {
  const start = useRef<{ x: number; w: number } | null>(null);
  const [w, setW] = useState<number | null>(null);
  const icon = prop.icon ?? TYPE_ICON[prop.type] ?? '≡';
  return (
    <div className={`td th ${prop.narrow ? 'narrow' : ''}`} role="columnheader" style={{ width: w ?? width }} title={prop.name}>
      <span className="th-icon" aria-hidden>
        {icon}
      </span>
      <span className="th-name">{prop.name}</span>
      <span
        className="col-resize"
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${prop.name}`}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          start.current = { x: e.clientX, w: width };
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          setW(Math.max(40, start.current.w + e.clientX - start.current.x));
        }}
        onPointerUp={() => {
          if (start.current && w) onResize(w);
          start.current = null;
          setW(null);
        }}
      />
    </div>
  );
}

const TYPE_ICON: Record<string, string> = {
  title: 'Aa',
  text: '≡',
  checkbox: '☑',
  select: '⌄',
  multi: '☰',
  date: '📅',
  daterange: '📅',
  number: '#',
  url: '🔗',
  email: '@',
  rich: '≡',
  progress: '◔',
  formula: 'Σ',
};

function Row<T extends { id: string }>({
  row,
  def,
  props,
  widths,
  onOpen,
  autoEdit,
  onEditDone,
}: {
  row: T;
  def: DatabaseDef<T>;
  props: PropDef<T>[];
  widths: Record<string, number>;
  onOpen: (r: T) => void;
  autoEdit: boolean;
  onEditDone: () => void;
}) {
  const menu = usePopover();
  return (
    <div className={`tr ${def.dim?.(row) ? 'dim' : ''}`} role="row">
      <div className="td gutter">
        <button type="button" className="row-handle" aria-label="Row actions" onClick={(e) => menu.toggle(e.currentTarget)}>
          ⋮⋮
        </button>
        <Popover anchor={menu.anchor} open={menu.open} onClose={menu.close} width={180}>
          <div className="menu-list">
            {def.open !== 'edit' && (
              <button type="button" className="menu-item" onClick={() => (menu.close(), onOpen(row))}>
                ↗ Open
              </button>
            )}
            <button
              type="button"
              className="menu-item"
              onClick={async () => {
                menu.close();
                const { id, createdAt, updatedAt, order, ...rest } = row as any;
                await addRow(def.table as any, { ...rest, order: order + 0.5 });
              }}
            >
              ⧉ Duplicate
            </button>
            <button type="button" className="menu-item danger" onClick={() => (menu.close(), deleteRow(def.table as any, row.id))}>
              🗑 Delete
            </button>
          </div>
        </Popover>
      </div>
      {props.map((x) => (
        <div key={x.key} className={`td ${x.narrow ? 'narrow' : ''}`} role="cell" style={{ width: widths[x.key] ?? x.width ?? 160 }}>
          <Cell def={def} prop={x} row={row} onOpen={onOpen} autoEdit={autoEdit && x.type === 'title'} onEditDone={onEditDone} />
        </div>
      ))}
    </div>
  );
}
