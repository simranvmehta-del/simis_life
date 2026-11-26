import { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';

/** Tiptap rich-text field (task notes, book reviews, check-in answers, free pages). Stores HTML. */
export function RichText({
  value,
  onChange,
  placeholder = 'Type something…',
  className = '',
  minimal,
  ariaLabel,
}: {
  value: string | undefined;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  minimal?: boolean;
  ariaLabel?: string;
}) {
  const timer = useRef<number>();
  const latest = useRef(onChange);
  latest.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit,
      Link.configure({ openOnClick: true, autolink: true, HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer' } }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    editorProps: { attributes: { class: 'rt-content', ...(ariaLabel ? { 'aria-label': ariaLabel } : {}) } },
    onUpdate: ({ editor }) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => latest.current(editor.isEmpty ? '' : editor.getHTML()), 350);
    },
    onBlur: ({ editor }) => {
      window.clearTimeout(timer.current);
      latest.current(editor.isEmpty ? '' : editor.getHTML());
    },
  });

  // Flush pending edits on unmount.
  useEffect(
    () => () => {
      if (timer.current && editor && !editor.isDestroyed) {
        window.clearTimeout(timer.current);
        latest.current(editor.isEmpty ? '' : editor.getHTML());
      }
    },
    [editor],
  );

  // External value change (e.g. import/restore) while not focused.
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const cur = editor.isEmpty ? '' : editor.getHTML();
    if ((value || '') !== cur) editor.commands.setContent(value || '', false);
  }, [value, editor]);

  return (
    <div className={`rt ${className}`}>
      {!minimal && editor && (
        <div className="rt-toolbar" role="toolbar" aria-label="Formatting">
          <button type="button" className={editor.isActive('bold') ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()} aria-label="Bold">
            <b>B</b>
          </button>
          <button type="button" className={editor.isActive('italic') ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()} aria-label="Italic">
            <i>I</i>
          </button>
          <button type="button" className={editor.isActive('strike') ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleStrike().run()} aria-label="Strikethrough">
            <s>S</s>
          </button>
          <button type="button" className={editor.isActive('bulletList') ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBulletList().run()} aria-label="Bulleted list">
            •
          </button>
          <button type="button" className={editor.isActive('heading', { level: 3 }) ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} aria-label="Heading">
            H
          </button>
          <button
            type="button"
            className={editor.isActive('link') ? 'on' : ''}
            onMouseDown={(e) => e.preventDefault()}
            aria-label="Link"
            onClick={() => {
              if (editor.isActive('link')) return editor.chain().focus().unsetLink().run();
              const url = window.prompt('Link URL');
              if (url) editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
            }}
          >
            🔗
          </button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}

/** Strip HTML for one-line previews (table Notes column). */
export function htmlToText(html: string | undefined): string {
  if (!html) return '';
  const d = document.createElement('div');
  d.innerHTML = html;
  return (d.textContent || '').replace(/\s+/g, ' ').trim();
}

export function textToHtml(text: string): string {
  if (!text) return '';
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const linkify = (s: string) => s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
  return text
    .split(/\n{2,}/)
    .map((p) => `<p>${linkify(esc(p)).replace(/\n/g, '<br>')}</p>`)
    .join('');
}
