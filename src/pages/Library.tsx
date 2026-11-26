import { PageShell } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { Database } from '../components/database/Database';
import { libraryViews, useBooksDef } from '../features/books/booksDb';

export function Library() {
  const def = useBooksDef();
  const ui = useAppUI();
  return (
    <PageShell route="/books/library" parentRoute="/books" title="Library" emoji="📖" wide>
      <Database def={def} views={libraryViews} newMenu={[{ label: '⬆ Import Notion CSV…', onClick: () => ui.openImport('books') }]} />
    </PageShell>
  );
}
