import type { ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DndContext, closestCenter } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable';
import { useNavigate } from 'react-router-dom';
import { db } from '../../db/schema';
import { addRow, updateRow } from '../../db/crud';
import { BlobImg } from '../../components/BlobImg';
import { justDragged, reorder, SortableItem, useDnd } from './ToggleLists';

/** "Parts of My Life" gallery: one card per LifeArea, cover above emoji + name. */
export function PartsOfMyLife({ horizontal }: { horizontal?: boolean }) {
  const areas = useLiveQuery(() => db.lifeAreas.orderBy('order').toArray(), []) ?? [];
  const sensors = useDnd();
  const navigate = useNavigate();
  return (
    <section className="parts" id="parts" aria-label="Parts of My Life">
      <div className="view-label">
        <span aria-hidden>▣</span> Let’s get organised
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(e) => reorder(areas, e, db.lifeAreas)}>
        <SortableContext items={areas.map((a) => a.id)} strategy={rectSortingStrategy}>
          <div className={`parts-list ${horizontal ? 'horizontal' : ''}`}>
            {areas.map((a) => (
              <SortableItem key={a.id} id={a.id} handle={false}>
                {() => (
                  <DragCard id={a.id} onOpen={() => navigate(a.route)}>
                    <div className="part-cover">
                      <BlobImg blob={a.coverImage} fallback={a.coverPath ?? '/covers/default.svg'} alt="" />
                    </div>
                    <div className="part-name">
                      <span aria-hidden>{a.emoji}</span> {a.name}
                    </div>
                  </DragCard>
                )}
              </SortableItem>
            ))}
          </div>
        </SortableContext>
      </DndContext>
      <button
        type="button"
        className="ghost-btn small"
        onClick={async () => {
          const r = await addRow(db.lifeAreas, { name: 'Untitled', emoji: '🌷', route: '', coverPath: '/covers/default.svg' });
          await updateRow(db.lifeAreas, r.id, { route: `/p/${r.id}` });
          navigate(`/p/${r.id}`);
        }}
      >
        + New page
      </button>
    </section>
  );
}

function DragCard({ children, onOpen }: { id: string; children: ReactNode; onOpen: () => void }) {
  return (
    <div className="part-card" role="link" tabIndex={0} onClick={() => !justDragged() && onOpen()} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      {children}
    </div>
  );
}
