import type { ReactNode } from 'react';
import { calloutBg, pillStyle, type NotionColor } from '../theme/notionColors';
import { useKV } from '../lib/hooks';
import { EditableText } from './EditableText';

/** Full-width colored heading bar (brown_bg section headings, purple "Quick Links"). */
export function HeadingBar({ color = 'brown', level = 2, children, id }: { color?: NotionColor; level?: 1 | 2 | 3; children: ReactNode; id?: string }) {
  const Tag = (`h${level}` as unknown) as 'h2';
  return (
    <Tag id={id} className={`heading-bar hb-${level}`} style={{ background: pillStyle(color).background, color: 'var(--text)' }}>
      {children}
    </Tag>
  );
}

export function Callout({ icon, color = 'gray', children, className = '' }: { icon?: ReactNode; color?: NotionColor; children: ReactNode; className?: string }) {
  return (
    <div className={`callout ${className}`} style={{ background: calloutBg(color) }}>
      {icon && <span className="callout-icon">{icon}</span>}
      <div className="callout-body">{children}</div>
    </div>
  );
}

/** Gray-background text block (habit intentions). */
export function GrayBlock({ children }: { children: ReactNode }) {
  return <div className="gray-block">{children}</div>;
}

type HintValue = { text: string; url?: string; linkText?: string };

/** Red italic hint quote with a left border; text and link editable (stored in KV). */
export function HintQuote({ kvKey, fallback }: { kvKey: string; fallback?: HintValue }) {
  const [v, setV] = useKV<HintValue>(kvKey, fallback ?? { text: '' });
  return (
    <blockquote className="hint-quote">
      <EditableText value={v.text} multiline ariaLabel="Hint text" onCommit={(text) => setV({ ...v, text })} />
      {v.url !== undefined && (
        <div className="hint-link">
          <a href={v.url || undefined} target="_blank" rel="noopener noreferrer">
            ▶ {v.linkText || 'Link'}
          </a>
          <details className="hint-edit">
            <summary aria-label="Edit link">✎</summary>
            <label>
              Link text
              <EditableText value={v.linkText ?? ''} ariaLabel="Link text" onCommit={(linkText) => setV({ ...v, linkText })} />
            </label>
            <label>
              URL
              <EditableText value={v.url ?? ''} ariaLabel="Link URL" onCommit={(url) => setV({ ...v, url })} />
            </label>
          </details>
        </div>
      )}
    </blockquote>
  );
}

/** Editable quote callout with a left border (Book Tracker top). */
export function QuoteBlock({ kvKey, fallback }: { kvKey: string; fallback: string }) {
  const [v, setV] = useKV<{ text: string }>(kvKey, { text: fallback });
  return (
    <blockquote className="quote-block">
      <EditableText value={v.text} multiline ariaLabel="Quote" onCommit={(text) => setV({ text })} />
    </blockquote>
  );
}

export function EmptyState({ emoji = '🌸', children }: { emoji?: string; children: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-emoji" aria-hidden>
        {emoji}
      </span>
      {children}
    </div>
  );
}
