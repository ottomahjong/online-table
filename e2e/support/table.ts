import { expect, type Page } from '@playwright/test';

// A driver for one player's seat at the table: set up a game, read its state,
// and play the human seat with a simple strategy. Tests read state through the
// window.__OTTO_E2E__ hook that GameBoard fills in.

export type Tile = {
  id: string; type: 'suited' | 'wind' | 'dragon' | 'special';
  suit?: string; value?: number; direction?: string; color?: string; specialType?: string; number?: number;
};
export type Player = { name: string; hand: Tile[]; exposures: Tile[][]; hand2: Tile[]; exposures2: Tile[][]; isHuman: boolean };
export type TableState = {
  game: {
    config: { playerCount: number; totalTiles: number; jokerCount: number; flowerCount: number; blankCount?: number };
    players: Player[]; wall: Tile[]; discardPool: Tile[]; currentPlayerIndex: number;
    phase: string; turnPhase: string; lastDiscarded: Tile | null; lastDiscardedBy: number | null;
    message: string; winner: number | null; selectedTileIndex: number | null;
  };
  charlestonSubPhase: string; charlestonStep: number;
  pendingAction: { kind: string; remainingMs: number } | null;
  isPaused: boolean; canMahjong: boolean;
};

export type SetupOptions = {
  players?: 'Solo' | '2 Players' | '3 Players' | '4 Players';
  blanks?: '0' | '2' | '4' | '6' | '8';
  skill?: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert' | 'Master';
  /** Multiplier on the table's waits (bot turns, call windows). 1 = real speed. */
  timeScale?: number;
};

export const tileKey = (t: Tile) =>
  t.type === 'suited' ? `${t.suit}${t.value}` : t.type === 'wind' ? `w${t.direction}` : t.type === 'dragon' ? `d${t.color}` : `${t.specialType}`;
const isJoker = (t: Tile) => t.type === 'special' && t.specialType === 'joker';

export class Table {
  readonly errors: string[] = [];

