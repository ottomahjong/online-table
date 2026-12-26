import { describe, it, expect } from 'vitest';
import { makeDeal, verdictOf } from './learn/findLine';

describe('Find your line', () => {
  it('deals 13 tiles and three lines from different sections, one of them closest', () => {
    for (const seed of [1, 2, 3, 42, 99, 20261226]) {
      const d = makeDeal(seed);
      expect(d.tiles).toHaveLength(13);
      expect(d.choices.map(c => c.letter)).toEqual(['A', 'B', 'C']);
      expect(new Set(d.choices.map(c => c.cand.section)).size).toBe(3);
      const best = d.choices.find(c => c.letter === d.best)!;
      for (const c of d.choices) {
        expect(c.cand.missing).toBeGreaterThanOrEqual(best.cand.missing);
        // A line keeps only tiles that were dealt.
        for (const id of c.keeps) expect(d.tiles.some(t => t.id === id)).toBe(true);
      }
      expect(verdictOf(d, d.best)).toBe('best');
    }
  });

  it('gives everyone the same daily hand for the same day', () => {
    const a = makeDeal(20261226), b = makeDeal(20261226);
    expect(a.tiles.map(t => t.id)).toEqual(b.tiles.map(t => t.id));
    expect(a.best).toBe(b.best);
  });
});
