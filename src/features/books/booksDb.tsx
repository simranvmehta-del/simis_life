import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../db/schema';
import type { Book, Challenge, Series } from '../../db/types';
import type { DatabaseDef, ViewDef } from '../../components/database/types';
import { OptionPills } from '../../components/SelectMenu';
import { ProgressBar } from '../../components/ProgressBar';

export const READ = 'Read';
export const progressOf = (b: Book) => (b.pages && b.currentPage ? Math.min(1, b.currentPage / b.pages) : b.status === READ ? 1 : 0);

const baseBooksDef: DatabaseDef<Book> = {
  id: 'books',
  table: db.books,
  titleKey: 'name',
  open: 'peek',
  bodyKey: 'review',
  bodyPlaceholder: 'Write your review…',
  emptyText: 'No books here yet 📚',
  defaults: () => ({
    name: '',
    author: '',
    status: 'Not Read',
    genres: [],
    edition: [],
    representation: [],
    bookBox: false,
    dontOwn: false,
    toReread: false,
    triggerWarnings: '',
    readingChallenges: [],
    review: '',
  }),
  props: [
    { key: 'name', name: 'Name', type: 'title', width: 220 },
    { key: 'author', name: 'Author', type: 'text', width: 160 },
    { key: 'status', name: 'Status', type: 'select', options: 'book.status', width: 140 },
    { key: 'rating', name: 'Rating', type: 'select', options: 'book.rating', width: 130 },
    { key: 'genres', name: 'Genre(s)', type: 'multi', options: 'book.genres', width: 180 },
    { key: 'format', name: 'Format', type: 'select', options: 'book.format', width: 120 },
    { key: 'ageCategory', name: 'Age Category', type: 'select', options: 'book.age', width: 130 },
    { key: 'edition', name: 'Edition', type: 'multi', options: 'book.edition', width: 140 },
    { key: 'representation', name: 'Representation', type: 'multi', options: 'book.rep', width: 150 },
    { key: 'pages', name: 'Pages', type: 'number', width: 80 },
    { key: 'currentPage', name: 'Current Page', type: 'number', width: 110 },
    { key: 'progress', name: 'Progress', type: 'progress', width: 140, get: progressOf },
    { key: 'dateRead', name: 'Date Read', type: 'date', width: 150 },
    { key: 'yearPublished', name: 'Year Published', type: 'number', width: 120 },
    { key: 'seriesId', name: 'Series Title', type: 'select', options: 'series', width: 160 },
    { key: 'numberInSeries', name: 'Number in Series', type: 'number', width: 130 },
    { key: 'bookBox', name: 'Book Box', type: 'checkbox', width: 90 },
    { key: 'dontOwn', name: "Don't Own", type: 'checkbox', width: 90 },
    { key: 'toReread', name: 'To Reread', type: 'checkbox', width: 90 },
    { key: 'triggerWarnings', name: 'Trigger Warnings', type: 'text', width: 180 },
    { key: 'readingChallenges', name: 'Reading Challenges', type: 'multi', options: 'challenges', width: 170 },
    { key: 'review', name: 'Review', type: 'rich', width: 240 },
  ],
};

/** Opening a book goes to its "Review Template" page. */
export function useBooksDef(): DatabaseDef<Book> {
  const navigate = useNavigate();
  return useMemo(() => ({ ...baseBooksDef, onOpen: (b: Book) => navigate(`/books/b/${b.id}`) }), [navigate]);
}

const cmpStr = (a?: string, b?: string) => (a ?? '').localeCompare(b ?? '');
const UNREAD = new Set(['Not Read', 'TBR', 'Current Reading', 'Future Publication']);

