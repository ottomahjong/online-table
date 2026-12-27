import { test, expect } from '@playwright/test';
import { Table } from './support/table';

// Smoke: the core path works on every screen size, with no errors along the way.
test.describe('smoke', () => {
  test('setup loads with the tile key and a Start button', async ({ page }) => {
    const t = new Table(page);
    await t.open();
    await expect(page.getByRole('button', { name: /New here/ })).toBeVisible();
    await expect(page.getByText('Mahjong began in China in the 1800s.', { exact: false })).toBeVisible();
    await t.openTableSettings();
    await expect(page.getByText('Tile key & how to play', { exact: true })).toBeVisible();
    expect(t.errors).toEqual([]);
  });

  test('start a game, pass the Charleston, discard once', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    let s = await t.state();
    expect(s.game.phase).toBe('charleston');
    expect(s.game.players[0].hand).toHaveLength(14); // East starts with 14
    // Through the first Charleston to East's first discard.
    for (let i = 0; i < 60; i++) {
      s = await t.state();
      if (s.game.phase === 'playing' && s.game.currentPlayerIndex === 0 && s.game.turnPhase === 'discarding') break;
      await t.act({ secondCharleston: false });
    }
    expect(s.game.turnPhase).toBe('discarding');
    const before = s.game.discardPool.length;
    await t.act({ claimMahjong: false });
    await expect.poll(async () => (await t.state()).game.discardPool.length + ((await t.state()).game.lastDiscarded ? 1 : 0)).toBeGreaterThan(before);
    t.checkTileConservation(await t.state());
    expect(t.errors).toEqual([]);
  });

  test('no stray code text renders on the page', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    const text = await page.evaluate(() => document.body.innerText);
    expect(text).not.toMatch(/^\s*\/\//m);
  });

  test('the NMJL card opens and closes', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    await page.getByRole('button', { name: 'NMJL Card', exact: true }).click();
    const tab = page.getByText('Singles & Pairs').first();
    await expect(tab).toBeVisible();
    await page.keyboard.press('Escape'); // Escape closes it
    await expect(tab).toBeHidden();
    await page.getByRole('button', { name: 'NMJL Card', exact: true }).click();
    await expect(tab).toBeVisible();
    await page.getByRole('button', { name: 'Close card' }).click();
    await expect(tab).toBeHidden();
    expect(t.errors).toEqual([]);
  });
});
