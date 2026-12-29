import React, { useState } from 'react';
import { OTTO, PRIMARY, QUIET } from '../otto';
import { OttoBar } from './OttoBar';
import { TileComponent } from './Tile';
import { PatternDisplayCompact } from './NMJLCard';
import { tileFromCode, type TileCode } from '../learn/lessons';
import { loadFirstTable, markFirstTableDone } from '../storage';
import type { Tile } from '../types';

// First table: learn by doing, one idea at a time, ending in a real win.
// 1 Your tiles    sort a handful into families (shapes and labels, never color alone)
// 2 Your line     the card is a bingo card: tap the tiles one line uses
// 3 Draw & throw  keep what the line needs, throw the rest, call Mahjong
// Every step is an action; reading is one or two sentences at most.

const H1: React.CSSProperties = { fontFamily: OTTO.sans, fontWeight: 300, fontSize: 40, lineHeight: 1.05, color: OTTO.navy, textWrap: 'balance' as never };
const BODY: React.CSSProperties = { fontFamily: OTTO.serif, fontSize: 17, lineHeight: 1.5, color: OTTO.navy, textWrap: 'pretty' as never };
const SMALL: React.CSSProperties = { fontFamily: OTTO.serif, fontSize: 15, lineHeight: 1.5, color: OTTO.walnut, textWrap: 'pretty' as never };
const LABEL: React.CSSProperties = { fontFamily: OTTO.sans, fontSize: 14, color: OTTO.walnut };
const BTN = 'otto-btn w-full min-h-[52px] px-5 rounded-[8px] flex items-center justify-center transition-[filter] hover:brightness-[0.97]';

export const CHAPTERS = [
  { id: 'tiles', title: 'Your tiles', goal: 'Sort a handful of tiles into their families.' },
  { id: 'line', title: 'Your line', goal: 'Find the tiles one line on the card uses.' },
  { id: 'draw', title: 'Draw and throw', goal: 'Keep what your line needs and win your first hand.' },
] as const;

function nameOf(t: Tile): string {
  if (t.type === 'suited') return `${t.value} ${t.suit === 'bam' ? 'Bam' : t.suit === 'crak' ? 'Crak' : 'Dot'}`;
  if (t.type === 'wind') return `${t.direction[0].toUpperCase()}${t.direction.slice(1)} wind`;
  if (t.type === 'dragon') return t.color === 'soap' ? 'Soap (white dragon)' : `${t.color === 'red' ? 'Red' : 'Green'} dragon`;
  return t.specialType === 'joker' ? 'Joker' : 'Flower';
}

const tiles = (codes: TileCode[], tag: string): Tile[] => codes.map((c, i) => tileFromCode(c, `${tag}${i}`));

// ─── Shell ────────────────────────────────────────────────────────────────

export function FirstTable({ onBack, onFinished, backLabel = 'Lessons' }: { onBack: () => void; onFinished: () => void; backLabel?: string }) {
  const [done, setDone] = useState(() => loadFirstTable().done);
  const first = CHAPTERS.findIndex(c => !done.includes(c.id));
  const [at, setAt] = useState(first < 0 ? 0 : first);
  const [seen, setSeen] = useState(false);
  const ch = CHAPTERS[at];
  const finish = () => {
    setDone(markFirstTableDone(ch.id).done);
    if (at + 1 < CHAPTERS.length) { setAt(at + 1); setSeen(false); window.scrollTo({ top: 0 }); } else onFinished();
  };

  return (
    <div className="min-h-[100svh] min-h-[100dvh] flex flex-col" style={{ background: OTTO.ivory }}>
      <OttoBar onHome={onBack} homeLabel="Otto home" back={{ label: backLabel, onClick: onBack }} />
      <main className="w-full max-w-[480px] mx-auto px-[22px] pt-6 pb-12 flex flex-col gap-6">
        <div className="flex items-center gap-3" aria-label={`Chapter ${at + 1} of ${CHAPTERS.length}`}>
          <div className="flex gap-1 flex-1">
            {CHAPTERS.map((c, i) => (
              <span key={c.id} className="h-1.5 flex-1 rounded-full" style={{ background: i < at || done.includes(c.id) ? OTTO.forest : i === at ? OTTO.tint : OTTO.warm }} />
            ))}
          </div>
          <span style={{ ...LABEL, color: OTTO.navy }}>{at + 1} of {CHAPTERS.length}</span>
        </div>
        {!seen && ch.id === 'tiles' && <SeeTiles onGo={() => { setSeen(true); window.scrollTo({ top: 0 }); }} />}
        {!seen && ch.id === 'line' && <SeeLine onGo={() => { setSeen(true); window.scrollTo({ top: 0 }); }} />}
        {!seen && ch.id === 'draw' && <SeeTurn onGo={() => { setSeen(true); window.scrollTo({ top: 0 }); }} />}
        {seen && ch.id === 'tiles' && <SortTiles key="tiles" onDone={finish} />}
        {seen && ch.id === 'line' && <YourLine key="line" onDone={finish} />}
        {seen && ch.id === 'draw' && <DrawAndThrow key="draw" onDone={finish} />}
      </main>
    </div>
  );
}

