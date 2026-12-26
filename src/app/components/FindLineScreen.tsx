import React, { useMemo, useState } from 'react';
import { OTTO, PRIMARY, QUIET } from '../otto';
import { OttoBar } from './OttoBar';
import { TileComponent } from './Tile';
import { PatternDisplayCompact } from './NMJLCard';
import { ALL_PATTERNS, tileKey } from '../handMatcher';
import { makeDeal, todayKey, todaySeed, verdictOf, type Deal, type LineChoice } from '../learn/findLine';
import { loadFindLine, recordFindLine } from '../storage';
import type { Tile } from '../types';

// Find your line: 13 dealt tiles and three lines from the card. Pick the line
// you are closest to, then see how close each one was and which tiles it keeps.
// Feedback comes after the choice, never before: the player does the reading.

const H1: React.CSSProperties = { fontFamily: OTTO.sans, fontWeight: 300, fontSize: 40, lineHeight: 1.05, color: OTTO.navy };
const H2: React.CSSProperties = { fontFamily: OTTO.sans, fontWeight: 300, fontSize: 26, lineHeight: 1.2, color: OTTO.navy, textWrap: 'balance' as never };
const BODY: React.CSSProperties = { fontFamily: OTTO.serif, fontSize: 17, lineHeight: 1.5, color: OTTO.navy, textWrap: 'pretty' as never };
const SMALL: React.CSSProperties = { fontFamily: OTTO.serif, fontSize: 15, lineHeight: 1.5, color: OTTO.walnut, textWrap: 'pretty' as never };
const LABEL: React.CSSProperties = { fontFamily: OTTO.sans, fontSize: 14, color: OTTO.walnut };
const BTN = 'otto-btn w-full min-h-[52px] px-5 rounded-[8px] flex items-center justify-center transition-[filter] hover:brightness-[0.97]';
const LINK: React.CSSProperties = { fontFamily: OTTO.sans, fontSize: 15, color: OTTO.navy, textDecoration: 'underline', textDecorationColor: OTTO.bronze, textUnderlineOffset: 6 };

const SUIT_ORDER: Record<string, number> = { bam: 0, crak: 1, dot: 2 };
function sortKey(t: Tile): string {
  switch (t.type) {
    case 'suited': return `0${SUIT_ORDER[t.suit]}${t.value}`;
    case 'wind': return `1${'nesw'.indexOf(t.direction[0])}`;
    case 'dragon': return `2${t.color}`;
    case 'special': return t.specialType === 'flower' ? '3' : '4';
  }
}

/** The line as printed on the card, in the card's colors (no real suits given away). */
function printedLine(c: LineChoice): string {
  const pat = ALL_PATTERNS.find(p => p.handId === c.cand.handId);
  return pat ? pat.tokens.map(t => `${t.t}:${t.c}`).join(' ') : c.cand.colorPattern;
}

