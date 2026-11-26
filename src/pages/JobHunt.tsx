import { differenceInCalendarDays, parseISO } from 'date-fns';
import { db } from '../db/schema';
import type { Contact } from '../db/types';
import { PageShell } from '../app/Layout';
import { useAppUI } from '../app/AppUI';
import { HintQuote } from '../components/Blocks';
import { Database } from '../components/database/Database';
import type { DatabaseDef, ViewDef } from '../components/database/types';
import { todayISO } from '../lib/hooks';
import { DEFAULT_KV } from '../db/seed';

export const needsFollowUp = (c: Contact, today = todayISO()) =>
  c.status === 'Waiting reply' && !!c.date && differenceInCalendarDays(parseISO(today), parseISO(c.date)) > 7;

const followUp = (c: Contact) =>
  needsFollowUp(c) ? (
    <span className="follow-badge" title="Waiting more than 7 days: follow up">
      ⏰ follow up
    </span>
  ) : null;

export const contactsDef: DatabaseDef<Contact> = {
  id: 'contacts',
  table: db.contacts,
  titleKey: 'company',
  open: 'peek',
  emptyText: 'No outreach yet. Add your first contact 💌',
  defaults: () => ({ company: '', position: '', name: '', status: 'Not started', relationship: 'Not started', areas: [], notes: '', email: '', website: '', others: '' }),
  props: [
    { key: 'company', name: 'Company', type: 'title', width: 170 },
    { key: 'position', name: 'Position', type: 'text', width: 150 },
    { key: 'name', name: 'Name', type: 'text', width: 140 },
    { key: 'status', name: 'Status', type: 'select', options: 'job.status', width: 170, extra: followUp },
    { key: 'relationship', name: 'Relationship', type: 'select', options: 'job.relationship', width: 120 },
    { key: 'date', name: 'Date', type: 'date', format: 'mmddyyyy', width: 110 },
    { key: 'areas', name: 'Area', type: 'multi', options: 'job.areas', width: 140 },
    { key: 'notes', name: 'Notes', type: 'text', width: 220 },
    { key: 'email', name: 'Email', type: 'email', width: 180 },
    { key: 'website', name: 'Website', type: 'url', width: 160 },
    { key: 'others', name: 'Others', type: 'text', width: 140 },
  ],
};

const all = contactsDef.props.map((p) => p.key);
const views: ViewDef<Contact>[] = [
  { id: 'table', name: 'Table', type: 'table', visible: all },
  { id: 'kanban', name: 'Board', type: 'kanban', kanbanKey: 'status', visible: ['company', 'position', 'name', 'date', 'areas'] },
  { id: 'follow', name: 'Follow up', type: 'table', icon: '⏰', filter: (c) => needsFollowUp(c), visible: all },
];

export function JobHunt() {
  const ui = useAppUI();
  return (
    <PageShell route="/jobs" wide>
      <HintQuote kvKey="jobs.hint" fallback={DEFAULT_KV['jobs.hint'] as any} />
      <Database def={contactsDef} views={views} title="Outreach" newMenu={[{ label: '⬆ Import Notion CSV…', onClick: () => ui.openImport('jobs') }]} />
    </PageShell>
  );
}
