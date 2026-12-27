import { test, expect, type Page } from '@playwright/test';
import { LESSONS } from '../src/app/learn/lessons';
import { Table } from './support/table';

// Learn to Play: lessons, progress, recall, review, cheat sheet, and the coached game.

/** Work through one lesson the way a careful learner would: read, then answer correctly. */
async function completeLesson(page: Page, index: number, recallFirst: boolean) {
  const lesson = LESSONS[index];
  const steps = [...(recallFirst ? [null] : []), ...lesson.steps];
  for (const step of steps) {
    if (step === null) {
      // The recall question comes from the previous lesson's review bank; pick whichever option is right.
      const prev = LESSONS[index - 1];
      const prompt = (await page.locator('h2').first().textContent())!.trim();
      const q = prev.review.find(r => r.prompt === prompt)!;
      await page.getByRole('button', { name: q.options[q.answer], exact: true }).click();
    } else if (step.kind === 'quiz') {
      await page.getByRole('button', { name: step.options[step.answer], exact: true }).click();
    } else if (step.kind === 'pick') {
      for (const i of step.correct) await page.getByRole('button', { name: `Tile ${i + 1}`, exact: true }).click();
      if (step.correct.length > 1) await page.getByRole('button', { name: 'Check' }).click();
      await expect(page.getByRole('status')).toContainText('Right.');
    }
    await page.getByRole('button', { name: /^(Next|Finish lesson)$/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Remember' })).toBeVisible();
}

test.describe('learn to play', () => {
  test('a lesson can be completed, is remembered, and the next one opens with a recall question', async ({ page }) => {
    const t = new Table(page);
    await t.open();
    await page.getByRole('button', { name: 'All lessons' }).click();
    await page.getByRole('button', { name: /Meet the tiles/ }).click();
    // You can't skip past a question without answering it.
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('button', { name: 'Answer to continue' })).toBeDisabled();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Back' }).click();
    await completeLesson(page, 0, false);
    for (const r of LESSONS[0].remember) await expect(page.getByText(r)).toBeVisible();

    // Progress survives leaving and coming back.
    await page.getByRole('button', { name: 'Lessons' }).click();
    await expect(page.getByLabel(`1 of ${LESSONS.length} lessons done`)).toBeVisible();
    await page.getByRole('button', { name: 'Home', exact: true }).click();
    await expect(page.getByRole('button', { name: /New here/ })).toBeVisible();

    // Lesson 2 starts by checking lesson 1 stuck.
    await page.getByRole('button', { name: 'All lessons' }).click();
    await page.getByRole('button', { name: /The goal/ }).click();
    await expect(page.getByText('Quick check from lesson 1')).toBeVisible();
    await completeLesson(page, 1, true);
    expect(t.errors).toEqual([]);
  });

  test('a wrong answer explains the right one', async ({ page }) => {
    await new Table(page).open();
    await page.getByRole('button', { name: 'All lessons' }).click();
    await page.getByRole('button', { name: /Meet the tiles/ }).click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Tile 1', exact: true }).click(); // the 5 Bam, not the 5 Crak
    await expect(page.getByRole('status')).toContainText('Not quite.');
    await expect(page.getByRole('status')).toContainText('copper stars');
    await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  test('every lesson can be finished, then Quick review and the cheat sheet work', async ({ page }) => {
    test.setTimeout(120_000);
    await new Table(page).open();
    await page.getByRole('button', { name: 'All lessons' }).click();
    await page.getByRole('button', { name: /Meet the tiles/ }).click();
    for (let i = 0; i < LESSONS.length; i++) {
      await completeLesson(page, i, i > 0);
      if (i + 1 < LESSONS.length) await page.getByRole('button', { name: `Next: ${LESSONS[i + 1].title}` }).click();
    }
    await expect(page.getByRole('button', { name: 'Play a coached game' })).toBeVisible();
    await page.getByRole('button', { name: 'Lessons' }).click();
    await expect(page.getByLabel(`${LESSONS.length} of ${LESSONS.length} lessons done`)).toBeVisible();

    await page.getByRole('button', { name: 'Quick review' }).click();
    for (let i = 0; i < 5; i++) {
      const prompt = (await page.locator('h2').first().textContent())!.trim();
      const q = LESSONS.flatMap(l => l.review).find(r => r.prompt === prompt)!;
      await page.getByRole('button', { name: q.options[q.answer], exact: true }).click();
      await page.getByRole('button', { name: /^(Next|See score)$/ }).click();
    }
    await expect(page.getByText('5 of 5 right')).toBeVisible();
    await page.getByRole('button', { name: 'Back to lessons' }).click();
    await page.getByRole('button', { name: 'Cheat sheet' }).click();
    await expect(page.getByText(LESSONS[5].remember[0])).toBeVisible();
  });

  test('coached game: notes point at the right control, in order, and timers wait for them', async ({ page }) => {
    const t = new Table(page);
    await t.open(0.05);
    await page.getByRole('button', { name: 'All lessons' }).click();
    await page.getByRole('button', { name: 'Play a coached game' }).click();
    await t.waitForState();
    // Charleston tips sit inside the Charleston area (role note); later tips float (role dialog).
    const coach = page.locator('[aria-label^="Coach:"]');
    await expect(coach).toContainText('Pick a hand to aim for');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(coach).toContainText('The Charleston');
    await page.getByRole('button', { name: 'Got it' }).click();
    await page.getByRole('button', { name: 'Start Charleston' }).click();
    await expect(coach).toContainText('Choose 3 tiles to pass');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(coach).toHaveCount(0);
    // Play through the Charleston to the first discard, dismissing notes as they come.
    for (let i = 0; i < 80; i++) {
      const s = await t.state();
      if (s.game.phase === 'playing' && s.game.currentPlayerIndex === 0 && s.game.turnPhase === 'discarding') break;
      if (await coach.count()) { await page.getByRole('button', { name: 'Got it' }).click(); continue; }
      await t.act({ secondCharleston: false });
    }
    await expect(coach).toContainText(/Your turn|You have Mahjong/);
    // While a note is up, the bots don't move.
    await t.act({ claimMahjong: false }).catch(() => {});
    if (await coach.count()) await page.getByRole('button', { name: 'Got it' }).click();
    await t.act({ claimMahjong: false });
    const waiting = page.locator('[aria-label="Coach: Other players are taking turns"], [aria-label="Coach: You can call this tile"]');
    if (await waiting.count()) {
      const before = (await t.state()).game.discardPool.length;
      await page.waitForTimeout(1500);
      expect((await t.state()).game.discardPool.length).toBe(before);
    }
    expect(t.errors).toEqual([]);
  });

  test('a coached game leaves your saved setup alone', async ({ page }) => {
    const t = new Table(page);
    await t.start({ players: '3 Players', skill: 'Master' });
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'All lessons' }).click();
    await page.getByRole('button', { name: 'Play a coached game' }).click();
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    await t.openTableSettings();
    await expect(page.getByRole('button', { name: '3 Players', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.locator('details.table-settings').evaluate(d => { (d as HTMLDetailsElement).open = true; });
    await expect(page.getByRole('switch', { name: 'New Player Tips' })).toHaveAttribute('aria-checked', 'false');
  });

  test('the in-game Help has the cheat sheet', async ({ page }) => {
    const t = new Table(page);
    await t.start();
    await page.getByRole('button', { name: 'Help' }).click();
    await page.getByText('Cheat sheet: where things are').click();
    await expect(page.getByText(LESSONS[2].remember[1]).first()).toBeVisible();
  });
});

test.describe('find your line', () => {
  test('the daily hand: pick a line, then see how close each one was', async ({ page }) => {
    await new Table(page).open();
    await page.getByRole('button', { name: /Daily hand/ }).click();
    await expect(page.getByRole('button', { name: 'Pick a line' })).toBeDisabled();
    await page.getByRole('radio').first().click();
    await page.getByRole('button', { name: /Lock in line A/ }).click();
    await expect(page.getByRole('status')).toContainText('more to finish');
    await expect(page.getByText('Closest', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: 'Daily hand: done today' })).toBeVisible();
  });
});
