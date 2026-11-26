import type { ReactNode } from 'react';
import { pillStyle, type NotionColor } from '../theme/notionColors';

export function Pill({ color, children, onRemove, title }: { color?: NotionColor; children: ReactNode; onRemove?: () => void; title?: string }) {
  return (
    <span className="pill" style={pillStyle(color)} title={title}>
      <span className="pill-text">{children}</span>
      {onRemove && (
        <button
          type="button"
          className="pill-x"
          aria-label="Remove"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          ×
        </button>
      )}
    </span>
  );
}
