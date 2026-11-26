export type NotionColor =
  | 'default'
  | 'gray'
  | 'brown'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red';

export const NOTION_COLORS: NotionColor[] = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'];

/** Pill / heading-bar background + pill text (PRD section 2, dark mode). */
export const PILL: Record<NotionColor, { bg: string; text: string }> = {
  default: { bg: '#2f2f2f', text: '#d4d4d4' },
  gray: { bg: '#373737', text: '#cfcfcf' },
  brown: { bg: '#4a3628', text: '#e0c3a8' },
  orange: { bg: '#5c3b23', text: '#f0b07a' },
  yellow: { bg: '#56452a', text: '#f2cf7a' },
  green: { bg: '#2b4434', text: '#8ed4a5' },
  blue: { bg: '#28456c', text: '#9ec5f5' },
  purple: { bg: '#43345c', text: '#c9a7f2' },
  pink: { bg: '#4e2c3c', text: '#f0a6c8' },
  red: { bg: '#522e2a', text: '#f2a39b' },
};

/** Callout cards (Goals): same hues one step lighter so they pop against --bg. */
export const CALLOUT: Record<NotionColor, string> = {
  default: '#2a2a2a',
  gray: '#424242',
  brown: '#57412f',
  orange: '#6a4529',
  yellow: '#635032',
  green: '#33503e',
  blue: '#2f5180',
  purple: '#4f3e6c',
  pink: '#5c3447',
  red: '#613632',
};

/** Pastel Light theme: same hues, light backgrounds. */
export const PILL_LIGHT: Record<NotionColor, { bg: string; text: string }> = {
  default: { bg: '#ececea', text: '#37352f' },
  gray: { bg: '#e3e2e0', text: '#32302c' },
  brown: { bg: '#eee0da', text: '#442a1e' },
  orange: { bg: '#fadec9', text: '#49290e' },
  yellow: { bg: '#fdecc8', text: '#402c1b' },
  green: { bg: '#dbeddb', text: '#1c3829' },
  blue: { bg: '#d3e5ef', text: '#183347' },
  purple: { bg: '#e8deee', text: '#412454' },
  pink: { bg: '#f5e0e9', text: '#4c2337' },
  red: { bg: '#ffe2dd', text: '#5d1715' },
};

export const CALLOUT_LIGHT: Record<NotionColor, string> = {
  default: '#f1f1ef',
  gray: '#f1f1ef',
  brown: '#f4eeee',
  orange: '#fbecdd',
  yellow: '#fbf3db',
  green: '#edf3ec',
  blue: '#e7f3f8',
  purple: '#f6f3f9',
  pink: '#faf1f5',
  red: '#fdebec',
};

export function pillStyle(color: NotionColor | undefined): React.CSSProperties {
  const c = color ?? 'default';
  return { background: `var(--pill-${c}-bg)`, color: `var(--pill-${c}-text)` };
}

export function calloutBg(color: NotionColor | undefined): string {
  return `var(--callout-${color ?? 'default'})`;
}

/** Emit CSS custom properties for both themes (injected once at startup). */
export function colorVarsCss(): string {
  const dark = NOTION_COLORS.map(
    (c) => `--pill-${c}-bg:${PILL[c].bg};--pill-${c}-text:${PILL[c].text};--callout-${c}:${CALLOUT[c]};`,
  ).join('');
  const light = NOTION_COLORS.map(
    (c) => `--pill-${c}-bg:${PILL_LIGHT[c].bg};--pill-${c}-text:${PILL_LIGHT[c].text};--callout-${c}:${CALLOUT_LIGHT[c]};`,
  ).join('');
  return `:root,[data-theme="dark"]{${dark}}[data-theme="light"]{${light}}`;
}