export const libraryViews: ViewDef<Book>[] = [
  {
    id: 'own',
    name: 'Own',
    type: 'gallery',
    filter: (b) => !b.dontOwn && b.status !== 'Future Publication',
    sort: [{ key: 'author', dir: 'asc' }, { key: 'yearPublished', dir: 'asc' }],
    visible: ['name', 'author', 'genres', 'status'],
    card: { coverKey: 'cover', coverFit: 'contain', size: 'small' },
  },
  {
    id: 'read',
    name: 'Read',
    type: 'gallery',
    filter: (b) => b.status === READ && !b.dontOwn,
    sort: [{ key: 'dateRead', dir: 'desc' }],
    visible: ['name', 'author', 'genres', 'rating'],
    card: { coverKey: 'cover', coverFit: 'contain', size: 'small' },
  },
  {
    id: 'unread',
    name: 'Unread',
    type: 'gallery',
    filter: (b) => UNREAD.has(b.status) && !b.dontOwn,
    sort: [{ key: 'author', dir: 'asc' }],
    visible: ['name', 'author', 'genres'],
    card: { coverKey: 'cover', coverFit: 'contain', size: 'small' },
  },
  {
    id: 'favourites',
    name: 'Favourites',
    type: 'gallery',
    filter: (b) => b.rating === '5',
    sort: [{ key: 'dateRead', dir: 'desc' }],
    visible: ['name', 'author', 'genres', 'rating'],
    card: { coverKey: 'cover', coverFit: 'contain', size: 'small' },
  },
  {
    id: 'dontown',
    name: "Don't Own / Future Publication",
    type: 'gallery',
    filter: (b) => b.dontOwn && b.status !== READ,
    compare: (a, b) => cmpStr(a.author, b.author) || (a.numberInSeries ?? 0) - (b.numberInSeries ?? 0),
    visible: ['name', 'author', 'seriesId', 'status'],
    card: { coverKey: 'cover', coverFit: 'contain', size: 'small' },
  },
  {
    id: 'stats',
    name: 'Stats',
    type: 'table',
    filter: (b) => !b.dontOwn,
    sort: [{ key: 'author', dir: 'asc' }],
    visible: ['name', 'author', 'yearPublished', 'status', 'rating', 'dateRead', 'edition', 'ageCategory', 'representation'],
  },
];

/** Big "Currently Reading" card: cover, title, author, genre pills, progress. */
export function CurrentlyReadingCard({ b }: { b: Book }) {
  return (
    <div className="cr-card">
      <div className="card-title">{b.name || 'Untitled'}</div>
      <div className="muted small">{b.author}</div>
      <OptionPills source="book.genres" value={b.genres} />
      <ProgressBar value={progressOf(b)} />
      {b.pages ? (
        <div className="muted small">
          page {b.currentPage ?? 0} of {b.pages}
        </div>
      ) : null}
    </div>
  );
}

export function challengeProgress(c: Challenge, books: Book[]) {
  const read = books.filter((b) => b.status === READ && (b.readingChallenges.includes(c.name) || (c.year && b.dateRead?.startsWith(String(c.year)))));
  return { count: read.length, pct: c.target ? Math.min(1, read.length / c.target) : 0 };
}

export function seriesProgress(s: Series, books: Book[]) {
  const inSeries = books.filter((b) => b.seriesId === s.id);
  const read = inSeries.filter((b) => b.status === READ).length;
  const total = s.totalBooks ?? inSeries.length;
  return { read, total, pct: total ? Math.min(1, read / total) : 0 };
}

export const challengesDef: DatabaseDef<Challenge> = {
  id: 'challenges',
  table: db.challenges,
  titleKey: 'name',
  open: 'peek',
  defaults: () => ({ name: 'New challenge' }),
  props: [
    { key: 'name', name: 'Name', type: 'title', width: 200 },
    { key: 'year', name: 'Year', type: 'number', width: 90 },
    { key: 'target', name: 'Target', type: 'number', width: 90 },
  ],
};

export const seriesDef: DatabaseDef<Series> = {
  id: 'series',
  table: db.series,
  titleKey: 'name',
  open: 'edit',
  defaults: () => ({ name: '' }),
  props: [
    { key: 'name', name: 'Series', type: 'title', width: 240 },
    { key: 'totalBooks', name: 'Total Books', type: 'number', width: 110 },
  ],
};
