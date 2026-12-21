import React from 'react';
import { LESSONS, type ChipName } from '../learn/lessons';
import { AppChip } from './AppChip';

// One page with everything a new player needs mid-game: where the controls
// are, and the three things to remember from each lesson.

const MAP: { area: string; chips: ChipName[]; text: string }[] = [
  { area: 'Top bar', chips: ['card', 'pause', 'help'], text: 'The card of hands, pause, and the tile key.' },
  { area: 'Middle of the table', chips: ['pass-tiles', 'call-pung', 'ignore', 'next-turn'], text: 'Charleston passes, calling discards, moving turns along.' },
  { area: 'Above your rack', chips: ['rank', 'suit', 'analyze', 'joker-exchange', 'mahjong'], text: 'Sort, get a hint, swap for a Joker, declare a win.' },
  { area: 'Under your rack', chips: ['plan-add', 'plan-remove'], text: 'My Plans: up to 3 hands you are aiming for.' },
];

export function CheatSheet({ compact = false }: { compact?: boolean }) {
  const heading = { color: '#694131', fontFamily: 'Jost, Futura, Arial, sans-serif', fontWeight: 400, fontSize: '0.875rem' };
  return (
    <div className="flex flex-col gap-4" style={{ color: '#1a2137', fontFamily: 'Besley, Georgia, serif', fontSize: compact ? '0.9rem' : '1.0625rem', lineHeight: 1.5 }}>
      <section className="flex flex-col gap-2">
        <p style={heading}>Where things are</p>
        {MAP.map(m => (
          <div key={m.area} className="flex flex-col gap-1">
            <p style={{ color: '#1a2137', fontFamily: 'Jost, Futura, Arial, sans-serif' }}>{m.area}</p>
            <div className="flex flex-wrap gap-1">{m.chips.map(c => <AppChip key={c} name={c} />)}</div>
            <p>{m.text}</p>
          </div>
        ))}
      </section>
      <section className="flex flex-col gap-2">
        <p style={heading}>Remember</p>
        {LESSONS.map((l, i) => (
          <div key={l.id}>
            <p style={{ color: '#1a2137', fontFamily: 'Jost, Futura, Arial, sans-serif' }}>{i + 1}. {l.title}</p>
            <ul className="list-disc pl-5">
              {l.remember.map(r => <li key={r}>{r}</li>)}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