function Toast({ tone, children }: { tone: 'good' | 'fix'; children: React.ReactNode }) {
  return (
    <p role="status" className="px-4 py-3 rounded-[8px]" style={{
      ...BODY, fontSize: 15,
      background: tone === 'good' ? 'rgba(22,50,36,0.08)' : 'rgba(213,168,150,0.3)',
    }}>{children}</p>
  );
}

// ─── See it first ────────────────────────────────────────────────────────
// Each chapter opens by showing the idea with real tiles, then hands it over.

function Family({ name, codes, tag, note }: { name: string; codes: TileCode[]; tag: string; note: string }) {
  return (
    <div className="px-4 py-3 rounded-[8px] flex flex-col gap-2" style={{ background: OTTO.paper }}>
      <div className="flex items-baseline justify-between gap-4">
        <span style={{ fontFamily: OTTO.serif, fontSize: 16, color: OTTO.navy }}>{name}</span>
      </div>
      <div className="flex gap-1 flex-wrap">
        {tiles(codes, tag).map(t => <TileComponent key={t.id} tile={t} size="md" scale={0.72} />)}
      </div>
      <span style={SMALL}>{note}</span>
    </div>
  );
}

function SeeTiles({ onGo }: { onGo: () => void }) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 style={H1}>Meet the tiles</h1>
        <p style={SMALL}>Mahjong began in China in the 1800s. American Mahjong grew from it in the 1920s.</p>
        <p style={BODY}>An American set has 152 tiles in a few families. Look for the picture and the word on each tile.</p>
      </div>
      <div className="flex flex-col gap-1">
        <Family name="Bams" codes={['1b', '5b', '9b']} tag="fb" note="Sticks of bamboo, 1 to 9. The tile says BAM." />
        <Family name="Craks" codes={['1c', '5c', '9c']} tag="fc" note="A star with a number, 1 to 9. The tile says CRAK." />
        <Family name="Dots" codes={['1d', '5d', '9d']} tag="fd" note="Circles, 1 to 9. The tile says DOT." />
        <Family name="Winds" codes={['N', 'E', 'W', 'S']} tag="fw" note="The tile says NORTH, EAST, WEST or SOUTH." />
        <Family name="Dragons" codes={['G', 'R', '0']} tag="fg" note="Green goes with Bams, Red with Craks, Soap with Dots. Soap also works as a zero." />
        <Family name="Flowers & Jokers" codes={['F', 'J']} tag="fj" note="No number. Jokers stand in for other tiles; you'll meet them later." />
      </div>
      <p style={BODY}>Each suit tile comes four times: four 1 Bams, four 2 Bams, and so on.</p>
      <button onClick={onGo} className={BTN} style={PRIMARY}>Now you sort them</button>
    </>
  );
}

function SeeLine({ onGo }: { onGo: () => void }) {
  const done = tiles(['2b', '2b', '2b', '3b', '3b', '3b', '5b', '5b', '5b', '5b', '7b', '7b', '7b', '7b'], 'sl');
  const groups = [done.slice(0, 3), done.slice(3, 6), done.slice(6, 10), done.slice(10)];
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 style={H1}>How to read a line</h1>
        <p style={BODY}>The card lists the hands you can win with. Each line is one hand of exactly 14 tiles. You pick one and build it.</p>
      </div>
      <LinePinned />
      <ul className="flex flex-col gap-2" style={{ ...BODY, listStyle: 'disc', paddingLeft: 22 }}>
        <li>Each number is a tile. 222 means three 2s.</li>
        <li>Groups of the same tile sit together: three of a kind, four of a kind.</li>
        <li>The color says which suits. All one color means all one suit.</li>
      </ul>
      <div className="flex flex-col gap-2">
        <span style={LABEL}>This line, finished, in Bams</span>
        <div className="flex flex-wrap gap-x-3 gap-y-2 p-3 rounded-[16px]" style={{ background: OTTO.forest }}>
          {groups.map((g, i) => (
            <span key={i} className="flex gap-0.5">
              {g.map(t => <TileComponent key={t.id} tile={t} size="md" scale={0.62} />)}
            </span>
          ))}
        </div>
      </div>
      <button onClick={onGo} className={BTN} style={PRIMARY}>Find it in your tiles</button>
    </>
  );
}

