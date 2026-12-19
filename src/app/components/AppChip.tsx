import React from 'react';
import { BookOpen, HelpCircle, Lightbulb, Pause, ArrowRight } from 'lucide-react';
import type { ChipName } from '../learn/lessons';

// Small look-alikes of the game's own buttons, so a lesson can show exactly
// what to look for on screen. Each sits on the background it has in the game
// (navy table or cream rack) so it is recognised in place.

const NAVY = '#1B2A4A';
const COPPER = '#B5704F';

type ChipSpec = { label: React.ReactNode; bg: string; fg: string; border?: string; round?: boolean; on: 'navy' | 'cream'; name: string };

const CHIPS: Record<ChipName, ChipSpec> = {
  'card': { label: <><BookOpen size={11} /> Card</>, bg: COPPER, fg: '#FFFDF7', on: 'navy', name: 'Card button' },
  'help': { label: <HelpCircle size={14} />, bg: 'transparent', fg: '#D4A574', on: 'navy', name: 'Help button' },
  'pause': { label: <Pause size={11} />, bg: 'transparent', fg: '#D4A574', border: '1px solid rgba(212,165,116,0.4)', on: 'navy', name: 'Pause button' },
  'next-turn': { label: <>Next Turn <ArrowRight size={11} /></>, bg: COPPER, fg: '#FFFDF7', round: true, on: 'navy', name: 'Next Turn button' },
  'pass-tiles': { label: 'Pass Tiles', bg: COPPER, fg: '#FFFDF7', on: 'navy', name: 'Pass Tiles button' },
  'start-charleston': { label: 'Start Charleston', bg: COPPER, fg: '#FFFDF7', on: 'navy', name: 'Start Charleston button' },
  'continue': { label: 'Continue', bg: COPPER, fg: '#FFFDF7', on: 'navy', name: 'Continue button' },
  'end-play': { label: 'End & Play', bg: 'transparent', fg: '#FFFDF7', border: '1px solid rgba(255,253,247,0.3)', on: 'navy', name: 'End and Play button' },
  'call-pung': { label: 'Pung', bg: COPPER, fg: '#FFFDF7', on: 'navy', name: 'Call as Pung button' },
  'ignore': { label: 'Ignore', bg: 'rgba(255,253,247,0.12)', fg: '#FFFDF7', border: '1px solid rgba(255,253,247,0.2)', on: 'navy', name: 'Ignore button' },
  'rank': { label: 'Rank', bg: '#FFFDF7', fg: NAVY, border: '1px solid rgba(27,42,74,0.15)', on: 'cream', name: 'Sort by rank button' },
  'suit': { label: 'Suit', bg: '#FFFDF7', fg: NAVY, border: '1px solid rgba(27,42,74,0.15)', on: 'cream', name: 'Sort by suit button' },
  'analyze': { label: <Lightbulb size={12} />, bg: COPPER, fg: '#FFFDF7', on: 'cream', name: 'Analyze (lightbulb) button' },
  'joker-exchange': { label: 'Joker Exchange', bg: '#2D6A4F', fg: '#FFFDF7', on: 'cream', name: 'Joker Exchange button' },
  'mahjong': { label: 'Mahjong!', bg: '#C4453E', fg: '#FFFDF7', on: 'cream', name: 'Mahjong button' },
  'plan-add': { label: '+ Plan', bg: NAVY, fg: '#FFFDF7', on: 'cream', name: 'Add to plan button' },
  'plan-remove': { label: '×', bg: 'rgba(196,69,62,0.12)', fg: '#C4453E', round: true, on: 'cream', name: 'Remove plan button' },
};

export function AppChip({ name }: { name: ChipName }) {
  const c = CHIPS[name];
  return (
    <span
      role="img"
      aria-label={c.name}
      className="inline-flex items-center rounded-md p-1"
      style={{ background: c.on === 'navy' ? NAVY : '#F5F0E6' }}
    >
      <span
        className={`inline-flex items-center gap-1 h-6 px-2 uppercase whitespace-nowrap ${c.round ? 'rounded-full' : 'rounded'}`}
        style={{ background: c.bg, color: c.fg, border: c.border ?? 'none', fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.1em' }}
      >
        {c.label}
      </span>
    </span>
  );
}
