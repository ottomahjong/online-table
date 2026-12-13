import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { Table } from './support/table';

// Performance: how fast the game loads, how quickly a tap answers, whether the
// main thread stalls during play, and how long a real-speed game keeps a player waiting.
// Numbers are written to e2e-report/perf-<project>.json for the report.

// Each test runs in its own worker, so each writes its own file.
let out: Record<string, unknown> = {};
test.beforeEach(() => { out = {}; });
test.afterEach(async ({}, info) => {
  fs.mkdirSync('e2e-report/perf', { recursive: true });
  const name = info.title.split(':')[0].trim();
  fs.writeFileSync(`e2e-report/perf/${info.project.name}-${name}.json`, JSON.stringify(out, null, 2));
});

test.describe('performance', () => {
  test('load: Start button visible fast, small download', async ({ page }) => {
    const t = new Table(page);
    let bytes = 0;
    page.on('response', async r => { const len = Number((await r.allHeaders())['content-length'] ?? 0); bytes += len; });
    const t0 = Date.now();
    await t.open();
    const ready = Date.now() - t0;
    const nav = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return { domContentLoaded: Math.round(n.domContentLoadedEventEnd), firstContentfulPaint: Math.round(fcp?.startTime ?? -1) };
    });
    out.load = { startButtonVisibleMs: ready, ...nav, transferredKB: Math.round(bytes / 1024) };
    expect(ready).toBeLessThan(3000);
  });

  test('tap response: selecting a rack tile paints within 100 ms', async ({ page }) => {
    const t = new Table(page);
    await t.start({ timeScale: 1 });
    await t.button(/Skip & Start Playing/).click();
    await expect.poll(async () => (await t.state()).game.turnPhase).toBe('discarding');
    const ids = (await t.state()).game.players[0].hand.map(x => x.id);
    const samples: number[] = [];
    for (const id of ids.slice(0, 8)) {
      const el = t.rackTile(id);
      await el.evaluate(node => {
        (window as any).__tap = performance.now();
        new MutationObserver((_, obs) => { requestAnimationFrame(() => { (window as any).__painted = performance.now(); }); obs.disconnect(); })
          .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] });
        void node;
      });
      await el.click();
      await page.waitForFunction(() => (window as any).__painted > (window as any).__tap);
      samples.push(await page.evaluate(() => (window as any).__painted - (window as any).__tap));
    }
    samples.sort((a, b) => a - b);
    out.tapResponse = { medianMs: Math.round(samples[samples.length >> 1]), worstMs: Math.round(samples[samples.length - 1]) };
    expect(samples[samples.length >> 1]).toBeLessThan(100);
  });

  test('main thread: no long stalls across a whole game', async ({ page }) => {
    test.setTimeout(600_000);
    const t = new Table(page);
    await page.addInitScript(() => {
      (window as any).__long = [];
      new PerformanceObserver(list => { for (const e of list.getEntries()) (window as any).__long.push(Math.round(e.duration)); })
        .observe({ type: 'longtask', buffered: true });
    });
    await t.start();
    const s = await t.playToEnd({ skipCharleston: true });
    const long: number[] = await page.evaluate(() => (window as any).__long);
    const heap = await page.evaluate(() => (performance as any).memory?.usedJSHeapSize ?? 0);
    out.wholeGame = {
      discards: s.game.discardPool.length,
      longTasks: long.length,
      longestTaskMs: Math.max(0, ...long),
      over200ms: long.filter(d => d > 200).length,
      heapMB: Math.round(heap / 1e6),
    };
    expect(long.filter(d => d > 200).length, 'tasks over 200 ms freeze taps').toBe(0);
  });

  test('pacing: how long a real-speed game keeps a player waiting', async ({ page }) => {
    // Plays at 1/50 speed, then scales waits back up to real time.
    test.setTimeout(600_000);
    const t = new Table(page);
    const SCALE = 0.02;
    await t.start({ timeScale: SCALE });
    const waits: Record<string, { count: number; ms: number }> = {};
    await page.exposeFunction('__noteWait', (kind: string, ms: number) => {
      waits[kind] ??= { count: 0, ms: 0 };
      waits[kind].count++; waits[kind].ms += ms;
    });
    await page.evaluate(() => {
      setInterval(() => {
        const p = (window as any).__OTTO_E2E__?.state?.pendingAction;
        const key = p ? `${p.kind}:${p.totalMs}:${(window as any).__OTTO_E2E__.state.game.discardPool.length}` : '';
        if (p && key !== (window as any).__lastWait) { (window as any).__lastWait = key; (window as any).__noteWait(p.kind, p.totalMs); }
      }, 5);
    });
    // A patient player: never taps Next Turn or Finish Turn, ignores every discard only when the window closes.
    await t.playToEnd({ skipCharleston: true });
    const real = Object.fromEntries(Object.entries(waits).map(([k, v]) => [k, { count: v.count, realMinutes: +(v.ms / SCALE / 60000).toFixed(1) }]));
    const totalMin = Object.values(real).reduce((n, v) => n + v.realMinutes, 0);
    out.pacing = { waits: real, totalWaitMinutesIfNeverSkipping: +totalMin.toFixed(1) };
  });
});