function SeeTurn({ onGo }: { onGo: () => void }) {
  const [seven, crak] = tiles(['7b', '3c'], 'st');
  const step = (n: number, title: string, t: Tile | null, note: string) => (
    <div className="px-4 py-3 rounded-[8px] flex items-center gap-4" style={{ background: OTTO.paper }}>
      <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: OTTO.navy, color: OTTO.paper, fontFamily: OTTO.sans, fontSize: 15 }}>{n}</span>
      <span className="flex flex-col flex-1 min-w-0">
        <span style={{ fontFamily: OTTO.serif, fontSize: 16, color: OTTO.navy }}>{title}</span>
        <span style={SMALL}>{note}</span>
      </span>
      {t && <TileComponent tile={t} size="md" scale={0.72} />}
    </div>
  );
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 style={H1}>How a turn works</h1>
        <p style={BODY}>You hold 13 tiles. On your turn you draw one, then throw one, so you're back to 13.</p>
      </div>
      <div className="flex flex-col gap-1">
        {step(1, 'Draw a tile', seven, 'Take the next tile from the wall.')}
        {step(2, 'Does your line use it?', null, 'A 7 Bam fits 222 333 5555 7777. Keep it.')}
        {step(3, 'Throw one it doesn\'t use', crak, 'A 3 Crak never fits this line. Throw it.')}
      </div>
      <p style={BODY}>Repeat until all 14 tiles match your line. Then you call Mahjong and win.</p>
      <button onClick={onGo} className={BTN} style={PRIMARY}>Your turn</button>
    </>
  );
}

// ─── 1 Your tiles ─────────────────────────────────────────────────────────

type Bin = 'bam' | 'crak' | 'dot' | 'honor' | 'extra';
const BINS: { id: Bin; label: string; cue: string }[] = [
  { id: 'bam', label: 'Bams', cue: 'Bams are drawn as sticks, and the tile says BAM.' },
  { id: 'crak', label: 'Craks', cue: 'Craks have a star, and the tile says CRAK.' },
  { id: 'dot', label: 'Dots', cue: 'Dots are circles, and the tile says DOT.' },
  { id: 'honor', label: 'Winds & dragons', cue: 'Winds say NORTH, EAST, WEST or SOUTH. Dragons say DRAGON or SOAP.' },
  { id: 'extra', label: 'Flowers & Jokers', cue: 'Flowers and Jokers are the picture tiles with no number.' },
];
function binOf(t: Tile): Bin {
  if (t.type === 'suited') return t.suit;
  if (t.type === 'wind' || t.type === 'dragon') return 'honor';
  return 'extra';
}

