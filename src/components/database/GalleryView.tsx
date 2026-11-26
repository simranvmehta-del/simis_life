import type { ReactNode } from 'react';
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { updateRow } from '../../db/crud';
import { BlobImg } from '../BlobImg';
import { Cell } from './cells';
import { getVal, type Prepared } from './engine';
import type { DatabaseDef, PropDef, ViewCtx, ViewDef } from './types';

interface Props<T> {
  def: DatabaseDef<T>;
  view: ViewDef<T>;
  prepared: Prepared<T>;
  props: PropDef<T>[];
  onOpen: (row: T) => void;
  onNew: (defaults: Partial<T>) => Promise<void>;
  ctx: ViewCtx;
  sortable: boolean;
  emptyText?: string;
  hideNew?: boolean;
}

export function GalleryView<T extends { id: string; order: number }>(p: Props<T>) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const size = p.view.card?.size ?? 'medium';

  const onDragEnd = (list: T[]) => (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const from = list.findIndex((r) => r.id === e.active.id);
    const to = list.findIndex((r) => r.id === e.over!.id);
    const moved = [...list];
    const [item] = moved.splice(from, 1);
    moved.splice(to, 0, item);
    const prev = moved[to - 1]?.order;
    const next = moved[to + 1]?.order;
    const order = prev === undefined ? (next ?? 0) - 1 : next === undefined ? prev + 1 : (prev + next) / 2;
    updateRow(p.def.table as any, item.id, { order } as any);
  };

  const grid = (list: T[], defaults: Partial<T> | null) => {
    const cards = list.map((r) =>
      p.sortable ? (
        <SortableCard key={r.id} id={r.id}>
          <Card row={r} {...p} />
        </SortableCard>
      ) : (
        <Card key={r.id} row={r} {...p} />
      ),
    );
    return (
      <div className={`gallery gallery-${size}`}>
        {p.sortable ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd(list)}>
            <SortableContext items={list.map((r) => r.id)} strategy={rectSortingStrategy}>
              {cards}
            </SortableContext>
          </DndContext>
        ) : (
          cards
        )}
        {!p.hideNew && defaults !== null && (
          <button type="button" className="card card-new" onClick={() => p.onNew(defaults)}>
            + New page
          </button>
        )}
      </div>
    );
  };

  if (p.prepared.groups) {
    return (
      <div>
        {p.prepared.groups.map((g) => (
          <div key={g.id} className="gallery-group">
            <div className="group-head static">
              <span className="group-label">{p.prepared.group?.label ? p.prepared.group.label(g.id) : g.id}</span>
              <span className="group-count">{g.rows.length}</span>
            </div>
            {grid(g.rows, p.prepared.group?.newRowFor ? (p.prepared.group.newRowFor(g.id, p.ctx) as any) : {})}
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      {p.prepared.rows.length === 0 && p.emptyText && <div className="empty-state">{p.emptyText}</div>}
      {grid(p.prepared.rows, {})}
    </>
  );
}

function SortableCard({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 5 : undefined, opacity: isDragging ? 0.8 : 1 }}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  );
}

function Card<T extends { id: string }>({ row, def, view, props, onOpen }: { row: T } & Props<T>) {
  const c = view.card ?? {};
  const titleProp = def.props.find((x) => x.key === def.titleKey)!;
  const cover = c.coverKey ? (row as any)[c.coverKey] : undefined;
  return (
    <div
      className={`card ${def.dim?.(row) ? 'dim' : ''}`}
      role="button"
      tabIndex={0}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button, a, input, [role="checkbox"], .cell[role="button"]')) return;
        onOpen(row);
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen(row)}
    >
      {c.coverKey && (
        <div className={`card-cover fit-${c.coverFit ?? 'cover'}`}>
          <BlobImg blob={cover instanceof Blob ? cover : undefined} fit={c.coverFit ?? 'cover'} placeholder={<span>📖</span>} />
        </div>
      )}
      <div className="card-body">
        {c.render ? (
          c.render(row)
        ) : (
          <>
            <div className="card-title">
              {c.titlePrefix}
              {getVal(titleProp, row) || <span className="muted">Untitled</span>}
            </div>
            {props
              .filter((x) => x.key !== def.titleKey)
              .map((x) => {
                const v = getVal(x, row);
                const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
                if (empty && x.type !== 'checkbox' && x.type !== 'progress' && x.type !== 'formula') return null;
                return (
                  <div key={x.key} className="card-field">
                    <Cell def={def} prop={x} row={row} mode="card" onOpen={onOpen} />
                  </div>
                );
              })}
          </>
        )}
      </div>
    </div>
  );
}
