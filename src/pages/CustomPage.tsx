import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { deleteRow, updateRow } from '../db/crud';
import { PageShell } from '../app/Layout';
import { EditableText } from '../components/EditableText';
import { RichText } from '../components/RichText';

/** A blank life-area page created with "+ New page" in Parts of My Life. */
export function CustomPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const area = useLiveQuery(() => (id ? db.lifeAreas.get(id) : undefined), [id]);
  if (!area) return null;
  return (
    <PageShell route={area.route}>
      <div className="custom-title">
        <span className="muted small">Page name</span>
        <EditableText value={area.name} ariaLabel="Page name" onCommit={(name) => updateRow(db.lifeAreas, area.id, { name: name.trim() || 'Untitled' })} />
      </div>
      <RichText key={area.id} value={area.body} placeholder="Start writing… use the toolbar for headings, lists and links." ariaLabel="Page content" onChange={(body) => updateRow(db.lifeAreas, area.id, { body })} />
      <div className="row-gap end">
        <button
          type="button"
          className="ghost-btn small danger"
          onClick={async () => {
            if (!confirm(`Delete the page “${area.name}”? You can restore it from Settings → History.`)) return;
            await deleteRow(db.lifeAreas, area.id);
            navigate('/');
          }}
        >
          Delete page
        </button>
      </div>
    </PageShell>
  );
}
