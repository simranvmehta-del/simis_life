import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/schema';
import { mutateRow, uid, updateRow } from '../db/crud';
import type { CheckIn, GoalArea, GoalItem } from '../db/types';
import { PageShell } from '../app/Layout';
import { Callout, HeadingBar, HintQuote } from '../components/Blocks';
import { Checkbox } from '../components/Checkbox';
import { EditableText } from '../components/EditableText';
import { EmojiPicker } from '../components/Pickers';
import { Ring } from '../components/ProgressBar';
import { RichText } from '../components/RichText';
import { DEFAULT_KV } from '../db/seed';

export const CHECKIN_QUESTIONS: Record<CheckIn['kind'], { title: string; questions: string[] }> = {
  current: {
    title: 'Current Progress',
    questions: ['What does my normal routine look like?', 'How do I feel?', 'What do I want to improve on?', 'What do I want to achieve by July?'],
  },
  sixMonth: {
    title: '6-month Check-in',
    questions: ['What does my normal routine look like?', 'How do I feel?', 'What do I want to improve on?', 'What do I want to achieve by December?'],
  },
  endOfYear: {
    title: 'End-of-year Check-in',
    questions: ['What does my normal routine look like?', 'How do I feel?', 'Did I improve?', 'What do I want to improve on next year?'],
  },
};

export function Goals() {
  const areas = useLiveQuery(() => db.goalAreas.orderBy('order').toArray(), []) ?? [];
  const checkIns = useLiveQuery(() => db.checkIns.toArray(), []) ?? [];
  const total = areas.reduce((s, a) => s + a.items.length, 0);
  const done = areas.reduce((s, a) => s + a.items.filter((i) => i.done).length, 0);

  return (
    <PageShell route="/goals" wide>
      <div className="goals-top">
        <Ring value={total ? done / total : 0} label={`${done} of ${total} goals done`} />
        <div>
          <div className="goals-count">
            {done} of {total} goals done
          </div>
          <div className="muted small">{done === total && total > 0 ? 'Every goal ticked. Proud of you 🧸' : 'Small wins add up.'}</div>
        </div>
      </div>
      <HintQuote kvKey="goals.hint" fallback={DEFAULT_KV['goals.hint'] as any} />

      <div className="goal-grid">
        {areas.map((a) => (
          <GoalCard key={a.id} area={a} />
        ))}
      </div>

      {(['current', 'sixMonth', 'endOfYear'] as const).map((k) => {
        const ci = checkIns.find((c) => c.id === k);
        const meta = CHECKIN_QUESTIONS[k];
        return (
          <section key={k} className="checkin">
            <HeadingBar>{meta.title}</HeadingBar>
            {meta.questions.map((q) => (
              <div key={q} className="checkin-q">
                <div className="checkin-question">{q}</div>
                <RichText
                  minimal
                  value={ci?.answers[q]}
                  placeholder="Ans"
                  ariaLabel={q}
                  onChange={async (html) => {
                    const cur = (await db.checkIns.get(k)) ?? { id: k, kind: k, answers: {} };
                    await db.checkIns.put({ ...cur, answers: { ...cur.answers, [q]: html } });
                  }}
                />
              </div>
            ))}
          </section>
        );
      })}
    </PageShell>
  );
}

function GoalCard({ area }: { area: GoalArea }) {
  const save = (patch: Partial<GoalArea>) => updateRow(db.goalAreas, area.id, patch);
  const mutateItems = (fn: (items: GoalItem[]) => GoalItem[]) => mutateRow(db.goalAreas, area.id, (cur) => ({ items: fn(cur.items) }));
  const patchItem = (id: string, p: Partial<GoalItem>) => mutateItems((items) => items.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <div className="goal-col">
      <h2 className="goal-h2">{area.name}</h2>
      <Callout color={area.color} className="goal-card">
        <EmojiPicker size="md" value={area.emoji} onChange={(emoji) => save({ emoji })} label={`${area.name} icon`} />
        <div className="goal-quote">
          <EditableText multiline value={area.quote} ariaLabel="Quote" onCommit={(quote) => save({ quote })} />
        </div>
        <div className="goal-author">
          — <EditableText value={area.quoteAuthor} ariaLabel="Quote author" onCommit={(quoteAuthor) => save({ quoteAuthor })} />
        </div>
        <ul className="goal-items">
          {area.items.map((it) => (
            <li key={it.id} className={it.done ? 'done' : ''}>
              <Checkbox checked={it.done} onChange={(done) => patchItem(it.id, { done })} label={it.text} />
              <EditableText
                multiline
                value={it.text}
                placeholder="Goal"
                ariaLabel="Goal"
                onCommit={(text) => patchItem(it.id, { text })}
                onBackspaceEmpty={() => mutateItems((items) => items.filter((x) => x.id !== it.id))}
              />
            </li>
          ))}
        </ul>
        <button type="button" className="ghost-btn small" onClick={() => mutateItems((items) => [...items, { id: uid(), text: '', done: false }])}>
          + Add goal
        </button>
      </Callout>
    </div>
  );
}
