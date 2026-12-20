import React, { useState, useMemo } from 'react';
import { GameConfig } from '../types';
import { TileComponent, TileBack } from './Tile';
import { TileKey } from './TileKey';
import type { Tile as TileType } from '../types';
import { loadSettings, loadLearnProgress } from '../storage';
import { LESSONS } from '../learn/lessons';
import { OTTO, PRIMARY, QUIET, PRESSED, LABEL } from '../otto';
import OttoMahjongMark from '../../imports/OttoMahjongMark';
import { ArrowRight } from 'lucide-react';

interface SetupScreenProps {
  onStartGame: (config: GameConfig) => void;
  /** Present when there is an unfinished game to go back to. */
  onResume?: () => void;
  /** Opens Learn to Play. */
  onLearn?: () => void;
}

const sampleTiles: TileType[] = [
  { type: 'suited', suit: 'bam', value: 1, id: 'sample_bam1' },
  { type: 'suited', suit: 'crak', value: 5, id: 'sample_crak5' },
  { type: 'suited', suit: 'dot', value: 9, id: 'sample_dot9' },
  { type: 'wind', direction: 'north', id: 'sample_north' },
  { type: 'dragon', color: 'red', id: 'sample_red' },
  { type: 'special', specialType: 'joker', number: 1, id: 'sample_joker' },
  { type: 'special', specialType: 'flower', number: 1, id: 'sample_flower' },
];

