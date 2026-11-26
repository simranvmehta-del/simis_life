import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { deleteRow, updateRow } from '../db/crud';
import { PageShell } from '../app/Layout';
import { BlobImg } from '../components/BlobImg';
import { EditableText } from '../components/EditableText';
import { ImagePicker } from '../components/Pickers';
import { RichText } from '../components/RichText';
import { Cell } from '../components/database/cells';
import { useBooksDef } from '../features/books/booksDb';

/** "Review Template": cover on the left, properties on the right, review editor below. */
export function BookPage() {
  const { id } = useParams();
  const def = useBooksDef();
  const navigate = useNavigate();
  const b = useLiveQuery(() => (id ? db.books.get(id) : undefined), [id]);
  if (!b) return <PageShell route="/books/b" parentRoute="/books" title="Book" emoji="📕">{b === undefined ? null : <p className="muted">This book was deleted.</p>}</PageShell>;
  return (
    <PageShell route="/books/b" parentRoute="/books" title={b.name || 'Untitled'} emoji="📕" wide>
      <div className="review-template">
        <div className="book-cover">
          <BlobImg blob={b.cover} fit="contain" placeholder={<span>📖</span>} alt={`Cover of ${b.name}`} />
          <div className="book-cover-actions">
            <ImagePicker label="Upload / paste cover" className="ghost-btn small" onPick={(cover) => updateRow(db.books, b.id, { cover })} onReset={b.cover ? () => updateRow(db.books, b.id, { cover: undefined }) : undefined} />
          </div>
        </div>
        <div className="book-props">
          <div className="peek-title">
            <EditableText value={b.name} placeholder="Book title" ariaLabel="Book title" onCommit={(name) => updateRow(db.books, b.id, { name })} />
          </div>
          {def.props
            .filter((p) => p.key !== 'name' && p.key !== 'review')
            .map((p) => (
              <div key={p.key} className="peek-prop">
                <div className="peek-prop-name">{p.name}</div>
                <div className="peek-prop-val">
                  <Cell def={def} prop={p} row={b} mode="peek" />
                </div>
              </div>
            ))}
        </div>
      </div>
      <h2 className="db-title">Review</h2>
      <RichText key={b.id} value={b.review} placeholder="What did you think? Favourite quotes, characters, vibes…" ariaLabel="Review" onChange={(review) => updateRow(db.books, b.id, { review })} />
      <div className="row-gap end">
        <button
          type="button"
          className="ghost-btn small danger"
          onClick={async () => {
            if (!confirm(`Delete “${b.name}”? You can restore it from Settings → History.`)) return;
            await deleteRow(db.books, b.id);
            navigate('/books/library');
          }}
        >
          Delete book
        </button>
      </div>
    </PageShell>
  );
}
