import { useEffect, useRef, useState } from 'react';

/** Always-editable text that looks like plain text (Notion blocks). Commits on blur / Enter. */
export function EditableText({
  value,
  onCommit,
  placeholder,
  ariaLabel,
  className = '',
  multiline,
  autoFocus,
  onEnter,
  onBackspaceEmpty,
  inputRef,
}: {
  value: string;
  onCommit: (v: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  multiline?: boolean;
  autoFocus?: boolean;
  onEnter?: (v: string) => void;
  onBackspaceEmpty?: () => void;
  inputRef?: React.Ref<HTMLInputElement | HTMLTextAreaElement>;
}) {
  const [v, setV] = useState(value);
  const focused = useRef(false);
  const taRef = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    if (!focused.current) setV(value);
  }, [value]);

  // auto-grow textarea
  useEffect(() => {
    const t = taRef.current;
    if (t) {
      t.style.height = 'auto';
      t.style.height = t.scrollHeight + 'px';
    }
  }, [v, multiline]);

  const commit = () => {
    if (v !== value) onCommit(v);
  };
  const props = {
    value: v,
    placeholder,
    'aria-label': ariaLabel ?? placeholder,
    autoFocus,
    className: `editable ${className}`,
    onFocus: () => (focused.current = true),
    onBlur: () => {
      focused.current = false;
      commit();
    },
    onChange: (e: any) => setV(e.target.value),
    onKeyDown: (e: any) => {
      if (e.key === 'Enter' && (!multiline || !e.shiftKey)) {
        e.preventDefault();
        if (onEnter) {
          commit();
          onEnter(v);
        } else (e.target as HTMLElement).blur();
      } else if (e.key === 'Backspace' && !v && onBackspaceEmpty) {
        e.preventDefault();
        onBackspaceEmpty();
      } else if (e.key === 'Escape') {
        setV(value);
        (e.target as HTMLElement).blur();
      }
    },
  };
  if (multiline)
    return (
      <textarea
        rows={1}
        {...props}
        ref={(el) => {
          taRef.current = el;
          if (typeof inputRef === 'function') inputRef(el);
          else if (inputRef) (inputRef as any).current = el;
        }}
      />
    );
  return <input {...props} ref={inputRef as any} />;
}
