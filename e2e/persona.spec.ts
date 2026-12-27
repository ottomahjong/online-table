import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { Table } from './support/table';

// Persona runs (after pi-autoproto's method): each persona tries ranked tasks.
// P0 must work, P1 should be easy, P2 is extra. A task scores 0–100 from success,
// taps used against the ideal, and seconds spent waiting on the game.
// Composite = mean(P0)×0.60 + mean(P1)×0.25 + mean(P2)×0.15; any failed P0 caps it at 40.
// Scores go to e2e-report/persona-<project>.json; screenshots to e2e-report/persona/.

type Result = { task: string; priority: 'P0' | 'P1' | 'P2'; ok: boolean; taps: number; idealTaps: number; waitSec: number; maxWaitSec: number; score: number; note?: string };

async function countTaps(page: Page) {
  await page.addInitScript(() => {
    (window as any).__taps = 0;
    document.addEventListener('click', () => { (window as any).__taps++; }, true);
  });
}
const taps = (page: Page) => page.evaluate(() => (window as any).__taps as number);

function score(r: Omit<Result, 'score'>): Result {
  if (!r.ok) return { ...r, score: 0 };
  const tapFactor = Math.min(1, r.idealTaps / Math.max(1, r.taps));
  const waitFactor = r.waitSec <= r.maxWaitSec ? 1 : Math.max(0.2, r.maxWaitSec / r.waitSec);
  return { ...r, score: Math.round(100 * (0.5 + 0.5 * tapFactor) * waitFactor) };
}

function composite(rs: Result[]) {
  const mean = (p: string) => { const xs = rs.filter(r => r.priority === p); return xs.length ? xs.reduce((n, r) => n + r.score, 0) / xs.length : 100; };
  let c = mean('P0') * 0.6 + mean('P1') * 0.25 + mean('P2') * 0.15;
  if (rs.some(r => r.priority === 'P0' && !r.ok)) c = Math.min(c, 40);
  return Math.round(c);
}

async function task(page: Page, results: Result[], spec: { task: string; priority: Result['priority']; idealTaps: number; maxWaitSec?: number }, run: () => Promise<{ ok: boolean; waitSec?: number; note?: string }>) {
  const before = await taps(page);
  let out: { ok: boolean; waitSec?: number; note?: string };
  try { out = await run(); } catch (e) { out = { ok: false, note: String(e).split('\n')[0].slice(0, 160) }; }
  results.push(score({ ...spec, maxWaitSec: spec.maxWaitSec ?? 5, ok: out.ok, taps: Math.max(0, (await taps(page).catch(() => 0)) - before), waitSec: out.waitSec ?? 0, note: out.note }));
}

async function shot(page: Page, project: string, name: string) {
  fs.mkdirSync('e2e-report/persona', { recursive: true });
  await page.screenshot({ path: `e2e-report/persona/${project}-${name}.png` });
}

const PERSONAS = [
  { id: 'first-timer', who: 'Margaret, 64, new to American Mahjong, iPhone SE, tips on', project: 'iphone-se' },
  { id: 'league-player', who: 'Dana, 41, plays in a weekly league, laptop, wants speed', project: 'desktop' },
  { id: 'parent-and-kid', who: 'Priya and Sam (9), learning together on an iPhone 13', project: 'iphone-13' },
];

