import React, { useState } from 'react';
import { OTTO } from '../otto';
import { OttoBar } from './OttoBar';
import { TileComponent } from './Tile';
import { tileFromCode, type TileCode } from '../learn/lessons';
import type { Tile } from '../types';

// The front door, after Massimo Vignelli: big type on navy, a hand of real tiles
// sitting on the edge where navy meets ivory, and two numbered doors. A stranger
// knows in seconds where to learn and where to play. Tapping a tile names it.

const HAND: TileCode[] = ['3b', '7c', '9d', 'N', 'R', 'F', 'J'];

function aboutTile(t: Tile): { name: string; fact: string } {
  if (t.type === 'suited') {
    const suit = t.suit === 'bam' ? 'Bam' : t.suit === 'crak' ? 'Crak' : 'Dot';
    const how = t.suit === 'bam' ? 'Bams are drawn as bamboo sticks' : t.suit === 'crak' ? 'Craks carry a star and a number' : 'Dots are drawn as circles';
    return { name: `${t.value} ${suit}`, fact: `${how}. Every suit runs 1 to 9, four of each.` };
  }
  if (t.type === 'wind') {
    const d = t.direction[0].toUpperCase() + t.direction.slice(1);
    return { name: `${d} wind`, fact: 'There are four winds: North, East, West and South.' };
  }
  if (t.type === 'dragon') {
    if (t.color === 'soap') return { name: 'Soap', fact: 'The white dragon. It goes with Dots and also stands for zero.' };
    return { name: `${t.color === 'red' ? 'Red' : 'Green'} dragon`, fact: t.color === 'red' ? 'Red goes with Craks.' : 'Green goes with Bams.' };
  }
  if (t.specialType === 'joker') return { name: 'Joker', fact: 'Stands in for a tile in any group of three or more.' };
  return { name: 'Flower', fact: 'Flowers have no number. Some hands on the card use them.' };
}

interface FrontDoorProps {
  onLearn: () => void;
  onPlay: () => void;
  /** Present when an unfinished game is waiting. */
  onResume?: () => void;
  onDaily: () => void;
  onLessons: () => void;
  onSettings: () => void;
  dailyDone: boolean;
}

export function FrontDoor({ onLearn, onPlay, onResume, onDaily, onLessons, onSettings, dailyDone }: FrontDoorProps) {
  const [hand] = useState(() => HAND.map((c, i) => tileFromCode(c, `door${i}`)));
  const [picked, setPicked] = useState<string | null>(null);
  // Seven tiles always fit in one row: full size on laptops, scaled to the screen on phones.
  const [vw] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 390));
  const wide = vw >= 640;
  const phoneScale = Math.min(0.95, (vw - 44 - 6 * 4) / (7 * 44));
  const about = picked ? aboutTile(hand.find(t => t.id === picked)!) : null;

  return (
    <div className="otto-page flex flex-col" style={{ background: OTTO.ivory, color: OTTO.navy }}>
      <OttoBar title="Online Table" />

      <section className="door-top" style={{ background: OTTO.navy, color: OTTO.ivory }}>
        <div className="door-wrap">
          <h1 className="door-title">American<br />Mahjong</h1>
          <p className="door-read" aria-live="polite">
            {about ? (
              <><span style={{ fontFamily: OTTO.sans, fontSize: 20, color: OTTO.paper }}>{about.name}.</span> <span style={{ color: OTTO.tint }}>{about.fact}</span></>
            ) : (
              <span style={{ color: OTTO.tint }}>Tap a tile to meet it.</span>
            )}
          </p>
        </div>
      </section>

      <div className="door-wrap door-edge" role="group" aria-label="Tap a tile to meet it">
        {hand.map(t => (
          <button key={t.id} onClick={() => setPicked(t.id)} aria-pressed={picked === t.id} aria-label={aboutTile(t).name}
            className="door-tile" style={{ transform: picked === t.id ? 'translateY(-10px)' : 'none' }}>
            <TileComponent tile={t} size={wide ? 'lg' : 'md'} scale={wide ? 1.15 : phoneScale} liftless />
          </button>
        ))}
      </div>

      <main className="door-wrap flex-1 flex flex-col">
        <nav aria-label="Choose a way in" className="door-doors">
          <Door n="01" title="New here" note="Learn in about 8 minutes" onClick={onLearn} />
          {onResume
            ? <Door n="02" title="I know the card" note="Pick up your game where you left it" onClick={onResume} />
            : <Door n="02" title="I know the card" note="Deal me in" onClick={onPlay} />}
        </nav>

        <div className="door-links">
          <button onClick={onDaily}>{dailyDone ? 'Daily hand: done today' : 'Daily hand'}</button>
          {onResume && <button onClick={onPlay}>New game</button>}
          <button onClick={onLessons}>All lessons</button>
          <button onClick={onSettings}>Table settings</button>
        </div>

        <p className="door-origin">Mahjong began in China in the 1800s. American Mahjong grew from it in the 1920s.</p>
      </main>
    </div>
  );
}

function Door({ n, title, note, onClick }: { n: string; title: string; note: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="door-row">
      <span className="door-n" aria-hidden="true">{n}</span>
      <span className="flex flex-col flex-1 min-w-0">
        <span className="door-row-title">{title}</span>
        <span className="door-row-note">{note}</span>
      </span>
      <span aria-hidden="true" className="door-row-note">›</span>
    </button>
  );
}
