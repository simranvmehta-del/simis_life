import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { OptionsProvider } from './lib/hooks';
import { SchoolDaysProvider } from './lib/school';
import { ToastProvider } from './components/Toasts';
import { AppUIProvider } from './app/AppUI';
import { Layout } from './app/Layout';
import { Home } from './pages/Home';
import { TasksPage } from './pages/TasksPage';
import { Academia, SubjectPage } from './pages/Academia';
import { HabitTracker } from './pages/HabitTracker';
import { BookTracker } from './pages/BookTracker';
import { Library } from './pages/Library';
import { BookPage } from './pages/BookPage';
import { AnticipatedReleases, ReadingGoals, SeriesTracker } from './pages/BookSubpages';
import { Goals } from './pages/Goals';
import { Budget } from './pages/Budget';
import { JobHunt } from './pages/JobHunt';
import { SettingsPage } from './pages/Settings';
import { CustomPage } from './pages/CustomPage';
import { NotFound } from './pages/NotFound';

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <OptionsProvider>
          <SchoolDaysProvider>
            <AppUIProvider>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/academia" element={<Academia />} />
                  <Route path="/academia/subjects/:id" element={<SubjectPage />} />
                  <Route path="/habits" element={<HabitTracker />} />
                  <Route path="/books" element={<BookTracker />} />
                  <Route path="/books/library" element={<Library />} />
                  <Route path="/books/anticipated" element={<AnticipatedReleases />} />
                  <Route path="/books/series" element={<SeriesTracker />} />
                  <Route path="/books/goals" element={<ReadingGoals />} />
                  <Route path="/books/b/:id" element={<BookPage />} />
                  <Route path="/goals" element={<Goals />} />
                  <Route path="/budget" element={<Budget />} />
                  <Route path="/jobs" element={<JobHunt />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/p/:id" element={<CustomPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </AppUIProvider>
          </SchoolDaysProvider>
        </OptionsProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
