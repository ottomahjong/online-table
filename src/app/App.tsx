import React, { useState } from 'react';
import { GameConfig } from './types';
import { SetupScreen } from './components/SetupScreen';
import { GameBoard } from './components/GameBoard';
import { FrontDoor } from './components/FrontDoor';
import { FirstTable } from './components/FirstTable';
import { LearnScreen } from './components/LearnScreen';
import { FindLineScreen } from './components/FindLineScreen';
import { loadSavedGame, saveSettings, clearSavedGame, isFreshSave, loadSettings, loadFindLine, type SavedGame } from './storage';
import { todayKey } from './learn/findLine';

type Screen = 'home' | 'setup' | 'game' | 'learn' | 'daily' | 'practice' | 'first';

/**
 * Safety net for a saved game that can't be played (e.g. saved by an older
 * version): drop it and go back to setup instead of failing on every visit.
 */
class GameErrorBoundary extends React.Component<{ onReset: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) {
    console.error('Game failed to load; starting fresh.', error);
    clearSavedGame();
    this.props.onReset();
  }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function App() {
  // A tab the phone reloaded a few minutes ago goes straight back into its game.
  // Any older unfinished game waits on setup as Resume Game, so a fresh visit
  // always opens on the front door.
  const [resume, setResume] = useState<SavedGame | null>(() => { const s = loadSavedGame(); return isFreshSave(s) ? s : null; });
  const [screen, setScreen] = useState<Screen>(() => (resume ? 'game' : 'home'));
  const [firstFrom, setFirstFrom] = useState<'home' | 'learn'>('home');
  const [gameConfig, setGameConfig] = useState<GameConfig | null>(() => resume?.config ?? null);

  const handleStartGame = (config: GameConfig) => {
    saveSettings(config);
    clearSavedGame();
    setResume(null);
    setGameConfig(config);
    setScreen('game');
  };

  // A coached game: four players, friendly bots, tips on, and coach notes. It
  // doesn't overwrite the player's saved setup choices.
  const handlePlayCoached = () => {
    clearSavedGame();
    setResume(null);
    setGameConfig({ playerCount: 4, jokerCount: 8, flowerCount: 8, blankCount: 0, totalTiles: 152, botSkillLevel: 2, tipsEnabled: true, coach: true });
    setScreen('game');
  };

  const handleResume = () => {
    const saved = loadSavedGame();
    if (!saved) return;
    setResume(saved);
    setGameConfig(saved.config);
    setScreen('game');
  };

  // One tap from the front door: deal with the table settings used last time.
  const handleQuickPlay = () => {
    const s = loadSettings() ?? {};
    const jokerCount = s.jokerCount ?? 8, flowerCount = s.flowerCount ?? 8, blankCount = s.blankCount ?? 0;
    handleStartGame({
      playerCount: s.playerCount ?? 4, jokerCount, flowerCount, blankCount, totalTiles: 136 + jokerCount + flowerCount + blankCount,
      botSkillLevel: s.botSkillLevel ?? 3, tipsEnabled: s.tipsEnabled ?? false,
    });
  };

  const handleBackToSetup = () => {
    setScreen('home');
    setGameConfig(null);
    setResume(null);
  };

  if (screen === 'game' && gameConfig) {
    return (
      <GameErrorBoundary onReset={handleBackToSetup}>
        <GameBoard config={gameConfig} resume={resume} onBackToSetup={handleBackToSetup} />
      </GameErrorBoundary>
    );
  }

  if (screen === 'learn') {
    return <LearnScreen onBack={handleBackToSetup} onPlayCoached={handlePlayCoached} onFindLine={() => setScreen('practice')} onFirstTable={() => { setFirstFrom('learn'); setScreen('first'); }} />;
  }

  if (screen === 'first') {
    return <FirstTable onBack={() => setScreen(firstFrom)} backLabel={firstFrom === 'home' ? 'Home' : 'Lessons'} onFinished={() => setScreen('learn')} />;
  }

  if (screen === 'daily' || screen === 'practice') {
    const back = screen === 'daily' ? handleBackToSetup : () => setScreen('learn');
    return <FindLineScreen key={screen} mode={screen} onBack={back} backLabel={screen === 'daily' ? 'Home' : 'Lessons'} />;
  }

  if (screen === 'home') {
    return <FrontDoor
      onLearn={() => { setFirstFrom('home'); setScreen('first'); }}
      onPlay={handleQuickPlay}
      onResume={loadSavedGame() ? handleResume : undefined}
      onDaily={() => setScreen('daily')}
      onLessons={() => setScreen('learn')}
      onSettings={() => setScreen('setup')}
      dailyDone={!!loadFindLine().daily[todayKey()]}
    />;
  }

  return <SetupScreen onBack={() => setScreen('home')} onStartGame={handleStartGame} onResume={loadSavedGame() ? handleResume : undefined} onLearn={() => setScreen('learn')} onDaily={() => setScreen('daily')} />;
}
