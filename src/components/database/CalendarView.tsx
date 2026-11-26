import { useMemo, useState, type ReactNode } from 'react';
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { addDays, addMonths, differenceInCalendarDays, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, parseISO, startOfMonth, startOfWeek } from 'date-fns';
import type { DateValue } from '../../db/types';
import { toISODate, WEEK_START } from '../../lib/dates';
import { useSchoolDays } from '../../lib/school';
import { pillStyle } from '../../theme/notionColors';
import { commit } from './cells';
import { getVal, patchFor } from './engine';
import type { DatabaseDef, ViewCtx, ViewDef } from './types';

interface Props<T> {
  def: DatabaseDef<T>;
  view: ViewDef<T>;
  rows: T[];
  onOpen: (row: T) => void;
  onNew: (defaults: Partial<T>) => Promise<void>;
  ctx: ViewCtx;
}

export function CalendarView<T extends { id: string }>({ def, view, rows, onOpen, onNew, ctx }: Props<T>) {
  const [month, setMonth] = useState(() => startOfMonth(parseISO(ctx.today)));
  const school = useSchoolDays();
  const prop = def.props.find((p) => p.key === view.calendarKey)!;
  const titleProp = def.props.find((p) => p.key === def.titleKey)!;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const startOf = (r: T): string | undefined => {
    const v = getVal(prop, r);
    if (!v) return undefined;
    return (prop.type === 'daterange' ? (v as DateValue).start : (v as string))?.slice(0, 10);
  };

  const byDay = useMemo(() => {
    const m = new Map<string, T[]>();
    for (const r of rows) {
      const v = getVal(prop, r);
      if (!v) continue;
      const s = startOf(r)!;
      const e = prop.type === 'daterange' && (v as DateValue).end ? (v as DateValue).end!.slice(0, 10) : s;
      let d = parseISO(s);
      const end = parseISO(e);
      for (let i = 0; d <= end && i < 62; i++, d = addDays(d, 1)) {
        const k = toISODate(d);
        if (!m.has(k)) m.set(k, []);
        m.get(k)!.push(r);
      }
    }
    return m;
  }, [rows, prop]);

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: WEEK_START }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: WEEK_START }),
  });

  const moveTo = (row: T, iso: string) => {
    const v = getVal(prop, row);
    if (prop.type === 'daterange') {
      const dv = v as DateValue | undefined;
      if (!dv) return commit(def, row, patchFor(prop, { start: iso, hasTime: false }, row));
      const shift = differenceInCalendarDays(parseISO(iso), parseISO(dv.start.slice(0, 10)));
      const mv = (s: string) => toISODate(addDays(parseISO(s.slice(0, 10)), shift)) + s.slice(10);
      return commit(def, row, patchFor(prop, { ...dv, start: mv(dv.start), end: dv.end ? mv(dv.end) : undefined }, row));
    }
    return commit(def, row, patchFor(prop, iso, row));
  };

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over) return;
    const row = rows.find((r) => r.id === e.active.id);
    if (row && startOf(row) !== e.over.id) moveTo(row, String(e.over.id));
  };

  return (
    <div className="calendar">
      <div className="cal-head">
        <span className="cal-title">{format(month, 'MMMM yyyy')}</span>
        <div className="cal-nav">
          <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
            ‹
          </button>
          <button type="button" className="ghost-btn" onClick={() => setMonth(startOfMonth(parseISO(ctx.today)))}>
            Today
          </button>
          <button type="button" className="icon-btn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
            ›
          </button>
        </div>
      </div>
      <div className="cal-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="cal-dow">
            {d}
          </div>
        ))}
        <DndContext sensors={sensors} onDragEnd={onDragEnd}>
          {days.map((d) => {
            const iso = toISODate(d);
            const sd = school.get(iso);
            const list = byDay.get(iso) ?? [];
            return (
              <DayCell
                key={iso}
                iso={iso}
                className={['cal-day', !isSameMonth(d, month) && 'out', iso === ctx.today && 'today', (sd?.kind === 'holiday' || sd?.kind === 'weekend') && 'off'].filter(Boolean).join(' ')}
                onAdd={() => onNew(patchFor(prop, prop.type === 'daterange' ? { start: iso, hasTime: false } : iso, {} as T) as Partial<T>)}
              >
                <div className="cal-day-top">
                  {sd && sd.kind !== 'weekend' && (
                    <span className={`cal-school ${sd.ab ? `ab-${sd.ab}` : ''}`} title={`${sd.emoji} ${sd.label}`}>
                      {sd.ab ?? sd.emoji}
                    </span>
                  )}
                  <span className="cal-num">{format(d, 'd') === '1' ? format(d, 'MMM d') : format(d, 'd')}</span>
                </div>
                {list.map((r) => (
                  <DraggablePill key={r.id} id={r.id}>
                    <button
                      type="button"
                      className={`cal-pill ${def.dim?.(r) ? 'dim' : ''}`}
                      style={pillStyle(view.pillColor?.(r))}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpen(r);
                      }}
                    >
                      {getVal(titleProp, r) || 'Untitled'}
                    </button>
                  </DraggablePill>
                ))}
              </DayCell>
            );
          })}
        </DndContext>
      </div>
    </div>
  );
}

function DayCell({ iso, className, children, onAdd }: { iso: string; className: string; children: ReactNode; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: iso });
  return (
    <div ref={setNodeRef} className={`${className} ${isOver ? 'drop' : ''}`}>
      {children}
      <button type="button" className="cal-add" aria-label={`New page on ${iso}`} onClick={onAdd}>
        +
      </button>
    </div>
  );
}

function DraggablePill({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined, zIndex: isDragging ? 10 : undefined, position: 'relative' }}
    >
      {children}
    </div>
  );
}
