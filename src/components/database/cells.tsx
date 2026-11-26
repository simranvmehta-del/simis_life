import { useEffect, useRef, useState } from 'react';
import { mutateRow } from '../../db/crud';
import { formatDateValue, formatShort } from '../../lib/dates';
import { Checkbox } from '../Checkbox';
import { DatePicker } from '../DatePicker';
import { Popover, usePopover } from '../Popover';
import { ProgressBar } from '../ProgressBar';
import { htmlToText } from '../RichText';
import { OptionPills, SelectMenu } from '../SelectMenu';
import { getVal, patchFor } from './engine';
import type { DatabaseDef, PropDef } from './types';

/** Rows the user just edited stay visible briefly even if they now fail the view filter (so the fade shows). */
const touched = new Map<string, number>();
const touchListeners = new Set<() => void>();
export const isTouched = (id: string) => (touched.get(id) ?? 0) > Date.now();
export function onTouch(fn: () => void) {
  touchListeners.add(fn);
  return () => void touchListeners.delete(fn);
}
const STICKY_MS = 1500;

export async function commit<T extends { id: string }>(def: DatabaseDef<T>, row: T, patch: Partial<T> | ((cur: T) => Partial<T>)) {
  touched.set(row.id, Date.now() + STICKY_MS);
  window.setTimeout(() => touchListeners.forEach((f) => f()), STICKY_MS + 30);
  let applied: Partial<T> = {};
  // computed from the stored row so rapid successive edits (e.g. two habit ticks) never clobber each other
  await mutateRow(def.table as any, row.id, (cur: any) => (applied = typeof patch === 'function' ? patch(cur) : patch) as any);
  await def.onChange?.(row, applied);
}

export function fmtNumber(p: PropDef, v: any): string {
  if (v === undefined || v === null || v === '') return '';
  const n = Number(v);
  if (p.format === 'usd') return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  if (p.format === 'percent') return `${Math.round(n * 100)}%`;
  return String(v);
}

export function fmtDate(p: PropDef, v: any): string {
  if (!v) return '';
  if (p.type === 'daterange') return formatDateValue(v);
  return formatShort(v, p.format === 'mmddyyyy' ? 'MM/dd/yyyy' : 'MMMM d, yyyy');
}

/** One-line inline text input that commits on Enter/blur and cancels on Escape. */
export function InlineInput({
  value,
  onCommit,
  onCancel,
  type = 'text',
  multiline,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onCommit: (v: string) => void;
  onCancel?: () => void;
  type?: string;
  multiline?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const [v, setV] = useState(value);
  const done = useRef(false);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    save ? onCommit(v) : onCancel?.();
  };
  const common = {
    autoFocus: true,
    value: v,
    placeholder,
    'aria-label': ariaLabel,
    className: 'inline-input',
    onChange: (e: any) => setV(e.target.value),
    onBlur: () => finish(true),
    onKeyDown: (e: any) => {
      if (e.key === 'Enter' && (!multiline || !e.shiftKey)) {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }
    },
    onFocus: (e: any) => e.target.select?.(),
  };
  return multiline ? <textarea rows={3} {...common} /> : <input type={type} {...common} />;
}

interface CellProps<T> {
  def: DatabaseDef<T>;
  prop: PropDef<T>;
  row: T;
  onOpen?: (row: T) => void;
  /** 'table' = compact cell with popover editors; 'peek' = property row in side peek. */
  mode?: 'table' | 'peek' | 'card';
  autoEdit?: boolean;
  onEditDone?: () => void;
}