export function SetupScreen({ onStartGame, onResume, onLearn }: SetupScreenProps) {
  const [lessonsDone] = useState(() => loadLearnProgress().done.length);
  // Start from the choices made last time.
  const [saved] = useState(() => loadSettings() ?? {});
  const [playerCount, setPlayerCount] = useState<1 | 2 | 3 | 4>(saved.playerCount ?? 4);
  const [jokerCount, setJokerCount] = useState<8 | 10 | 12>(saved.jokerCount ?? 8);
  const [flowerCount, setFlowerCount] = useState<8 | 10 | 12>(saved.flowerCount ?? 8);
  const [blankCount, setBlankCount] = useState<0 | 2 | 4 | 6 | 8>(saved.blankCount ?? 0);
  const [botSkillLevel, setBotSkillLevel] = useState<1 | 2 | 3 | 4 | 5>(saved.botSkillLevel ?? 3);
  const [tipsEnabled, setTipsEnabled] = useState(saved.tipsEnabled ?? false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const totalTiles = useMemo(() => 136 + jokerCount + flowerCount + blankCount, [jokerCount, flowerCount, blankCount]);
  const isValid = true;

  const handleStart = () => {
    if (!isValid) return;
    onStartGame({ playerCount, jokerCount, flowerCount, blankCount, totalTiles, botSkillLevel, tipsEnabled });
  };

  // One line that says what Start Game will deal; the choices fold away below it.
  const skillName = ['Beginner', 'Intermediate', 'Advanced', 'Expert', 'Master'][botSkillLevel - 1];
  const tableSummary = [
    playerCount === 1 ? 'Solo' : `${playerCount} players`,
    `${jokerCount} Jokers`,
    `${flowerCount} flowers`,
    blankCount === 0 ? 'no blanks' : `${blankCount} blanks`,
    `${skillName} bots`,
    tipsEnabled ? 'tips on' : 'tips off',
  ].join(' · ');

  const modeSummary = {
    1: 'Solo practice deals 13 tiles, runs a solo Charleston against the remaining pile, then continues as draw-and-discard practice.',
    2: 'Two-player uses Siamese rules: no Charleston, 28/27 tile deal, two racks per player, and both racks must eventually Mahjong to win.',
    3: 'Three-player uses the official NMJL flow here: no Charleston, no courtesy pass, East discards to begin play.',
    4: 'Four-player uses the standard Charleston and full table flow.',
  }[playerCount];

  return (
    <div className="otto-page flex flex-col" style={{
      // In home-screen app mode, a navy band sits behind the status bar so its white text stays readable.
      background: 'linear-gradient(#1a2137, #1a2137) top / 100% env(safe-area-inset-top, 0px) no-repeat, #f5eddf',
      paddingTop: 'env(safe-area-inset-top)',
      fontFamily: OTTO.serif, color: OTTO.navy,
    }}>
      {/* Header */}
      <header className="pt-8 pb-4 flex flex-col items-center gap-3 text-center">
        {/* The real OTTO mark, in navy. Never retyped in a font. */}
        <h1 className="sr-only">Otto Online</h1>
        <div role="img" aria-label="Otto" className="w-14 h-14" style={{ ['--fill-0' as string]: OTTO.navy }}>
          <OttoMahjongMark />
        </div>
        <p style={LABEL}>Online American Mahjong practice</p>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center px-4 py-8 max-w-3xl mx-auto w-full">
        {/* Tile Preview */}
        <div className="flex items-center gap-2 mb-8 flex-wrap justify-center">
          {sampleTiles.map((tile) => (
            <TileComponent key={tile.id} tile={tile} size="lg" />
          ))}
          <TileBack size="lg" />
        </div>

        {/* Learn to Play: first thing a new player sees, above the settings */}
        {onLearn && (
          <button onClick={onLearn} className="w-full mb-6 rounded-[16px] p-4 min-h-[52px] flex items-center gap-4 text-left transition-[filter] hover:brightness-[0.97]" style={{ ...QUIET, fontFamily: OTTO.serif }}>
            <span className="flex flex-col gap-1 flex-1 min-w-0">
              <span style={LABEL}>
                {lessonsDone === 0 ? 'New to American Mahjong?' : lessonsDone >= LESSONS.length ? 'Brush up' : 'Keep going'}
              </span>
              <span style={{ fontFamily: OTTO.sans, fontWeight: 300, fontSize: '1.5rem', lineHeight: 1.15, color: OTTO.navy }}>Learn to Play</span>
              <span style={{ fontSize: '0.95rem', color: OTTO.navy }}>
                {lessonsDone === 0 ? '7 short lessons, then a coached game.' : `${lessonsDone} of ${LESSONS.length} lessons done.`}
              </span>
            </span>
            <ArrowRight size={22} className="shrink-0" style={{ color: OTTO.walnut }} aria-hidden="true" />
          </button>
        )}

        {/* Setup Card */}
        <div className="w-full rounded-[16px] p-5 md:p-8" style={{ background: OTTO.paper }}>
          {/* Action first: what you'll get, then Start. The choices fold away. */}
          <h2 className="mb-2" style={{ fontFamily: OTTO.sans, color: OTTO.navy, fontSize: '1.6rem', fontWeight: 300 }}>
            Your table
          </h2>
          <p className="mb-2" style={{ color: OTTO.walnut, fontSize: '1rem', lineHeight: 1.5 }}>{tableSummary}</p>
          {/* Start Button */}
          <div className="flex flex-wrap justify-center gap-3 mt-4">
            {onResume && (
              <button
                onClick={onResume}
                className="min-h-[52px] px-8 rounded-[8px] transition-[filter] hover:brightness-[0.97]"
                style={{ ...QUIET, fontSize: '1rem' }}
              >
                Resume Game
              </button>
            )}
            <button
              onClick={handleStart}
              disabled={!isValid}
              className="min-h-[52px] px-10 rounded-[8px] transition-[filter] hover:brightness-[0.97]"
              style={{ ...PRIMARY, fontSize: '1rem' }}
            >
              Start Game
            </button>
          </div>

          <details className="table-settings mt-4" open={settingsOpen} onToggle={(e) => setSettingsOpen((e.currentTarget as HTMLDetailsElement).open)}>
            <summary className="cursor-pointer select-none min-h-[44px] flex items-center justify-center" style={{ fontFamily: OTTO.sans, fontSize: '1rem', color: OTTO.navy, textDecoration: 'underline', textDecorationColor: OTTO.bronze, textUnderlineOffset: 6, listStyle: 'none' }}>
              {settingsOpen ? 'Done' : 'Change table'}
            </summary>
          <div className="pt-4">

          {/* Player Count */}
          <SettingRow label="Players">
            <OptionGroup
              options={[1, 2, 3, 4]}
              value={playerCount}
              onChange={(v) => setPlayerCount(v as 1 | 2 | 3 | 4)}
              labels={['Solo', '2 Players', '3 Players', '4 Players']}
            />
            <p className="mt-1.5" style={{ color: OTTO.walnut, fontSize: '0.9375rem', lineHeight: 1.5 }}>
              {modeSummary}
            </p>
          </SettingRow>

          {/* Joker Count */}
          <SettingRow label="Jokers">
            <OptionGroup
              options={[8, 10, 12]}
              value={jokerCount}
              onChange={(v) => setJokerCount(v as 8 | 10 | 12)}
              labels={['8 Jokers', '10 Jokers', '12 Jokers']}
            />
          </SettingRow>

          {/* Flower Count */}
          <SettingRow label="Flowers">
            <OptionGroup
              options={[8, 10, 12]}
              value={flowerCount}
              onChange={(v) => setFlowerCount(v as 8 | 10 | 12)}
              labels={['8 Flowers', '10 Flowers', '12 Flowers']}
            />
          </SettingRow>

          {/* Blanks */}
          <SettingRow label="Blanks">
            <OptionGroup
              options={[0, 2, 4, 6, 8]}
              value={blankCount}
              onChange={(v) => setBlankCount(v as 0 | 2 | 4 | 6 | 8)}
              labels={['None', '2 Blanks', '4 Blanks', '6 Blanks', '8 Blanks']}
            />
            <p className="mt-1.5" style={{ color: OTTO.walnut, fontSize: '0.9375rem', lineHeight: 1.5 }}>
              {blankCount === 0
                ? 'Play without blanks, or add some for an extra twist.'
                : 'On your turn, trade a blank for any tile in the discards. Or discard the blank. A blank is never a Joker, cannot pick up a discarded Joker, cannot be passed in the Charleston, and cannot be called once discarded. You cannot declare Mahjong while holding one.'}
            </p>
          </SettingRow>

          {/* Bot Skill Level */}
          <SettingRow label="Bot skill level">
            <OptionGroup
              options={[1, 2, 3, 4, 5]}
              value={botSkillLevel}
              onChange={(v) => setBotSkillLevel(v as 1 | 2 | 3 | 4 | 5)}
              labels={['Beginner', 'Intermediate', 'Advanced', 'Expert', 'Master']}
            />
            <p className="mt-1.5" style={{ color: OTTO.walnut, fontSize: '0.9375rem', lineHeight: 1.5 }}>
              {{
                1: 'Bots play loosely: they may miss calls and sometimes discard valuable tiles, even Jokers.',
                2: 'Bots play casually: they make decent decisions but occasionally miss opportunities.',
                3: 'Bots play solidly: they protect pairs, keep Jokers, and call reliably.',
                4: 'Bots play sharply: they value Joker economy and make precise discard decisions.',
                5: 'Bots play masterfully: near-optimal tile evaluation with minimal randomness.',
              }[botSkillLevel]}
            </p>
          </SettingRow>

          {/* New Player Tips */}
          <SettingRow label="New player tips">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setTipsEnabled(!tipsEnabled)}
                role="switch"
                aria-checked={tipsEnabled}
                aria-pressed={tipsEnabled}
                aria-label="New Player Tips"
                className="relative flex items-center"
                style={{ width: 56, height: 44, background: 'transparent', cursor: 'pointer', border: 'none', padding: 0 }}
              >
                <span aria-hidden="true" className="absolute inset-x-0 rounded-full" style={{ top: 9, height: 26, background: tipsEnabled ? OTTO.forest : 'rgba(26,33,55,0.15)', transition: 'background 0.2s ease' }} />
                <div
                  className="absolute rounded-full transition-all"
                  style={{
                    top: 11,
                    width: 22,
                    height: 22,
                    background: OTTO.paper,
                    boxShadow: '0 1px 4px rgba(12,16,26,0.2)',
                    left: tipsEnabled ? 32 : 2,
                    transition: 'left 0.2s ease',
                  }}
                />
              </button>
              <span style={{
                color: tipsEnabled ? '#163224' : '#694131',
                fontSize: '0.8rem',
                fontWeight: tipsEnabled ? 600 : 400,
                fontFamily: "'Jost', sans-serif",
              }}>
                {tipsEnabled ? 'Tips on' : 'Tips off'}
              </span>
            </div>
            <p className="mt-1.5" style={{ color: OTTO.walnut, fontSize: '0.9375rem', lineHeight: 1.5 }}>
              {tipsEnabled
                ? 'Helpful hints are active! The call timer is extended to 20 seconds, and action buttons will glow when key plays are available. Like Joker Exchanges you might miss.'
                : 'Turn on tips for guided hints during gameplay. Great for learning American Mahjong!'}
            </p>
          </SettingRow>

          {/* Summary */}
          <div className="mt-6 p-4 rounded-md" style={{ background: '#f5eddf' }}>
            <div className="flex flex-wrap justify-between gap-2" style={{ fontSize: '0.85rem' }}>
              <span style={{ color: '#694131' }}>
                Suited and honor tiles: <strong style={{ color: '#1a2137' }}>136</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Jokers: <strong style={{ color: '#1a2137' }}>{jokerCount}</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Flowers: <strong style={{ color: '#1a2137' }}>{flowerCount}</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Blanks: <strong style={{ color: '#1a2137' }}>{blankCount}</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Total: <strong style={{ color: isValid ? '#163224' : '#694131' }}>
                  {totalTiles}
                </strong>
              </span>
            </div>
            {!isValid && (
              <p className="mt-2" style={{ color: '#694131', fontSize: '0.8rem' }}>
                Too many special tiles for the selected set size. Please reduce jokers or flowers, or increase the tile set.
              </p>
            )}
          </div>

          </div>
          </details>
        </div>

        {/* Tile Key */}
        <div className="w-full mt-8 p-4 sm:p-6 rounded-[16px]" style={{ background: OTTO.paper }}>
          <h3 className="mb-3" style={{ fontFamily: OTTO.sans, color: OTTO.navy, fontSize: '1.35rem', fontWeight: 300 }}>
            Tile key
          </h3>
          <TileKey showBlanks={blankCount > 0} />
        </div>

        {/* Instructions */}
        <div className="w-full mt-8 px-1 sm:px-6">
          <h3 className="mb-3" style={{ fontFamily: OTTO.sans, color: OTTO.navy, fontSize: '1.35rem', fontWeight: 300 }}>
            How to play
          </h3>
          <div className="space-y-2" style={{ color: OTTO.navy, fontSize: '1.0625rem', lineHeight: 1.5 }}>
            <p><strong style={{ color: '#1a2137' }}>Goal:</strong> Be the first to complete a winning hand of matched sets (Pungs, Kongs, Quints) and pairs.</p>
            <p><strong style={{ color: '#1a2137' }}>Drawing:</strong> On your turn, draw a tile from the wall and discard one you don't need.</p>
            <p><strong style={{ color: '#1a2137' }}>Calling:</strong> When an opponent discards, you can "Call" to claim the tile if you have matching tiles to make an exposure.</p>
            <p><strong style={{ color: '#1a2137' }}>Jokers:</strong> Jokers are wild and can substitute for any tile in a group of 3 or more.</p>
            <p><strong style={{ color: '#1a2137' }}>Practice:</strong> AI opponents will play alongside you. Perfect for learning!</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 text-center" style={{ ...LABEL }}>
        <p>Online American Mahjong practice</p>
      </footer>
    </div>
  );
}


interface SettingRowProps {
  label: string;
  children: React.ReactNode;
}

function SettingRow({ label, children }: SettingRowProps) {
  return (
    <div className="mb-5">
      <label className="block mb-2" style={LABEL}>
        {label}
      </label>
      {children}
    </div>
  );
}

interface OptionGroupProps {
  options: number[];
  value: number;
  onChange: (value: number) => void;
  labels: string[];
}

function OptionGroup({ options, value, onChange, labels }: OptionGroupProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt, i) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          aria-pressed={value === opt}
          className="min-h-[44px] px-4 rounded-[8px] transition-[filter] hover:brightness-[0.97]"
          style={{ ...(value === opt ? PRESSED : QUIET), fontSize: '0.95rem', fontWeight: 400, cursor: 'pointer' }}
        >
          {labels[i]}
        </button>
      ))}
    </div>
  );
}
