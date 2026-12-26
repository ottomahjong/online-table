import { test, expect } from '@playwright/test';
import { Table } from './support/table';

// First table: learn by playing. Sort tiles, find your line, draw and throw to a win.
test('first table › a newcomer sorts tiles, finds a line and wins a first hand', async ({ page }) => {
  const t = new Table(page);
  await t.open();
  await page.getByRole('button', { name: /Learn to Play/ }).click();
  await expect(page.getByLabel('0 of 3 chapters done')).toBeVisible();
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  // 1 Your tiles: a wrong family explains by shape and label, then every tile sorts.
  await expect(page.getByText('Mahjong began in China in the 1800s.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meet the tiles' })).toBeVisible();
  await page.getByRole('button', { name: 'Now you sort them' }).click();
  await page.getByRole('button', { name: '3 Bam' }).click();
  await page.getByRole('button', { name: /^Dots/ }).click();
  await expect(page.getByRole('status')).toContainText('sticks');
  const family: Record<string, RegExp> = {
    '3 Bam': /^Bams/, 'North wind': /^Winds/, '5 Crak': /^Craks/, '9 Dot': /^Dots/, 'Red dragon': /^Winds/,
    '7 Bam': /^Bams/, 'Flower': /^Flowers/, '2 Crak': /^Craks/, 'East wind': /^Winds/, '4 Dot': /^Dots/,
    'Joker': /^Flowers/, 'Soap (white dragon)': /^Winds/,
  };
  for (const [tile, bin] of Object.entries(family)) {
    await page.getByRole('button', { name: tile, exact: true }).first().click();
    await page.getByRole('button', { name: bin }).click();
  }
  await page.getByRole('button', { name: 'Next: your line' }).click();
  await expect(page.getByRole('heading', { name: 'How to read a line' })).toBeVisible();
  await page.getByRole('button', { name: 'Find it in your tiles' }).click();

  // 2 Your line: tap every tile the line uses; a wrong tile says why.
  await expect(page.getByText('0 of 8')).toBeVisible();
  await page.getByRole('button', { name: '3 Crak' }).click();
  await expect(page.getByRole('status')).toContainText('even numbers');
  for (const n of ['2 Bam', '4 Bam', '6 Bam', '8 Bam']) {
    for (const b of await page.getByRole('button', { name: n, exact: true }).all()) await b.click();
  }
  await expect(page.getByText('8 of 8')).toBeVisible();
  await page.getByRole('button', { name: 'Next: draw and throw' }).click();
  await expect(page.getByRole('heading', { name: 'How a turn works' })).toBeVisible();
  await page.getByRole('button', { name: 'Your turn' }).click();

  // 3 Draw and throw: keeping a needed tile is enforced; junk goes; the hand completes.
  const junk = ['3 Crak', 'North wind', '9 Dot', '7 Crak', 'Flower', '5 Dot'];
  for (let turn = 0; turn < 7; turn++) {
    await page.getByRole('button', { name: 'Draw a tile' }).click();
    if (turn === 6) break;
    if (turn === 0) {
      await page.getByRole('button', { name: '2 Bam', exact: true }).first().click();
      await expect(page.getByRole('status')).toContainText('Keep that one');
    }
    for (const j of junk) {
      const b = page.getByRole('button', { name: j, exact: true });
      if (await b.count()) { await b.first().click(); break; }
    }
  }
  await expect(page.getByText('14 of 14')).toBeVisible();
  await page.getByRole('button', { name: 'Mahjong!' }).click();
  await expect(page.getByRole('heading', { name: 'Mahjong!' })).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByLabel('3 of 3 chapters done')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play it again' })).toBeVisible();
});
