import React from 'react';
import { BookOpen, HelpCircle, Lightbulb, Pause, ArrowRight } from 'lucide-react';
import type { ChipName } from '../learn/lessons';

// Small look-alikes of the game's own buttons, so a lesson can show exactly
// what to look for on screen. Each sits on the background it has in the game
// (navy table or cream rack) so it is recognised in place.

const NAVY = '#1a2137';
const GOLD = 'linear-gradient(180deg, #d4a074, #c08a5c)';
const QUIET_D = 'rgba(245,237,223,0.10)';
const QUIET_L = 'rgba(26,33,55,0.08)';

type ChipSpec = { label: React.ReactNode; bg: string; fg: string; on: 'navy' | 'cream'; name: string };

// Gold = the game's main action at that moment. Quiet tiles = everything else.
const CHIPS: Record<ChipName, ChipSpec> = {
  'card': { label: <><BookOpen size={14} /> Card</>, bg: QUIET_D, fg: '#f5eddf', on: 'navy', name: 'Card button' },
  'help': { label: <HelpCircle size={16} />, bg: 'transparent', fg: '#d4a074', on: 'navy', name: 'Help button' },
  'pause': { label: <Pause size={14} />, bg: QUIET_D, fg: '#f5eddf', on: 'navy', name: 'Pause button' },
  'next-turn': { label: <>Next Turn <ArrowRight size={14} /></>, bg: GOLD, fg: NAVY, on: 'navy', name: 'Next Turn button' },
  'pass-tiles': { label: 'Pass Tiles', bg: GOLD, fg: NAVY, on: 'navy', name: 'Pass Tiles button' },
  'start-charleston': { label: 'Start Charleston', bg: GOLD, fg: NAVY, on: 'navy', name: 'Start Charleston button' },
  'continue': { label: 'Continue', bg: GOLD, fg: NAVY, on: 'navy', name: 'Continue button' },
  'end-play': { label: 'End & Play', bg: QUIET_D, fg: '#f5eddf', on: 'navy', name: 'End and Play button' },
  'call-pung': { label: 'Pung', bg: GOLD, fg: NAVY, on: 'navy', name: 'Call as Pung button' },
  'ignore': { label: 'Ignore', bg: QUIET_D, fg: '#f5eddf', on: 'navy', name: 'Ignore button' },
  'rank': { label: 'Rank', bg: QUIET_L, fg: NAVY, on: 'cream', name: 'Sort by rank button' },
  'suit': { label: 'Suit', bg: QUIET_L, fg: NAVY, on: 'cream', name: 'Sort by suit button' },
  'analyze': { label: <Lightbulb size={14} />, bg: QUIET_L, fg: NAVY, on: 'cream', name: 'Analyze (lightbulb) button' },
  'joker-exchange': { label: 'Joker Exchange', bg: QUIET_L, fg: NAVY, on: 'cream', name: 'Joker Exchange button' },
  'mahjong': { label: 'Mahjong!', bg: QUIET_L, fg: NAVY, on: 'cream', name: 'Mahjong button' },
  'plan-add': { label: '+ Plan', bg: QUIET_L, fg: NAVY, on: 'cream', name: 'Add to plan button' },
  'plan-remove': { label: '×', bg: 'rgba(105,65,49,0.12)', fg: '#694131', on: 'cream', name: 'Remove plan button' },
};

export function AppChip({ name }: { name: ChipName }) {
  const c = CHIPS[name];
  return (
    <span
      role="img"
      aria-label={c.name}
      className={`inline-flex items-center rounded-[8px] ${c.on === 'navy' ? 'p-1' : ''}`}
      style={{ background: c.on === 'navy' ? NAVY : 'transparent' }}
    >
      <span
        className="inline-flex items-center gap-1 h-8 px-2.5 whitespace-nowrap rounded-[6px]"
        style={{ background: c.bg, color: c.fg, fontFamily: 'Jost, Futura, Arial, sans-serif', fontSize: '0.875rem', fontWeight: 500 }}
      >
        {c.label}
      </span>
    </span>
  );
}
