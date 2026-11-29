import React, { useState } from 'react';
import { GameConfig } from './types';
import { SetupScreen } from './components/SetupScreen';
import { GameBoard } from './components/GameBoard';
import { loadSavedGame, saveSettings, clearSavedGame, type SavedGame } from './storage';

type Screen = 'setup' | 'game';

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
  // A game left unfinished (e.g. the phone reloaded the tab) picks up where it was.
  const [resume, setResume] = useState<SavedGame | null>(() => loadSavedGame());
  const [screen, setScreen] = useState<Screen>(() => (resume ? 'game' : 'setup'));
  const [gameConfig, setGameConfig] = useState<GameConfig | null>(() => resume?.config ?? null);

  const handleStartGame = (config: GameConfig) => {
    saveSettings(config);
    clearSavedGame();
    setResume(null);
    setGameConfig(config);
    setScreen('game');
  };

  const handleResume = () => {
    const saved = loadSavedGame();
    if (!saved) return;
    setResume(saved);
    setGameConfig(saved.config);
    setScreen('game');
  };

  const handleBackToSetup = () => {
    setScreen('setup');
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

  return <SetupScreen onStartGame={handleStartGame} onResume={loadSavedGame() ? handleResume : undefined} />;
}
