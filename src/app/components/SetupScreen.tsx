import React, { useState, useMemo } from 'react';
import { GameConfig } from '../types';
import { TileComponent, TileBack } from './Tile';
import { TileKey } from './TileKey';
import type { Tile as TileType } from '../types';
import { loadSettings, loadLearnProgress } from '../storage';
import { LESSONS } from '../learn/lessons';
import { BRAND, PRIMARY_BUTTON, SECONDARY_BUTTON, LABEL, DISPLAY } from '../brand';

const markUrl = new URL('../../assets/brand/mark-bronze.svg', import.meta.url).href;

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

  const totalTiles = useMemo(() => 136 + jokerCount + flowerCount + blankCount, [jokerCount, flowerCount, blankCount]);
  const isValid = true;

  const handleStart = () => {
    if (!isValid) return;
    onStartGame({ playerCount, jokerCount, flowerCount, blankCount, totalTiles, botSkillLevel, tipsEnabled });
  };

  const modeSummary = {
    1: 'Solo practice deals 13 tiles, runs a solo Charleston against the remaining pile, then continues as draw-and-discard practice.',
    2: 'Two-player uses Siamese rules: no Charleston, 28/27 tile deal, two racks per player, and both racks must eventually Mahjong to win.',
    3: 'Three-player uses the official NMJL flow here: no Charleston, no courtesy pass, East discards to begin play.',
    4: 'Four-player uses the standard Charleston and full table flow.',
  }[playerCount];

  return (
    <div className="otto-page flex flex-col" style={{
      // In home-screen app mode, a navy band sits behind the status bar so its white text stays readable.
      background: 'linear-gradient(#1A2137, #1A2137) top / 100% env(safe-area-inset-top, 0px) no-repeat, #F5EDDF',
      color: BRAND.navy,
      paddingTop: 'env(safe-area-inset-top)',
      fontFamily: "'Jost', sans-serif",
    }}>
      {/* Header: OTTO mark plus label, same bar as Gather. Never retype the logo. */}
      <header className="flex items-center gap-3.5" style={{ background: BRAND.navy, padding: '22px 22px' }}>
        <img src={markUrl} alt="OTTO" style={{ height: 44, width: 'auto' }} />
        <span style={{ fontFamily: BRAND.sans, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: BRAND.tint }}>
          Online Table
        </span>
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
          <button onClick={onLearn} className="w-full mb-6 rounded-lg p-4 flex items-center gap-4 text-left transition-all hover:brightness-[0.98]" style={{
            background: '#1A2137', color: '#FFFAF0', boxShadow: '0 4px 16px rgba(26, 33, 55,0.18)',
          }}>
            <span className="flex flex-col gap-0.5 flex-1 min-w-0">
              <span style={{ ...LABEL, color: BRAND.tint }}>
                {lessonsDone === 0 ? 'New to American Mahjong?' : lessonsDone >= LESSONS.length ? 'Brush up' : 'Keep going'}
              </span>
              <span style={{ fontSize: '1.6rem', fontWeight: 300, lineHeight: 1.15 }}>Learn to play</span>
              <span style={{ fontFamily: BRAND.serif, fontSize: '0.95rem', color: 'rgba(245,237,223,0.8)' }}>
                {lessonsDone === 0 ? '7 short lessons, then a coached game.' : `${lessonsDone} of ${LESSONS.length} lessons done.`}
              </span>
            </span>
            <span className="shrink-0 h-11 px-4 rounded-md flex items-center" style={{ ...SECONDARY_BUTTON, background: 'rgba(245,237,223,0.12)', fontSize: 12 }}>
              {lessonsDone === 0 ? 'Start' : 'Open'}
            </span>
          </button>
        )}

        {/* Setup Card */}
        <div className="w-full rounded-lg border p-6 md:p-8" style={{
          background: '#FFFAF0',
          borderColor: 'rgba(26, 33, 55, 0.1)',
          boxShadow: '0 4px 24px rgba(26, 33, 55, 0.08)',
        }}>
          <h2 className="mb-6" style={{ ...DISPLAY, fontSize: '2rem' }}>
            Your table
          </h2>

          {/* Player Count */}
          <SettingRow label="Players">
            <OptionGroup
              options={[1, 2, 3, 4]}
              value={playerCount}
              onChange={(v) => setPlayerCount(v as 1 | 2 | 3 | 4)}
              labels={['Solo', '2 Players', '3 Players', '4 Players']}
            />
            <p className="mt-1.5" style={{ color: 'rgba(26,33,55,0.8)', fontFamily: BRAND.serif, fontSize: '0.875rem', lineHeight: 1.45 }}>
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
            <p className="mt-1.5" style={{ color: 'rgba(26,33,55,0.8)', fontFamily: BRAND.serif, fontSize: '0.875rem', lineHeight: 1.45 }}>
              {blankCount === 0
                ? 'Play without blanks, or add some for an extra twist.'
                : 'On your turn, trade a blank for any tile in the discards, or discard the blank. A blank is never a Joker, cannot pick up a discarded Joker, cannot be passed in the Charleston, and cannot be called once discarded. You cannot declare Mahjong while holding one.'}
            </p>
          </SettingRow>

          {/* Bot Skill Level */}
          <SettingRow label="Computer players">
            <OptionGroup
              options={[1, 2, 3, 4, 5]}
              value={botSkillLevel}
              onChange={(v) => setBotSkillLevel(v as 1 | 2 | 3 | 4 | 5)}
              labels={['Beginner', 'Intermediate', 'Advanced', 'Expert', 'Master']}
            />
            <p className="mt-1.5" style={{ color: 'rgba(26,33,55,0.8)', fontFamily: BRAND.serif, fontSize: '0.875rem', lineHeight: 1.45 }}>
              {{
                1: 'Loose play. They miss calls and sometimes throw away good tiles, even Jokers.',
                2: 'Casual play. Sound choices, with the odd missed chance.',
                3: 'Solid play. They protect pairs, keep Jokers and call reliably.',
                4: 'Sharp play. They spend Jokers carefully and discard with precision.',
                5: 'Near-perfect play with very little luck involved.',
              }[botSkillLevel]}
            </p>
          </SettingRow>

          {/* New Player Tips */}
          <SettingRow label="Tips">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setTipsEnabled(!tipsEnabled)}
                role="switch"
                aria-checked={tipsEnabled}
                aria-pressed={tipsEnabled}
                aria-label="New Player Tips"
                className="relative rounded-full transition-all"
                style={{
                  width: 48,
                  height: 26,
                  background: tipsEnabled ? '#163224' : 'rgba(26, 33, 55, 0.15)',
                  cursor: 'pointer',
                  border: 'none',
                  padding: 0,
                }}
              >
                <div
                  className="absolute top-0.5 rounded-full transition-all"
                  style={{
                    width: 22,
                    height: 22,
                    background: '#FFFAF0',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
                    left: tipsEnabled ? 24 : 2,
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
            <p className="mt-1.5" style={{ color: 'rgba(26,33,55,0.8)', fontFamily: BRAND.serif, fontSize: '0.875rem', lineHeight: 1.45 }}>
              {tipsEnabled
                ? 'Tips are on. You get 20 seconds to call, and buttons glow when a key play is open, like a Joker Exchange.'
                : 'Turn on tips for hints while you play.'}
            </p>
          </SettingRow>

          {/* Summary */}
          <div className="mt-6 p-4 rounded-md" style={{ background: '#F5EDDF' }}>
            <div className="flex flex-wrap justify-between gap-2" style={{ fontSize: '0.85rem' }}>
              <span style={{ color: '#694131' }}>
                Suited & Honor Tiles: <strong style={{ color: '#1A2137' }}>136</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Jokers: <strong style={{ color: '#1A2137' }}>{jokerCount}</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Flowers: <strong style={{ color: '#1A2137' }}>{flowerCount}</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Blanks: <strong style={{ color: '#1A2137' }}>{blankCount}</strong>
              </span>
              <span style={{ color: '#694131' }}>
                Total: <strong style={{ color: isValid ? '#163224' : '#AF6B4F' }}>
                  {totalTiles}
                </strong>
              </span>
            </div>
            {!isValid && (
              <p className="mt-2" style={{ color: '#AF6B4F', fontSize: '0.8rem' }}>
                Too many special tiles for the selected set size. Please reduce jokers or flowers, or increase the tile set.
              </p>
            )}
          </div>

          {/* Start Button */}
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            {onResume && (
              <button
                onClick={onResume}
                className="px-8 rounded-lg transition-all"
                style={{ ...SECONDARY_BUTTON, height: 52, fontSize: 14 }}
              >
                Resume game
              </button>
            )}
            <button
              onClick={handleStart}
              disabled={!isValid}
              className="px-8 rounded-lg transition-all"
              style={{ ...PRIMARY_BUTTON, height: 52, fontSize: 14, cursor: isValid ? 'pointer' : 'not-allowed', opacity: isValid ? 1 : 0.5 }}
            >
              Deal
            </button>
          </div>
        </div>

        {/* Tile Key */}
        <div className="w-full mt-8 p-3 sm:p-6 rounded-lg" style={{ background: '#FFFAF0', border: '1px solid rgba(26, 33, 55, 0.1)' }}>
          <h3 className="mb-3" style={{ ...DISPLAY, fontSize: '1.6rem' }}>
            Tile key
          </h3>
          <TileKey showBlanks={blankCount > 0} />
        </div>

        {/* Instructions */}
        <div className="w-full mt-8 p-6 rounded-lg" style={{ background: 'rgba(26, 33, 55, 0.04)', border: '1px solid rgba(26, 33, 55, 0.08)' }}>
          <h3 className="mb-3" style={{ ...DISPLAY, fontSize: '1.6rem' }}>
            How to play
          </h3>
          <div className="space-y-2" style={{ color: BRAND.navy, fontFamily: BRAND.serif, fontSize: '0.95rem', lineHeight: 1.55 }}>
            <p>Mahjong began in China in the 1800s. American Mahjong grew from it in the 1920s.</p>
            <p><strong style={{ color: '#1A2137' }}>Goal:</strong> Be the first to complete a winning hand of matched sets (Pungs, Kongs, Quints) and pairs.</p>
            <p><strong style={{ color: '#1A2137' }}>Drawing:</strong> On your turn, draw a tile from the wall and discard one you don't need.</p>
            <p><strong style={{ color: '#1A2137' }}>Calling:</strong> When someone discards a tile you can use, tap Call to take it and show the group.</p>
            <p><strong style={{ color: '#1A2137' }}>Jokers:</strong> Jokers are wild and can substitute for any tile in a group of 3 or more.</p>
            <p><strong style={{ color: '#1A2137' }}>Practice:</strong> Three computer players fill the table, so you can play any time.</p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-4 text-center" style={{ ...LABEL }}>
        <p>OTTO Online Table &middot; American Mahjong practice</p>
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
          className="px-4 rounded-lg transition-all"
          style={{
            minHeight: 44,
            background: value === opt ? BRAND.navy : 'rgba(26,33,55,0.06)',
            color: value === opt ? BRAND.ivory : BRAND.navy,
            border: 0,
            fontFamily: BRAND.sans,
            fontSize: '0.9rem',
            fontWeight: 400,
            cursor: 'pointer',
          }}
        >
          {labels[i]}
        </button>
      ))}
    </div>
  );
}
