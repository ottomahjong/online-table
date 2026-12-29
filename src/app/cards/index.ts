// The card the game plays with: the original OTTO card (cards/otto.ts). Any card
// with the same shape can be swapped in here. The card is validated when this
// module loads, so a typo fails at startup.
import { OTTO_CARD } from './otto';
import { expandCard } from './expand';
import type { CardDefinition, CardPattern } from './types';

export const ACTIVE_CARD: CardDefinition = OTTO_CARD;
export const ACTIVE_PATTERNS: CardPattern[] = expandCard(ACTIVE_CARD);

/** Largest identical group on the card (5 = quints). Sextets are callable only if the card has them. */
export const CARD_MAX_GROUP_SIZE: number = ACTIVE_PATTERNS.reduce((max, p) => {
  for (const tok of p.tokens) {
    if (tok.c === 'o' || tok.t.length < 3) continue;
    if (tok.t.split('').every(ch => ch === tok.t[0])) max = Math.max(max, tok.t.length);
  }
  return max;
}, 3);

/** True when a line has a group of five alike (a quint). */
export const hasQuint = (p: CardPattern) => p.tokens.some(t => t.c !== 'o' && t.t.length >= 5 && t.t.split('').every(ch => ch === t.t[0]));

export type { CardDefinition, CardPattern, CardHand, CardSection } from './types';
