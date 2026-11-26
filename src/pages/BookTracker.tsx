import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import type { Book, Challenge, Series } from '../db/types';
import { PageShell } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { Callout, HeadingBar, QuoteBlock } from '../components/Blocks';
import { Database } from '../components/database/Database';
import type { ViewDef } from '../components/database/types';
import { ProgressBar } from '../components/ProgressBar';
import { EditableText } from '../components/EditableText';
import { useKV } from '../lib/hooks';
import { DEFAULT_KV } from '../db/seed';
import { challengeProgress, challengesDef, CurrentlyReadingCard, seriesDef, seriesProgress, useBooksDef } from '../features/books/booksDb';

const small = (id: string, name: string, filter: (b: Book) => boolean, extra: Partial<ViewDef<Book>> = {}): ViewDef<Book>[] => [
  { id, name, type: 'gallery', icon: '▣', filter, visible: ['name', 'author', 'genres'], card: { coverKey: 'cover', coverFit: 'contain', size: 'small' }, ...extra },
];

// exactly as on her Notion page
export const RATING_LEGEND = [
  ['★★★★★', 'A new favourite read'],
  ['★★★★☆', 'I really liked this book'],
  ['★★★☆☆', 'This book was okay'],
  ['★★☆☆☆', 'Well, this was an attempt'],
  ['★☆☆☆☆', 'Go on girl, give us nothing'],
];

export function BookTracker() {
  const def = useBooksDef();
  const ui = useAppUI();
  const books = useLiveQuery(() => db.books.toArray(), []) ?? [];
  const [canva, setCanva] = useKV<string>('books.canvaUrl', DEFAULT_KV['books.canvaUrl'] as string);

  const challengeViews: ViewDef<Challenge>[] = [
    {
      id: 'g',
      name: 'in progress',
      type: 'gallery',
      visible: ['name'],
      card: {
        render: (c) => {
          const p = challengeProgress(c, books);
          return (
            <div className="challenge-card">
              <div className="card-title">{c.name}</div>
              <div className="small">
                {p.count === 0 ? 'You’ve not started this challenge yet.' : c.target ? `You've read ${p.count}/${c.target} books so far! Keep going!` : `${p.count} books read`}
              </div>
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
      name: 'In progress...',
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
      <QuoteBlock kvKey="books.quote" fallback={(DEFAULT_KV['books.quote'] as { text: string }).text} />
      <div className="books-grid">
        <aside className="books-left">
          <Callout color="gray" icon="🤔">
            <b>The Librarian’s Desk</b>
          </Callout>
          <nav className="book-links" aria-label="Library pages">
            <Link to="/books/library">📚 Library</Link>
            <Link to="/books/anticipated">📄 Anticipated Releases</Link>
            <Link to="/books/series">📄 Series tracker</Link>
            <Link to="/books/goals">📄 Reading Goals for {new Date().getFullYear()}</Link>
          </nav>
          <Callout color="gray" icon="🏹">
            <b className="brown-text">reading challenges</b>
          </Callout>
          <Database def={challengesDef} views={challengeViews} instanceKey="challenges-desk" />
          <HeadingBar level={3}>🖌️ Canva Template for Book Covers</HeadingBar>
          <Callout color="default" icon="💡">
            <b>Resources</b>
            <div className="small">Canva Image Templates</div>
            <a className="bookmark" href={canva || undefined} target="_blank" rel="noopener noreferrer">
              <span className="bookmark-title">Canva Image Templates</span>
              <span className="muted small">www.canva.com</span>
            </a>
            <details className="hint-edit">
              <summary aria-label="Edit bookmark link">✎</summary>
              <EditableText value={canva} ariaLabel="Canva URL" onCommit={setCanva} />
            </details>
          </Callout>
        </aside>

        <div className="books-center">
          <HeadingBar level={3}>🎧 Currently Reading</HeadingBar>
          <Database
            def={def}
            instanceKey="books-current"
            newDefaults={() => ({ status: 'Current Reading' })}
            newMenu={[{ label: '⬆ Import Notion CSV…', onClick: () => ui.openImport('books') }]}
            views={[
              {
                id: 'current',
                name: 'Currently...',
                type: 'gallery',
                icon: '▣',
                filter: (b) => b.status === 'Current Reading',
                visible: ['name'],
                card: { coverKey: 'cover', coverFit: 'contain', size: 'large', render: (b) => <CurrentlyReadingCard b={b} /> },
              },
            ]}
            emptyText="Nothing on the go. Pick something from the TBR 📖"
          />
          <hr className="divider" />
          <HeadingBar level={3}>👓 Series in Progress</HeadingBar>
          <Database def={seriesDef} views={seriesViews} hideNewButton instanceKey="series-progress" emptyText="No series in progress." />
          <hr className="divider" />
          <HeadingBar level={3}>👓 Detailed Reviews</HeadingBar>
          <Database
            def={def}
            hideNewButton
            instanceKey="books-hof"
            views={small('hof', 'Hall of Fame', (b) => !!b.review && b.review !== '<p></p>', { visible: ['name'] })}
            emptyText="Write a review on any book and it lands in the Hall of Fame ✍️"
          />
        </div>

        <aside className="books-right">
          <Callout color="gray" icon="📨">
            <b>TBR</b>
          </Callout>
          <Database def={def} instanceKey="books-tbr" newDefaults={() => ({ status: 'TBR' })} views={small('tbr', 'Next up...', (b) => b.status === 'TBR')} emptyText="TBR is empty?! 😮" />
          <Callout color="gray" icon="🌙">
            <b>Rating System</b>
          </Callout>
          <hr className="divider" />
          <ul className="rating-legend">
            {RATING_LEGEND.map(([s, t]) => (
              <li key={s}>
                {s} — {t}
              </li>
            ))}
          </ul>
          <hr className="divider" />
          <Callout color="gray" icon="⭐">
            <b>To Reread</b>
          </Callout>
          <Database def={def} hideNewButton instanceKey="books-reread" views={small('reread', "Let's go again...", (b) => b.toReread)} emptyText="Nothing to reread." />
          <hr className="divider" />
          <Callout color="gray" icon="💀">
            <b>DNF Graveyard</b>
          </Callout>
          <Database def={def} hideNewButton instanceKey="books-dnf" views={small('dnf', 'Oops...', (b) => b.rating === 'DNF')} emptyText="No DNFs. Yet 🪦" />
        </aside>
      </div>
    </PageShell>
  );
}
