// The engine's rule tests were written against the NMJL 2025 lines they spell out.
// They load this module in place of ./index (vi.mock), so they keep testing the
// engine itself while the game plays the OTTO card.
import { NMJL_2025 } from './nmjl2025';
import { expandCard } from './expand';
import type { CardDefinition, CardPattern } from './types';

export const ACTIVE_CARD: CardDefinition = NMJL_2025;
export const ACTIVE_PATTERNS: CardPattern[] = expandCard(ACTIVE_CARD);
export const CARD_MAX_GROUP_SIZE: number = ACTIVE_PATTERNS.reduce((max, p) => {
  for (const tok of p.tokens) {
    if (tok.c === 'o' || tok.t.length < 3) continue;
    if (tok.t.split('').every(ch => ch === tok.t[0])) max = Math.max(max, tok.t.length);
  }
  return max;
}, 3);
export const hasQuint = (p: CardPattern) => p.tokens.some(t => t.c !== 'o' && t.t.length >= 5 && t.t.split('').every(ch => ch === t.t[0]));
export type { CardDefinition, CardPattern, CardHand, CardSection } from './types';
