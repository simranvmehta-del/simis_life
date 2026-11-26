import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/** Shared chart styling: recessive grid/axes, text in text tokens, thin rounded bars, hover tooltips. */
const axis = { stroke: 'var(--border)', tick: { fill: 'var(--text-muted)', fontSize: 12 }, tickLine: false };
const tooltipProps = {
  cursor: { fill: 'var(--surface-hover)', opacity: 0.6 },
  contentStyle: { background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 13 },
  labelStyle: { color: 'var(--text)', fontWeight: 600 },
  itemStyle: { color: 'var(--text)' },
};

export function ChartCard({ title, children, empty }: { title: string; children: ReactNode; empty?: boolean }) {
  return (
    <figure className="chart-card">
      <figcaption className="chart-title">{title}</figcaption>
      {empty ? <div className="empty-state">Nothing to chart yet 🌱</div> : children}
    </figure>
  );
}

/** Single-series vertical bars (one hue, no legend; the title names the series). */
export function ColumnChart({
  data,
  valueLabel,
  format = (v: number) => String(v),
  colorFor,
  height = 200,
}: {
  data: { label: string; value: number }[];
  valueLabel: string;
  format?: (v: number) => string;
  colorFor?: (v: number) => string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="25%">
        <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
        <XAxis dataKey="label" {...axis} />
        <YAxis {...axis} width={48} tickFormatter={format} axisLine={false} allowDecimals={false} />
        <Tooltip {...tooltipProps} formatter={(v: number) => [format(v), valueLabel]} />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36} fill="var(--chart-single)">
          {colorFor && data.map((d) => <Cell key={d.label} fill={colorFor(d.value)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Single-series ranked horizontal bars (categories on the axis). */
export function RankedBars({ data, valueLabel, format = (v: number) => String(v) }: { data: { label: string; value: number }[]; valueLabel: string; format?: (v: number) => string }) {
  const h = Math.max(120, data.length * 30 + 30);
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid horizontal={false} stroke="var(--border)" />
        <XAxis type="number" {...axis} tickFormatter={format} allowDecimals={false} />
        <YAxis type="category" dataKey="label" {...axis} width={110} axisLine={false} />
        <Tooltip {...tooltipProps} formatter={(v: number) => [format(v), valueLabel]} />
        <Bar dataKey="value" fill="var(--chart-single)" radius={[0, 4, 4, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
