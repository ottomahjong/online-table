import { test, expect } from '@playwright/test';
import { Table } from './support/table';

// Guardrail: what impatient or unsure people actually do. Double taps, taps at the
// wrong moment, rotating the phone, leaving and coming back.

async function toMyFirstDiscard(t: Table) {
  await t.button(/Skip & Start Playing/).click();
  await expect.poll(async () => {
    const s = await t.state();
    return s.game.phase === 'playing' && s.game.currentPlayerIndex === 0 && s.game.turnPhase === 'discarding';
  }).toBe(true);
}

test.describe('guardrail', () => {
  test('a fast triple tap on a tile discards exactly one tile', async ({ page }) => {
    const t = new Table(page);
    await t.start({ timeScale: 1 });
    await toMyFirstDiscard(t);
    const s = await t.state();
    const tile = s.game.players[0].hand[3];
    await t.rackTile(tile.id).click({ clickCount: 1 });
    await t.rackTile(tile.id).dblclick().catch(() => {});
    const after = await t.state();
    expect(after.game.players[0].hand).toHaveLength(13);
    t.checkTileConservation(after);
  });

  test('tapping tiles during a bot turn changes nothing', async ({ page }) => {
    const t = new Table(page);
    await t.start({ timeScale: 1 });
    await toMyFirstDiscard(t);
    await t.act({ claimMahjong: false }); // discard; bots now have the table
    const before = await t.state();
    const ids = before.game.players[0].hand.map(x => x.id);
    for (const id of ids.slice(0, 4)) await t.rackTile(id).click();
    const after = await t.state();
    expect(after.game.players[0].hand.map(x => x.id)).toEqual(ids);
    expect(after.game.selectedTileIndex).toBeNull();
  });

  test('a double tap on Pass Tiles passes once', async ({ page }) => {
    const t = new Table(page);
    await t.start({ timeScale: 1 });
    await t.button('Start Charleston').click();
    const hand = (await t.state()).game.players[0].hand.filter(x => x.specialType !== 'joker').slice(0, 3);
    for (const x of hand) await t.rackTile(x.id).click();
    await t.button('Pass Tiles').dblclick();
    const s = await t.state();
    expect(s.charlestonStep).toBe(1);
    t.checkTileConservation(s);
  });

  test('pausing freezes the table and resuming continues it', async ({ page }) => {
    const t = new Table(page);
    await t.start({ timeScale: 0.2 });
    await toMyFirstDiscard(t);
    await t.act({ claimMahjong: false });
    await page.getByRole('button', { name: 'Pause game' }).click();
    const frozen = await t.state();
    await page.waitForTimeout(2500);
    const still = await t.state();
    expect(still.game.discardPool.length).toBe(frozen.game.discardPool.length);
    expect(still.game.currentPlayerIndex).toBe(frozen.game.currentPlayerIndex);
    await page.getByRole('button', { name: 'Resume game' }).click();
    await expect.poll(async () => (await t.state()).game.currentPlayerIndex, { timeout: 15_000 }).not.toBe(frozen.game.currentPlayerIndex);
  });

  test('rotating the phone keeps the whole rack on screen with no sideways scroll', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones only');
    const t = new Table(page);
    await t.start();
    const vp = page.viewportSize()!;
    for (const size of [{ width: vp.height, height: vp.width }, vp]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(300);
      const ids = (await t.state()).game.players[0].hand.map(x => x.id);
      for (const id of ids) await expect(t.rackTile(id)).toBeInViewport({ ratio: 0.9 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });

  test('a game survives a page reload', async ({ page }) => {
    // Phones reload background tabs to save memory; a reload should not throw the game away.
    const t = new Table(page);
    await t.start();
    await toMyFirstDiscard(t);
    await page.reload();
    await expect(page.getByRole('button', { name: /I know the card/ })).toBeHidden({ timeout: 3000 });
    await t.waitForState();
    const s = await t.state();
    expect(s.game.phase).toBe('playing');
    t.checkTileConservation(s);
  });

  test('a game left for a while waits on setup as Resume Game', async ({ page }) => {
    // A fresh visit opens on the front door; only a quick background reload jumps back in.
    const t = new Table(page);
    await t.start();
    await toMyFirstDiscard(t);
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('otto.savedGame.v1')!);
      s.savedAt = Date.now() - 60 * 60 * 1000;
      localStorage.setItem('otto.savedGame.v1', JSON.stringify(s));
      // Stop the running game from saving again before the reload.
      window.addEventListener('beforeunload', () => localStorage.setItem('otto.savedGame.v1', JSON.stringify(s)));
    });
    await page.reload();
    await expect(page.getByRole('button', { name: /Pick up your game/ })).toBeVisible();
    await page.getByRole('button', { name: /Pick up your game/ }).click();
    await t.waitForState();
    expect((await t.state()).game.phase).toBe('playing');
  });

  test('a broken saved game is dropped, and the app opens on setup', async ({ page }) => {
    // Simulates a save from an older version that no longer fits the game.
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('otto.savedGame.v1', JSON.stringify({
        config: { playerCount: 4, jokerCount: 8, flowerCount: 8, blankCount: 0, totalTiles: 152, botSkillLevel: 3, tipsEnabled: false },
        game: { phase: 'playing', players: [{ hand: [], exposures: [] }], wall: [], discardPool: [], currentPlayerIndex: 7 },
        charlestonSubPhase: 'done', charlestonStep: 0, planHands: [], savedAt: Date.now(),
      }));
    });
    await page.goto('./');
    await expect(page.getByRole('button', { name: /Deal me in/ })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('otto.savedGame.v1'))).toBeNull();
  });

  test('setup choices are remembered for next time', async ({ page }) => {
    const t = new Table(page);
    await t.start({ players: '3 Players', skill: 'Master' });
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await t.openTableSettings();
    await expect(page.getByRole('button', { name: '3 Players', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Master', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });

  test('Joker Exchange with nothing to exchange explains in the page, not a browser pop-up', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    await toMyFirstDiscard(t);
    await t.button('Joker Exchange').click();
    expect(t.errors.filter(e => e.startsWith('native dialog'))).toEqual([]);
  });

  test('one stray tap on New Game does not end the game', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    await toMyFirstDiscard(t);
    const before = (await t.state()).game.players[0].hand.map(x => x.id);
    await page.getByRole('button', { name: 'New Game' }).click();
    expect((await t.state()).game.players[0].hand.map(x => x.id)).toEqual(before);
    await page.getByRole('button', { name: 'Confirm new game' }).click();
    await expect.poll(async () => (await t.state()).game.phase).toBe('charleston');
  });

  test('the header fits: no buttons overlap', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    const boxes = await page.evaluate(() => [...document.querySelectorAll('div.fixed > div:first-child button, div.fixed > div:first-child span[title="Your seat"]')]
      .filter(e => (e as HTMLElement).offsetParent !== null)
      .map(e => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('aria-label') || e.textContent || '').trim(), l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
    const overlaps = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) overlaps.push(`${a.n} × ${b.n}`);
    }
    expect(overlaps).toEqual([]);
  });

  test('game buttons are big enough to tap', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones only');
    const t = new Table(page);
    await t.start();
    await toMyFirstDiscard(t);
    const small = await page.evaluate(() => [...document.querySelectorAll('button')]
      .filter(b => b.offsetParent !== null)
      .map(b => { const r = b.getBoundingClientRect(); return { name: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter(b => b.w < 24 || b.h < 24));
    // WCAG 2.2 target size minimum is 24×24 CSS px (44 is the comfortable size).
    expect(small, 'buttons under 24×24 px').toEqual([]);
  });
});
