import { useState } from 'react';

const SPARKS = [0, 45, 90, 135, 180, 225, 270, 315];
const SPARK_COLORS = ['#f0a6c8', '#c9a7f2', '#f2cf7a', '#9ec5f5'];

/** Notion-style checkbox with a pop + pixel sparkle burst when checked. */
export function Checkbox({
  checked,
  onChange,
  label,
  size = 16,
  sparkle = true,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  size?: number;
  sparkle?: boolean;
}) {
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label ?? (checked ? 'Mark incomplete' : 'Mark complete')}
      className={`cb ${checked ? 'cb-on' : ''} ${burst ? 'cb-pop' : ''}`}
      style={{ width: size, height: size }}
      onClick={(e) => {
        e.stopPropagation();
        const v = !checked;
        if (v && sparkle) setBurst((b) => b + 1);
        onChange(v);
      }}
      onAnimationEnd={(e) => {
        if (e.animationName === 'cb-pop') setBurst(0);
      }}
    >
      {checked && (
        <svg viewBox="0 0 14 14" width={size - 4} height={size - 4} aria-hidden>
          <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {burst > 0 && (
        <span className="sparks" aria-hidden key={burst}>
          {SPARKS.map((deg, i) => (
            <i key={deg} style={{ ['--a' as any]: `${deg}deg`, background: SPARK_COLORS[i % SPARK_COLORS.length] }} />
          ))}
        </span>
      )}
    </button>
  );
}
