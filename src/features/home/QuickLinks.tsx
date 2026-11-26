import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { db } from '../../db/schema';
import { addRow, deleteRow, updateRow } from '../../db/crud';
import type { QuickLink } from '../../db/types';
import { HeadingBar } from '../../components/Blocks';
import { reorder, SortableItem, useDnd } from './ToggleLists';

export function QuickLinks() {
  const links = useLiveQuery(() => db.quickLinks.orderBy('order').toArray(), []) ?? [];
  const sensors = useDnd();
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <section className="quick-links" aria-labelledby="ql-h">
      <HeadingBar color="purple" level={1} id="ql-h">
        Quick Links
      </HeadingBar>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => reorder(links, e, db.quickLinks)}>
        <SortableContext items={links.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          {links.map((l) => (
            <SortableItem key={l.id} id={l.id}>
              {(handle) =>
                editing === l.id ? (
                  <LinkEditor link={l} onDone={() => setEditing(null)} />
                ) : (
                  <div className="ql-row">
                    {handle}
                    {l.url ? (
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="ql-link">
                        {l.label}
                      </a>
                    ) : (
                      <button type="button" className="ql-link missing" onClick={() => setEditing(l.id)} title="Add the URL">
                        {l.label} <span className="muted small">(add link)</span>
                      </button>
                    )}
                    <button type="button" className="icon-btn hover-only" aria-label={`Edit ${l.label}`} onClick={() => setEditing(l.id)}>
                      ✎
                    </button>
                  </div>
                )
              }
            </SortableItem>
          ))}
        </SortableContext>
      </DndContext>
      <button
        type="button"
        className="ghost-btn small"
        onClick={async () => {
          const r = await addRow(db.quickLinks, { label: 'New link', url: '' });
          setEditing(r.id);
        }}
      >
        + Add link
      </button>
    </section>
  );
}

function LinkEditor({ link, onDone }: { link: QuickLink; onDone: () => void }) {
  const [label, setLabel] = useState(link.label);
  const [url, setUrl] = useState(link.url);
  const save = async () => {
    let u = url.trim();
    if (u && !/^[a-z]+:/i.test(u)) u = `https://${u}`;
    await updateRow(db.quickLinks, link.id, { label: label.trim() || 'Link', url: u });
    onDone();
  };
  return (
    <form
      className="ql-editor"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} aria-label="Link label" placeholder="Label" />
      <input value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Link URL" placeholder="https://…" />
      <div className="row-gap">
        <button type="submit" className="primary-btn small">
          Save
        </button>
        <button type="button" className="ghost-btn small" onClick={onDone}>
          Cancel
        </button>
        <span className="spacer" />
        <button type="button" className="ghost-btn small danger" onClick={() => deleteRow(db.quickLinks, link.id)}>
          Delete
        </button>
      </div>
    </form>
  );
}
