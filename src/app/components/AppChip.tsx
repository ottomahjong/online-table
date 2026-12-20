import React from 'react';
import { BookOpen, HelpCircle, Lightbulb, Pause, ArrowRight } from 'lucide-react';
import type { ChipName } from '../learn/lessons';

// Small look-alikes of the game's own buttons, so a lesson can show exactly
// what to look for on screen. Each sits on the background it has in the game
// (navy table or cream rack) so it is recognised in place.

const NAVY = '#1A2137';
const IVORY = '#F5EDDF';
// The game's own button faces (see GameBoard): dealer tile for the one action
// to take, navy for the big calls, quiet tints for tools. No strokes.
const DEALER = 'linear-gradient(180deg, #D4A074, #C08A5C)';
const TINT_ON_NAVY = 'rgba(245,237,223,0.1)';
const TINT_ON_CREAM = 'rgba(26,33,55,0.06)';

type ChipSpec = { label: React.ReactNode; bg: string; fg: string; on: 'navy' | 'cream'; name: string };

const CHIPS: Record<ChipName, ChipSpec> = {
  'card': { label: <><BookOpen size={11} /> Card</>, bg: TINT_ON_NAVY, fg: IVORY, on: 'navy', name: 'Card button' },
  'help': { label: <HelpCircle size={14} />, bg: 'transparent', fg: '#D5A896', on: 'navy', name: 'Help button' },
  'pause': { label: <Pause size={11} />, bg: TINT_ON_NAVY, fg: '#D5A896', on: 'navy', name: 'Pause button' },
  'next-turn': { label: <>Next Turn <ArrowRight size={11} /></>, bg: DEALER, fg: NAVY, on: 'navy', name: 'Next Turn button' },
  'pass-tiles': { label: 'Pass Tiles', bg: DEALER, fg: NAVY, on: 'navy', name: 'Pass Tiles button' },
  'start-charleston': { label: 'Start Charleston', bg: DEALER, fg: NAVY, on: 'navy', name: 'Start Charleston button' },
  'continue': { label: 'Continue', bg: DEALER, fg: NAVY, on: 'navy', name: 'Continue button' },
  'end-play': { label: 'End & Play', bg: TINT_ON_NAVY, fg: IVORY, on: 'navy', name: 'End and Play button' },
  'call-pung': { label: 'Pung', bg: DEALER, fg: NAVY, on: 'navy', name: 'Call as Pung button' },
  'ignore': { label: 'Ignore', bg: TINT_ON_NAVY, fg: IVORY, on: 'navy', name: 'Ignore button' },
  'rank': { label: 'Rank', bg: TINT_ON_CREAM, fg: NAVY, on: 'cream', name: 'Sort by rank button' },
  'suit': { label: 'Suit', bg: TINT_ON_CREAM, fg: NAVY, on: 'cream', name: 'Sort by suit button' },
  'analyze': { label: <Lightbulb size={12} />, bg: TINT_ON_CREAM, fg: NAVY, on: 'cream', name: 'Analyze (lightbulb) button' },
  'joker-exchange': { label: 'Joker Exchange', bg: NAVY, fg: IVORY, on: 'cream', name: 'Joker Exchange button' },
  'mahjong': { label: 'Mahjong!', bg: NAVY, fg: IVORY, on: 'cream', name: 'Mahjong button' },
  'plan-add': { label: '+ Plan', bg: NAVY, fg: IVORY, on: 'cream', name: 'Add to plan button' },
  'plan-remove': { label: '×', bg: TINT_ON_CREAM, fg: NAVY, on: 'cream', name: 'Remove plan button' },
};

export function AppChip({ name }: { name: ChipName }) {
  const c = CHIPS[name];
  return (
    <span
      role="img"
      aria-label={c.name}
      className="inline-flex items-center rounded-lg p-1"
      style={{ background: c.on === 'navy' ? NAVY : '#FFFAF0' }}
    >
      <span
        className="inline-flex items-center gap-1 h-6 px-2 uppercase whitespace-nowrap rounded-md"
        style={{ background: c.bg, color: c.fg, fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.1em' }}
      >
        {c.label}
      </span>
    </span>
  );
}
