# Simran's Life 🧸

A cozy, local-first replica of the "Simran's Life" Notion dashboard: Home, Academia, Habit Tracker, Book Tracker (+ Library), Goals, Budget and Internship/Job Hunt. No accounts, no limits, works offline, installs on phone and laptop. All data lives in the browser (IndexedDB).

## Run locally

Needs [Node.js](https://nodejs.org) 20+.

```bash
npm install
npm run dev        # http://localhost:5173
```

Production build (what gets deployed, includes the offline service worker):

```bash
npm run build
npm run preview    # http://localhost:4173
```

## Deploy to Vercel (free)

1. Push this folder to a GitHub repo.
2. On [vercel.com](https://vercel.com) → **Add New… → Project** → import the repo.
3. Framework preset **Vite**, build command `npm run build`, output directory `dist`. Deploy.
   (`vercel.json` already rewrites deep links like `/habits` to the app.)

Open the deployed URL on the phone and laptop, then **Install** (Chrome: ⋯ → Install app; iPhone Safari: Share → Add to Home Screen). Each device keeps its own data unless you turn on Sync (below).

## Import your Notion data (CSV)

1. In Notion, on each database (**Tasks**, **Library**, **Habits**, **Job Hunt**, plus the school-day gallery and the reading-challenge "yearly archive"): ••• → **Export** → **Markdown & CSV** → unzip. (Exporting the whole "Simran's Life" page with *Include subpages* gives every CSV in one zip; use the `_all.csv` files.)
2. In the app: the **New ▾** menu on any database, or ⋯ (top right) → **Import Notion CSV…**, or Settings → Backup & import.
3. Pick the `.csv`. Columns are matched to fields by name (e.g. `Unit/Subject`, `Task`, `Genre(s)`, `Don't Own`), the database type is detected automatically, and a preview shows the mapping before importing.
   - Notion's "Dual Credit Liturature" is mapped to **Dual Credit Literature**.
   - Relations like `The Empyrean (https://www.notion.so/…)` become plain names.
   - Ratings in ⭐ form, `DNF`, `Yes/No` checkboxes and Notion dates (`November 26, 2026 3:00 PM`, ranges with `→`) are understood.
   - Re-importing the same file skips rows you already have (books are updated in place).

Covers & GIFs: save the images from Notion (right-click → Save image) and upload or paste them in the app: hover any cover → **Change cover**, a book's page → **Upload / paste cover**, Settings → **Pixel plants** for the plant GIF. Until then the app shows the pixel placeholders in `public/covers/`.

Also paste the two **Workout Zoom** links into Quick Links (click the link or ✎).

## Back up your data

Settings → **Download backup (.json)**: one file containing every page, row and image. **Restore from backup…** replaces everything in the browser with that file (use it to move to a new device or browser). The app nudges you once a week if you haven't backed up.

Every edit and delete is also kept locally (last 3,000 changes) under Settings → **Version history**, with one-click restore.

## Handy shortcuts

| Key | Action |
| --- | --- |
| `N` or `Ctrl/⌘ K` | Quick add a task: `econ exam fri #Dual Credit Economy +exam` |
| `G` then `H/T/A/I/B/L/G/M/J/S` | Go to Home, Tasks, Academia, Habits, Books, Library, Goals, Money, Jobs, Settings |
| `?` | Shortcut help |

Quick add understands dates (`today`, `tmr`, `fri`, `next week`, `12/5`, `dec 5`, `3pm`), subjects (`#stats`, `#Dual Credit Economy`), task types (`+hw`, `+exam`) and repeats (`daily`, `every wed`, `every A day`).

## Optional sync (phase 7)

Off by default. To share data between phone and laptop: create a free [Supabase](https://supabase.com) project, run the SQL shown in Settings → **Sync** in its SQL editor, paste the project URL + anon key on each device, sign in with the emailed code and tick **Sync every 5 seconds**. Last write wins per record; images stay on each device. This path is implemented but has not been tested against a live Supabase project yet.

## Project layout

```
src/
  db/          schema.ts (Dexie), seed.ts, schoolCalendar.ts, importNotionCsv.ts, backup.ts, crud.ts
  theme/       tokens.css, notionColors.ts, fonts.css
  components/  database/ (generic Database: table, gallery, calendar, kanban, side peek, view settings),
               Pill, Checkbox, DatePicker, RichText (Tiptap), Popover, Pickers, Blocks, charts …
  features/    tasks/, habits/, books/, home/, sync/, reminders, backup reminder
  pages/       Home, TasksPage, Academia, HabitTracker, BookTracker, Library, BookPage, Goals, Budget, JobHunt, Settings
```

Every database (Tasks, Prioritisation Table, Subjects, Habits, Library, Challenges, Series, Income/Expenses, Outreach) is an instance of the one generic `Database` component.