export function FindLineScreen({ mode, onBack, backLabel }: { mode: 'daily' | 'practice'; onBack: () => void; backLabel: string }) {
  const today = todayKey();
  const [progress, setProgress] = useState(loadFindLine);
  const already = mode === 'daily' ? progress.daily[today] : undefined;
  const [seed, setSeed] = useState(() => (mode === 'daily' ? todaySeed() : Math.floor(Math.random() * 1e9)));
  const deal: Deal = useMemo(() => makeDeal(seed), [seed]);
  const [chosen, setChosen] = useState<'A' | 'B' | 'C' | null>(() => (already?.picked as 'A' | 'B' | 'C') ?? null);
  const [locked, setLocked] = useState<boolean>(!!already);
  const [viewing, setViewing] = useState<'A' | 'B' | 'C'>(deal.best);
  const [sorted, setSorted] = useState(false);
  // The how-to fades: open for the first three deals, folded after that.
  const [howOpen] = useState(progress.played < 3);

  const tiles = sorted ? [...deal.tiles].sort((a, b) => sortKey(a).localeCompare(sortKey(b))) : deal.tiles;
  const view = deal.choices.find(c => c.letter === viewing)!;
  const best = deal.choices.find(c => c.letter === deal.best)!;
  const verdict = chosen ? verdictOf(deal, chosen) : null;
  const keeps = new Set(locked ? view.keeps : []);

  const lock = () => {
    if (!chosen) return;
    setLocked(true);
    setViewing(deal.best);
    setProgress(recordFindLine(verdictOf(deal, chosen), chosen, mode === 'daily' ? today : undefined));
  };
  const next = () => {
    const s = Math.floor(Math.random() * 1e9);
    setSeed(s); setChosen(null); setLocked(false); setSorted(false);
    setViewing(makeDeal(s).best);
    window.scrollTo({ top: 0 });
  };

  const gap = (c: LineChoice) => c.cand.missing - best.cand.missing;
  const headline = !locked ? null
    : verdict === 'best' ? `Good read. Line ${deal.best} is the closest.`
    : verdict === 'close' ? `Close. Line ${deal.best} is 1 tile closer.`
    : `Line ${deal.best} was ${gap(deal.choices.find(c => c.letter === chosen)!)} tiles closer.`;

  return (
    <div className="min-h-[100svh] min-h-[100dvh] flex flex-col" style={{ background: OTTO.ivory }}>
      <OttoBar onHome={onBack} homeLabel="Otto home" back={{ label: backLabel, onClick: onBack }} />
      <main className="w-full max-w-[480px] mx-auto px-[22px] pt-8 pb-12 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          {mode === 'daily' && <p style={LABEL}>Daily hand · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</p>}
          <h1 style={H1}>Find your line</h1>
          <p style={BODY}>{locked ? 'Tap a line to see which of your tiles it keeps.' : 'These are your 13 tiles. Which line are you closest to?'}</p>
        </div>

        {!locked && (
          <details className="how-fold" open={howOpen} style={{ background: OTTO.paper, borderRadius: 8 }}>
            <summary className="min-h-[52px] px-4 flex items-center justify-between gap-6 cursor-pointer" style={{ fontFamily: OTTO.serif, fontSize: 16, color: OTTO.navy }}>
              <span>How to read a deal</span>
              <span style={{ fontFamily: OTTO.serif, fontSize: 14, color: OTTO.walnut }}>3 steps ›</span>
            </summary>
            <ol className="px-4 pb-4 flex flex-col gap-2" style={{ ...SMALL, color: OTTO.navy, listStyle: 'decimal', paddingLeft: 36 }}>
              <li>Count each suit, and spot your pairs and Jokers.</li>
              <li>Look for a line that uses your biggest groups.</li>
              <li>Pairs can't use Jokers, so a line that already has your pairs is closer than it looks.</li>
            </ol>
          </details>
        )}

        {/* The deal */}
        <section className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span style={LABEL}>Your tiles</span>
            <button onClick={() => setSorted(s => !s)} className="min-h-[44px]" style={LINK}>{sorted ? 'As dealt' : 'Sort by suit'}</button>
          </div>
          <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }} aria-label="Your 13 tiles">
            {tiles.map(t => (
              <div key={t.id} className="flex justify-center transition-opacity duration-300" style={{ opacity: locked && !keeps.has(t.id) ? 0.3 : 1 }}>
                <TileComponent tile={t} size="md" scale={0.8} />
              </div>
            ))}
          </div>
          {locked && (
            <p style={SMALL}>
              Line {view.letter} keeps the {view.keeps.length} bright tiles. The faded ones you would pass in the Charleston or throw.
            </p>
          )}
        </section>

        {/* Three lines */}
        <section className="flex flex-col gap-2" role="radiogroup" aria-label="Three lines from the card">
          <span style={LABEL}>{locked ? 'How close each line was' : 'Pick one'}</span>
          {deal.choices.map(c => {
            const isChosen = chosen === c.letter;
            const isBest = c.letter === deal.best;
            const isViewing = locked && viewing === c.letter;
            return (
              <button
                key={c.letter}
                role="radio"
                aria-checked={isChosen}
                onClick={() => (locked ? setViewing(c.letter) : setChosen(c.letter))}
                className="w-full text-left px-4 py-3 rounded-[8px] flex items-center gap-3 transition-colors"
                style={{
                  background: isChosen && !locked ? 'rgba(213,168,150,0.35)' : OTTO.paper,
                  boxShadow: isViewing ? `inset 0 0 0 2px ${OTTO.navy}` : 'none',
                  minHeight: 72,
                }}
              >
                <span className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center" style={{
                  background: isChosen ? OTTO.navy : 'rgba(26,33,55,0.08)', color: isChosen ? OTTO.paper : OTTO.navy, fontFamily: OTTO.sans, fontSize: 16,
                }}>{c.letter}</span>
                <span className="flex flex-col gap-1 min-w-0 flex-1">
                  <span className="overflow-x-auto"><PatternDisplayCompact pattern={c.cand.cardLine} colorPattern={printedLine(c)} /></span>
                  <span style={{ fontFamily: OTTO.sans, fontSize: 13, color: OTTO.walnut }}>
                    {c.cand.sectionName} · {c.cand.points} pts{c.cand.concealed ? ' · concealed' : ''}
                  </span>
                </span>
                {locked && (
                  <span className="shrink-0 flex flex-col items-end gap-0.5 pl-2">
                    <span style={{ fontFamily: OTTO.sans, fontSize: 15, color: OTTO.navy, whiteSpace: 'nowrap' }}>{c.cand.missing} to go</span>
                    <span style={{ fontFamily: OTTO.sans, fontSize: 13, color: isBest ? OTTO.forest : OTTO.walnut, whiteSpace: 'nowrap' }}>
                      {isBest ? 'Closest' : isChosen ? 'Your pick' : `+${gap(c)}`}
                    </span>
                  </span>
                )}
              </button>
            );
          })}
        </section>

        {!locked ? (
          <button onClick={lock} disabled={!chosen} className={BTN} style={chosen ? PRIMARY : { ...QUIET, opacity: 0.5 }}>
            {chosen ? `Lock in line ${chosen}` : 'Pick a line'}
          </button>
        ) : (
          <section className="flex flex-col gap-4" role="status">
            <h2 style={H2}>{headline}</h2>
            <p style={BODY}>{whyBest(best, deal.tiles)}</p>
            {mode === 'practice' ? (
              <button onClick={next} className={BTN} style={PRIMARY}>Next deal</button>
            ) : (
              <>
                <p style={SMALL}>A new daily hand comes tomorrow.</p>
                <button onClick={onBack} className={BTN} style={PRIMARY}>Done</button>
              </>
            )}
            <p style={{ ...LABEL, textAlign: 'center' }}>
              {progress.played} played · {progress.best} closest {progress.best === 1 ? 'pick' : 'picks'}
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

/** One plain reason the closest line wins, from the tiles themselves. */
function whyBest(best: LineChoice, tiles: Tile[]): string {
  const kept = tiles.filter(t => best.keeps.includes(t.id));
  const counts = new Map<string, number>();
  for (const t of kept) counts.set(tileKey(t), (counts.get(tileKey(t)) ?? 0) + 1);
  const pairs = [...counts.entries()].filter(([k, n]) => n >= 2 && k !== 'joker').length;
  const jokers = counts.get('joker') ?? 0;
  const extras: string[] = [];
  if (pairs > 0) extras.push(`${pairs} set${pairs === 1 ? '' : 's'} of matching tiles`);
  if (jokers > 0) extras.push(`${jokers} Joker${jokers === 1 ? '' : 's'}`);
  const uses = `Line ${best.letter} already uses ${best.keeps.length} of your tiles${extras.length ? `, including ${extras.join(' and ')}` : ''}.`;
  return `${uses} It needs ${best.cand.missing} more to finish.`;
}