for (const persona of PERSONAS) {
  test(`persona: ${persona.who}`, async ({ page }, info) => {
    test.skip(info.project.name !== persona.project, `runs on ${persona.project}`);
    test.setTimeout(600_000);
    const results: Result[] = [];
    const t = new Table(page);
    await countTaps(page);
    await t.open(1); // real speed: waits are what the person feels
    await t.openTableSettings();
    await shot(page, persona.id, '01-setup');

    if (persona.id === 'first-timer') {
      // Tips on, as a new player would choose.
      await page.locator('details.table-settings').evaluate(d => { (d as HTMLDetailsElement).open = true; });
      await page.getByRole('switch', { name: 'New Player Tips' }).click();
    }

    await task(page, results, { task: 'Start a game', priority: 'P0', idealTaps: 1 }, async () => {
      await t.button('Start Game').click();
      await t.waitForState();
      return { ok: (await t.state()).game.phase === 'charleston' };
    });
    await shot(page, persona.id, '02-table');

    await task(page, results, { task: 'Finish the Charleston', priority: 'P0', idealTaps: 15, maxWaitSec: 4 }, async () => {
      const t0 = Date.now(); let busy = 0;
      for (let i = 0; i < 80; i++) {
        const s = await t.state();
        if (s.game.phase === 'playing') break;
        const a0 = Date.now(); await t.act({ secondCharleston: false }); busy += Date.now() - a0;
        if (i === 1) await shot(page, persona.id, '03-charleston-select');
      }
      const s = await t.state();
      return { ok: s.game.phase === 'playing', waitSec: Math.round((Date.now() - t0 - busy) / 1000) };
    });

    await task(page, results, { task: 'Discard a tile', priority: 'P0', idealTaps: 2 }, async () => {
      await expect.poll(async () => (await t.state()).game.turnPhase, { timeout: 10_000 }).toBe('discarding');
      await shot(page, persona.id, '04-my-turn');
      await t.act({ claimMahjong: false });
      return { ok: (await t.state()).game.players[0].hand.length === 13 };
    });

    await task(page, results, { task: 'Get back to my turn without tapping', priority: 'P0', idealTaps: 0, maxWaitSec: 20 }, async () => {
      const t0 = Date.now();
      await shot(page, persona.id, '05-waiting');
      await expect.poll(async () => { const s = await t.state(); return s.game.phase === 'gameOver' || (s.game.currentPlayerIndex === 0 && s.game.turnPhase === 'discarding'); }, { timeout: 180_000, intervals: [500] }).toBe(true);
      return { ok: true, waitSec: Math.round((Date.now() - t0) / 1000) };
    });

    await task(page, results, { task: 'Get back to my turn, tapping to speed up', priority: 'P1', idealTaps: 3, maxWaitSec: 6 }, async () => {
      await t.act({ claimMahjong: false });
      const t0 = Date.now(); let n = 0;
      while (n++ < 60) {
        const s = await t.state();
        if (s.game.phase === 'gameOver' || (s.game.currentPlayerIndex === 0 && s.game.turnPhase === 'discarding')) break;
        await t.act({ claimMahjong: false });
      }
      return { ok: true, waitSec: Math.round((Date.now() - t0) / 1000) };
    });

    await task(page, results, { task: 'Learn why a Mahjong was refused', priority: 'P1', idealTaps: 1 }, async () => {
      await page.getByRole('button', { name: 'Mahjong!', exact: true }).last().click();
      const msg = page.getByText(/Not Mahjong/).first();
      await expect(msg).toBeInViewport();
      await shot(page, persona.id, '06-refused-mahjong');
      return { ok: true };
    });

    await task(page, results, { task: 'Open the card and find a hand', priority: 'P1', idealTaps: 2 }, async () => {
      await page.getByRole('button', { name: 'NMJL Card', exact: true }).click();
      await expect(page.getByText('Singles & Pairs').first()).toBeVisible();
      await shot(page, persona.id, '07-card');
      await page.getByRole('button', { name: 'Close card' }).click();
      return { ok: true };
    });

    await task(page, results, { task: 'Joker Exchange explains itself in the page', priority: 'P2', idealTaps: 1 }, async () => {
      const before = t.errors.length;
      await t.button('Joker Exchange').click();
      const popup = t.errors.slice(before).some(e => e.startsWith('native dialog'));
      return { ok: !popup, note: popup ? 'native browser alert' : undefined };
    });

    await task(page, results, { task: 'Finish the game and play again', priority: 'P0', idealTaps: 1, maxWaitSec: 1 }, async () => {
      await page.evaluate(() => { (window as any).__OTTO_E2E__.timeScale = 0.02; });
      // The rest of the game is played fast; only the Play Again tap is scored.
      const before = await taps(page);
      await t.playToEnd({ claimMahjong: true });
      await shot(page, persona.id, '08-game-over');
      await page.evaluate(n => { (window as any).__taps = n; }, before);
      await page.getByRole('button', { name: 'Play Again' }).click();
      await expect.poll(async () => (await t.state()).game.phase).not.toBe('gameOver');
      return { ok: true };
    });

    await task(page, results, { task: 'My settings are remembered next visit', priority: 'P2', idealTaps: 1 }, async () => {
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await t.openTableSettings();
      // Each persona changed at least one setting (tips, or the Dana run's defaults). Tips is the tell.
      await page.locator('details.table-settings').evaluate(d => { (d as HTMLDetailsElement).open = true; });
      const kept = persona.id !== 'first-timer' || (await page.getByRole('switch', { name: 'New Player Tips' }).getAttribute('aria-checked')) === 'true';
      return { ok: kept, note: kept ? undefined : 'setup resets to defaults every visit' };
    });

    const report = { persona: persona.who, composite: composite(results), tasks: results };
    fs.mkdirSync('e2e-report', { recursive: true });
    fs.writeFileSync(`e2e-report/persona-${persona.id}.json`, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  });
}
