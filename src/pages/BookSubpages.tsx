import { useLiveQuery } from 'dexie-react-hooks';
import { format, parseISO } from 'date-fns';
import { db } from '../db/schema';
import type { Book, Challenge, Series } from '../db/types';
import { PageShell } from '../app/Layout';
import { Database } from '../components/database/Database';
import type { ViewDef } from '../components/database/types';
import { ProgressBar } from '../components/ProgressBar';
import { ChartCard, ColumnChart, RankedBars } from '../components/charts';
import { useOptions } from '../lib/hooks';
import { challengeProgress, challengesDef, READ, seriesDef, seriesProgress, useBooksDef } from '../features/books/booksDb';

export function AnticipatedReleases() {
  const def = useBooksDef();
  const views: ViewDef<Book>[] = [
    {
      id: 'future',
      name: 'Anticipated Releases',
      type: 'gallery',
      filter: (b) => b.status === 'Future Publication',
      sort: [{ key: 'yearPublished', dir: 'asc' }, { key: 'author', dir: 'asc' }],
      visible: ['name', 'author', 'seriesId', 'yearPublished'],
      card: { coverKey: 'cover', coverFit: 'contain', size: 'small' },
    },
    { id: 'table', name: 'Table', type: 'table', filter: (b) => b.status === 'Future Publication', sort: [{ key: 'yearPublished', dir: 'asc' }], visible: ['name', 'author', 'seriesId', 'numberInSeries', 'yearPublished', 'dontOwn'] },
  ];
  return (
    <PageShell route="/books/anticipated" parentRoute="/books" title="Anticipated Releases" emoji="🗓">
      <Database def={def} views={views} newDefaults={() => ({ status: 'Future Publication' })} emptyText="No upcoming releases tracked yet." />
    </PageShell>
  );
}

export function SeriesTracker() {
  const books = useLiveQuery(() => db.books.toArray(), []) ?? [];
  const withProgress = {
    ...seriesDef,
    props: [
      ...seriesDef.props,
      { key: 'read', name: 'Read', type: 'formula' as const, width: 80, get: (s: Series) => seriesProgress(s, books).read, render: (s: Series) => <span>{seriesProgress(s, books).read}</span> },
      { key: 'progress', name: 'Progress', type: 'formula' as const, width: 180, get: (s: Series) => seriesProgress(s, books).pct, render: (s: Series) => <ProgressBar value={seriesProgress(s, books).pct} /> },
    ],
  };
  const views: ViewDef<Series>[] = [{ id: 'all', name: 'All series', type: 'table', sort: [{ key: 'name', dir: 'asc' }], visible: ['name', 'totalBooks', 'read', 'progress'] }];
  return (
    <PageShell route="/books/series" parentRoute="/books" title="Series tracker" emoji="🔗">
      <p className="muted small">Set a book’s “Series Title” on its page to link it here. “Total Books” defaults to the books you have in that series.</p>
      <Database def={withProgress} views={views} emptyText="No series yet." />
    </PageShell>
  );
}

export function ReadingGoals() {
  const books = useLiveQuery(() => db.books.toArray(), []) ?? [];
  const genres = useOptions('book.genres');
  const year = new Date().getFullYear();
  const read = books.filter((b) => b.status === READ && b.dateRead);
  const months = Array.from({ length: 12 }, (_, m) => {
    const key = `${year}-${String(m + 1).padStart(2, '0')}`;
    const list = read.filter((b) => b.dateRead!.startsWith(key));
    return { label: format(parseISO(`${key}-01`), 'MMM'), books: list.length, pages: list.reduce((s, b) => s + (b.pages ?? 0), 0) };
  });
  const genreCounts = genres
    .map((g) => ({ label: g.label, value: books.filter((b) => b.status === READ && b.genres.includes(g.id)).length }))
    .filter((g) => g.value > 0)
    .sort((a, b) => b.value - a.value);

  const views: ViewDef<Challenge>[] = [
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
    { id: 't', name: 'Table', type: 'table', visible: ['name', 'year', 'target'] },
  ];

  return (
    <PageShell route="/books/goals" parentRoute="/books" title="Reading Goals" emoji="🎯" wide>
      <Database def={challengesDef} views={views} title="Reading challenges" />
      <h2 className="db-title">Reading stats · {year}</h2>
      <div className="stat-tiles">
        <div className="stat-tile">
          <div className="stat-label">Books read</div>
          <div className="stat-value">{months.reduce((s, m) => s + m.books, 0)}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Pages read</div>
          <div className="stat-value">{months.reduce((s, m) => s + m.pages, 0).toLocaleString()}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Currently reading</div>
          <div className="stat-value">{books.filter((b) => b.status === 'Current Reading').length}</div>
        </div>
      </div>
      <div className="chart-grid">
        <ChartCard title="Books read per month" empty={!read.length}>
          <ColumnChart data={months.map((m) => ({ label: m.label, value: m.books }))} valueLabel="Books" />
        </ChartCard>
        <ChartCard title="Pages read per month" empty={!read.length}>
          <ColumnChart data={months.map((m) => ({ label: m.label, value: m.pages }))} valueLabel="Pages" format={(v) => v.toLocaleString()} />
        </ChartCard>
        <ChartCard title="Genres read" empty={!genreCounts.length}>
          <RankedBars data={genreCounts} valueLabel="Books" />
        </ChartCard>
      </div>
    </PageShell>
  );
}
