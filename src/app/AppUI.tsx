import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { QuickAdd } from '../features/tasks/QuickAdd';
import { ImportDialog } from '../features/ImportDialog';
import { Modal } from '../components/Modal';
import type { ImportKind } from '../db/importNotionCsv';

interface AppUI {
  openQuickAdd: (opts?: { prefillToday?: boolean }) => void;
  openImport: (kind?: ImportKind) => void;
  openShortcuts: () => void;
}
const Ctx = createContext<AppUI>({ openQuickAdd: () => {}, openImport: () => {}, openShortcuts: () => {} });
export const useAppUI = () => useContext(Ctx);

const GO: Record<string, string> = { h: '/', a: '/academia', t: '/tasks', b: '/books', l: '/books/library', g: '/goals', m: '/budget', j: '/jobs', s: '/settings', i: '/habits' };

export function AppUIProvider({ children }: { children: ReactNode }) {
  const [qa, setQa] = useState<{ open: boolean; prefillToday?: boolean }>({ open: false });
  const [imp, setImp] = useState<{ open: boolean; kind?: ImportKind }>({ open: false });
  const [help, setHelp] = useState(false);
  const navigate = useNavigate();
  const gPending = useRef(0);

  const openQuickAdd = useCallback((o?: { prefillToday?: boolean }) => setQa({ open: true, prefillToday: o?.prefillToday }), []);
  const openImport = useCallback((kind?: ImportKind) => setImp({ open: true, kind }), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openQuickAdd();
        return;
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('.modal-backdrop, .peek-backdrop, [data-popover]')) return;
      if (Date.now() - gPending.current < 1200 && GO[e.key]) {
        e.preventDefault();
        gPending.current = 0;
        navigate(GO[e.key]);
        return;
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openQuickAdd();
      } else if (e.key === 'g') {
        gPending.current = Date.now();
      } else if (e.key === '?') {
        setHelp(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, openQuickAdd]);

  return (
    <Ctx.Provider value={{ openQuickAdd, openImport, openShortcuts: () => setHelp(true) }}>
      {children}
      <QuickAdd open={qa.open} prefillToday={qa.prefillToday} onClose={() => setQa({ open: false })} />
      <ImportDialog key={imp.kind ?? 'any'} open={imp.open} initialKind={imp.kind} onClose={() => setImp({ open: false })} />
      <Modal open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts" width={420}>
        <table className="shortcuts">
          <tbody>
            {[
              ['N', 'Quick add a task'],
              ['Ctrl/⌘ + K', 'Quick add a task'],
              ['Esc', 'Close peek / dialog'],
              ['G then H', 'Go Home'],
              ['G then T', 'Tasks'],
              ['G then A', 'Academia'],
              ['G then I', 'Habit Tracker'],
              ['G then B', 'Book Tracker'],
              ['G then L', 'Library'],
              ['G then G', 'Goals'],
              ['G then M', 'Budget (money)'],
              ['G then J', 'Job Hunt'],
              ['G then S', 'Settings'],
              ['?', 'This help'],
            ].map(([k, d]) => (
              <tr key={k}>
                <td>
                  <kbd>{k}</kbd>
                </td>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Modal>
    </Ctx.Provider>
  );
}
