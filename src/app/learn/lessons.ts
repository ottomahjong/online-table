import type { Tile } from '../types';

// Learn to Play: seven short lessons for a first-time American Mahjong player.
// Each lesson explains one idea, has the player practise it, ends with three
// things to remember, and supplies review questions that come back later
// (at the start of the next lesson and in Quick Review). Recalling an idea
// later is what makes it stick, more than reading it again.

/** Where something lives in the app, drawn like the real button. */
export type ChipName =
  | 'card' | 'help' | 'mahjong' | 'joker-exchange' | 'rank' | 'suit' | 'analyze'
  | 'next-turn' | 'pause' | 'pass-tiles' | 'ignore' | 'call-pung' | 'plan-add' | 'plan-remove'
  | 'start-charleston' | 'continue' | 'end-play';

/** Tile shorthand: '5c' 5 Crak, '3b' 3 Bam, '9d' 9 Dot, N E W S winds, R G 0 dragons, F flower, J joker. */
export type TileCode = string;

export interface ReadStep {
  kind: 'read';
  title: string;
  body: string[];
  tiles?: TileCode[];
  /** A line from the card, in the card's colour notation (e.g. '222:g 5555:r'). */
  pattern?: string;
  /** "Where in the app": a sentence and the buttons it names. */
  where?: { text: string; chips: ChipName[] };
  /** Every suit 1 to 9, one row each, marked ×4. */
  suitGrid?: boolean;
  /** The animated card-colours explainer. */
  colorDemo?: boolean;
}

export interface PickStep {
  kind: 'pick';
  prompt: string;
  tiles: TileCode[];
  /** Indexes into `tiles` that make up the right answer. */
  correct: number[];
  explain: string;
}

export interface QuizStep {
  kind: 'quiz';
  prompt: string;
  options: string[];
  answer: number;
  explain: string;
  tiles?: TileCode[];
  pattern?: string;
}

export type Step = ReadStep | PickStep | QuizStep;

export interface Lesson {
  id: string;
  title: string;
  /** One line shown on the lesson list. */
  goal: string;
  steps: Step[];
  remember: [string, string, string];
  /** Questions that come back later to check this lesson stuck. */
  review: QuizStep[];
}

