import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import type { Book, Challenge, Series } from '../db/types';
import { PageShell } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { Callout, QuoteBlock } from '../components/Blocks';
import { Database } from '../components/database/Database';
import type { ViewDef } from '../components/database/types';
import { ProgressBar } from '../components/ProgressBar';
import { EditableText } from '../components/EditableText';
import { useKV } from '../lib/hooks';
import { challengeProgress, challengesDef, CurrentlyReadingCard, seriesDef, seriesProgress, useBooksDef } from '../features/books/booksDb';

const small = (id: string, name: string, filter: (b: Book) => boolean, extra: Partial<ViewDef<Book>> = {}): ViewDef<Book>[] => [
  { id, name, type: 'gallery', filter, visible: ['name', 'author'], card: { coverKey: 'cover', coverFit: 'contain', size: 'small' }, ...extra },
];

export const RATING_LEGEND = [
  ['⭐⭐⭐⭐⭐', 'A new favourite read'],
  ['⭐⭐⭐⭐', 'I really liked this book'],
  ['⭐⭐⭐', 'This book was okay'],
  ['⭐⭐', 'Well, this was an attempt'],
  ['⭐', 'Go on girl, give us nothing'],
];

export function BookTracker() {
  const def = useBooksDef();
  const ui = useAppUI();
  const books = useLiveQuery(() => db.books.toArray(), []) ?? [];
  const [canva, setCanva] = useKV<string>('books.canvaUrl', 'https://www.canva.com/');

  const challengeViews: ViewDef<Challenge>[] = [
    {
      id: 'g',
      name: 'Challenges',
      type: 'gallery',
      visible: ['name'],
      card: {
        render: (c) => {
          const p = challengeProgress(c, books);
          return (
            <div className="challenge-card">
              <div className="card-title">{c.name}</div>
              <div className="small">{c.target ? `You've read ${p.count}/${c.target} books so far` : `${p.count} books read`}</div>
              <ProgressBar value={p.pct} />
            </div>
          );
        },
      },
    },
  ];
  const seriesViews: ViewDef<Series>[] = [
    {
      id: 'inprogress',
      name: 'Series in Progress',
      type: 'gallery',
      filter: (s) => {
        const p = seriesProgress(s, books);
        return p.read > 0 && p.read < p.total;
      },
      visible: ['name'],
      card: {
        render: (s) => {
          const p = seriesProgress(s, books);
          return (
            <div>
              <div className="card-title">{s.name}</div>
              <div className="muted small">
                {p.read} of {p.total} read
              </div>
              <ProgressBar value={p.pct} />
            </div>
          );
        },
      },
    },
  ];

  return (
    <PageShell route="/books" wide>
      <QuoteBlock kvKey="books.quote" fallback="“A reader lives a thousand lives before he dies.” — George R.R. Martin" />
      <div className="books-grid">
        <aside className="books-left">
          <Callout color="gray" icon="📖">
            <b>The Librarian’s Desk</b>
          </Callout>
          <nav className="book-links" aria-label="Library pages">
            <Link to="/books/library">📚 Library</Link>
            <Link to="/books/anticipated">🗓 Anticipated Releases</Link>
            <Link to="/books/series">🔗 Series tracker</Link>
            <Link to="/books/goals">🎯 Reading Goals</Link>
          </nav>
          <Callout color="purple" icon="🏆">
            reading challenges
          </Callout>
          <Database def={challengesDef} views={challengeViews} hideViewTabs instanceKey="challenges-desk" />
          <div className="bookmark">
            <a href={canva || undefined} target="_blank" rel="noopener noreferrer">
              🖌️ Canva Template for Book Covers
            </a>
            <details className="hint-edit">
              <summary aria-label="Edit bookmark link">✎</summary>
              <EditableText value={canva} ariaLabel="Canva URL" onCommit={setCanva} />
            </details>
          </div>
        </aside>

        <div className="books-center">
          <Database
            def={def}
            title="🎧 Currently Reading"
            titleTag="h3"
            hideViewTabs
            instanceKey="books-current"
            newDefaults={() => ({ status: 'Current Reading' })}
            newMenu={[{ label: '⬆ Import Notion CSV…', onClick: () => ui.openImport('books') }]}
            views={[
              {
                id: 'current',
                name: 'Currently Reading',
                type: 'gallery',
                filter: (b) => b.status === 'Current Reading',
                visible: ['name'],
                card: { coverKey: 'cover', coverFit: 'contain', size: 'large', render: (b) => <CurrentlyReadingCard b={b} /> },
              },
            ]}
            emptyText="Nothing on the go. Pick something from the TBR 📖"
          />
          <Database def={seriesDef} title="👓 Series in Progress" titleTag="h3" views={seriesViews} hideViewTabs hideNewButton instanceKey="series-progress" emptyText="No series in progress." />
          <Database
            def={def}
            title="👓 Detailed Reviews"
            titleTag="h3"
            hideViewTabs
            hideNewButton
            instanceKey="books-hof"
            views={small('hof', 'Hall of Fame', (b) => !!b.review && b.review !== '<p></p>', { visible: ['name', 'author', 'rating'] })}
            emptyText="Write a review on any book and it lands in the Hall of Fame ✍️"
          />
        </div>

        <aside className="books-right">
          <Callout color="blue" icon="📌">
            <b>TBR</b>
          </Callout>
          <Database def={def} title="Next up" titleTag="h3" hideViewTabs instanceKey="books-tbr" newDefaults={() => ({ status: 'TBR' })} views={small('tbr', 'Next up', (b) => b.status === 'TBR')} emptyText="TBR is empty?! 😮" />
          <Callout color="yellow" icon="⭐">
            <b>Rating System</b>
            <ul className="rating-legend">
              {RATING_LEGEND.map(([s, t]) => (
                <li key={s}>
                  {s} {t}
                </li>
              ))}
            </ul>
          </Callout>
          <Database def={def} title="To Reread" titleTag="h3" hideViewTabs hideNewButton instanceKey="books-reread" views={small('reread', 'To Reread', (b) => b.toReread)} emptyText="Nothing to reread." />
          <Database def={def} title="DNF Graveyard" titleTag="h3" hideViewTabs hideNewButton instanceKey="books-dnf" views={small('dnf', 'DNF Graveyard', (b) => b.rating === 'DNF')} emptyText="No DNFs. Yet 🪦" />
        </aside>
      </div>
    </PageShell>
  );
}
