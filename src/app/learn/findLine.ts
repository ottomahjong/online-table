import type { GameConfig, Tile } from '../types';
import { createGame, generateTileSet } from '../gameLogic';
import { analyze, type CandidateHand } from '../analyzer';
import { tileKey } from '../handMatcher';

// Find your line: the skill beginners say they lack, turning a fresh deal into
// a hand on the card. The player gets 13 tiles and three lines, picks one, and
// only then sees how close each line was. The app never picks for them.

const CONFIG: GameConfig = { playerCount: 4, jokerCount: 8, flowerCount: 8, blankCount: 0, totalTiles: 152, botSkillLevel: 2, tipsEnabled: false };

/** Small seeded random, so everyone gets the same daily hand on the same day. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function todaySeed(d = new Date()): number {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface LineChoice {
  /** Letter shown on screen: A, B or C. */
  letter: 'A' | 'B' | 'C';
  cand: CandidateHand;
  /** Ids of the dealt tiles this line would keep. */
  keeps: string[];
}

export interface Deal {
  seed: number;
  tiles: Tile[];
  choices: LineChoice[];
  /** Letter of the line that is closest to done. */
  best: 'A' | 'B' | 'C';
}

/** Which dealt tiles a line keeps: its natural tiles first, then Jokers it can use. */
function keepsOf(c: CandidateHand, tiles: Tile[]): string[] {
  const want = new Map(c.plan.progress.naturalUse);
  let jokers = c.plan.progress.jokersUsed;
  const out: string[] = [];
  for (const t of tiles) {
    const k = tileKey(t);
    if (k === 'joker') { if (jokers > 0) { jokers--; out.push(t.id); } continue; }
    const n = want.get(k) ?? 0;
    if (n > 0) { want.set(k, n - 1); out.push(t.id); }
  }
  return out;
}

export function makeDeal(seed: number): Deal {
  const r = rng(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const set = generateTileSet(CONFIG);
    for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
    const tiles = set.slice(0, 13);
    const game = createGame(CONFIG);
    game.players[0].hand = tiles;
    game.phase = 'charleston';
    const cands = analyze(game, 0, { topN: 12, forcePhase: 'charleston' }).topCandidates;
    if (cands.length < 3) continue;
    const best = cands[0];
    // Two real alternatives: from other sections, and clearly further away, so
    // the choice teaches something rather than splitting hairs.
    const others = cands.slice(1).filter(c => c.section !== best.section && c.missing >= best.missing + 2);
    const seen = new Set<string>([best.section]);
    const picks: CandidateHand[] = [];
    for (const c of others.sort(() => r() - 0.5)) {
      if (seen.has(c.section)) continue;
      seen.add(c.section); picks.push(c);
      if (picks.length === 2) break;
    }
    if (picks.length < 2) continue;
    const three = [best, ...picks].sort(() => r() - 0.5);
    const letters = ['A', 'B', 'C'] as const;
    const choices = three.map((cand, i) => ({ letter: letters[i], cand, keeps: keepsOf(cand, tiles) }));
    return { seed, tiles, choices, best: choices.find(c => c.cand === best)!.letter };
  }
  throw new Error('No deal found');
}

export type Verdict = 'best' | 'close' | 'far';

export function verdictOf(deal: Deal, picked: 'A' | 'B' | 'C'): Verdict {
  if (picked === deal.best) return 'best';
  const p = deal.choices.find(c => c.letter === picked)!.cand.missing;
  const b = deal.choices.find(c => c.letter === deal.best)!.cand.missing;
  return p - b <= 1 ? 'close' : 'far';
}
