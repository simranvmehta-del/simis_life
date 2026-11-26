import { useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { DateValue } from '../db/types';
import { toISODate, WEEK_START } from '../lib/dates';
import { todayISO } from '../lib/hooks';
import { useSchoolDays } from '../lib/school';

type Props =
  | { mode: 'range'; value: DateValue | undefined; onChange: (v: DateValue | undefined) => void }
  | { mode: 'single'; value: string | undefined; onChange: (v: string | undefined) => void };

/** Notion-like date picker: month grid, optional end date and time, clear. */
export function DatePicker(props: Props) {
  const school = useSchoolDays();
  const range = props.mode === 'range' ? props.value : props.value ? { start: props.value, hasTime: false } : undefined;
  const start = range?.start?.slice(0, 10);
  const end = range?.end?.slice(0, 10);
  const [month, setMonth] = useState(() => startOfMonth(start ? parseISO(start) : new Date()));
  const [pickingEnd, setPickingEnd] = useState(false);
  const today = todayISO();

  const emit = (v: DateValue | undefined) => {
    if (props.mode === 'range') props.onChange(v);
    else props.onChange(v?.start.slice(0, 10));
  };

  const timeOf = (s?: string) => (s && s.length > 10 ? s.slice(11, 16) : '09:00');
  const withTime = (d: string, t: string) => (range?.hasTime ? `${d}T${t}` : d);

  const clickDay = (iso: string) => {
    if (props.mode === 'range' && pickingEnd && range) {
      const s = range.start.slice(0, 10);
      const [a, b] = iso < s ? [iso, s] : [s, iso];
      emit({ ...range, start: withTime(a, timeOf(range.start)), end: withTime(b, timeOf(range.end)) });
      return;
    }
    if (!range) emit({ start: iso, hasTime: false });
    else emit({ ...range, start: withTime(iso, timeOf(range.start)) });
  };

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: WEEK_START }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: WEEK_START }),
  });

  return (
    <div className="datepicker">
      {props.mode === 'range' && (
        <div className="dp-fields">
          <button type="button" className={`dp-field ${!pickingEnd ? 'on' : ''}`} onClick={() => setPickingEnd(false)}>
            {start ? format(parseISO(start), 'MMM d, yyyy') : 'Start'}
            {range?.hasTime ? ` ${timeOf(range.start)}` : ''}
          </button>
          {range?.end !== undefined && (
            <button type="button" className={`dp-field ${pickingEnd ? 'on' : ''}`} onClick={() => setPickingEnd(true)}>
              {end ? format(parseISO(end), 'MMM d, yyyy') : 'End'}
              {range?.hasTime ? ` ${timeOf(range.end)}` : ''}
            </button>
          )}
        </div>
      )}
      <div className="dp-head">
        <span className="dp-title">{format(month, 'MMM yyyy')}</span>
        <button type="button" className="icon-btn" onClick={() => setMonth(startOfMonth(new Date()))}>
          Today
        </button>
        <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
          ‹
        </button>
        <button type="button" className="icon-btn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
          ›
        </button>
      </div>
      <div className="dp-grid">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <span key={d} className="dp-dow">
            {d}
          </span>
        ))}
        {days.map((d) => {
          const iso = toISODate(d);
          const sd = school.get(iso);
          const inRange = start && end && iso >= start && iso <= end;
          const cls = [
            'dp-day',
            !isSameMonth(d, month) && 'out',
            iso === today && 'today',
            (iso === start || iso === end) && 'sel',
            inRange && 'in-range',
            sd?.kind === 'holiday' && 'holiday',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button key={iso} type="button" className={cls} onClick={() => clickDay(iso)} title={sd ? `${sd.emoji} ${sd.label}` : undefined}>
              {format(d, 'd')}
              {sd?.ab && <i className={`dp-ab ab-${sd.ab}`} />}
            </button>
          );
        })}
      </div>
      {props.mode === 'range' && (
        <div className="dp-opts">
          <label className="dp-toggle">
            <span>End date</span>
            <input
              type="checkbox"
              checked={range?.end !== undefined}
              onChange={(e) => {
                if (!range) return;
                if (e.target.checked) {
                  emit({ ...range, end: range.start });
                  setPickingEnd(true);
                } else {
                  emit({ ...range, end: undefined });
                  setPickingEnd(false);
                }
              }}
            />
          </label>
          <label className="dp-toggle">
            <span>Include time</span>
            <input
              type="checkbox"
              checked={!!range?.hasTime}
              onChange={(e) => {
                if (!range) return;
                const on = e.target.checked;
                const s = range.start.slice(0, 10);
                const en = range.end?.slice(0, 10);
                emit({
                  start: on ? `${s}T09:00` : s,
                  end: en ? (on ? `${en}T10:00` : en) : undefined,
                  hasTime: on,
                });
              }}
            />
          </label>
          {range?.hasTime && (
            <div className="dp-times">
              <input
                type="time"
                aria-label="Start time"
                value={timeOf(range.start)}
                onChange={(e) => emit({ ...range, start: `${range.start.slice(0, 10)}T${e.target.value}` })}
              />
              {range.end && (
                <input
                  type="time"
                  aria-label="End time"
                  value={timeOf(range.end)}
                  onChange={(e) => emit({ ...range, end: `${range.end!.slice(0, 10)}T${e.target.value}` })}
                />
              )}
            </div>
          )}
        </div>
      )}
      <button type="button" className="menu-item dp-clear" onClick={() => emit(undefined)}>
        Clear
      </button>
    </div>
  );
}
