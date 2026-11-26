import { useState } from 'react';
import { Modal } from '../components/Modal';
import { useToast } from '../components/Toasts';
import { buildPreview, runImport, type ImportKind, type ImportPreview } from '../db/importNotionCsv';

const KIND_LABEL: Record<ImportKind, string> = {
  tasks: 'Tasks',
  books: 'Library (books)',
  habits: 'Habits (Simple Stats)',
  jobs: 'Internship/Job Hunt (Outreach)',
  schooldays: 'School calendar (Day Type)',
  challenges: 'Reading challenges (yearly archive)',
};

export function ImportDialog({ open, onClose, initialKind }: { open: boolean; onClose: () => void; initialKind?: ImportKind }) {
  const [text, setText] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [kind, setKind] = useState<ImportKind | undefined>(initialKind);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const preview: ImportPreview | null = text ? buildPreview(text, kind) : null;

  const reset = () => {
    setText(null);
    setFileName('');
    setKind(initialKind);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Import from Notion CSV"
      width={620}
    >
      <p className="muted small">
        In Notion open the database → ••• → Export → <b>Markdown &amp; CSV</b>, unzip, then pick the <code>.csv</code> here. Columns are matched to fields by name. Re-importing skips rows you already have.
      </p>
      <label className="file-drop">
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setFileName(f.name);
            setText(await f.text());
            e.target.value = '';
          }}
        />
        <span>{fileName ? `📄 ${fileName}` : '⬆ Choose a CSV file…'}</span>
      </label>
      {preview && (
        <div className="import-preview">
          <label className="row-gap">
            Import into
            <select value={preview.kind} onChange={(e) => setKind(e.target.value as ImportKind)}>
              {(Object.keys(KIND_LABEL) as ImportKind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
            <span className="muted">{preview.rows.length} rows</span>
          </label>
          <table className="mapping">
            <thead>
              <tr>
                <th>Field</th>
                <th>Notion column</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(preview.mapping).map(([f, h]) => (
                <tr key={f}>
                  <td>{f}</td>
                  <td>{h ?? <span className="muted">— not found</span>}</td>
                </tr>
              ))}
              {preview.kind === 'habits' && (
                <tr>
                  <td>habit columns</td>
                  <td>{preview.habitColumns?.join(', ') || <span className="muted">none</span>}</td>
                </tr>
              )}
            </tbody>
          </table>
          {preview.unmapped.length > 0 && preview.kind !== 'habits' && <p className="muted small">Ignored columns: {preview.unmapped.join(', ')}</p>}
          <div className="row-gap end">
            <button type="button" className="ghost-btn" onClick={reset}>
              Cancel
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await runImport(preview);
                  toast(`Imported ${r.added} new, ${r.updated} updated, ${r.skipped} skipped ✨`);
                  reset();
                  onClose();
                } catch (err) {
                  toast(`Import failed: ${(err as Error).message}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? 'Importing…' : `Import ${preview.rows.length} rows`}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
