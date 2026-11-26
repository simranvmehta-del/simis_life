export function ProgressBar({
  value,
  showLabel = true,
  color,
  height = 6,
  label,
}: {
  value: number; // 0..1
  showLabel?: boolean;
  color?: string;
  height?: number;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(1, isFinite(value) ? value : 0));
  const text = label ?? `${Math.round(pct * 100)}%`;
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} aria-label={text}>
      <div className="progress-track" style={{ height }}>
        <div className="progress-fill" style={{ width: `${pct * 100}%`, background: color }} />
      </div>
      {showLabel && <span className="progress-label">{text}</span>}
    </div>
  );
}

/** Small ring, used for "x of 18 goals done". */
export function Ring({ value, size = 56, label }: { value: number; size?: number; label?: string }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value || 0));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-hover)" strokeWidth="6" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--pink)"
        strokeWidth="6"
        strokeDasharray={`${c * pct} ${c}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dasharray .4s ease' }}
      />
      <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" fontSize="12" fill="var(--text)">
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}
