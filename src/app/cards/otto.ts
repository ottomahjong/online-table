// The OTTO card: an original, evergreen card for Online Table. Its sections are
// built on number ideas no annual card is organized around (primes, squares,
// pairs that make ten, mirrors), so it never stands in for anyone's yearly card.
// Token form and rules are the same as every card here (see types.ts).
import { shifts, each } from './expand';
import type { CardDefinition } from './types';

export type OttoSection =
  | 'primes' | 'squares' | 'tens' | 'ladders' | 'bookends'
  | 'fiveSpot' | 'compass' | 'dragons' | 'mirrors';

export interface OttoHand {
  id: string; section: OttoSection; line: number; label: string; desc: string;
  points: number; concealed: boolean; variants: string[];
}

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const TEN_PAIRS: [number, number][] = [[1, 9], [2, 8], [3, 7], [4, 6]];
const WIND = ['N', 'E', 'W', 'S'];
const r = (n: number | string, k: number) => String(n).repeat(k);

export const OTTO_SECTION_NAMES: Record<OttoSection, string> = {
  primes: 'Primes', squares: 'Squares', tens: 'Make Ten', ladders: 'Ladders', bookends: 'Bookends',
  fiveSpot: 'Five Spot', compass: 'Compass', dragons: 'Dragon Table', mirrors: 'Mirrors',
};

const H = (id: string, section: OttoSection, line: number, label: string, desc: string, points: number, concealed: boolean, variants: string[]): OttoHand =>
  ({ id, section, line, label, desc, points, concealed, variants });

