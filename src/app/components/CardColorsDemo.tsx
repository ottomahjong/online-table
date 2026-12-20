import React, { useEffect, useState } from 'react';
import { TileComponent } from './Tile';
import { SUIT_COLORS } from './NMJLCard';
import { tileFromCode } from '../learn/lessons';

// An illustrated loop for "Reading a line": the card's colours are not suits,
// they are slots. Each colour becomes one suit you pick, and the same line can
// be built in different suits as long as each colour stays one suit.

type Suit = 'b' | 'c' | 'd';
const SUIT_NAME: Record<Suit, string> = { b: 'Bams', c: 'Craks', d: 'Dots' };
const GROUPS = [
  { n: 2, count: 3, color: 'g' as const },
  { n: 4, count: 4, color: 'r' as const },
  { n: 6, count: 3, color: 'g' as const },
  { n: 8, count: 4, color: 'r' as const },
];

type Frame = {
  caption: string;
  /** Suit shown under each group, or null to leave it empty. */
  suits: (Suit | null)[];
  /** Colour being explained; its groups are lit, the others dim. */
  focus?: 'g' | 'r';
  wrong?: boolean;
};

const FRAMES: Frame[] = [
  { caption: 'A line on the card. Two colours means two suits.', suits: [null, null, null, null] },
  { caption: 'Green: pick any suit. Here, Bams.', suits: ['b', null, 'b', null], focus: 'g' },
  { caption: 'Red: a different suit. Here, Craks.', suits: ['b', 'c', 'b', 'c'], focus: 'r' },
  { caption: 'Mahjong. Every green group is Bams, every red group Craks.', suits: ['b', 'c', 'b', 'c'] },
  { caption: 'The same line in Dots and Bams works too. You choose.', suits: ['d', 'b', 'd', 'b'] },
  { caption: 'Not this: one colour split across two suits.', suits: ['d', 'b', 'c', 'b'], focus: 'g', wrong: true },
];

const STEP_MS = 2800;

export function CardColorsDemo() {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [i, setI] = useState(reduce ? 3 : 0);
  const [playing, setPlaying] = useState(!reduce);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setI(x => (x + 1) % FRAMES.length), STEP_MS);
    return () => clearTimeout(t);
  }, [i, playing]);

  const f = FRAMES[i];
  return (
    <figure className="rounded-2xl p-4 flex flex-col gap-3 m-0" style={{ background: '#1A2137' }} aria-label="How the card's colours become suits">
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 self-center">
        {GROUPS.map((g, gi) => {
          const suit = f.suits[gi];
          const lit = !f.focus || f.focus === g.color;
          const bad = f.wrong && g.color === 'g';
          return (
            <div key={gi} className="flex flex-col items-start gap-1" style={{ opacity: lit ? 1 : 0.35, transition: 'opacity .4s' }}>
              <span style={{
                fontFamily: "'Jost', sans-serif", fontWeight: 700, fontSize: '1.05rem', letterSpacing: '0.08em',
                color: g.color === 'g' ? '#7FB394' : '#E8857E',
              }}>
                {String(g.n).repeat(g.count)}
              </span>
              <div className="flex gap-0.5 rounded-lg p-0.5" style={{
                minHeight: 47, minWidth: g.count * 33 + 4,
                boxShadow: bad ? '0 0 0 2px #E8857E' : `inset 0 0 0 1px ${SUIT_COLORS[g.color]}`,
                background: 'rgba(245,237,223,0.05)', transition: 'box-shadow .3s',
              }}>
                {suit && Array.from({ length: g.count }, (_, k) => (
                  <div key={`${suit}${k}`} style={{ animation: `ccd-in .35s ease-out ${k * 60}ms both` }}>
                    <TileComponent tile={tileFromCode(`${g.n}${suit}`, `ccd_${gi}_${k}`)} size="sm" />
                  </div>
                ))}
              </div>
              <span style={{ fontSize: '0.75rem', color: '#D5A896', minHeight: '1.1em' }}>{suit ? SUIT_NAME[suit] : ''}</span>
            </div>
          );
        })}
      </div>
      <figcaption aria-live="polite" style={{ fontFamily: "'Besley', serif", color: f.wrong ? '#E8857E' : '#F5EDDF', fontSize: '0.95rem', textAlign: 'center', minHeight: '2.8em' }}>
        {f.caption}
      </figcaption>
      <div className="flex items-center justify-center gap-3">
        <div className="flex gap-1.5" aria-hidden>
          {FRAMES.map((_, k) => (
            <span key={k} style={{ width: 6, height: 6, borderRadius: 3, background: k === i ? '#D4A074' : 'rgba(245,237,223,0.25)' }} />
          ))}
        </div>
        <button onClick={() => setPlaying(p => !p)} className="h-11 px-4 rounded-lg uppercase"
          style={{ background: 'rgba(245,237,223,0.1)', color: '#D5A896', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.14em' }}>
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>
      <style>{'@keyframes ccd-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[style*="ccd-in"]{animation:none!important}}'}</style>
    </figure>
  );
}
