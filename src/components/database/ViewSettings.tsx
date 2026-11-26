import type { FilterOp, FilterRule, SortRule, ViewState } from '../../db/types';
import { useOptions } from '../../lib/hooks';
import type { PropDef, ViewDef } from './types';

const OPS: Record<string, FilterOp[]> = {
  checkbox: ['checked', 'unchecked'],
  select: ['is', 'is_not', 'empty', 'not_empty'],
  multi: ['is', 'is_not', 'empty', 'not_empty'],
  default: ['contains', 'not_contains', 'is', 'is_not', 'empty', 'not_empty'],
};
const OP_LABEL: Record<FilterOp, string> = {
  is: 'is',
  is_not: 'is not',
  contains: 'contains',
  not_contains: 'does not contain',
  empty: 'is empty',
  not_empty: 'is not empty',
  checked: 'is checked',
  unchecked: 'is unchecked',
};

/** Filter / sort / group / visible properties for one view (persisted per view). */
export function ViewSettings<T>({
  props,
  view,
  state,
  onChange,
}: {
  props: PropDef<T>[];
  view: ViewDef<T>;
  state: ViewState;
  onChange: (patch: Partial<ViewState>) => void;
}) {
  const visible = state.visible ?? view.visible;
  const sort: SortRule[] = state.sort ?? view.sort ?? [];
  const filters: FilterRule[] = state.filters ?? [];
  const groupable = props.filter((p) => p.type === 'select' || p.type === 'multi' || p.type === 'checkbox');
  const sortable = props.filter((p) => p.type !== 'rich');

  return (
    <div className="view-settings">
      <section>
        <h4>Filter</h4>
        {filters.map((f, i) => {
          const p = props.find((x) => x.key === f.key);
          const ops = OPS[p?.type ?? 'default'] ?? OPS.default;
          return (
            <div key={i} className="vs-row">
              <select aria-label="Filter property" value={f.key} onChange={(e) => onChange({ filters: filters.map((x, j) => (j === i ? { ...x, key: e.target.value, op: (OPS[props.find((p) => p.key === e.target.value)?.type ?? ''] ?? OPS.default)[0] } : x)) })}>
                {props.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select aria-label="Filter operator" value={f.op} onChange={(e) => onChange({ filters: filters.map((x, j) => (j === i ? { ...x, op: e.target.value as FilterOp } : x)) })}>
                {ops.map((o) => (
                  <option key={o} value={o}>
                    {OP_LABEL[o]}
                  </option>
                ))}
              </select>
              {!['empty', 'not_empty', 'checked', 'unchecked'].includes(f.op) && (
                <FilterValue prop={p} value={f.value} onChange={(v) => onChange({ filters: filters.map((x, j) => (j === i ? { ...x, value: v } : x)) })} />
              )}
              <button type="button" className="icon-btn" aria-label="Remove filter" onClick={() => onChange({ filters: filters.filter((_, j) => j !== i) })}>
                ×
              </button>
            </div>
          );
        })}
        <button type="button" className="ghost-btn small" onClick={() => onChange({ filters: [...filters, { key: props[0].key, op: (OPS[props[0].type] ?? OPS.default)[0] }] })}>
          + Add filter
        </button>
      </section>

      <section>
        <h4>Sort</h4>
        {sort.map((s, i) => (
          <div key={i} className="vs-row">
            <select aria-label="Sort property" value={s.key} onChange={(e) => onChange({ sort: sort.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })}>
              {sortable.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
            <select aria-label="Sort direction" value={s.dir} onChange={(e) => onChange({ sort: sort.map((x, j) => (j === i ? { ...x, dir: e.target.value as 'asc' | 'desc' } : x)) })}>
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
            <button type="button" className="icon-btn" aria-label="Remove sort" onClick={() => onChange({ sort: sort.filter((_, j) => j !== i) })}>
              ×
            </button>
          </div>
        ))}
        <div className="vs-row">
          <button type="button" className="ghost-btn small" onClick={() => onChange({ sort: [...sort, { key: sortable[0].key, dir: 'asc' }] })}>
            + Add sort
          </button>
          {state.sort && (
            <button type="button" className="ghost-btn small" onClick={() => onChange({ sort: undefined })}>
              Reset to view default
            </button>
          )}
        </div>
      </section>

      {view.type !== 'calendar' && view.type !== 'kanban' && (
        <section>
          <h4>Group</h4>
          <select
            aria-label="Group by"
            value={state.groupKey === null ? '__none' : state.groupKey ?? '__default'}
            onChange={(e) => onChange({ groupKey: e.target.value === '__none' ? null : e.target.value === '__default' ? undefined : e.target.value })}
          >
            {view.group && <option value="__default">View default</option>}
            <option value="__none">None</option>
            {groupable.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name}
              </option>
            ))}
          </select>
        </section>
      )}

      <section>
        <h4>Properties</h4>
        {props.map((p) => (
          <label key={p.key} className="vs-check">
            <input
              type="checkbox"
              checked={visible.includes(p.key)}
              disabled={p.type === 'title'}
              onChange={(e) => {
                const next = e.target.checked ? props.filter((x) => x.key === p.key || visible.includes(x.key)).map((x) => x.key) : visible.filter((k) => k !== p.key);
                onChange({ visible: next });
              }}
            />
            {p.name}
          </label>
        ))}
        {(state.visible || state.widths) && (
          <button type="button" className="ghost-btn small" onClick={() => onChange({ visible: undefined, widths: undefined })}>
            Reset columns
          </button>
        )}
      </section>
    </div>
  );
}

function FilterValue<T>({ prop, value, onChange }: { prop?: PropDef<T>; value?: string; onChange: (v: string) => void }) {
  const opts = useOptions(prop?.options);
  if (prop && (prop.type === 'select' || prop.type === 'multi')) {
    return (
      <select aria-label="Filter value" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {opts.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
  return <input aria-label="Filter value" value={value ?? ''} placeholder="Value" onChange={(e) => onChange(e.target.value)} />;
}
