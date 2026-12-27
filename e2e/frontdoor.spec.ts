import { test, expect } from '@playwright/test';
import { Table } from './support/table';

// The front door: a stranger can meet a tile, then pick learn or play, each in one tap.
test.describe('front door', () => {
  test('tap a tile to meet it; New here opens the first lesson; back comes home', async ({ page }) => {
    const t = new Table(page);
    await t.open();
    await expect(page.getByRole('heading', { name: /American\s*Mahjong/ })).toBeVisible();
    await page.getByRole('button', { name: '7 Crak' }).click();
    await expect(page.getByText('Craks carry a star and a number', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: /New here/ }).click();
    await expect(page.getByRole('heading', { name: 'Meet the tiles' })).toBeVisible();
    await page.getByRole('button', { name: 'Home', exact: true }).click();
    await expect(page.getByRole('button', { name: /I know the card/ })).toBeVisible();
    expect(t.errors).toEqual([]);
  });

  test('I know the card deals a game in one tap', async ({ page }) => {
    const t = new Table(page);
    await t.open(0.02);
    await page.getByRole('button', { name: /Deal me in/ }).click();
    await t.waitForState();
    expect((await t.state()).game.phase).toBe('charleston');
    expect(t.errors).toEqual([]);
  });

  test('nothing spills sideways on a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await new Table(page).open();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
