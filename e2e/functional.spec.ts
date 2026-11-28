import { test, expect } from '@playwright/test';
import { Table } from './support/table';

// Functional: whole games, start to finish, with the rules engine checked after every action:
// no tile duplicated or lost, the right hand size, and no soft locks.
test.describe('functional', () => {
  test.setTimeout(300_000);
  for (const [players, label] of [['4 Players', '4 players'], ['3 Players', '3 players'], ['Solo', 'solo']] as const) {
    test(`full game, ${label}, both Charlestons`, async ({ page }) => {
      const t = new Table(page);
      await t.start({ players });
      const end = await t.playToEnd({ secondCharleston: true });
      expect(end.game.phase).toBe('gameOver');
      await expect(page.getByRole('button', { name: 'Play Again' })).toBeVisible();
      expect(t.errors).toEqual([]);
    });
  }

  test('full game, Siamese 2-player', async ({ page }) => {
    const t = new Table(page);
    await t.start({ players: '2 Players' });
    const end = await t.playToEnd({ skipCharleston: true });
    expect(end.game.phase).toBe('gameOver');
    expect(t.errors).toEqual([]);
  });

  test('full game with 8 blanks', async ({ page }) => {
    const t = new Table(page);
    await t.start({ blanks: '8' });
    const end = await t.playToEnd();
    expect(end.game.phase).toBe('gameOver');
    expect(t.errors).toEqual([]);
  });

  test('solo: skipping the Charleston starts with a draw, so the hand can reach 14', async ({ page }) => {
    const t = new Table(page);
    await t.start({ players: 'Solo', timeScale: 1 });
    await t.button(/Skip & Start Playing/).click();
    await expect.poll(async () => (await t.state()).game.turnPhase, { timeout: 5000 }).toBe('discarding');
    const s = await t.state();
    expect(s.game.players[0].hand).toHaveLength(14);
  });

  test('solo: after your discard the next draw comes quickly (no one can call it)', async ({ page }) => {
    const t = new Table(page);
    await t.start({ players: 'Solo', timeScale: 1 });
    await t.button(/Skip & Start Playing/).click();
    // Discard, then time how long until the next turn begins.
    await expect.poll(async () => (await t.state()).game.turnPhase, { timeout: 5_000 }).toBe('discarding');
    await t.act({ claimMahjong: false });
    const t0 = Date.now();
    await expect.poll(async () => (await t.state()).game.turnPhase, { timeout: 30_000 }).toBe('discarding');
    expect(Date.now() - t0).toBeLessThan(3000);
  });

  test('Play Again starts a fresh game', async ({ page }) => {
    const t = new Table(page);
    await t.start({ skill: 'Master' });
    await t.playToEnd({ skipCharleston: true });
    await page.getByRole('button', { name: 'Play Again' }).click();
    await expect.poll(async () => (await t.state()).game.phase).not.toBe('gameOver');
    const s = await t.state();
    expect(s.game.discardPool).toHaveLength(0);
    t.checkTileConservation(s);
  });

  test('a refused Mahjong explains what is missing', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    await t.button(/Skip & Start Playing/).click();
    await page.getByRole('button', { name: 'Mahjong!', exact: true }).last().click();
    await expect.poll(async () => (await t.state()).game.message).toMatch(/Not Mahjong/);
  });

  test('sorting keeps every tile', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    const ids = (await t.state()).game.players[0].hand.map(x => x.id).sort();
    await page.getByRole('button', { name: 'Sort by suit' }).click();
    await page.getByRole('button', { name: 'Sort by rank' }).click();
    expect((await t.state()).game.players[0].hand.map(x => x.id).sort()).toEqual(ids);
  });
});