  constructor(readonly page: Page) {
    page.on('pageerror', e => this.errors.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') this.errors.push(`console: ${m.text()}`); });
    page.on('dialog', d => { this.errors.push(`native dialog: ${d.message()}`); void d.dismiss(); });
  }

  async open(timeScale = 1) {
    await this.page.addInitScript(scale => { (window as any).__OTTO_E2E__ = { timeScale: scale }; }, timeScale);
    await this.page.goto('./');
    await expect(this.page.getByRole('button', { name: /I know the card/ })).toBeVisible();
  }

  /** Pick setup options by their visible labels, then start the game. */
  async start(opts: SetupOptions = {}) {
    await this.open(opts.timeScale ?? 0.02);
    const pick = async (row: string, label: string) => {
      await this.openTableSettings();
      const group = this.page.locator('div.mb-5').filter({ has: this.page.locator('label', { hasText: new RegExp(`^${row}$`, 'i') }) });
      await group.getByRole('button', { name: label, exact: true }).click();
    };
    if (opts.players) await pick('Players', opts.players);
    if (opts.blanks) await pick('Blanks', opts.blanks === '0' ? 'None' : `${opts.blanks} Blanks`);
    if (opts.skill) await pick('Bot Skill Level', opts.skill);
    await this.openTableSettings();
    await this.page.getByRole('button', { name: 'Start Game' }).click();
    await this.waitForState();
  }

  /** The setup choices fold under "Change table"; open them if closed. */
  async openTableSettings() {
    // From the front door, Table settings opens setup with the choices showing.
    const link = this.page.getByRole('button', { name: 'Table settings', exact: true });
    if (await link.isVisible()) await link.click();
    await expect(this.page.getByRole('button', { name: 'Start Game' })).toBeVisible();
    const fold = this.page.locator('details.table-settings');
    if (await fold.getAttribute('open') === null) await fold.locator('summary').click();
  }

  async waitForState() {
    await this.page.waitForFunction(() => !!(window as any).__OTTO_E2E__?.state);
  }

  state(): Promise<TableState> {
    return this.page.evaluate(() => JSON.parse(JSON.stringify((window as any).__OTTO_E2E__.state)));
  }

  rackTile(id: string) {
    return this.page.locator(`[data-tile-id="${id}"]`).first();
  }

  button(name: string | RegExp) {
    return this.page.getByRole('button', { name, exact: typeof name === 'string' });
  }

  /** Every tile must be in exactly one place, and the total must match the set. */
  checkTileConservation(s: TableState) {
    const ids: string[] = [...s.game.wall, ...s.game.discardPool].map(t => t.id);
    for (const p of s.game.players) {
      ids.push(...p.hand.map(t => t.id), ...p.hand2.map(t => t.id));
      for (const e of [...p.exposures, ...p.exposures2]) ids.push(...e.map(t => t.id));
    }
    // The calling tile sits in lastDiscarded, outside the pool, until someone takes it or it is passed.
    if (s.game.lastDiscarded && !ids.includes(s.game.lastDiscarded.id)) ids.push(s.game.lastDiscarded.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes, 'a tile is in two places at once').toEqual([]);
    expect(ids.length, 'tiles appeared or vanished').toBe(s.game.config.totalTiles);
  }

  /** The human's tile count: 13 between turns, 14 when it is their turn to discard (exposures count). */
  checkHandSize(s: TableState) {
    const me = s.game.players[0];
    if (s.game.config.playerCount === 2) return; // Siamese racks are checked separately.
    const count = me.hand.length + me.exposures.reduce((n, e) => n + e.length, 0);
    const myDiscardTurn = s.game.phase === 'playing' && s.game.currentPlayerIndex === 0 && s.game.turnPhase === 'discarding';
    if (s.game.phase === 'gameOver') return;
    // East (the human seat) holds 14 through the Charleston and on each discard turn.
    // Solo practice deals 13 and starts by drawing.
    const solo = s.game.config.playerCount === 1;
    const expected = myDiscardTurn || (s.game.phase === 'charleston' && !solo) ? 14 : 13;
    expect(count, `hand size during ${s.game.phase}/${s.game.turnPhase}`).toBe(expected);
  }

  /** Least useful tile to throw: a non-Joker whose kind appears least often in the hand. */
  pickDiscard(hand: Tile[]): Tile {
    const counts = new Map<string, number>();
    for (const t of hand) counts.set(tileKey(t), (counts.get(tileKey(t)) ?? 0) + 1);
    const candidates = hand.filter(t => !isJoker(t) && !(t.type === 'special' && t.specialType === 'blank'));
    const pool = candidates.length ? candidates : hand;
    return [...pool].sort((a, b) => (counts.get(tileKey(a))! - counts.get(tileKey(b))!))[0];
  }

  /**
   * Take one action for the human seat, like a steady player would.
   * Returns false once the game is over.
   */
  async act(opts: { secondCharleston?: boolean; claimMahjong?: boolean; skipCharleston?: boolean } = {}): Promise<boolean> {
    const s = await this.state();
    const g = s.game;
    if (g.phase === 'gameOver') return false;
    if (s.isPaused) { await this.page.getByRole('button', { name: 'Resume game' }).click(); return true; }

    if (g.phase === 'charleston') {
      switch (s.charlestonSubPhase) {
        case 'pre':
          await this.button(opts.skipCharleston ? /Skip & Start Playing/ : 'Start Charleston').click();
          return true;
        case 'selecting': {
          const hand = g.players[0].hand;
          const want = hand.filter(t => !isJoker(t) && t.specialType !== 'blank').slice(0, 3).map(t => t.id);
          // Like a person: let newly received tiles settle, pick, then check the picks before passing.
          await this.page.waitForTimeout(250);
          for (let attempt = 0; attempt < 3; attempt++) {
            const picked = ((await this.state()) as TableState & { charlestonSelected: string[] }).charlestonSelected;
            const wrong = picked.filter(id => !want.includes(id));
            const missing = want.filter(id => !picked.includes(id));
            if (!wrong.length && !missing.length) break;
            for (const id of [...wrong, ...missing]) await this.rackTile(id).click();
          }
          await this.button(/^(Pass Tiles|Blind Pass)/).click();
          return true;
        }
        case 'optOut':
          await this.button(opts.secondCharleston ? 'Continue' : 'End & Play').click();
          return true;
        case 'courtesy':
          await this.page.getByRole('button', { name: 'Skip', exact: true }).click();
          return true;
        default:
          await this.page.waitForTimeout(50);
          return true;
      }
    }

    if (g.phase !== 'playing') { await this.page.waitForTimeout(50); return true; }

    if (g.turnPhase === 'calling' && g.lastDiscardedBy !== 0) {
      const mj = this.page.getByRole('button', { name: 'Mahjong!', exact: true }).first();
      const ignore = this.button('Ignore');
      // The call panel adds a second Mahjong! button when this discard completes your hand.
      if (opts.claimMahjong !== false && await this.page.locator('button', { hasText: /^Mahjong!$/ }).count() > 1) {
        await mj.click();
      } else if (await ignore.isVisible().catch(() => false)) {
        await ignore.click({ timeout: 500 }).catch(() => {});
      } else {
        await this.page.waitForTimeout(30);
      }
      return true;
    }

    if (g.currentPlayerIndex === 0 && g.turnPhase === 'discarding') {
      if (s.canMahjong && opts.claimMahjong !== false) {
        await this.page.getByRole('button', { name: 'Mahjong!', exact: true }).last().click();
        return true;
      }
      const tile = this.pickDiscard(g.players[0].hand);
      // Two taps: select, then discard.
      const el = this.rackTile(tile.id);
      await el.click();
      await el.click();
      return true;
    }

    const next = this.page.getByRole('button', { name: /Next Turn|Finish Turn/ });
    if (await next.isVisible().catch(() => false)) await next.click({ timeout: 500 }).catch(() => {});
    else await this.page.waitForTimeout(30);
    return true;
  }

  /**
   * Play to the end of the game, checking the rules engine after every action.
   * Fails if the table stops moving (a soft lock) for `stallMs`.
   */
  async playToEnd(opts: Parameters<Table['act']>[0] & { maxActions?: number; stallMs?: number } = {}) {
    const max = opts.maxActions ?? 2000;
    const stallMs = opts.stallMs ?? 8000;
    let lastSig = '', lastChange = Date.now(), actions = 0;
    while (actions++ < max) {
      const more = await this.act(opts);
      const s = await this.state();
      this.checkTileConservation(s);
      this.checkHandSize(s);
      if (!more || s.game.phase === 'gameOver') return s;
      const sig = [s.game.phase, s.game.turnPhase, s.game.currentPlayerIndex, s.game.wall.length, s.game.discardPool.length, s.charlestonSubPhase, s.charlestonStep, s.game.players[0].hand.length].join('|');
      if (sig !== lastSig) { lastSig = sig; lastChange = Date.now(); }
      else if (Date.now() - lastChange > stallMs) throw new Error(`Soft lock: no progress for ${stallMs} ms at ${sig}. Message: "${s.game.message}"`);
    }
    throw new Error(`Game did not finish within ${max} actions`);
  }
}
