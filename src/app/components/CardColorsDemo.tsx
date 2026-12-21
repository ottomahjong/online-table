import React, { useEffect, useState } from 'react';
import { TileComponent } from './Tile';
import { SUIT_COLORS } from './NMJLCard';
import { OTTO, QUIET } from '../otto';
import { tileFromCode } from '../learn/lessons';

// Matches the card's own colours (forest and walnut on tints).
const TINT = { g: 'rgba(22,50,36,0.10)', r: 'rgba(213,168,150,0.35)' } as const;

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
  { caption: 'A line on the card. Two colours mean two suits.', suits: [null, null, null, null] },
  { caption: 'Green: pick any suit. Here, Bams.', suits: ['b', null, 'b', null], focus: 'g' },
  { caption: 'Brown: a different suit. Here, Craks.', suits: ['b', 'c', 'b', 'c'], focus: 'r' },
  { caption: 'Mahjong. Every green group is Bams, every brown group Craks.', suits: ['b', 'c', 'b', 'c'] },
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
    <figure className="rounded-2xl p-4 flex flex-col gap-3 m-0" style={{ background: OTTO.ivory }} aria-label="How the card's colours become suits">
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 self-center">
        {GROUPS.map((g, gi) => {
          const suit = f.suits[gi];
          const lit = !f.focus || f.focus === g.color;
          const bad = f.wrong && g.color === 'g';
          return (
            <div key={gi} className="flex flex-col items-start gap-1" style={{ opacity: lit ? 1 : 0.35, transition: 'opacity .4s' }}>
              <span style={{
                fontFamily: OTTO.sans, fontWeight: 500, fontSize: '1.05rem', letterSpacing: '0.08em',
                color: SUIT_COLORS[g.color], background: TINT[g.color], borderRadius: 6, padding: '0 6px',
              }}>
                {String(g.n).repeat(g.count)}
              </span>
              <div className="flex gap-0.5 rounded-lg p-0.5" style={{
                minHeight: 47, minWidth: g.count * 33 + 4,
                boxShadow: bad ? `0 0 0 2px ${OTTO.bronze}` : 'none',
                background: TINT[g.color], transition: 'box-shadow .3s',
              }}>
                {suit && Array.from({ length: g.count }, (_, k) => (
                  <div key={`${suit}${k}`} style={{ animation: `ccd-in .35s ease-out ${k * 60}ms both` }}>
                    <TileComponent tile={tileFromCode(`${g.n}${suit}`, `ccd_${gi}_${k}`)} size="sm" />
                  </div>
                ))}
              </div>
              <span style={{ fontFamily: OTTO.serif, fontSize: '0.8rem', color: OTTO.walnut, minHeight: '1.1em' }}>{suit ? SUIT_NAME[suit] : ''}</span>
            </div>
          );
        })}
      </div>
      <figcaption aria-live="polite" style={{ fontFamily: OTTO.serif, color: f.wrong ? OTTO.bronze : OTTO.navy, fontSize: '0.95rem', textAlign: 'center', minHeight: '2.8em' }}>
        {f.caption}
      </figcaption>
      <div className="flex items-center justify-center gap-3">
        <div className="flex gap-1.5" aria-hidden>
          {FRAMES.map((_, k) => (
            <span key={k} style={{ width: 6, height: 6, borderRadius: 3, background: k === i ? OTTO.dealer : 'rgba(26,33,55,0.2)' }} />
          ))}
        </div>
        <button onClick={() => setPlaying(p => !p)} className="h-11 px-4 rounded-[8px]"
          style={{ ...QUIET, fontSize: '0.875rem' }}>
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>
      <style>{'@keyframes ccd-in{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[style*="ccd-in"]{animation:none!important}}'}</style>
    </figure>
  );
}
