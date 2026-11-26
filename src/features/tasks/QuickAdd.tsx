import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { db } from '../../db/schema';
import { addRow } from '../../db/crud';
import { formatDateValue } from '../../lib/dates';
import { useOptions, useToday } from '../../lib/hooks';
import { Pill } from '../../components/Pill';
import { useToast } from '../../components/Toasts';
import { parseQuickAdd } from './parseQuickAdd';

/** One-line task input (N or Cmd/Ctrl+K). */
export function QuickAdd({ open, onClose, prefillToday }: { open: boolean; onClose: () => void; prefillToday?: boolean }) {
  const [text, setText] = useState('');
  const [dropDate, setDropDate] = useState(false);
  const subjects = useOptions('subjects');
  const types = useOptions('task.types');
  const repeats = useOptions('task.repeat');
  const today = useToday();
  const toast = useToast();

  const parsed = useMemo(() => parseQuickAdd(text, subjects, types, today), [text, subjects, types, today]);
  const date = dropDate ? undefined : parsed.date ?? (prefillToday ? { start: today, hasTime: false } : undefined);

  if (!open) return null;
  const close = () => {
    setText('');
    setDropDate(false);
    onClose();
  };
  const submit = async (keepOpen: boolean) => {
    if (!parsed.title.trim()) return;
    await addRow(db.tasks, {
      title: parsed.title,
      completed: false,
      date,
      subjectId: parsed.subjectId,
      types: parsed.types,
      repeat: parsed.repeat,
      notes: '',
    });
    toast(<>✨ Added “{parsed.title}”</>);
    setText('');
    setDropDate(false);
    if (!keepOpen) onClose();
  };
  const subj = subjects.find((s) => s.id === parsed.subjectId);

  return createPortal(
    <div className="modal-backdrop quickadd-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="quickadd" role="dialog" aria-modal="true" aria-label="Quick add task">
        <div className="qa-row">
          <span className="qa-icon" aria-hidden>
            ☐
          </span>
          <input
            autoFocus
            value={text}
            aria-label="New task"
            placeholder="econ exam fri #Dual Credit Economy +exam"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit(e.shiftKey);
              } else if (e.key === 'Escape') close();
            }}
          />
        </div>
        <div className="qa-preview">
          {date && (
            <span className="qa-chip">
              📅 {formatDateValue(date)}
              <button type="button" className="pill-x" aria-label="Remove date" onClick={() => setDropDate(true)}>
                ×
              </button>
            </span>
          )}
          {subj && <Pill color={subj.color}>{subj.label}</Pill>}
          {parsed.types.map((t) => {
            const o = types.find((x) => x.id === t);
            return (
              <Pill key={t} color={o?.color}>
                {o?.label ?? t}
              </Pill>
            );
          })}
          {parsed.repeat && <span className="qa-chip">🔁 {repeats.find((r) => r.id === parsed.repeat)?.label ?? parsed.repeat}</span>}
          <span className="spacer" />
          <span className="muted small">
            <kbd>Enter</kbd> add · <kbd>Shift+Enter</kbd> add another · <kbd>Esc</kbd> close
          </span>
        </div>
        <div className="qa-help muted small">
          Dates: today, tmr, fri, next week, 12/5, dec 5, 3pm · Subject: #name · Type: +exam · Repeat: daily, every wed, every A day
        </div>
      </div>
    </div>,
    document.body,
  );
}
