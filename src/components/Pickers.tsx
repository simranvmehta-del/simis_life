import { useEffect, useRef, useState } from 'react';
import { Popover, usePopover } from './Popover';

const EMOJIS = '🧸 📔 🌸 📚 🔥 💸 💻 🎨 🎓 🧘 💰 ✈️ 🌱 🌙 ⌨️ 💧 🍰 🥐 ☀️ ⭐ 🌷 🍓 🍵 🎧 📝 📅 🏖️ 🌩️ 🎮 🧶 🖌️ 📷 🎵 🏃 🧠 💼 🗂️ 🏠 🛒 🍳 🐬 🎃 🃏 🪴 🌈 💜 💗 🩷 🧁 🐱 🐰 🦋 🍀 ✨ 🔮 🪐 🎀 📌 ✅'.split(' ');

export function EmojiPicker({ value, onChange, size = 'md', label = 'Change icon' }: { value: string; onChange: (e: string) => void; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  const pop = usePopover();
  const [custom, setCustom] = useState('');
  return (
    <>
      <button type="button" className={`emoji-btn emoji-${size}`} aria-label={label} title={label} onClick={(e) => pop.toggle(e.currentTarget)}>
        {value || '＋'}
      </button>
      <Popover anchor={pop.anchor} open={pop.open} onClose={pop.close} width={280}>
        <div className="emoji-grid">
          {EMOJIS.map((e) => (
            <button key={e} type="button" onClick={() => (onChange(e), pop.close())} aria-label={e}>
              {e}
            </button>
          ))}
        </div>
        <div className="emoji-custom">
          <input value={custom} placeholder="Paste any emoji" aria-label="Custom emoji" onChange={(e) => setCustom(e.target.value)} />
          <button type="button" className="ghost-btn small" disabled={!custom.trim()} onClick={() => (onChange(custom.trim()), pop.close())}>
            Use
          </button>
        </div>
      </Popover>
    </>
  );
}

/** Upload or paste an image (stored locally as a Blob). */
export function ImagePicker({
  onPick,
  onReset,
  label = 'Change cover',
  className = 'cover-btn',
  accept = 'image/*',
}: {
  onPick: (b: Blob) => void;
  onReset?: () => void;
  label?: string;
  className?: string;
  accept?: string;
}) {
  const pop = usePopover();
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!pop.open) return;
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) {
        e.preventDefault();
        onPick(f);
        pop.close();
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [pop.open]);
  return (
    <>
      <button type="button" className={className} onClick={(e) => pop.toggle(e.currentTarget)}>
        {label}
      </button>
      <Popover anchor={pop.anchor} open={pop.open} onClose={pop.close} width={260} align="end">
        <div className="menu-list">
          <button type="button" className="menu-item" onClick={() => fileRef.current?.click()}>
            ⬆ Upload image…
          </button>
          <div className="menu-hint">…or press Ctrl/Cmd+V to paste an image</div>
          {onReset && (
            <button type="button" className="menu-item" onClick={() => (onReset(), pop.close())}>
              ↺ Reset to default
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={accept}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              onPick(f);
              pop.close();
            }
            e.target.value = '';
          }}
        />
      </Popover>
    </>
  );
}
