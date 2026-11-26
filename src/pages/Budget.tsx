import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addMonths, format, parseISO } from 'date-fns';
import { db } from '../db/schema';
import { updateRow } from '../db/crud';
import type { Transaction } from '../db/types';
import { PageShell } from '../app/Layout';
import { HintQuote } from '../components/Blocks';
import { Database } from '../components/database/Database';
import type { DatabaseDef, ViewDef } from '../components/database/types';
import { ProgressBar } from '../components/ProgressBar';
import { ChartCard, ColumnChart, RankedBars } from '../components/charts';
import { todayISO, useOptions } from '../lib/hooks';
import { DEFAULT_KV } from '../db/seed';

export const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const base = (kind: 'income' | 'expense'): DatabaseDef<Transaction> => ({
  id: `tx-${kind}`,
  table: db.transactions,
  titleKey: 'item',
  open: 'edit',
  defaults: () => ({ kind, item: '', amount: undefined as unknown as number, categories: [], date: todayISO() }),
  props: [
    { key: 'item', name: kind === 'income' ? 'Income Item' : 'Expense Item', type: 'title', width: 190 },
    { key: 'amount', name: 'Amount', type: 'number', format: 'usd', width: 110 },
    ...(kind === 'expense' ? [{ key: 'categories', name: 'Category', type: 'multi' as const, options: 'budget.categories', width: 170 }] : []),
    { key: 'date', name: 'Date', type: 'date', width: 150 },
  ],
});
const incomeDef = base('income');
const expenseDef = base('expense');
const view = (visible: string[]): ViewDef<Transaction>[] => [{ id: 'table', name: 'Table', type: 'table', sort: [{ key: 'date', dir: 'asc' }], visible, aggregates: { amount: 'sum' } }];
const incomeViews = view(['item', 'amount']);
const expenseViews = view(['item', 'amount', 'categories']);

export function Budget() {
  const [month, setMonth] = useState(() => todayISO().slice(0, 7));
  const tx = useLiveQuery(() => db.transactions.toArray(), []) ?? [];
  const cats = useOptions('budget.categories');
  const goals = useLiveQuery(() => db.goalAreas.toArray(), []) ?? [];

  const inMonth = (t: Transaction) => t.date.startsWith(month);
  const income = tx.filter((t) => t.kind === 'income' && inMonth(t)).reduce((s, t) => s + (t.amount || 0), 0);
  const expenses = tx.filter((t) => t.kind === 'expense' && inMonth(t)).reduce((s, t) => s + (t.amount || 0), 0);
  const year = month.slice(0, 4);

  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of tx.filter((t) => t.kind === 'expense' && t.date.startsWith(month))) {
      const keys = t.categories.length ? t.categories : ['Uncategorised'];
      // split multi-category expenses evenly so totals still add up
      for (const c of keys) m.set(c, (m.get(c) ?? 0) + (t.amount || 0) / keys.length);
    }
    return [...m.entries()].map(([id, value]) => ({ label: cats.find((c) => c.id === id)?.label ?? id, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [tx, month, cats]);

  const netByMonth = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    const net = tx.filter((t) => t.date.startsWith(key)).reduce((s, t) => s + (t.kind === 'income' ? 1 : -1) * (t.amount || 0), 0);
    return { label: format(parseISO(`${key}-01`), 'MMM'), value: Math.round(net * 100) / 100 };
  });
  const savedThisYear = netByMonth.reduce((s, m) => s + m.value, 0);

  // savings goal linked to "Save $500 by the end of the year"
  const goalLink = useMemo(() => {
    for (const a of goals) for (const it of a.items) {
      const m = it.text.match(/save\s*\$\s*([\d,]+)/i);
      if (m) return { area: a, item: it, target: Number(m[1].replace(/,/g, '')) };
    }
    return null;
  }, [goals]);

  const newDefaults = (kind: 'income' | 'expense') => () => ({ kind, date: todayISO().startsWith(month) ? todayISO() : `${month}-01` });

  return (
    <PageShell route="/budget" wide>
      <HintQuote kvKey="budget.hint" fallback={DEFAULT_KV['budget.hint'] as any} />
      <div className="month-switch" role="group" aria-label="Month">
        <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => setMonth(format(addMonths(parseISO(`${month}-01`), -1), 'yyyy-MM'))}>
          ‹
        </button>
        <h2 className="month-name">{format(parseISO(`${month}-01`), 'MMMM yyyy')}</h2>
        <button type="button" className="icon-btn" aria-label="Next month" onClick={() => setMonth(format(addMonths(parseISO(`${month}-01`), 1), 'yyyy-MM'))}>
          ›
        </button>
        <button type="button" className="ghost-btn small" onClick={() => setMonth(todayISO().slice(0, 7))}>
          This month
        </button>
      </div>

      <div className="stat-tiles">
        <div className="stat-tile">
          <div className="stat-label">Income</div>
          <div className="stat-value">{usd(income)}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Expenses</div>
          <div className="stat-value">{usd(expenses)}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Net</div>
          <div className={`stat-value ${income - expenses < 0 ? 'danger-text' : ''}`} data-testid="budget-net">
            {usd(income - expenses)}
          </div>
        </div>
      </div>

      <div className="budget-cols">
        <Database def={incomeDef} views={incomeViews} title="Income" titleTag="h3" hideViewTabs instanceKey="income" extraFilter={(t) => t.kind === 'income' && inMonth(t)} newDefaults={newDefaults('income')} emptyText="No income this month." />
        <Database def={expenseDef} views={expenseViews} title="Expenses" titleTag="h3" hideViewTabs instanceKey="expenses" extraFilter={(t) => t.kind === 'expense' && inMonth(t)} newDefaults={newDefaults('expense')} emptyText="No expenses this month 🎉" />
      </div>

      {goalLink && (
        <div className="savings-goal">
          <div className="row-gap">
            <b>💰 {goalLink.item.text}</b>
            <span className="spacer" />
            {goalLink.item.done ? (
              <span className="muted small">✓ ticked on Goals</span>
            ) : savedThisYear >= goalLink.target ? (
              <button
                type="button"
                className="primary-btn small"
                onClick={() => updateRow(db.goalAreas, goalLink.area.id, { items: goalLink.area.items.map((i) => (i.id === goalLink.item.id ? { ...i, done: true } : i)) })}
              >
                Tick the goal ✓
              </button>
            ) : null}
          </div>
          <ProgressBar value={goalLink.target ? Math.max(0, savedThisYear) / goalLink.target : 0} label={`${usd(Math.max(0, savedThisYear))} of ${usd(goalLink.target)} saved in ${year}`} color="var(--chart-single)" height={8} />
        </div>
      )}

      <div className="chart-grid">
        <ChartCard title={`Spending by category · ${format(parseISO(`${month}-01`), 'MMMM')}`} empty={!byCategory.length}>
          <RankedBars data={byCategory} valueLabel="Spent" format={(v) => usd(v)} />
        </ChartCard>
        <ChartCard title={`Net per month · ${year}`} empty={!tx.some((t) => t.date.startsWith(year))}>
          <ColumnChart data={netByMonth} valueLabel="Net" format={(v) => usd(v)} colorFor={(v) => (v < 0 ? 'var(--chart-negative)' : 'var(--chart-single)')} />
        </ChartCard>
      </div>
    </PageShell>
  );
}
