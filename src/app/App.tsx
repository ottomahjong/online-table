import React, { useState } from 'react';
import { GameConfig } from './types';
import { SetupScreen } from './components/SetupScreen';
import { GameBoard } from './components/GameBoard';
import { loadSavedGame, saveSettings, clearSavedGame, type SavedGame } from './storage';

type Screen = 'setup' | 'game';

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
    return <GameBoard config={gameConfig} resume={resume} onBackToSetup={handleBackToSetup} />;
  }

  return <SetupScreen onStartGame={handleStartGame} onResume={loadSavedGame() ? handleResume : undefined} />;
}
