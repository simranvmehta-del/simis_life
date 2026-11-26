import { useState } from 'react';
import { useSettings, useObjectUrl } from '../../lib/hooks';

const POT = ['..pppppppp..', '..pqqqqqqp..', '...pppppp...', '...pppppp...', '....pppp....'];
const PLANTS: string[][] = [
  // tulip
  ['.....r......', '....rRr.....', '....rRr.....', '.....g......', '..g..g......', '...ggg..g...', '.....g.gg...', '.....gg.....'],
  // fern
  ['.....g......', '....g.g.....', '...g.g.g....', '..g..g..g...', '.g..ggg..g..', '...g.g.g....', '..g..g..g...', '.....g......'],
  // cactus w/ flower
  ['.....k......', '....gGg.....', '....gGg..g..', '.g..gGg..g..', '.g..gGgggg..', '.gggggg.....', '....gGg.....', '....gGg.....'],
  // sprout / daisy
  ['....w.w.....', '...wwyww....', '....w.w.....', '.....g......', '.....g..g...', '..gg.g.gg...', '...ggg......', '.....g......'],
];
const PAL: Record<string, string> = {
  p: '#8a6cc4', q: '#b59be0', g: '#5fae6e', G: '#7fcf8e', r: '#f0a6c8', R: '#ff7fae', k: '#ffd27a', w: '#ffffff', y: '#f2cf7a',
};

function Sprite({ rows, delay }: { rows: string[]; delay: number }) {
  const all = [...rows, ...POT];
  const px = 2.5;
  return (
    <svg className="plant" style={{ animationDelay: `${delay}s` }} width={12 * px} height={all.length * px} viewBox={`0 0 ${12 * px} ${all.length * px}`} shapeRendering="crispEdges" aria-hidden>
      {all.flatMap((line, y) =>
        [...line].map((ch, x) => (ch === '.' ? null : <rect key={`${x}-${y}`} x={x * px} y={y * px} width={px} height={px} fill={PAL[ch]} />)),
      )}
    </svg>
  );
}

/** Four tiny animated pixel potted plants (purple pots). Swappable for her own GIF in Settings. */
export function PixelPlants() {
  const s = useSettings();
  const gif = useObjectUrl(s?.plantGif);
  const [fallback, setFallback] = useState(false);
  if (gif) return <img className="plants-gif" src={gif} alt="Pixel plants" />;
  // her own GIF from Notion ships as the default; the CSS sprites are only a fallback
  if (!fallback) return <img className="plants-gif" src="/covers/plants.gif" alt="Four little pixel plants" onError={() => setFallback(true)} />;
  return (
    <div className="plants" role="img" aria-label="Four little pixel plants">
      {PLANTS.map((p, i) => (
        <Sprite key={i} rows={p} delay={i * 0.35} />
      ))}
    </div>
  );
}
