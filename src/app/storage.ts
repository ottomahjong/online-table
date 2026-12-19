import type { GameConfig, GameState } from './types';

// What the browser remembers between visits: the last setup choices, and the
// game in progress (phones often reload a tab after you switch apps).
// Every read is guarded: storage can be blocked, full, or hold data from an
// older version of the game, and none of that may stop the game from loading.

const SETTINGS_KEY = 'otto.settings.v1';
const GAME_KEY = 'otto.savedGame.v1';

export type CharlestonSubPhase = 'pre' | 'selecting' | 'passed' | 'optOut' | 'courtesy' | 'done';

export interface SavedGame {
  config: GameConfig;
  game: GameState;
  charlestonSubPhase: CharlestonSubPhase;
  charlestonStep: number;
  planHands: unknown[];
}

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the game still plays, it just won't be remembered.
  }
}

export const loadSettings = (): Partial<GameConfig> | null => read<Partial<GameConfig>>(SETTINGS_KEY);
export const saveSettings = (config: GameConfig) => write(SETTINGS_KEY, config);

/** The saved game, if it is unfinished and looks like this version's shape. */
export function loadSavedGame(): SavedGame | null {
  const s = read<SavedGame>(GAME_KEY);
  const g = s?.game;
  const ok = !!s && !!s.config && !!g && Array.isArray(g.players) && Array.isArray(g.wall)
    && Array.isArray(g.discardPool) && g.players.every(p => Array.isArray(p?.hand) && Array.isArray(p?.exposures))
    && g.phase !== 'gameOver';
  if (!ok) {
    if (s) write(GAME_KEY, null);
    return null;
  }
  return s;
}

export const saveGame = (saved: SavedGame) => write(GAME_KEY, saved);
export const clearSavedGame = () => write(GAME_KEY, null);

// ─── Learn to Play progress ─────────────────────────────────────────────
const LEARN_KEY = 'otto.learn.v1';

export interface LearnProgress {
  /** Lesson ids finished at least once. */
  done: string[];
}

export function loadLearnProgress(): LearnProgress {
  const p = read<LearnProgress>(LEARN_KEY);
  return { done: Array.isArray(p?.done) ? p!.done.filter(x => typeof x === 'string') : [] };
}

export function markLessonDone(id: string): LearnProgress {
  const p = loadLearnProgress();
  if (!p.done.includes(id)) p.done.push(id);
  write(LEARN_KEY, p);
  return p;
}
