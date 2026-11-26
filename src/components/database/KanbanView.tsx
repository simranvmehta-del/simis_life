import type { ReactNode } from 'react';
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { useOptions } from '../../lib/hooks';
import { Pill } from '../Pill';
import { Cell, commit } from './cells';
import { getVal, patchFor } from './engine';
import type { DatabaseDef, PropDef, ViewDef } from './types';

interface Props<T> {
  def: DatabaseDef<T>;
  view: ViewDef<T>;
  rows: T[];
  props: PropDef<T>[];
  onOpen: (row: T) => void;
  onNew: (defaults: Partial<T>) => Promise<void>;
}

export function KanbanView<T extends { id: string }>({ def, view, rows, props, onOpen, onNew }: Props<T>) {
  const groupProp = def.props.find((p) => p.key === view.kanbanKey)!;
  const options = useOptions(groupProp.options);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const titleProp = def.props.find((p) => p.key === def.titleKey)!;
  const NONE = '__none__';
  const cols = [{ id: NONE, label: `No ${groupProp.name}`, color: 'default' as const }, ...options];
  const byCol = new Map<string, T[]>(cols.map((c) => [c.id, []]));
  for (const r of rows) {
    const v = getVal(groupProp, r);
    (byCol.get(v && byCol.has(v) ? v : NONE) ?? byCol.get(NONE)!).push(r);
  }

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const row = rows.find((r) => r.id === e.active.id);
    const target = String(e.over.id);
    if (row && getVal(groupProp, row) !== target) commit(def, row, patchFor(groupProp, target === NONE ? '' : target, row));
  };

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="kanban">
        {cols
          .filter((c) => c.id !== NONE || byCol.get(NONE)!.length)
          .map((c) => (
            <Column key={c.id} id={c.id}>
              <div className="kanban-head">
                <Pill color={c.color}>{c.label}</Pill>
                <span className="group-count">{byCol.get(c.id)!.length}</span>
              </div>
              {byCol.get(c.id)!.map((r) => (
                <DraggableCard key={r.id} id={r.id}>
                  <div className="kanban-card" role="button" tabIndex={0} onClick={() => onOpen(r)} onKeyDown={(e) => e.key === 'Enter' && onOpen(r)}>
                    <div className="card-title">{getVal(titleProp, r) || <span className="muted">Untitled</span>}</div>
                    {props
                      .filter((x) => x.key !== def.titleKey && x.key !== groupProp.key)
                      .map((x) => {
                        const v = getVal(x, r);
                        if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) return null;
                        return (
                          <div key={x.key} className="card-field" onClick={(e) => e.stopPropagation()}>
                            <Cell def={def} prop={x} row={r} mode="card" />
                          </div>
                        );
                      })}
                  </div>
                </DraggableCard>
              ))}
              <button type="button" className="new-row small" onClick={() => onNew(c.id === NONE ? {} : (patchFor(groupProp, c.id, {} as T) as Partial<T>))}>
                + New
              </button>
            </Column>
          ))}
      </div>
    </DndContext>
  );
}

function Column({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`kanban-col ${isOver ? 'drop' : ''}`}>
      {children}
    </div>
  );
}

function DraggableCard({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, zIndex: isDragging ? 10 : undefined, position: 'relative', opacity: isDragging ? 0.85 : 1 }}
    >
      {children}
    </div>
  );
}
