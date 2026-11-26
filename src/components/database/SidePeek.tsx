import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { deleteRow } from '../../db/crud';
import { RichText } from '../RichText';
import { EditableText } from '../EditableText';
import { Cell, commit } from './cells';
import type { DatabaseDef } from './types';

/** Notion "side peek": right panel (50% width) with every property and a rich-text body. */
export function SidePeek<T extends { id: string }>({ def, id, onClose }: { def: DatabaseDef<T>; id: string | null; onClose: () => void }) {
  const row = useLiveQuery(() => (id ? def.table.get(id) : undefined), [id, def.table]);

  useEffect(() => {
    if (!id) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[data-popover]')) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, onClose]);

  if (!id) return null;
  const titleProp = def.props.find((p) => p.key === def.titleKey)!;
  return createPortal(
    <div className="peek-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="peek" role="dialog" aria-modal="true" aria-label="Page details">
        <div className="peek-bar">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close side peek">
            »
          </button>
          <span className="spacer" />
          {row && (
            <button
              type="button"
              className="ghost-btn small danger"
              onClick={async () => {
                await deleteRow(def.table as any, row.id);
                onClose();
              }}
            >
              Delete
            </button>
          )}
        </div>
        {row ? (
          <div className="peek-body">
            <PeekTitle key={row.id} value={(row as any)[titleProp.key] ?? ''} onCommit={(v) => commit(def, row, { [titleProp.key]: v } as any)} />
            <div className="peek-props">
              {def.props
                .filter((p) => p.type !== 'title' && p.key !== def.bodyKey)
                .map((p) => (
                  <div key={p.key} className="peek-prop">
                    <div className="peek-prop-name">{p.name}</div>
                    <div className="peek-prop-val">
                      <Cell def={def} prop={p} row={row} mode="peek" />
                    </div>
                  </div>
                ))}
            </div>
            {def.bodyKey && (
              <>
                <div className="peek-divider" />
                <RichText
                  key={row.id}
                  value={(row as any)[def.bodyKey]}
                  onChange={(html) => commit(def, row, { [def.bodyKey!]: html } as any)}
                  placeholder={def.bodyPlaceholder ?? 'Add notes…'}
                  ariaLabel="Notes"
                />
              </>
            )}
          </div>
        ) : (
          <div className="empty-state">This page was deleted.</div>
        )}
      </aside>
    </div>,
    document.body,
  );
}

function PeekTitle({ value, onCommit }: { value: string; onCommit: (v: string) => void }) {
  return (
    <div className="peek-title">
      <EditableText value={value} placeholder="Untitled" ariaLabel="Title" onCommit={onCommit} autoFocus={!value} />
    </div>
  );
}