export const OTTO_HANDS: OttoHand[] = [
  // ── Primes: 2, 3, 5 and 7 only ──────────────────────────────────────
  H('PR-1', 'primes', 1, '222 333 5555 7777', 'Any 1 or 2 suits, 5s and 7s match', 25, false,
    ['222:g 333:g 5555:g 7777:g', '222:g 333:g 5555:r 7777:r']),
  H('PR-2', 'primes', 2, 'FFF 22 33 555 7777', 'Any 1 suit', 25, false, ['FFF:n 22:g 33:g 555:g 7777:g']),
  H('PR-3', 'primes', 3, '2357 2357 FF DDDD', 'Any 3 suits, dragon of the third', 30, false, ['2357:g 2357:r FF:n DDDD:b']),
  H('PR-4', 'primes', 4, 'NEWS 222 555 7777', 'Any 1 suit', 25, false, ['NEWS:n 222:g 555:g 7777:g']),
  H('PR-5', 'primes', 5, 'FF 333 555 777 DDD', 'Any 1 suit, matching dragon', 25, false, ['FF:n 333:g 555:g 777:g DDD:g']),
  H('PR-6', 'primes', 6, '22 33 55 77 22 33 55', 'Any 2 suits', 50, true, ['22:g 33:g 55:g 77:g 22:r 33:r 55:r']),

  // ── Squares: 1, 4 and 9 ─────────────────────────────────────────────
  H('SQ-1', 'squares', 1, '111 4444 9999 DDD', 'Any 1 suit, matching dragon', 25, false, ['111:g 4444:g 9999:g DDD:g']),
  H('SQ-2', 'squares', 2, 'FFFF 1111 444 999', 'Any 3 suits', 25, false, ['FFFF:n 1111:g 444:r 999:b']),
  H('SQ-3', 'squares', 3, '149 149 149 FFFFF', 'Any 3 suits', 35, false, ['149:g 149:r 149:b FFFFF:n']),
  H('SQ-4', 'squares', 4, '11 44 99 1111 4444', 'Any 2 suits, pairs in one', 30, false, ['11:g 44:g 99:g 1111:r 4444:r']),
  H('SQ-5', 'squares', 5, 'FF 1 44 999 1 44 999', 'Any 2 suits', 40, true, ['FF:n 1:g 44:g 999:g 1:r 44:r 999:r']),
  H('SQ-6', 'squares', 6, 'NEWS 1111 44 9999', 'Any 1 suit', 25, false, ['NEWS:n 1111:g 44:g 9999:g']),

  // ── Make Ten: pairs of numbers that add to ten ──────────────────────
  H('TN-1', 'tens', 1, '1111 9999 2222 88', 'Any 2 suits', 25, false, ['1111:g 9999:g 2222:r 88:r']),
  H('TN-2', 'tens', 2, '333 777 444 666 55', 'Any 1 suit', 25, false, ['333:g 777:g 444:g 666:g 55:g']),
  H('TN-3', 'tens', 3, 'FF 1111 9999 DDDD', 'Any 2 suits, any pair that makes ten', 25, false,
    TEN_PAIRS.map(([a, b]) => `FF:n ${r(a, 4)}:g ${r(b, 4)}:g DDDD:r`)),
  H('TN-4', 'tens', 4, '55 55 55 FFFF NNNN', 'Any 3 suits, any wind', 30, false, WIND.map(w => `55:g 55:r 55:b FFFF:n ${r(w, 4)}:n`)),
  H('TN-5', 'tens', 5, '19 28 37 46 55 FFFF', 'Any 1 suit', 35, true, ['19:g 28:g 37:g 46:g 55:g FFFF:n']),
  H('TN-6', 'tens', 6, '333 777 333 777 DD', 'Any 3 suits, any pair that makes ten', 30, false,
    TEN_PAIRS.map(([a, b]) => `${r(a, 3)}:g ${r(b, 3)}:g ${r(a, 3)}:r ${r(b, 3)}:r DD:b`)),

  // ── Ladders: climbing runs, any consecutive numbers ────────────────
  H('LD-1', 'ladders', 1, '1 22 333 4444 FFFF', 'Any 1 suit, any 4 in a row', 30, false, shifts('1:g 22:g 333:g 4444:g FFFF:n', 0, 5)),
  H('LD-2', 'ladders', 2, '123 456 789 FFFFF', 'Any 1 suit', 35, false, ['123:g 456:g 789:g FFFFF:n']),
  H('LD-3', 'ladders', 3, '111 222 333 DDDDD', 'Any 2 suits, any 3 in a row', 40, false, shifts('111:g 222:g 333:g DDDDD:r', 0, 6)),
  H('LD-4', 'ladders', 4, '12 345 6789 FFFFF', 'Any 1 suit', 35, false, ['12:g 345:g 6789:g FFFFF:n']),
  H('LD-5', 'ladders', 5, '111 22 333 44 555 6', 'Any 1 suit, any 6 in a row', 30, false, shifts('111:g 22:g 333:g 44:g 555:g 6:g', 0, 3)),
  H('LD-6', 'ladders', 6, 'FF 11 222 333 4444', 'Any 1 suit, any 4 in a row', 25, false, shifts('FF:n 11:g 222:g 333:g 4444:g', 0, 5)),

  // ── Bookends: 1s and 9s ─────────────────────────────────────────────
  H('BK-1', 'bookends', 1, '1111 99 1111 99 FF', 'Any 2 suits', 25, false, ['1111:g 99:g 1111:r 99:r FF:n']),
  H('BK-2', 'bookends', 2, '111 999 111 999 DD', 'Any 3 suits', 30, false, ['111:g 999:g 111:r 999:r DD:b']),
  H('BK-3', 'bookends', 3, '19 19 19 FFFF NEWS', 'Any 3 suits', 30, false, ['19:g 19:r 19:b FFFF:n NEWS:n']),
  H('BK-4', 'bookends', 4, '11111 FFFF 99999', 'Any 2 suits', 45, false, ['11111:g FFFF:n 99999:r']),
  H('BK-5', 'bookends', 5, '19 19 19 DD DD DD NN', 'Any 3 suits, matching dragons, any wind', 50, true,
    WIND.map(w => `19:g 19:r 19:b DD:g DD:r DD:b ${w}${w}:n`)),
  H('BK-6', 'bookends', 6, '111 9999 NNNN 111', 'Any 2 suits, any wind', 25, false, WIND.map(w => `111:g 9999:g ${r(w, 4)}:n 111:r`)),

  // ── Five Spot: built around 5 ───────────────────────────────────────
  H('FV-1', 'fiveSpot', 1, '456 456 456 5555 F', 'Any 3 suits', 30, false, ['456:g 456:r 456:b 5555:g F:n']),
  H('FV-2', 'fiveSpot', 2, 'FFF 5555 555 5555', 'Any 3 suits', 25, false, ['FFF:n 5555:g 555:r 5555:b']),
  H('FV-3', 'fiveSpot', 3, 'FF 55 555 5555 DDD', 'Any 3 suits, any dragon', 30, false, ['FF:n 55:g 555:r 5555:b DDD:n']),
  H('FV-4', 'fiveSpot', 4, 'FF 44 5555 66 NEWS', 'Any 1 suit', 25, false, ['FF:n 44:g 5555:g 66:g NEWS:n']),
  H('FV-5', 'fiveSpot', 5, '34567 55555 FFFF', 'Any 2 suits', 40, false, ['34567:g 55555:r FFFF:n']),
  H('FV-6', 'fiveSpot', 6, '555 DDD 555 DDD FF', 'Any 2 suits, matching dragons', 25, false, ['555:g DDD:g 555:r DDD:r FF:n']),

  // ── Compass: the four winds ─────────────────────────────────────────
  H('CP-1', 'compass', 1, 'NEWS NEWS 1111 FF', 'Any 1 suit, any number', 30, false, each(ALL, n => `NEWS:n NEWS:n ${r(n, 4)}:g FF:n`)),
  H('CP-2', 'compass', 2, 'NN EE WW SS 1111 99', 'Any 1 suit', 35, true, ['NN:n EE:n WW:n SS:n 1111:g 99:g']),
  H('CP-3', 'compass', 3, 'EEEE WWWW 1234 FF', 'Any 1 suit, any 4 in a row', 25, false, shifts('EEEE:n WWWW:n 1234:g FF:n', 0, 5)),
  H('CP-4', 'compass', 4, 'NNNNN SSSSS DDDD', 'Any dragon; or East and West', 45, false,
    ['NNNNN:n SSSSS:n DDDD:n', 'EEEEE:n WWWWW:n DDDD:n']),
  H('CP-5', 'compass', 5, 'NNN EEE WWW SSS 11', 'Any 1 suit, any number', 30, false, each(ALL, n => `NNN:n EEE:n WWW:n SSS:n ${n}${n}:g`)),
  H('CP-6', 'compass', 6, 'NN EEE WWW SS DDDD', 'Any dragon', 25, false, ['NN:n EEE:n WWW:n SS:n DDDD:n']),

  // ── Dragon Table: each dragon with its suit ─────────────────────────
  H('DT-1', 'dragons', 1, 'DDD DDD DDD FFFFF', 'All 3 dragons', 40, false, ['DDD:g DDD:r DDD:b FFFFF:n']),
  H('DT-2', 'dragons', 2, '11 DDDD 22 DDDD 33', 'Any 3 suits, any 3 in a row, matching dragons', 30, false,
    shifts('11:g DDDD:g 22:r DDDD:r 33:b', 0, 6)),
  H('DT-3', 'dragons', 3, 'FF 123 DDDD 123 DD', 'Any 2 suits, any 3 in a row, matching dragons', 30, false,
    shifts('FF:n 123:g DDDD:g 123:r DD:r', 0, 6)),
  H('DT-4', 'dragons', 4, 'DD DD DD 11 22 33 44', 'Any 1 suit run, all 3 dragons', 40, true,
    shifts('DD:g DD:r DD:b 11:g 22:g 33:g 44:g', 0, 5)),
  H('DT-5', 'dragons', 5, 'FF DDD 1111 DDD 11', 'Any 2 suits, any number, matching dragons', 25, false,
    each(ALL, n => `FF:n DDD:g ${r(n, 4)}:g DDD:r ${n}${n}:r`)),
  H('DT-6', 'dragons', 6, 'NEWS DDDD DDD DDD', 'All 3 dragons', 30, false, ['NEWS:n DDDD:g DDD:r DDD:b']),

  // ── Mirrors: the line reads the same both ways ──────────────────────
  H('MR-1', 'mirrors', 1, '123 4444 321 FFFF', 'Any 3 suits, any 4 in a row', 30, false, shifts('123:g 4444:b 321:r FFFF:n', 0, 5)),
  H('MR-2', 'mirrors', 2, '111 99 FFFF 99 111', 'Any 2 suits', 30, false, ['111:g 99:g FFFF:n 99:r 111:r']),
  H('MR-3', 'mirrors', 3, 'DDD 11 NNNN 11 DDD', 'Any 2 suits, any number, any wind', 30, false,
    WIND.flatMap(w => each(ALL, n => `DDD:g ${n}${n}:g ${r(w, 4)}:n ${n}${n}:r DDD:r`))),
  H('MR-4', 'mirrors', 4, '12345 54321 FFFF', 'Any 2 suits, any 5 in a row', 40, true, shifts('12345:g 54321:r FFFF:n', 0, 4)),
  H('MR-5', 'mirrors', 5, 'FFFF 1 22 3333 22 1', 'Any 2 suits, any 3 in a row', 35, false, shifts('FFFF:n 1:g 22:g 3333:g 22:r 1:r', 0, 6)),
];

export const OTTO_CARD: CardDefinition = {
  id: 'otto', name: 'The OTTO card', year: 0,
  sectionNames: OTTO_SECTION_NAMES,
  sectionOrder: ['primes', 'squares', 'tens', 'ladders', 'bookends', 'fiveSpot', 'compass', 'dragons', 'mirrors'],
  hands: OTTO_HANDS,
};