function SortTiles({ onDone }: { onDone: () => void }) {
  const [tray] = useState(() => tiles(['3b', 'N', '5c', '9d', 'R', '7b', 'F', '2c', 'E', '4d', 'J', '0'], 's'));
  const [placed, setPlaced] = useState<Record<string, Bin>>({});
  const [picked, setPicked] = useState<string | null>(tray[0].id);
  const [note, setNote] = useState<{ tone: 'good' | 'fix'; text: string } | null>(null);
  const left = tray.filter(t => !placed[t.id]);
  const all = left.length === 0;

  const drop = (bin: Bin) => {
    const t = tray.find(x => x.id === picked);
    if (!t) return;
    const right = binOf(t);
    if (right !== bin) { setNote({ tone: 'fix', text: `Not quite. ${BINS.find(b => b.id === right)!.cue}` }); return; }
    const next = { ...placed, [t.id]: bin };
    setPlaced(next);
    setNote(null);
    setPicked(tray.find(x => !next[x.id])?.id ?? null);
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 style={H1}>Your tiles</h1>
        <p style={BODY}>{all ? 'That is every family in the set.' : 'Tap a tile, then the family it belongs to.'}</p>
      </div>

      {!all && (
        <div className="flex flex-wrap gap-1.5 justify-center p-3 rounded-[16px]" style={{ background: OTTO.forest, minHeight: 96 }} aria-label="Tiles to sort">
          {left.map(t => (
            <button key={t.id} onClick={() => setPicked(t.id)} aria-pressed={picked === t.id} aria-label={nameOf(t)}
              className="rounded-[6px] transition-transform" style={{ transform: picked === t.id ? 'translateY(-8px)' : 'none' }}>
              <TileComponent tile={t} size="md" scale={0.82} />
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1">
        {BINS.map(b => {
          const inBin = tray.filter(t => placed[t.id] === b.id);
          return (
            <button key={b.id} onClick={() => drop(b.id)} disabled={all}
              className="w-full min-h-[64px] px-4 py-2 rounded-[8px] flex items-center justify-between gap-4 text-left transition-colors hover:bg-[#1a2137]/[0.03]"
              style={{ background: OTTO.paper }}>
              <span style={{ fontFamily: OTTO.serif, fontSize: 16, color: OTTO.navy, whiteSpace: 'nowrap' }}>{b.label}</span>
              <span className="flex gap-1 justify-end flex-wrap">
                {inBin.map(t => <TileComponent key={t.id} tile={t} size="sm" scale={0.8} />)}
              </span>
            </button>
          );
        })}
      </div>

      {note && <Toast tone={note.tone}>{note.text}</Toast>}

      {all && (
        <>
          <ul className="flex flex-col gap-2" style={{ ...BODY, listStyle: 'disc', paddingLeft: 22 }}>
            <li>Three suits, numbered 1 to 9, four of each.</li>
            <li>Each dragon belongs to a suit: Green with Bams, Red with Craks, Soap with Dots.</li>
            <li>Jokers stand in for a tile in any group of three or more. You'll meet them in a real game.</li>
          </ul>
          <button onClick={onDone} className={BTN} style={PRIMARY}>Next: your line</button>
        </>
      )}
    </>
  );
}

// ─── 2 Your line ──────────────────────────────────────────────────────────

const LINE = '222:g 333:g 5555:g 7777:g';
const LINE_TEXT = '222 333 5555 7777';
const START_RACK: TileCode[] = ['2b', '3c', '5b', 'N', '7b', '2b', '9d', '3b', '5b', '7c', '5b', 'F', '3b'];
const fits = (t: Tile) => t.type === 'suited' && t.suit === 'bam' && [2, 3, 5, 7].includes(t.value);

function LinePinned() {
  return (
    <div className="px-4 py-3 rounded-[8px] flex flex-col gap-1" style={{ background: OTTO.paper }}>
      <span style={LABEL}>Your line</span>
      <PatternDisplayCompact pattern={LINE_TEXT} colorPattern={LINE} />
    </div>
  );
}

function YourLine({ onDone }: { onDone: () => void }) {
  const [rack] = useState(() => tiles(START_RACK, 'l'));
  const [found, setFound] = useState<Set<string>>(new Set());
  const [note, setNote] = useState<{ tone: 'good' | 'fix'; text: string } | null>(null);
  const need = rack.filter(fits).length;
  const all = found.size === need;

  const tap = (t: Tile) => {
    if (found.has(t.id) || all) return;
    if (!fits(t)) { setNote({ tone: 'fix', text: 'This line uses only 2, 3, 5 and 7 Bams. That tile isn\'t one of them.' }); return; }
    const next = new Set(found); next.add(t.id); setFound(next); setNote(null);
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 style={H1}>Your line</h1>
        <p style={BODY}>The card is like a bingo card. You pick one line and collect its 14 tiles. Same color means same suit.</p>
      </div>
      <LinePinned />
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span style={LABEL}>{all ? 'Your line uses these' : 'Tap every tile this line uses'}</span>
          <span style={{ ...LABEL, color: OTTO.navy }}>{found.size} of {need}</span>
        </div>
        <Rack tiles={rack} lit={found} dimOthers={all} onTap={tap} />
      </div>
      {note && <Toast tone={note.tone}>{note.text}</Toast>}
      {all && (
        <>
          <Toast tone="good">You hold {need} of the 14. Every hand starts like this: one line, and the tiles you still need.</Toast>
          <button onClick={onDone} className={BTN} style={PRIMARY}>Next: draw and throw</button>
        </>
      )}
    </>
  );
}

function Rack({ tiles: ts, lit, dimOthers, onTap, drawn }: { tiles: Tile[]; lit: Set<string>; dimOthers?: boolean; onTap?: (t: Tile) => void; drawn?: string | null }) {
  return (
    <div className="grid gap-1 p-2 rounded-[16px]" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', background: OTTO.forest }}>
      {ts.map(t => (
        <button key={t.id} onClick={() => onTap?.(t)} aria-label={nameOf(t)} aria-pressed={lit.has(t.id)}
          className="flex justify-center rounded-[6px] transition-all duration-200"
          style={{
            opacity: dimOthers && !lit.has(t.id) ? 0.35 : 1,
            transform: drawn === t.id ? 'translateY(-6px)' : 'none',
            boxShadow: lit.has(t.id) ? `0 0 0 2px ${OTTO.tint}` : 'none',
          }}>
          <TileComponent tile={t} size="md" scale={0.8} />
        </button>
      ))}
    </div>
  );
}

// ─── 3 Draw and throw ─────────────────────────────────────────────────────

// Six draws the line needs and one it doesn't; the last draw completes the hand.
const WALL: TileCode[] = ['7b', '5d', '3b', '7b', '5b', '2b', '7b'];

function DrawAndThrow({ onDone }: { onDone: () => void }) {
  const [rack, setRack] = useState<Tile[]>(() => tiles(START_RACK, 'd').sort((a, b) => Number(fits(b)) - Number(fits(a))));
  const [wall] = useState(() => tiles(WALL, 'w'));
  const [drawnCount, setDrawnCount] = useState(0);
  const [drawn, setDrawn] = useState<string | null>(null);
  const [thrown, setThrown] = useState<Tile[]>([]);
  const [note, setNote] = useState<{ tone: 'good' | 'fix'; text: string } | null>(null);
  const [won, setWon] = useState(false);
  const holding14 = rack.length === 14;
  const complete = rack.length === 14 && rack.every(fits);
  const kept = new Set(rack.filter(fits).map(t => t.id));
  // Kept tiles in card order (2s, 4s, 6s, 8s), anything else after them.
  const order = (t: Tile) => (fits(t) && t.type === 'suited' ? t.value : 20);
  const shown = [...rack].sort((a, b) => order(a) - order(b));

  const draw = () => {
    if (holding14 || drawnCount >= wall.length) return;
    const t = wall[drawnCount];
    setRack([...rack, t]); setDrawn(t.id); setDrawnCount(drawnCount + 1);
    setNote(fits(t) ? { tone: 'good', text: `A ${t.type === 'suited' ? t.value : ''} Bam: your line needs it. Now throw a tile it doesn't need.` } : { tone: 'fix', text: 'Your line can\'t use this one. Throw it, or any other tile that doesn\'t fit.' });
  };
  const toss = (t: Tile) => {
    if (!holding14 || complete) return;
    if (fits(t)) { setNote({ tone: 'fix', text: 'Keep that one. Your line needs every 2, 3, 5 and 7 Bam it can get.' }); return; }
    setRack(rack.filter(x => x.id !== t.id)); setThrown([...thrown, t]); setDrawn(null); setNote(null);
  };

  if (won) {
    return (
      <>
        <div className="flex flex-col gap-2">
          <h1 style={H1}>Mahjong!</h1>
          <p style={BODY}>That's a win: 14 tiles that match one line on the card.</p>
        </div>
        <Rack tiles={shown} lit={kept} />
        <p style={BODY}>A real game adds three players, the Charleston, calling discards and Jokers. You'll learn each one at the table, the same way.</p>
        <button onClick={onDone} className={BTN} style={PRIMARY}>Finish</button>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 style={H1}>Draw and throw</h1>
        <p style={BODY}>{complete ? 'Every tile fits your line.' : holding14 ? 'Throw one tile your line doesn\'t use.' : 'Each turn: draw one tile, then throw one. Keep what your line needs.'}</p>
      </div>
      <LinePinned />
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span style={LABEL}>Your rack</span>
          <span style={{ ...LABEL, color: OTTO.navy }}>{kept.size} of 14</span>
        </div>
        <Rack tiles={shown} lit={kept} onTap={toss} drawn={drawn} />
      </div>
      {thrown.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span style={LABEL}>Thrown</span>
          {thrown.map(t => <TileComponent key={t.id} tile={t} size="sm" scale={0.7} />)}
        </div>
      )}
      {note && <Toast tone={note.tone}>{note.text}</Toast>}
      {complete ? (
        <button onClick={() => setWon(true)} className={BTN} style={PRIMARY}>Mahjong!</button>
      ) : (
        <button onClick={draw} disabled={holding14} className={BTN} style={holding14 ? { ...QUIET, opacity: 0.5 } : PRIMARY}>
          {holding14 ? 'Throw a tile first' : 'Draw a tile'}
        </button>
      )}
    </>
  );
}
