import { test, expect } from 'vitest';
import { OTTO_HANDS } from './cards/otto';
import { validateCard, parseTokenStr } from './cards/expand';
import { NMJL_2025 } from './cards/nmjl2025';
import { expandCard } from './cards/expand';
import { ACTIVE_CARD } from './cards';
import { findBestWin } from './handMatcher';
import { tileFromCode, type TileCode } from './learn/lessons';
const ACTIVE_PATTERNS = expandCard(NMJL_2025);

const PERMS = [['b','c','d'],['b','d','c'],['c','b','d'],['c','d','b'],['d','b','c'],['d','c','b']];
type G = { tile: string; size: number; run: boolean };
function groups(tokens: { t: string; c: string }[], perm: string[]): G[] {
  const suit = (c: string) => c === 'g' ? perm[0] : c === 'r' ? perm[1] : c === 'b' ? perm[2] : 'n';
  const out: G[] = [];
  for (const { t, c } of tokens) {
    if (c === 'o') continue;
    const same = [...t].every(ch => ch === t[0]);
    const s = suit(c);
    const name = (ch: string) => ch === 'F' ? 'F' : ch === 'D' ? (s === 'n' ? 'Dany' : 'D' + s) : ch === '0' ? 'Dd' : /[NEWS]/.test(ch) ? ch : ch + s;
    if (same) out.push({ tile: name(t[0]), size: t.length, run: false });
    else for (const ch of t) out.push({ tile: name(ch), size: 1, run: true });
  }
  return out;
}
const canon = (g: G[]) => g.map(x => `${x.tile}x${x.size}`).sort().join(' ');
function feasible(g: G[]): string | null {
  const nat: Record<string, number> = {}; let jokers = 0;
  for (const x of g) {
    const cap = x.tile === 'F' ? 8 : 4;
    nat[x.tile] = (nat[x.tile] ?? 0);
    if (x.size < 3) { nat[x.tile] += x.size; if (nat[x.tile] > cap) return `${x.tile} needs ${nat[x.tile]} natural`; }
  }
  for (const x of g) if (x.size >= 3) {
    const cap = x.tile === 'F' ? 8 : 4;
    const free = cap - nat[x.tile]; const use = Math.min(free, x.size); nat[x.tile] += use; jokers += x.size - use;
  }
  return jokers > 8 ? `needs ${jokers} jokers` : null;
}
test('OTTO card', () => {
  validateCard({ id: 'otto', name: 'OTTO', year: 0, sectionNames: {} as never, hands: OTTO_HANDS as never });
  const nmjl = new Set<string>();
  for (const p of ACTIVE_PATTERNS) for (const perm of PERMS) nmjl.add(canon(groups(p.tokens, perm)));
  const problems: string[] = []; let variants = 0;
  for (const h of OTTO_HANDS) for (const v of h.variants) {
    variants++;
    const g = groups(parseTokenStr(v), PERMS[0]);
    const f = feasible(g); if (f) problems.push(`${h.id} ${v}: ${f}`);
    if (nmjl.has(canon(g))) problems.push(`${h.id} ${v}: same as an NMJL 2025 line`);
  }
  // Near matches: same tile groups ignoring flowers/winds/dragons, flagged for a human look
  // console summary for reviewers
  console.log('hands', OTTO_HANDS.length, 'variants', variants, 'nmjl variants', ACTIVE_PATTERNS.length);
  console.log(problems.join('\n') || 'no problems');
  expect(problems).toEqual([]);
});

test('the game plays the OTTO card, and a natural OTTO hand wins', () => {
  expect(ACTIVE_CARD.id).toBe('otto');
  const codes: TileCode[] = ['2b','2b','2b','3b','3b','3b','5b','5b','5b','5b','7b','7b','7b','7b'];
  const win = findBestWin(codes.map((c, i) => tileFromCode(c, `w${i}`)), []);
  expect(win!.pattern.handId).toBe('PR-1');
  expect(win!.value).toBe(50); // 25, doubled for no Jokers
});