export function Cell<T extends { id: string }>({ def, prop, row, onOpen, mode = 'table', autoEdit, onEditDone }: CellProps<T>) {
  const pop = usePopover();
  const [editing, setEditing] = useState(!!autoEdit);
  useEffect(() => {
    if (autoEdit) setEditing(true);
  }, [autoEdit]);
  const v = getVal(prop, row);
  const set = (value: any) => commit(def, row, (cur) => patchFor(prop, value, cur));
  const extra = prop.extra?.(row);
  const readOnly = prop.readOnly || prop.type === 'formula' || prop.type === 'progress';

  if (prop.type === 'checkbox') {
    return (
      <div className={`cell cell-checkbox ${prop.narrow ? 'narrow' : ''}`}>
        <Checkbox checked={!!v} onChange={(c) => set(c)} label={prop.name} />
      </div>
    );
  }
  if (prop.type === 'progress') {
    return (
      <div className="cell">
        <ProgressBar value={Number(v) || 0} />
      </div>
    );
  }
  if (prop.type === 'formula') {
    return <div className="cell">{prop.render ? prop.render(row) : String(v ?? '')}</div>;
  }

  if (prop.type === 'title') {
    if (editing || (mode === 'table' && def.open === 'edit' && editing)) {
      return (
        <div className="cell cell-title editing">
          <InlineInput
            value={v ?? ''}
            ariaLabel={prop.name}
            onCommit={(x) => {
              setEditing(false);
              onEditDone?.();
              if (x !== (v ?? '')) set(x);
            }}
            onCancel={() => {
              setEditing(false);
              onEditDone?.();
            }}
          />
        </div>
      );
    }
    return (
      <div
        className="cell cell-title"
        role="button"
        tabIndex={0}
        aria-label={`${prop.name}: ${v || 'Untitled'}`}
        onClick={() => (def.open === 'edit' || !onOpen ? setEditing(true) : onOpen(row))}
        onKeyDown={(e) => e.key === 'Enter' && (def.open === 'edit' || !onOpen ? setEditing(true) : onOpen(row))}
      >
        <span className="cell-title-text">{v || <span className="muted">{def.open === 'edit' ? '' : 'Untitled'}</span>}</span>
        {extra}
        {def.open !== 'edit' && onOpen && (
          <button
            type="button"
            className="open-btn"
            aria-label={`Open ${v || 'page'}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpen(row);
            }}
          >
            OPEN
          </button>
        )}
      </div>
    );
  }

  // --- text-like inline editors ---
  if (prop.type === 'text' || prop.type === 'number' || prop.type === 'url' || prop.type === 'email') {
    const display =
      prop.type === 'number' ? fmtNumber(prop, v) : prop.type === 'url' && v ? (
        <a href={v} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="cell-link">
          {String(v).replace(/^https?:\/\/(www\.)?/, '')}
        </a>
      ) : prop.type === 'email' && v ? (
        <a href={`mailto:${v}`} onClick={(e) => e.stopPropagation()} className="cell-link">
          {v}
        </a>
      ) : (
        v
      );
    if (editing && !readOnly) {
      return (
        <div className={`cell editing ${prop.type === 'number' && mode === 'table' ? 'cell-num' : ''}`}>
          <InlineInput
            value={v === undefined || v === null ? '' : String(v)}
            type={prop.type === 'number' ? 'number' : prop.type === 'email' ? 'email' : 'text'}
            multiline={prop.type === 'text' && mode !== 'table'}
            ariaLabel={prop.name}
            onCommit={(x) => {
              setEditing(false);
              if (prop.type === 'number') set(x === '' ? undefined : Number(x));
              else if (x !== (v ?? '')) set(x);
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      );
    }
    return (
      <div
        className={`cell ${prop.type === 'number' && mode === 'table' ? 'cell-num' : ''} ${mode === 'table' ? 'trunc' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={`${prop.name}: ${v ?? 'empty'}`}
        onClick={() => !readOnly && setEditing(true)}
        onKeyDown={(e) => e.key === 'Enter' && !readOnly && setEditing(true)}
      >
        {display || (mode === 'peek' ? <span className="muted">Empty</span> : null)}
        {extra}
      </div>
    );
  }

  if (prop.type === 'rich') {
    const text = htmlToText(v);
    return (
      <div className="cell trunc" role="button" tabIndex={0} aria-label={`${prop.name}: ${text || 'empty'}`} onClick={() => onOpen?.(row)} onKeyDown={(e) => e.key === 'Enter' && onOpen?.(row)}>
        {text || (mode === 'peek' ? <span className="muted">Empty</span> : null)}
      </div>
    );
  }

  // --- popover editors: select / multi / dates ---
  let display: React.ReactNode = null;
  if ((prop.type === 'select' || prop.type === 'multi') && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length))
    display = <OptionPills source={prop.options!} value={v} />;
  if (prop.type === 'date' || prop.type === 'daterange') {
    const txt = fmtDate(prop, v);
    display = txt ? <span className={prop.danger?.(row) ? 'danger-text' : ''}>{txt}</span> : null;
  }
  return (
    <>
      <div
        className={`cell ${mode === 'table' ? 'trunc' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={`${prop.name}`}
        aria-haspopup="dialog"
        onClick={(e) => !readOnly && pop.toggle(e.currentTarget)}
        onKeyDown={(e) => e.key === 'Enter' && !readOnly && pop.toggle(e.currentTarget)}
      >
        {display || (mode === 'peek' ? <span className="muted">Empty</span> : null)}
        {extra}
      </div>
      <Popover anchor={pop.anchor} open={pop.open} onClose={pop.close} width={prop.type.startsWith('date') ? 260 : 300} cover={mode === 'table'}>
        {(prop.type === 'select' || prop.type === 'multi') && (
          <SelectMenu source={prop.options!} value={v} multi={prop.type === 'multi'} onChange={set} onDone={pop.close} />
        )}
        {prop.type === 'daterange' && <DatePicker mode="range" value={v} onChange={set} />}
        {prop.type === 'date' && (
          <DatePicker
            mode="single"
            value={v}
            onChange={(x) => {
              set(x);
              pop.close();
            }}
          />
        )}
      </Popover>
    </>
  );
}
