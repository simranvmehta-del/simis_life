import { useMemo, useRef, useState } from 'react';
import { createOption, updateOption, useOptions, useOptionsMap } from '../lib/hooks';
import { NOTION_COLORS, PILL, type NotionColor } from '../theme/notionColors';
import { Pill } from './Pill';

/** Notion-like select / multi-select dropdown with search, "Create" and per-option color editing. */
export function SelectMenu({
  source,
  value,
  multi,
  onChange,
  onDone,
  allowCreate = true,
}: {
  source: string;
  value: string | string[] | undefined;
  multi?: boolean;
  onChange: (v: any) => void;
  onDone?: () => void;
  allowCreate?: boolean;
}) {
  const all = useOptions(source);
  const hidden = (useOptionsMap()[source] as any)?.hiddenIds as Set<string> | undefined;
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selected: string[] = multi ? ((value as string[]) ?? []) : value ? [value as string] : [];

  const filtered = useMemo(
    () => all.filter((o) => !hidden?.has(o.id) && o.label.toLowerCase().includes(q.trim().toLowerCase())),
    [all, q, hidden],
  );
  const exact = all.some((o) => o.label.toLowerCase() === q.trim().toLowerCase());

  const pick = (id: string) => {
    if (multi) {
      const next = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
      onChange(next);
    } else {
      onChange(selected[0] === id ? undefined : id);
      onDone?.();
    }
    setQ('');
    inputRef.current?.focus();
  };

  const create = async () => {
    const o = await createOption(source, q);
    pick(o.id);
  };

  return (
    <div className="select-menu">
      <div className="select-input">
        {selected.map((id) => {
          const o = all.find((x) => x.id === id);
          return (
            <Pill key={id} color={o?.color} onRemove={() => (multi ? onChange(selected.filter((x) => x !== id)) : onChange(undefined))}>
              {o?.label ?? id}
            </Pill>
          );
        })}
        <input
          ref={inputRef}
          autoFocus
          value={q}
          aria-label="Search for an option"
          placeholder={selected.length ? '' : 'Search for an option…'}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (filtered[0] && (exact || !allowCreate || !q.trim())) pick(filtered[0].id);
              else if (q.trim() && allowCreate) create();
            } else if (e.key === 'Backspace' && !q && selected.length) {
              multi ? onChange(selected.slice(0, -1)) : onChange(undefined);
            }
          }}
        />
      </div>
      <div className="menu-hint">Select an option{allowCreate ? ' or create one' : ''}</div>
      <div className="menu-list">
        {filtered.map((o) => (
          <div key={o.id}>
            <div className={`menu-item ${selected.includes(o.id) ? 'is-selected' : ''}`} onClick={() => pick(o.id)} role="option" aria-selected={selected.includes(o.id)}>
              <Pill color={o.color}>{o.label}</Pill>
              <button
                type="button"
                className="icon-btn menu-more"
                aria-label={`Edit option ${o.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setEditing(editing === o.id ? null : o.id);
                }}
              >
                ⋯
              </button>
            </div>
            {editing === o.id && <OptionEditor source={source} id={o.id} label={o.label} color={o.color} />}
          </div>
        ))}
        {q.trim() && !exact && allowCreate && (
          <div className="menu-item" onClick={create} role="option" aria-selected={false}>
            <span className="muted">Create</span> <Pill>{q.trim()}</Pill>
          </div>
        )}
      </div>
    </div>
  );
}

function OptionEditor({ source, id, label, color }: { source: string; id: string; label: string; color: NotionColor }) {
  const [name, setName] = useState(label);
  return (
    <div className="option-editor" onClick={(e) => e.stopPropagation()}>
      <input
        value={name}
        aria-label="Option name"
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() && name !== label && updateOption(source, id, { label: name.trim() })}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
      <div className="swatches">
        {NOTION_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className={`swatch ${c === color ? 'on' : ''}`}
            title={c}
            aria-label={`Color ${c}`}
            style={{ background: PILL[c].bg, color: PILL[c].text }}
            onClick={() => updateOption(source, id, { color: c })}
          >
            A
          </button>
        ))}
      </div>
    </div>
  );
}

/** Read-only rendering of select values as pills. */
export function OptionPills({ source, value }: { source: string; value: string | string[] | undefined }) {
  const all = useOptions(source);
  const ids = Array.isArray(value) ? value : value ? [value] : [];
  return (
    <span className="pills">
      {ids.map((id) => {
        const o = all.find((x) => x.id === id);
        return (
          <Pill key={id} color={o?.color}>
            {o?.label ?? id}
          </Pill>
        );
      })}
    </span>
  );
}