export const LESSONS: Lesson[] = [
  {
    id: 'tiles',
    title: 'Meet the tiles',
    goal: 'Tell every tile apart at a glance.',
    steps: [
      {
        kind: 'read', title: 'Three suits, numbered 1 to 9',
        body: [
          'Mahjong began in China in the 1800s. American Mahjong grew from it in the 1920s.',
          'American Mahjong uses 152 tiles. Most of them are three suits, each numbered 1 to 9, with four of every tile.',
          'Bams are green sticks. Craks are copper stars. Dots are navy circles.',
        ],
        suitGrid: true,
      },
      {
        kind: 'read', title: 'Winds and dragons',
        body: [
          'Four winds: North, East, West, South.',
          'Three dragons, and each one belongs to a suit: Red goes with Craks, Green with Bams, White (called Soap) with Dots.',
          'Soap also stands for 0 in year hands like 2025.',
        ],
        tiles: ['N', 'E', 'W', 'S', 'R', 'G', '0'],
      },
      {
        kind: 'read', title: 'Flowers and Jokers',
        body: [
          'Every Flower counts as the same tile, whatever its picture.',
          'Jokers are wild. They can stand in for other tiles, with a few limits you will learn in lesson 6.',
        ],
        tiles: ['F', 'F', 'J', 'J'],
        where: { text: 'Forget a tile mid-game? Tap Help at the top right for the Tile Key.', chips: ['help'] },
      },
      { kind: 'pick', prompt: 'Tap the 5 Crak.', tiles: ['5b', '5d', '5c', '3c'], correct: [2], explain: 'Craks are the copper stars. The 5 Crak has a five-pointed star.' },
      { kind: 'pick', prompt: 'Tap the Green Dragon.', tiles: ['R', '0', 'N', 'G'], correct: [3], explain: 'The Green Dragon is the green framed tile. It belongs with Bams.' },
      {
        kind: 'quiz', prompt: 'Which suit does the White Dragon (Soap) belong with?',
        options: ['Bams', 'Craks', 'Dots'], answer: 2,
        explain: 'Soap goes with Dots. Red goes with Craks, Green with Bams.', tiles: ['0'],
      },
    ],
    remember: [
      'Three suits, 1 to 9, four of each: Bams (sticks), Craks (stars), Dots (circles).',
      'Dragons belong to suits: Red with Craks, Green with Bams, Soap with Dots. Soap is also 0.',
      'All Flowers match each other. Jokers are wild, with limits.',
    ],
    review: [
      { kind: 'quiz', prompt: 'Which suit is drawn as stars?', options: ['Bams', 'Craks', 'Dots'], answer: 1, explain: 'Craks are the copper stars.' },
      { kind: 'quiz', prompt: 'Which dragon belongs with Bams?', options: ['Red', 'Green', 'Soap'], answer: 1, explain: 'Green goes with Bams, Red with Craks, Soap with Dots.' },
      { kind: 'quiz', prompt: 'How many of each numbered tile are in the set?', options: ['2', '4', '8'], answer: 1, explain: 'Four of every numbered tile, wind and dragon.' },
    ],
  },
  {
    id: 'goal',
    title: 'The goal: one line on the card',
    goal: 'Know what you are building and how to read the card.',
    steps: [
      {
        kind: 'read', title: 'Mahjong is 14 tiles that match the card',
        body: [
          'You win by holding 14 tiles that match exactly one line on the card. Each line is a different hand. Here you play the OTTO card; clubs use their own card, which changes every year.',
        ],
        where: { text: 'The card is always one tap away: Card, at the top of the screen.', chips: ['card'] },
      },
      {
        kind: 'read', title: 'Reading a line',
        body: [
          'Numbers are numbered tiles. Letters are the rest: F is a Flower, D a Dragon, N E W S are winds.',
          'Colours show suits. Same colour means the same suit; different colours mean different suits. You choose which suit is which.',
          'This line uses one suit for 222 and 333, and a second suit for 5555 and 7777:',
        ],
        pattern: '222:g 333:g 5555:r 7777:r',
        colorDemo: true,
      },
      {
        kind: 'read', title: 'Groups',
        body: [
          'A space on the card separates groups. A Pair is 2 alike, a Pung 3, a Kong 4, a Quint 5.',
          'X next to a hand means you may call tiles and show groups as you go. C means concealed: build it all yourself.',
        ],
        tiles: ['7b', '7b', '7b'],
      },
      {
        kind: 'read', title: 'Pick a plan',
        body: [
          'Before and during the Charleston, choose up to three hands to aim for. They stay in view under your rack so you never lose track.',
        ],
        where: { text: 'Open the Card, open a section, and tap + Plan. Your picks appear in My Plans. Tap × on a plan to remove it.', chips: ['card', 'plan-add', 'plan-remove'] },
      },
      {
        kind: 'quiz', prompt: 'In this line, 222 and 333 are green; 5555 and 7777 are brown. What does that mean?',
        pattern: '222:g 333:g 5555:r 7777:r',
        options: ['All four groups are one suit', '222 and 333 share a suit; 5555 and 7777 share another', 'Any suits at all'],
        answer: 1, explain: 'Same colour, same suit. The two colours are two different suits that you choose.',
      },
      { kind: 'pick', prompt: 'Tap the three tiles that make a Pung.', tiles: ['7b', '3d', '7b', '7c', '7b'], correct: [0, 2, 4], explain: 'A Pung is three identical tiles: here, three 7 Bams. The 7 Crak is a different suit.' },
    ],
    remember: [
      'Mahjong is 14 tiles that match one line on the card.',
      'Same colour on the card means same suit. You choose the suits.',
      'Pick up to 3 Plans from the Card to aim for.',
    ],
    review: [
      { kind: 'quiz', prompt: 'How many tiles make Mahjong?', options: ['13', '14', '15'], answer: 1, explain: 'You win with exactly 14 tiles matching a card line.' },
      { kind: 'quiz', prompt: 'On the card, what does C mean?', options: ['Craks only', 'Concealed: no calling tiles to build it', 'Count double'], answer: 1, explain: 'C hands are concealed: you build them from your own draws.' },
      { kind: 'quiz', prompt: 'How many tiles are in a Kong?', options: ['3', '4', '5'], answer: 1, explain: 'Pair 2, Pung 3, Kong 4, Quint 5.' },
    ],
  },
  {
    id: 'charleston',
    title: 'The Charleston',
    goal: 'Trade tiles before play to shape your hand.',
    steps: [
      {
        kind: 'read', title: 'Pass three, three times',
        body: [
          'Before play starts, everyone trades tiles. You pass 3 at a time: first to the right, then across, then to the left.',
          'You receive 3 back each time.',
        ],
        where: { text: 'Tap Start Charleston, tap 3 tiles on your rack, then Pass Tiles.', chips: ['start-charleston', 'pass-tiles'] },
      },
      {
        kind: 'read', title: 'Second Charleston and courtesy pass',
        body: [
          'Then you may do a second round the other way: left, across, right. Choose Continue, or End & Play to skip it.',
          'Last comes a courtesy pass: trade 0 to 3 tiles with the player across.',
        ],
        where: { text: 'The panel in the middle asks at each step.', chips: ['continue', 'end-play'] },
      },
      {
        kind: 'read', title: 'Two rules',
        body: [
          'Never pass a Joker.',
          'On the last pass of each Charleston you may "blind pass": send on tiles you just received without looking at them.',
        ],
        tiles: ['J'],
      },
      {
        kind: 'pick', prompt: 'Your plan uses 2s, 4s, 6s and 8s. Tap the 3 tiles you would pass.',
        tiles: ['2b', '4b', 'J', '7c', 'N', '9d', '6b'], correct: [3, 4, 5],
        explain: 'Pass what fits none of your plans: the 7 Crak, North and 9 Dot. Keep the evens, and never pass the Joker.',
      },
      { kind: 'quiz', prompt: 'Which tile can never be passed in the Charleston?', options: ['A Flower', 'A Joker', 'A Dragon'], answer: 1, explain: 'Jokers can never be passed.' },
    ],
    remember: [
      'First Charleston: right, across, left. The second one is optional.',
      'Never pass a Joker.',
      'Pass the tiles that fit none of your Plans.',
    ],
    review: [
      { kind: 'quiz', prompt: 'Which way is the first pass of the Charleston?', options: ['Left', 'Across', 'Right'], answer: 2, explain: 'First Charleston: right, across, left.' },
      { kind: 'quiz', prompt: 'What should you pass?', options: ['Your Jokers', 'Tiles that fit none of your plans', 'Pairs'], answer: 1, explain: 'Keep pairs and plan tiles. Jokers can never be passed.' },
    ],
  },
  {
    id: 'turn',
    title: 'Your turn',
    goal: 'Draw, discard, and read the table.',
    steps: [
      {
        kind: 'read', title: 'Draw one, discard one',
        body: [
          'East starts with 14 tiles and discards first. Everyone else holds 13.',
          'On each turn you draw a tile, then discard one, so you always finish with 13. Here the draw happens for you.',
        ],
      },
      {
        kind: 'read', title: 'Discarding',
        body: ['Tap a tile to lift it. Tap it again to discard it. Changed your mind? Tap a different tile.'],
        where: { text: 'Sort by number or suit, or drag tiles to arrange them yourself.', chips: ['rank', 'suit'] },
      },
      {
        kind: 'read', title: 'Read the table',
        body: [
          'The discards in the middle tell you what others do not need, and which tiles are gone for good.',
          'While bots take their turns you can tap Next Turn to move along, or Pause to stop the clock.',
        ],
        where: { text: 'Next Turn appears under the discards. Pause is at the top.', chips: ['next-turn', 'pause'] },
      },
      {
        kind: 'quiz', prompt: 'How do you discard a tile here?',
        options: ['Drag it to the middle', 'Tap it to lift it, then tap it again', 'Tap Mahjong!'], answer: 1,
        explain: 'One tap lifts the tile, a second tap discards it.',
      },
    ],
    remember: [
      'Draw one, discard one. You end each turn with 13.',
      'Tap to lift a tile, tap again to discard.',
      'Sort with Rank or Suit, and watch the discards.',
    ],
    review: [
      { kind: 'quiz', prompt: 'How many tiles do you hold at the end of your turn?', options: ['13', '14', '15'], answer: 0, explain: 'Draw one, discard one: you finish with 13.' },
      { kind: 'quiz', prompt: 'Who discards first?', options: ['East', 'Whoever has a Joker', 'North'], answer: 0, explain: 'East starts with 14 tiles and discards first.' },
    ],
  },
  {
    id: 'calling',
    title: 'Calling a discard',
    goal: 'Know when to grab a tile someone else throws.',
    steps: [
      {
        kind: 'read', title: 'Call it, then show it',
        body: [
          'When someone discards a tile you need, you can call it. You must use it to finish a Pung, Kong or Quint, and lay that group face up (expose it).',
          'Then you discard, and play carries on from you.',
        ],
        tiles: ['6d', '6d', '6d'],
        where: { text: 'A panel shows the tile, a countdown, Call as buttons and Ignore.', chips: ['call-pung', 'ignore'] },
      },
      {
        kind: 'read', title: 'When you cannot call',
        body: [
          'You cannot call a tile for a pair or a single, unless that tile wins the game.',
          'Exposing a group means your hand can no longer be a C (concealed) hand.',
          'If two players want the same tile, Mahjong wins. Otherwise the player next in turn gets it.',
        ],
      },
      {
        kind: 'pick', prompt: 'Someone discards a 6 Dot. Tap the two tiles you would show with it to call a Pung.',
        tiles: ['6d', '6b', '3c', '6d', '2d'], correct: [0, 3],
        explain: 'A Pung is three identical tiles: your two 6 Dots plus the discarded one. The 6 Bam is a different suit.',
      },
      { kind: 'quiz', prompt: 'Can you call a discard to finish a pair?', options: ['Yes, any time', 'Only if it wins the game', 'Never'], answer: 1, explain: 'Pairs can only be called for Mahjong.' },
    ],
    remember: [
      'Call a discard only to expose a Pung, Kong or Quint, or to win.',
      'No calling for pairs or singles unless it wins.',
      'Calling exposes a group, so the hand can no longer be concealed (C).',
    ],
    review: [
      { kind: 'quiz', prompt: 'Someone discards a tile that would make a Pung for you. What happens if you call it?', options: ['It stays hidden in your hand', 'You show the Pung face up, then discard', 'You win'], answer: 1, explain: 'Called groups are exposed, then you discard.' },
      { kind: 'quiz', prompt: 'Two players call the same tile: one for Mahjong, one for a Pung. Who gets it?', options: ['The Pung', 'The Mahjong', 'Whoever tapped first'], answer: 1, explain: 'Mahjong always beats an exposure.' },
    ],
  },
  {
    id: 'jokers',
    title: 'Jokers',
    goal: 'Use Jokers well, and win them from others.',
    steps: [
      {
        kind: 'read', title: 'Groups of 3 or more only',
        body: [
          'A Joker can stand in for any tile in a group of 3 or more: Pungs, Kongs, Quints and Sextets.',
          'Never in a pair or a single. Singles & Pairs hands use no Jokers at all.',
        ],
        tiles: ['4c', '4c', 'J'],
      },
      {
        kind: 'read', title: 'Joker exchange',
        body: [
          'On your turn, if any exposed group on the table has a Joker and you hold the real tile it stands for, swap them. You get the Joker.',
          'Nobody can pick up a discarded Joker.',
        ],
        where: { text: 'Tap Joker Exchange, then tap the Joker you want. With tips on, the button lights up when a swap is possible.', chips: ['joker-exchange'] },
      },
      { kind: 'quiz', prompt: 'Where can a Joker go?', options: ['A pair of 5 Bams', 'A Pung of 5 Bams', 'A single Flower'], answer: 1, explain: 'Groups of 3 or more only.', tiles: ['5b', '5b', 'J'] },
      {
        kind: 'quiz', prompt: 'Player 2 has 8 Dot, 8 Dot, Joker face up. You hold an 8 Dot. On your turn you can:',
        tiles: ['8d', '8d', 'J'],
        options: ['Call the Joker', 'Swap your 8 Dot for their Joker', 'Nothing'], answer: 1,
        explain: 'That is a Joker exchange: your real 8 Dot replaces their Joker, and the Joker joins your hand.',
      },
    ],
    remember: [
      'Jokers only go in groups of 3 or more.',
      'Never in pairs, singles, or Singles & Pairs hands.',
      'Hold the real tile? Swap it for an exposed Joker on your turn.',
    ],
    review: [
      { kind: 'quiz', prompt: 'Can a Joker complete a pair?', options: ['Yes', 'No'], answer: 1, explain: 'Jokers only go in groups of 3 or more.' },
      { kind: 'quiz', prompt: 'When can you do a Joker exchange?', options: ['On your turn', 'Any time', 'Only during the Charleston'], answer: 0, explain: 'On your turn, with the real tile in hand.' },
    ],
  },
  {
    id: 'mahjong',
    title: 'Mahjong!',
    goal: 'Declare a win, and learn from a near miss.',
    steps: [
      {
        kind: 'read', title: 'Declaring',
        body: [
          'When your 14 tiles match a line on the card, tap Mahjong! You can win after your draw, or by calling the discard that completes your hand, even for a pair.',
          'Not quite there? The game tells you which hand is closest and what it still needs, so it is safe to check.',
        ],
        where: { text: 'Mahjong! is the button beside your rack, on the right.', chips: ['mahjong'] },
      },
      {
        kind: 'read', title: 'Scoring',
        body: [
          'The hand is worth the points on its card line. Win off a discard and the discarder pays double; everyone else pays the value.',
          'Win from the wall and everyone pays double. No Jokers in your hand doubles it again (except Singles & Pairs).',
          'If the tiles run out first, nobody wins: a wall game.',
        ],
      },
      {
        kind: 'read', title: 'Get unstuck',
        body: ['The lightbulb shows which card hands you are closest to and which tiles to keep or let go.'],
        where: { text: 'Tap the lightbulb (Analyze) next to Rank and Suit.', chips: ['analyze'] },
      },
      {
        kind: 'quiz', prompt: 'You need one 3 Bam to finish a pair and win. Player 3 discards a 3 Bam. Can you call it?',
        options: ['No, pairs can never be called', 'Yes, because it wins'], answer: 1,
        explain: 'Any tile except a Joker can be called for Mahjong, even for a pair.',
      },
      {
        kind: 'quiz', prompt: 'You win off Player 2\u2019s discard. Who pays double?',
        options: ['Player 2', 'Everyone', 'Nobody'], answer: 0, explain: 'The discarder pays double; the others pay the hand value.',
      },
    ],
    remember: [
      'Mahjong: your 14 tiles match one card line. Tap Mahjong! to declare.',
      'You may call any tile, even for a pair, if it wins.',
      'Stuck? The lightbulb shows your closest hands.',
    ],
    review: [
      { kind: 'quiz', prompt: 'What happens if you tap Mahjong! too early?', options: ['You lose the game', 'The game tells you what you still need', 'Your hand is dead'], answer: 1, explain: 'Here it is safe to check: you get told what is missing.' },
      { kind: 'quiz', prompt: 'If you win by drawing the last tile yourself, who pays double?', options: ['Only the next player', 'Everyone', 'Nobody'], answer: 1, explain: 'A self-drawn win: everyone pays double.' },
    ],
  },
];

// ─── Tiles from shorthand ───────────────────────────────────────────────

const SUITS: Record<string, 'bam' | 'crak' | 'dot'> = { b: 'bam', c: 'crak', d: 'dot' };
const WINDS: Record<string, 'north' | 'east' | 'west' | 'south'> = { N: 'north', E: 'east', W: 'west', S: 'south' };
const DRAGONS: Record<string, 'red' | 'green' | 'soap'> = { R: 'red', G: 'green', '0': 'soap' };

export function tileFromCode(code: TileCode, key: string): Tile {
  const id = `learn_${key}`;
  const m = /^([1-9])([bcd])$/.exec(code);
  if (m) return { type: 'suited', suit: SUITS[m[2]], value: Number(m[1]), id };
  if (WINDS[code]) return { type: 'wind', direction: WINDS[code], id };
  if (DRAGONS[code]) return { type: 'dragon', color: DRAGONS[code], id };
  if (code === 'F') return { type: 'special', specialType: 'flower', number: 1, id };
  if (code === 'J') return { type: 'special', specialType: 'joker', number: 1, id };
  throw new Error(`Unknown tile code: ${code}`);
}
