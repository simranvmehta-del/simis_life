import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { db } from '../../db/schema';
import { addRow, deleteRow, uid, updateRow } from '../../db/crud';
import type { ToggleItem, ToggleList } from '../../db/types';
import { EditableText } from '../../components/EditableText';
import { Checkbox } from '../../components/Checkbox';

let lastDrag = 0;
/** True right after a drag ends (so the drop doesn't also count as a click). */
export const justDragged = () => Date.now() - lastDrag < 250;

export function reorder<T extends { id: string; order: number }>(list: T[], e: DragEndEvent, table: any) {
  lastDrag = Date.now();
  if (!e.over || e.active.id === e.over.id) return;
  const from = list.findIndex((r) => r.id === e.active.id);
  const to = list.findIndex((r) => r.id === e.over!.id);
  const moved = [...list];
  const [item] = moved.splice(from, 1);
  moved.splice(to, 0, item);
  const prev = moved[to - 1]?.order;
  const next = moved[to + 1]?.order;
  const order = prev === undefined ? (next ?? 0) - 1 : next === undefined ? prev + 1 : (prev + next) / 2;
  updateRow(table, item.id, { order } as any);
}

export function SortableItem({ id, children, handle = true }: { id: string; children: (h: ReactNode) => ReactNode; handle?: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const h = handle ? (
    <button type="button" className="drag-handle" aria-label="Drag to reorder" {...attributes} {...listeners}>
      ⋮⋮
    </button>
  ) : null;
  return (
    <div
      ref={setNodeRef}
      // handle-less items (gallery cards) drag from anywhere with the pointer; Enter still opens them
      onPointerDown={handle ? undefined : (listeners as any)?.onPointerDown}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.7 : 1, position: 'relative', zIndex: isDragging ? 5 : undefined }}
    >
      {children(h)}
    </div>
  );
}

export function useDnd() {
  return useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
}

export function ToggleLists() {
  const lists = useLiveQuery(() => db.toggleLists.orderBy('order').toArray(), []) ?? [];
  const sensors = useDnd();
  return (
    <div className="toggles">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => reorder(lists, e, db.toggleLists)}>
        <SortableContext items={lists.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          {lists.map((l) => (
            <SortableItem key={l.id} id={l.id}>
              {(handle) => <Toggle list={l} handle={handle} />}
            </SortableItem>
          ))}
        </SortableContext>
      </DndContext>
      <button
        type="button"
        className="ghost-btn add-toggle"
        onClick={() => addRow(db.toggleLists, { title: '', collapsed: false, items: [{ id: uid(), text: '', done: false }] })}
      >
        + Add toggle list
      </button>
    </div>
  );
}

function Toggle({ list, handle }: { list: ToggleList; handle: ReactNode }) {
  const [focusId, setFocusId] = useState<string | null>(null);
  // read-modify-write against the stored list so quick successive edits never clobber each other
  const mutate = (fn: (items: ToggleItem[]) => ToggleItem[]) =>
    db.transaction('rw', db.toggleLists, db.history, async () => {
      const cur = await db.toggleLists.get(list.id);
      if (cur) await updateRow(db.toggleLists, list.id, { items: fn(cur.items) });
    });
  const save = (items: ToggleItem[]) => mutate(() => items);
  const setItem = (id: string, patch: Partial<ToggleItem>) => mutate((items) => items.map((i) => (i.id === id ? { ...i, ...patch } : i)));

  return (
    <div className="toggle">
      <div className="toggle-head">
        {handle}
        <button
          type="button"
          className={`toggle-arrow ${list.collapsed ? '' : 'open'}`}
          aria-expanded={!list.collapsed}
          aria-label={list.collapsed ? `Expand ${list.title}` : `Collapse ${list.title}`}
          onClick={() => updateRow(db.toggleLists, list.id, { collapsed: !list.collapsed })}
        >
          ▸
        </button>
        <h3 className="toggle-title">
          <EditableText value={list.title} placeholder="Toggle heading" ariaLabel="Toggle heading" autoFocus={!list.title} onCommit={(title) => updateRow(db.toggleLists, list.id, { title })} />
        </h3>
        <button
          type="button"
          className="icon-btn hover-only"
          aria-label={`Delete ${list.title || 'toggle list'}`}
          title="Delete toggle list"
          onClick={() => confirm(`Delete “${list.title || 'Untitled'}”? You can restore it from Settings → History.`) && deleteRow(db.toggleLists, list.id)}
        >
          🗑
        </button>
      </div>
      <div className={`collapsible ${list.collapsed ? 'closed' : ''}`}>
        <div className="collapsible-inner">
          <ul className="toggle-items">
            {list.items.map((it, idx) => (
              <li key={it.id} className={`toggle-item ${it.done ? 'done' : ''}`}>
                <span className="bullet" aria-hidden>
                  •
                </span>
                <span className="item-check">
                  <Checkbox size={14} checked={it.done} onChange={(done) => setItem(it.id, { done })} label={`Strike through ${it.text}`} />
                </span>
                <EditableText
                  multiline
                  value={it.text}
                  placeholder="List item"
                  ariaLabel="List item"
                  autoFocus={focusId === it.id}
                  onCommit={(text) => setItem(it.id, { text })}
                  onEnter={(text) => {
                    const n: ToggleItem = { id: uid(), text: '', done: false };
                    mutate((items) => {
                      const i = items.findIndex((x) => x.id === it.id);
                      const next = [...items];
                      next[i] = { ...next[i], text };
                      next.splice(i + 1, 0, n);
                      return next;
                    });
                    setFocusId(n.id);
                  }}
                  onBackspaceEmpty={() => {
                    if (list.items.length <= 1) return;
                    mutate((items) => items.filter((i) => i.id !== it.id));
                    setFocusId(list.items[idx - 1]?.id ?? null);
                  }}
                />
              </li>
            ))}
          </ul>
          {list.items.length === 0 && (
            <button type="button" className="ghost-btn small" onClick={() => save([{ id: uid(), text: '', done: false }])}>
              + Add item
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
