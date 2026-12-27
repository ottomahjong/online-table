import React, { useState, useMemo } from 'react';
import { GameConfig } from '../types';
import { TileKey } from './TileKey';
import { loadSettings, loadLearnProgress, loadFindLine } from '../storage';
import { LESSONS } from '../learn/lessons';
import { todayKey } from '../learn/findLine';
import { OTTO, PRIMARY, QUIET, PRESSED, LABEL } from '../otto';
import { OttoBar } from './OttoBar';

interface SetupScreenProps {
  /** Back to the front door. */
  onBack?: () => void;
  onStartGame: (config: GameConfig) => void;
  /** Present when there is an unfinished game to go back to. */
  onResume?: () => void;
  /** Opens Learn to Play. */
  onLearn?: () => void;
  /** Opens today's Find your line hand. */
  onDaily?: () => void;
}

// Gather's pieces: the text link and the row.
const TEXT_LINK: React.CSSProperties = { fontFamily: OTTO.sans, fontSize: 15, color: OTTO.navy, textDecoration: 'underline', textDecorationColor: OTTO.bronze, textUnderlineOffset: 6 };
const ROW: React.CSSProperties = { background: OTTO.paper, fontFamily: OTTO.serif, fontSize: 16, color: OTTO.navy };
const ROW_RIGHT: React.CSSProperties = { fontFamily: OTTO.serif, fontSize: 14, color: OTTO.walnut };

export function SetupScreen({ onBack, onStartGame, onResume, onLearn, onDaily }: SetupScreenProps) {
  const [lessonsDone] = useState(() => loadLearnProgress().done.length);
  const [dailyDone] = useState(() => !!loadFindLine().daily[todayKey()]);
  // Start from the choices made last time.
  const [saved] = useState(() => loadSettings() ?? {});
  const [playerCount, setPlayerCount] = useState<1 | 2 | 3 | 4>(saved.playerCount ?? 4);
  const [jokerCount, setJokerCount] = useState<8 | 10 | 12>(saved.jokerCount ?? 8);
  const [flowerCount, setFlowerCount] = useState<8 | 10 | 12>(saved.flowerCount ?? 8);
  const [blankCount, setBlankCount] = useState<0 | 2 | 4 | 6 | 8>(saved.blankCount ?? 0);
  const [botSkillLevel, setBotSkillLevel] = useState<1 | 2 | 3 | 4 | 5>(saved.botSkillLevel ?? 3);
  const [tipsEnabled, setTipsEnabled] = useState(saved.tipsEnabled ?? false);
  const [settingsOpen, setSettingsOpen] = useState(!!onBack);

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
    <div className="otto-page flex flex-col" style={{ background: OTTO.ivory, fontFamily: OTTO.serif, color: OTTO.navy }}>
      <OttoBar title={onBack ? undefined : 'Online Table'} onHome={onBack} homeLabel="Otto home" back={onBack ? { label: 'Home', onClick: onBack } : undefined} />

      <main className="flex-1 w-full max-w-[480px] mx-auto px-[22px] pt-7 pb-10 flex flex-col">
        {/* Action first, as in Gather: what you'll get, then one gold button. */}
        <h1 style={{ fontFamily: OTTO.sans, fontWeight: 300, fontSize: 40, lineHeight: 1.05, letterSpacing: '-0.01em', margin: '0 0 10px' }}>
          Your table
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.5, color: OTTO.walnut, margin: '0 0 20px', textWrap: 'pretty' as never }}>{tableSummary}</p>

        <div className="flex flex-col gap-3">
          <button onClick={onResume ?? handleStart} className="otto-btn w-full h-[52px] rounded-[8px] transition-[filter] hover:brightness-[0.97]" style={PRIMARY}>
            {onResume ? 'Resume Game' : 'Start Game'}
          </button>
          {onResume && (
            <button onClick={handleStart} className="otto-btn w-full h-[52px] rounded-[8px] transition-[filter] hover:brightness-[0.97]" style={QUIET}>
              Start Game
            </button>
          )}
        </div>

        <details className="table-settings mt-2" open={settingsOpen} onToggle={(e) => setSettingsOpen((e.currentTarget as HTMLDetailsElement).open)}>
          <summary className="cursor-pointer select-none min-h-[44px] inline-flex items-center" style={TEXT_LINK}>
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

          </div>
        </details>

        {/* Everything else is a row, the way Gather lists things. */}
        <div className="mt-8 flex flex-col">
          {onDaily && (
            <button onClick={onDaily} className="w-full min-h-[52px] px-4 flex items-center justify-between gap-12 text-left rounded-t-[8px]" style={{ ...ROW, borderBottom: '1px solid rgba(26,33,55,0.08)' }}>
              <span>Daily hand</span>
              <span className="whitespace-nowrap" style={ROW_RIGHT}>{dailyDone ? 'Done today ✓' : 'Find your line ›'}</span>
            </button>
          )}
          {onLearn && (
            <button onClick={onLearn} className={`w-full min-h-[52px] px-4 flex items-center justify-between gap-12 text-left ${onDaily ? '' : 'rounded-t-[8px]'}`} style={ROW}>
              <span>Learn to Play</span>
              <span className="whitespace-nowrap" style={ROW_RIGHT}>
                {lessonsDone === 0 ? '7 short lessons' : lessonsDone >= LESSONS.length ? 'All done' : `${lessonsDone} of ${LESSONS.length} done`} ›
              </span>
            </button>
          )}
          <details className="setup-ref overflow-hidden" style={{ ...ROW, borderRadius: onLearn ? '0 0 8px 8px' : 8, borderTop: onLearn ? '1px solid rgba(26,33,55,0.08)' : undefined }} >
            <summary className="w-full min-h-[52px] px-4 flex items-center justify-between gap-12 cursor-pointer" style={{ listStyle: 'none' }}>
              <span>Tile key & how to play</span>
              <span style={ROW_RIGHT}>›</span>
            </summary>
            <div className="px-4 pb-5 flex flex-col gap-5">
              <p style={{ fontSize: 16, lineHeight: 1.5 }}>Mahjong began in China in the 1800s. American Mahjong grew from it in the 1920s.</p>
              <TileKey showBlanks={blankCount > 0} />
              <div className="flex flex-col gap-2" style={{ fontSize: 16, lineHeight: 1.5 }}>
                <p><strong>Goal:</strong> be the first to hold 14 tiles that match one hand on the card.</p>
                <p><strong>Your turn:</strong> draw a tile, then discard one.</p>
                <p><strong>Calling:</strong> when someone discards a tile you need for a group, call it.</p>
                <p><strong>Jokers:</strong> wild in any group of 3 or more.</p>
              </div>
            </div>
          </details>
        </div>
      </main>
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
