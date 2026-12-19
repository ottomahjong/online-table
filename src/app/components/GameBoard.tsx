import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, GameConfig, Tile as TileType, getTileName } from '../types';
import { createGame, drawTile, discardTile, sortHand, sortHandRack, aiTurn, getCallOptions, CallGroupSize, CallOption, CharlestonDirection, blankTrade, canTakeWithBlank, findValidJokerExchanges, executeJokerExchange, JokerExchangeOption, getPassTarget, isSiameseMode, isRackLocked, swapTileBetweenRacks, siamesePickDrawRack, declareMahjong, canClaimMahjongOnDiscard, resolveDiscardClaims, executeCharlestonRound, executeCourtesyPass } from '../gameLogic';
import { TileComponent, TileBack, tileLift } from './Tile';
import { NMJLCard, PlanHand, PatternDisplayCompact } from './NMJLCard';
import { DraggableHandTile } from './DraggableHandTile';
import { GameOverModal } from './GameOverModal';
import { AnalyzePanel } from './AnalyzePanel';
import { TileKey } from './TileKey';
import { CoachMark, type CoachStep } from './CoachMark';
import { CheatSheet } from './CheatSheet';
import { assessCall, tileKeyToLabel } from '../analyzer';
import { rankPlans } from '../handMatcher';
import { saveGame, clearSavedGame, type SavedGame } from '../storage';
import { HelpCircle, RotateCcw, BookOpen, ArrowRight, ArrowUp, ArrowLeft, Lightbulb, ArrowUpDown, Pause, Play, Smartphone } from 'lucide-react';
const DISCARD_CALL_WINDOW_SECONDS = 20;
const OPPONENT_DECISION_SECONDS = 10;
const HUMAN_DRAW_DELAY_MS = 500;
const CHARLESTON_PASS_DELAY_MS = 1200;
const CHARLESTON_COMPLETE_DELAY_MS = 600;
// How long the table pauses on a discard nobody at the table can use: your own
// discard (only bots can claim it, and they decide at once), or a bot's discard
// you have no call or Mahjong for. Long enough to see the tile land.
const OWN_DISCARD_PAUSE_MS = 800;
const NOTHING_TO_CALL_PAUSE_MS = 1500;

// End-to-end tests set window.__OTTO_E2E__ before the app loads: they read the
// game state from it and can speed up the table's waits. Unused in normal play.
type E2EHook = { timeScale?: number; state?: unknown };
const e2eHook = (): E2EHook | undefined =>
  typeof window === 'undefined' ? undefined : (window as unknown as { __OTTO_E2E__?: E2EHook }).__OTTO_E2E__;

type PendingActionKind =
  | 'call-window'
  | 'human-draw'
  | 'ai-turn'
  | 'charleston-next-pass'
  | 'charleston-start-playing';

interface PendingAction {
  kind: PendingActionKind;
  remainingMs: number;
  totalMs: number;
}

const CHARLESTON_STEPS: { direction: CharlestonDirection; label: string; group: string }[] = [
  { direction: 'right', label: 'Pass Right', group: 'First Charleston' },
  { direction: 'across', label: 'Pass Across', group: 'First Charleston' },
  { direction: 'left', label: 'Pass Left', group: 'First Charleston' },
  { direction: 'left', label: 'Pass Left', group: 'Second Charleston' },
  { direction: 'across', label: 'Pass Across', group: 'Second Charleston' },
  { direction: 'right', label: 'Pass Right', group: 'Second Charleston' },
];

/** Blind passes are allowed on the last pass of each Charleston (3rd and 6th). */
function isBlindPassStep(step: number, playerCount: number): boolean {
  return playerCount >= 3 && (step === 2 || step === 5);
}

// Player controls: every button shares one height and stays on one line.
const CTRL_BTN = 'h-11 px-2 wide:px-3 shrink-0 rounded-lg text-[0.66rem] wide:text-[0.72rem] font-bold uppercase tracking-[0.04em] wide:tracking-[0.12em] whitespace-nowrap flex items-center justify-center gap-1 transition-all';
// Width of each side-opponent column on phones: rack strip + seat label, and with an exposure column.
const MOBILE_SIDE_COL = 30;
const MOBILE_SIDE_COL_EXPOSED = 56;
// Rack row height: lg tile (76) + room for a raised (selected) tile (14) + padding (16), so the bar never jumps.
const RACK_ROW_MIN_HEIGHT = 106;
const RACK_GAP = 2;

interface GameBoardProps {
  config: GameConfig;
  /** An unfinished game to pick up again. */
  resume?: SavedGame | null;
  onBackToSetup: () => void;
}

export function GameBoard({ config, resume, onBackToSetup }: GameBoardProps) {
  const [game, setGame] = useState<GameState>(() => resume?.game ?? createGame(config));
  const [showHelp, setShowHelp] = useState(false);
  const [showNMJL, setShowNMJL] = useState(false);
  const [showAnalyze, setShowAnalyze] = useState(false);
  const [analyzeHoverId, setAnalyzeHoverId] = useState<string | null>(null);
  const rackScrollRef = useRef<HTMLDivElement | null>(null);
  const discardPoolRef = useRef<HTMLDivElement | null>(null);
  const [callCountdown, setCallCountdown] = useState<number | null>(null);
  const [planHands, setPlanHands] = useState<(PlanHand | null)[]>(() => (resume?.planHands as (PlanHand | null)[]) ?? [null, null, null]);
  const [playerBarHeight, setPlayerBarHeight] = useState(0);
  const playerBarRef = useRef<HTMLDivElement | null>(null);
  const actionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const actionDeadlineRef = useRef<number | null>(null);
  const pendingActionRef = useRef<PendingAction | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  // A phone turned sideways covers the table with a note (see .turn-upright),
  // so pause the table then and resume once it is upright, unless the player
  // had paused it themselves.
  const pausedForTurnRef = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia?.('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)');
    if (!mq) return;
    const apply = () => {
      if (mq.matches) {
        setIsPaused(p => { if (!p) pausedForTurnRef.current = true; return true; });
      } else if (pausedForTurnRef.current) {
        pausedForTurnRef.current = false;
        setIsPaused(false);
      }
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  // Coached game: which notes the player has dismissed, and whether one is on screen (it holds the table's timers).
  const [coachSeen, setCoachSeen] = useState<string[]>([]);
  const [coachHold, setCoachHold] = useState(false);
  // Phones and tablets say "Tap"; mouse users "Click".
  const [tapWord] = useState(() => (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 'Tap' : 'Click'));
  useEffect(() => {
    if (!confirmNewGame) return;
    const id = setTimeout(() => setConfirmNewGame(false), 3000);
    return () => clearTimeout(id);
  }, [confirmNewGame]);

  // Charleston state
  // A game saved between passes resumes at the next pass's tile choice.
  const [charlestonSubPhase, setCharlestonSubPhase] = useState<'pre' | 'selecting' | 'passed' | 'optOut' | 'courtesy' | 'done'>(
    () => (resume?.charlestonSubPhase === 'passed' ? 'selecting' : resume?.charlestonSubPhase ?? 'pre'));
  const [charlestonStep, setCharlestonStep] = useState(() => resume?.charlestonStep ?? 0);
  // Charleston selection, by tile id, so sorting or dragging the rack can't move it onto other tiles.
  const [charlestonSelected, setCharlestonSelected] = useState<string[]>([]);
  /** The selected tiles' current rack positions, for the pass functions. */
  const selectedRackIndices = (hand: TileType[]) =>
    charlestonSelected.map(id => hand.findIndex(t => t.id === id)).filter(i => i >= 0);
  const [charlestonReceivedCount, setCharlestonReceivedCount] = useState(0);

  // Blank trade & joker exchange modes
  const [blankTradeMode, setBlankTradeMode] = useState<{ blankIndex: number } | null>(null);
  const [jokerExchangeMode, setJokerExchangeMode] = useState(false);
  const [jokerExchangeOptions, setJokerExchangeOptions] = useState<JokerExchangeOption[]>([]);

  // The game owns the whole screen: reset the scroll left over from the setup
  // page and stop the page behind it from scrolling or showing through.
  useEffect(() => {
    window.scrollTo(0, 0);
    const html = document.documentElement, body = document.body;
    const prev = { htmlOverflow: html.style.overflow, bodyOverflow: body.style.overflow, bodyBg: body.style.background, overscroll: html.style.overscrollBehavior };
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.background = '#1A2137';
    return () => {
      html.style.overflow = prev.htmlOverflow;
      html.style.overscrollBehavior = prev.overscroll;
      body.style.overflow = prev.bodyOverflow;
      body.style.background = prev.bodyBg;
    };
  }, []);

  useEffect(() => {
    const hook = e2eHook();
    if (!hook) return;
    const myTurn = game.phase === 'playing' && game.currentPlayerIndex === 0 && game.turnPhase === 'discarding';
    const canMahjong = myTurn && declareMahjong(game, 0).phase === 'gameOver';
    hook.state = { game, charlestonSubPhase, charlestonStep, charlestonSelected, pendingAction, isPaused, canMahjong, coach: coachKey };
  });

  // Keep the game in the browser so a reload (or the phone dropping the tab) doesn't lose it.
  useEffect(() => {
    if (game.phase === 'gameOver') { clearSavedGame(); return; }
    saveGame({ config, game, charlestonSubPhase, charlestonStep, planHands });
  }, [config, game, charlestonSubPhase, charlestonStep, planHands]);

  // Size the game to the area the browser actually shows. Some phone browsers
  // (Chrome on iPhone) don't resize the page when their address bar shrinks,
  // which left an empty band under the rack.
  const [viewport, setViewport] = useState<{ height: number; top: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => setViewport({
      height: Math.round(vv ? vv.height : window.innerHeight),
      top: Math.round(vv ? vv.offsetTop : 0),
    });
    update();
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  // Width the rack has to work with (the player bar minus the rack's padding).
  const [playerBarWidth, setPlayerBarWidth] = useState(0);

  // Keep the newest discard in view.
  useEffect(() => {
    const el = discardPoolRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [game.discardPool.length]);

  // Bring the tile Analyze is pointing at into view on the rack.
  useEffect(() => {
    if (!analyzeHoverId) return;
    const el = rackScrollRef.current?.querySelector<HTMLElement>(`[data-tile-id="${analyzeHoverId}"]`);
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [analyzeHoverId]);

  // Phones: both side columns take the same width (wider once either side has
  // exposures), so the discard pool and call panel stay on the screen's centre axis.
  const mobileSideWidth = config.playerCount !== 2 && [game.players[1], game.players[3]].some(p => p && p.exposures.length > 0)
    ? MOBILE_SIDE_COL_EXPOSED
    : MOBILE_SIDE_COL;

  const humanPlayer = game.players[0];
  // Rack layout: one row of full-size tiles when 14 fit (wider screens);
  // otherwise 2 rows of 7 (phones). Siamese racks show 7 across and scroll.
  const rackInnerWidth = playerBarWidth > 0 ? playerBarWidth - 16 : 0;
  const rackSingleRow = rackInnerWidth === 0 || rackInnerWidth >= 14 * 56 + 13 * RACK_GAP;
  const rackScale7 = rackInnerWidth > 0 ? Math.min(1, (rackInnerWidth - 6 * RACK_GAP) / (7 * 56)) : 1;
  // Desktop: the single-row rack grows to use the width, capped by screen height.
  // Big screens: tiles grow until the rack spans most of the width or takes
  // about a seventh of the height, so the table fills the window instead of
  // leaving an empty band around a small rack.
  const viewH = viewport?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 800);
  const rackScaleWide = rackSingleRow && rackInnerWidth > 0
    ? Math.max(1, Math.min(1.9, (rackInnerWidth * 0.9 - 13 * RACK_GAP) / (14 * 56), (viewH * 0.15) / 75))
    : 1;
  const rackTileScale = rackSingleRow ? rackScaleWide : rackScale7;
  // Wide screens show discards one size up, so the table's centre carries the game.
  const wideTable = rackSingleRow && rackInnerWidth >= 1100;
  // Selected tiles rise over the space above them; the rack's top padding leaves room for the first row.
  const rackLift = tileLift(rackTileScale);
  const tilesRemaining = game.wall.length;
  const tipsEnabled = config.tipsEnabled;
  const callWindowSeconds = DISCARD_CALL_WINDOW_SECONDS;
  const siamese = config.playerCount === 2;
  const activeRack = game.activeRack ?? 1;
  const rack1Locked = siamese && isRackLocked(humanPlayer, 1);
  const rack2Locked = siamese && isRackLocked(humanPlayer, 2);

  // Joker Exchange tip: detect if valid exchanges exist during human's discarding turn
  const isHumanDiscarding = game.phase === 'playing' && game.currentPlayerIndex === 0 && game.turnPhase === 'discarding';
  const jokerExchangeTipActive = tipsEnabled && isHumanDiscarding && !jokerExchangeMode && findValidJokerExchanges(game).length > 0;

  // Measure player bar height for NMJL modal positioning
  useEffect(() => {
    if (!playerBarRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setPlayerBarHeight(entry.contentRect.height + 3); // +3 for top border
        setPlayerBarWidth(entry.contentRect.width);
      }
    });
    observer.observe(playerBarRef.current);
    return () => observer.disconnect();
  }, []);

  const clearSchedulerRefs = useCallback(() => {
    if (actionTimeoutRef.current) {
      clearTimeout(actionTimeoutRef.current);
      actionTimeoutRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    actionDeadlineRef.current = null;
  }, []);

  const clearPendingAction = useCallback((preserveCountdown = false) => {
    clearSchedulerRefs();
    pendingActionRef.current = null;
    setPendingAction(null);
    if (!preserveCountdown) {
      setCallCountdown(null);
    }
  }, [clearSchedulerRefs]);

  const schedulePendingAction = useCallback((kind: PendingActionKind, baseDelayMs: number) => {
    const delayMs = Math.round(baseDelayMs * (e2eHook()?.timeScale ?? 1));
    const nextAction: PendingAction = {
      kind,
      remainingMs: delayMs,
      totalMs: delayMs,
    };
    pendingActionRef.current = nextAction;
    setPendingAction(nextAction);
    if (kind === 'call-window') {
      setCallCountdown(Math.max(0, Math.ceil(delayMs / 1000)));
    } else {
      setCallCountdown(null);
    }
  }, []);

  // The window closed (or the human passed): bots claim by the rules —
  // Mahjong first, then exposures, next-in-turn breaking ties.
  const resolveCallingPhase = useCallback(() => {
    setGame(prev => resolveDiscardClaims(prev, null));
  }, []);

  const executePendingAction = useCallback((action: PendingAction) => {
    clearPendingAction();

    switch (action.kind) {
      case 'call-window':
        resolveCallingPhase();
        return;
      case 'human-draw':
        setGame(prev => {
          if (prev.phase !== 'playing' || prev.turnPhase !== 'drawing') return prev;
          if (isSiameseMode(prev)) {
            const drawRack = siamesePickDrawRack(prev.players[0]);
            return drawTile({ ...prev, activeRack: drawRack });
          }
          return drawTile(prev);
        });
        return;
      case 'ai-turn':
        setGame(prev => {
          if (prev.phase !== 'playing') return prev;
          const cp = prev.players[prev.currentPlayerIndex];
          if (cp.isHuman) return prev;

          let state = { ...prev };

          if (state.turnPhase === 'drawing') {
            if (isSiameseMode(state)) {
              const drawRack = siamesePickDrawRack(cp);
              state = { ...state, activeRack: drawRack };
            }
            state = drawTile(state);
            if (state.phase !== 'playing') return state;
          }

          if (state.turnPhase === 'discarding') {
            state = aiTurn(state);
          }

          return state;
        });
        return;
      case 'charleston-next-pass':
        setCharlestonSubPhase('selecting');
        setCharlestonReceivedCount(0);
        return;
      case 'charleston-start-playing':
        setCharlestonSubPhase('done');
        setGame(prev => ({
          ...prev,
          phase: 'playing',
          turnPhase: 'discarding',
          message: 'East discards first: select a tile to discard',
        }));
        return;
    }
  }, [clearPendingAction, resolveCallingPhase]);

  useEffect(() => {
    pendingActionRef.current = pendingAction;
  }, [pendingAction]);

  useEffect(() => {
    clearSchedulerRefs();

    if (!pendingAction || isPaused || coachHold) {
      return;
    }

    const deadline = Date.now() + pendingAction.remainingMs;
    actionDeadlineRef.current = deadline;

    if (pendingAction.kind === 'call-window') {
      setCallCountdown(Math.max(0, Math.ceil(pendingAction.remainingMs / 1000)));
      countdownIntervalRef.current = setInterval(() => {
        const remainingMs = Math.max(0, deadline - Date.now());
        const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
        setCallCountdown(remainingSeconds);
      }, 250);
    } else {
      setCallCountdown(null);
    }

    actionTimeoutRef.current = setTimeout(() => {
      executePendingAction(pendingAction);
    }, pendingAction.remainingMs);

    return clearSchedulerRefs;
  }, [pendingAction, isPaused, coachHold, clearSchedulerRefs, executePendingAction]);

  const handlePauseToggle = useCallback(() => {
    if (isPaused) {
      setIsPaused(false);
      return;
    }

    const activeAction = pendingActionRef.current;
    const deadline = actionDeadlineRef.current;

    if (activeAction && deadline !== null) {
      const remainingMs = Math.max(0, deadline - Date.now());
      const pausedAction = { ...activeAction, remainingMs };
      pendingActionRef.current = pausedAction;
      setPendingAction(pausedAction);
      if (pausedAction.kind === 'call-window') {
        setCallCountdown(Math.max(0, Math.ceil(remainingMs / 1000)));
      }
    }

    clearSchedulerRefs();
    setIsPaused(true);
  }, [isPaused, clearSchedulerRefs]);

  const canPauseGame = game.phase === 'playing' || game.phase === 'charleston';

  // Game loop
  useEffect(() => {
    if (game.phase === 'gameOver') {
      clearPendingAction();
      return;
    }

    if (isPaused) {
      return;
    }

    if (game.phase !== 'playing') {
      return;
    }

    const currentPlayer = game.players[game.currentPlayerIndex];

    // === CALLING PHASE ===
    if (game.turnPhase === 'calling') {
      if (pendingActionRef.current?.kind !== 'call-window') {
        const dead = !!game.lastDiscarded && !canTakeWithBlank(game.lastDiscarded);
        const ownDiscard = game.lastDiscardedBy === 0;
        const humanCanUse = !ownDiscard && !dead
          && (getCallOptions(game, 0).length > 0 || canClaimMahjongOnDiscard(game, 0));
        schedulePendingAction('call-window', ownDiscard
          ? OWN_DISCARD_PAUSE_MS
          : humanCanUse ? callWindowSeconds * 1000 : NOTHING_TO_CALL_PAUSE_MS);
      }
      return;
    }

    // === HUMAN DRAWING ===
    if (currentPlayer.isHuman && game.turnPhase === 'drawing') {
      if (pendingActionRef.current?.kind !== 'human-draw') {
        schedulePendingAction('human-draw', HUMAN_DRAW_DELAY_MS);
      }
      return;
    }

    // === HUMAN DISCARDING - wait for input ===
    if (currentPlayer.isHuman && game.turnPhase === 'discarding') {
      if (pendingActionRef.current) {
        clearPendingAction();
      }
      return;
    }

    // === AI TURN ===
    if (!currentPlayer.isHuman) {
      if (pendingActionRef.current?.kind !== 'ai-turn') {
        schedulePendingAction('ai-turn', OPPONENT_DECISION_SECONDS * 1000);
      }
    }
  }, [game.currentPlayerIndex, game.turnPhase, game.phase, callWindowSeconds, isPaused, schedulePendingAction, clearPendingAction]);

  useEffect(() => {
    if (game.turnPhase !== 'calling' && pendingActionRef.current?.kind === 'call-window') {
      clearPendingAction();
    }
  }, [game.turnPhase, clearPendingAction]);

  // Handle clicking on a tile in hand
  const handleTileClick = useCallback((index: number) => {
    if (isPaused) return;

    // If in joker exchange mode, ignore hand clicks
    if (jokerExchangeMode) return;

    // If in blank trade mode, cancel on re-click
    if (blankTradeMode) {
      setBlankTradeMode(null);
      setGame(prev => ({ ...prev, message: 'Blank trade cancelled.' }));
      return;
    }

    // Charleston tile selection (including courtesy pass)
    if (game.phase === 'charleston' && (charlestonSubPhase === 'selecting' || charlestonSubPhase === 'courtesy')) {
      const tile = humanPlayer.hand[index];
      if (!tile) return;
      // A selected tile can always be deselected.
      if (charlestonSelected.includes(tile.id)) {
        setCharlestonSelected(prev => prev.filter(id => id !== tile.id));
        return;
      }
      // Jokers may NEVER be passed during Charleston
      if (tile.type === 'special' && tile.specialType === 'joker') {
        setGame(prev => ({ ...prev, message: 'Jokers cannot be passed during Charleston' }));
        return;
      }
      if (tile.type === 'special' && tile.specialType === 'blank') {
        setGame(prev => ({ ...prev, message: 'Blanks cannot be passed during Charleston' }));
        return;
      }
      setCharlestonSelected(prev => (prev.length >= 3 || prev.includes(tile.id) ? prev : [...prev, tile.id]));
      return;
    }

    // Check if the clicked tile is a blank during playing phase
    if (game.phase === 'playing') {
      const activeHand = siamese ? (activeRack === 2 ? humanPlayer.hand2 : humanPlayer.hand) : humanPlayer.hand;
      if (siamese && isRackLocked(humanPlayer, activeRack)) {
        return;
      }
      const tile = activeHand[index];
      // A blank on your turn: choose between taking a discard and discarding the blank.
      if (tile && tile.type === 'special' && tile.specialType === 'blank'
        && game.currentPlayerIndex === 0 && game.turnPhase === 'discarding') {
        setBlankTradeMode({ blankIndex: index });
        setGame(prev => ({
          ...prev,
          selectedTileIndex: index,
          message: prev.discardPool.some(canTakeWithBlank)
            ? 'Blank: tap any discard to take it, or discard the blank'
            : 'Blank: nothing in the discards to take yet; you can discard it or keep it',
        }));
        return;
      }
    }

    setGame(prev => {
      if (prev.phase !== 'playing') return prev;
      if (prev.currentPlayerIndex !== 0) return prev;
      if (prev.turnPhase !== 'discarding') return prev;

      if (prev.selectedTileIndex === index) {
        // Second click = discard (pass rack info for Siamese)
        return discardTile(prev, index, siamese ? prev.activeRack : undefined);
      } else {
        // First click = select
        return { ...prev, selectedTileIndex: index };
      }
    });
  }, [isPaused, game.phase, game.currentPlayerIndex, game.turnPhase, charlestonSubPhase, charlestonSelected, blankTradeMode, jokerExchangeMode, humanPlayer, activeRack, siamese]);

  // Handle selecting a discard tile during blank trade
  const handleBlankTradeSelect = useCallback((discardIndex: number) => {
    if (isPaused) return;
    if (!blankTradeMode) return;
    setGame(prev => blankTrade(prev, blankTradeMode.blankIndex, discardIndex, siamese ? prev.activeRack : undefined));
    setBlankTradeMode(null);
  }, [isPaused, blankTradeMode, siamese]);

  // Discard the selected blank instead of trading it
  const handleDiscardBlank = useCallback(() => {
    if (isPaused || !blankTradeMode) return;
    const index = blankTradeMode.blankIndex;
    setBlankTradeMode(null);
    setGame(prev => discardTile(prev, index, siamese ? prev.activeRack : undefined));
  }, [isPaused, blankTradeMode, siamese]);

  // Handle joker exchange button
  const handleJokerExchangeStart = useCallback(() => {
    if (isPaused) return;
    if (jokerExchangeMode) {
      setJokerExchangeMode(false);
      setJokerExchangeOptions([]);
      return;
    }
    const options = findValidJokerExchanges(game);
    if (options.length === 0) {
      setGame(prev => ({ ...prev, message: 'No Joker to exchange: no exposed Joker matches a tile in your hand.' }));
      return;
    }
    setJokerExchangeMode(true);
    setJokerExchangeOptions(options);
    setGame(prev => ({ ...prev, message: 'Joker Exchange: tap a Joker in an exposed set to swap' }));
  }, [isPaused, game, jokerExchangeMode]);

  // Handle clicking a joker in an exposure during joker exchange mode
  const handleJokerExchangeSelect = useCallback((tileId: string) => {
    if (isPaused) return;
    if (!jokerExchangeMode) return;
    const option = jokerExchangeOptions.find(o => o.jokerTile.id === tileId);
    if (!option) return;
    const handIndex = option.matchingHandIndices[0];
    setGame(prev => {
      const newState = executeJokerExchange(prev, option.targetPlayerIndex, option.exposureIndex, option.jokerIndexInExposure, handIndex);
      const newOptions = findValidJokerExchanges(newState);
      if (newOptions.length === 0) {
        setJokerExchangeMode(false);
        setJokerExchangeOptions([]);
      } else {
        setJokerExchangeOptions(newOptions);
      }
      return newState;
    });
  }, [isPaused, jokerExchangeMode, jokerExchangeOptions]);

  // Build a set of clickable joker tile IDs for exposure rendering
  const clickableJokerIds = new Set(jokerExchangeMode ? jokerExchangeOptions.map(o => o.jokerTile.id) : []);

  // Handle calling a discarded tile with a specific group size
  const handleCall = useCallback((groupSize?: CallGroupSize) => {
    if (isPaused) return;
    clearPendingAction();
    setGame(prev => {
      const size = groupSize ?? getCallOptions(prev, 0)[0]?.size;
      if (size === undefined) return prev;
      // A bot's Mahjong, or an earlier-in-turn bot call, still outranks this.
      return resolveDiscardClaims(prev, { kind: 'expose', size });
    });
  }, [isPaused, clearPendingAction]);

  const handleClaimMahjong = useCallback(() => {
    if (isPaused) return;
    clearPendingAction();
    setGame(prev => resolveDiscardClaims(prev, { kind: 'mahjong' }));
  }, [isPaused, clearPendingAction]);

  // Handle ignoring a discarded tile
  const handleIgnore = useCallback(() => {
    if (isPaused) return;
    clearPendingAction();
    resolveCallingPhase();
  }, [isPaused, clearPendingAction, resolveCallingPhase]);

  const handleSort = useCallback((type: 'suit' | 'rank') => {
    if (siamese) {
      setGame(prev => sortHandRack(prev, 0, type, prev.activeRack));
    } else {
      setGame(prev => sortHand(prev, 0, type));
    }
  }, [siamese]);

  // Drag-and-drop tile reorder
  const handleMoveTile = useCallback((fromIndex: number, toIndex: number) => {
    setGame(prev => {
      const isSiam = isSiameseMode(prev);
      const rackField = isSiam && prev.activeRack === 2 ? 'hand2' : 'hand';
      const newPlayers = prev.players.map((p, i) => {
        if (i !== 0) return p;
        const newHand = [...(p as any)[rackField]] as typeof p.hand;
        const [moved] = newHand.splice(fromIndex, 1);
        newHand.splice(toIndex, 0, moved);
        return { ...p, [rackField]: newHand };
      });
      // If a tile was selected, track its new index after reorder
      let newSelectedIndex = prev.selectedTileIndex;
      if (newSelectedIndex !== null) {
        if (newSelectedIndex === fromIndex) {
          newSelectedIndex = toIndex;
        } else if (fromIndex < newSelectedIndex && toIndex >= newSelectedIndex) {
          newSelectedIndex--;
        } else if (fromIndex > newSelectedIndex && toIndex <= newSelectedIndex) {
          newSelectedIndex++;
        }
      }
      return { ...prev, players: newPlayers, selectedTileIndex: newSelectedIndex };
    });
  }, []);

  const handleNewGame = useCallback(() => {
    clearPendingAction();
    setGame(createGame(config));
    setCharlestonSubPhase('pre');
    setCharlestonStep(0);
    setCharlestonSelected([]);
    setCharlestonReceivedCount(0);
    setBlankTradeMode(null);
    setJokerExchangeMode(false);
    setJokerExchangeOptions([]);
    setIsPaused(false);
  }, [config, clearPendingAction]);

  // Plan hand management
  const handleAddPlan = useCallback((hand: Omit<PlanHand, 'planLabel'>) => {
    setPlanHands(prev => {
      const labels: ('A' | 'B' | 'C')[] = ['A', 'B', 'C'];
      const firstEmptyIndex = prev.findIndex(p => p === null);
      if (firstEmptyIndex === -1) return prev;
      // Check if already added
      if (prev.some(p => p !== null && p.pattern === hand.pattern && p.category === hand.category)) return prev;
      const next = [...prev];
      next[firstEmptyIndex] = { ...hand, planLabel: labels[firstEmptyIndex] };
      return next;
    });
  }, []);

  const handleRemovePlan = useCallback((index: number) => {
    setPlanHands(prev => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
  }, []);

  // Siamese: switch active rack
  const handleSwitchRack = useCallback((rack: 1 | 2) => {
    if (isPaused) return;
    if (isRackLocked(game.players[0], rack)) return;
    setGame(prev => ({ ...prev, activeRack: rack, selectedTileIndex: null }));
  }, [isPaused, game.players]);

  // Siamese: move a tile from one rack to another
  const handleMoveTileToOtherRack = useCallback((tileIndex: number, fromRack: 1 | 2) => {
    if (isPaused) return;
    if (isRackLocked(game.players[0], fromRack) || isRackLocked(game.players[0], fromRack === 1 ? 2 : 1)) return;
    setGame(prev => swapTileBetweenRacks(prev, 0, fromRack, tileIndex));
  }, [isPaused, game.players]);

  // Declare Mahjong
  const handleDeclareMahjong = useCallback(() => {
    if (isPaused) return;
    setGame(prev => {
      const next = declareMahjong(prev, 0);
      if (next.phase === 'gameOver' || prev.currentPlayerIndex !== 0 || prev.turnPhase !== 'discarding') return next;
      // Not a win: name the closest hand and what it still needs.
      const me = prev.players[0];
      const rack = isSiameseMode(prev) ? prev.activeRack : 1;
      const hand = rack === 2 ? me.hand2 : me.hand;
      const exps = rack === 2 ? me.exposures2 : me.exposures;
      const closest = rankPlans(hand, exps)[0];
      if (!closest) return { ...next, message: 'Not Mahjong: no hand on the card fits these tiles and exposures.' };
      const p = closest.progress;
      const needs = [
        ...[...p.nonJokerShort].map(([k, n]) => `${n}× ${tileKeyToLabel(k)}`),
        ...p.fills.filter(f => f.jokerable && !f.exposed && f.missing > 0).map(f => `${f.missing}× ${tileKeyToLabel(f.key!)} (or Joker)`),
      ];
      const shape = p.variant.groups.map(g => g.text).join(' ');
      return {
        ...next,
        message: `Not Mahjong yet. Closest: ${closest.pattern.label}${shape !== closest.pattern.label ? ` (as ${shape})` : ''}, still needs ${needs.join(', ')}.`,
      };
    });
  }, [isPaused]);

  const hasPlanHands = planHands.some(p => p !== null);

  // Determine calling UI state
  const isCallingPhase = game.turnPhase === 'calling' &&
    game.lastDiscardedBy !== 0 &&
    game.lastDiscarded !== null &&
    game.phase === 'playing';

  const humanCallOptions: CallOption[] = isCallingPhase ? getCallOptions(game, 0) : [];
  const humanCanCall = humanCallOptions.length > 0;
  // Tips mode: say what each possible call would do to your hand.
  const callCoaching = tipsEnabled && humanCanCall
    ? humanCallOptions.map(o => assessCall(game, 0, o.size)).filter((a): a is NonNullable<typeof a> => a !== null)
    : [];
  const humanCanClaimDiscardMahjong = isCallingPhase ? canClaimMahjongOnDiscard(game, 0) : false;
  const hasSkippableWait = !!pendingAction && !isPaused && (
    pendingAction.kind === 'call-window' ||
    pendingAction.kind === 'human-draw' ||
    pendingAction.kind === 'ai-turn' ||
    pendingAction.kind === 'charleston-next-pass' ||
    pendingAction.kind === 'charleston-start-playing'
  );

  const handleSkipWait = useCallback(() => {
    if (isPaused || !pendingActionRef.current) return;
    executePendingAction(pendingActionRef.current);
  }, [isPaused, executePendingAction]);

  // ─── Coached game ───────────────────────────────────────────────
  // The first time each moment comes up, one note points at the control to use.
  // Notes wait while the card or help is open, and the table's timers wait for the note.
  const coachStep: CoachStep | null = (() => {
    if (!config.coach || showNMJL || showHelp || isPaused || game.phase === 'gameOver') return null;
    const candidates: (CoachStep & { when: boolean })[] = [
      { key: 'plans', target: 'card', lesson: 'Lesson 2', title: 'Pick a hand to aim for',
        text: 'Open the Card, open a section, and tap + Plan on a hand you like. It stays under your rack in My Plans.',
        when: game.phase === 'charleston' && charlestonSubPhase === 'pre' && !hasPlanHands },
      { key: 'charleston', target: 'charleston-start', lesson: 'Lesson 3', title: 'The Charleston',
        text: 'Everyone trades 3 tiles at a time: right, across, then left. Tap Start Charleston.',
        when: game.phase === 'charleston' && charlestonSubPhase === 'pre' },
      { key: 'charleston-pick', target: 'rack', lesson: 'Lesson 3', title: 'Choose 3 tiles to pass',
        text: 'Tap 3 tiles that fit none of your plans, then Pass Tiles. Jokers can never be passed.',
        when: game.phase === 'charleston' && charlestonSubPhase === 'selecting' },
      { key: 'discard', target: 'rack', lesson: 'Lesson 4', title: 'Your turn',
        text: 'Tap a tile to lift it, then tap it again to discard it. Not sure which? The lightbulb above your rack suggests one.',
        when: isHumanDiscarding && !(game.turnPhase === 'discarding' && declareMahjong(game, 0).phase === 'gameOver') },
      { key: 'mahjong', target: 'mahjong', lesson: 'Lesson 7', title: 'You have Mahjong!',
        text: 'Your tiles match a line on the card. Tap Mahjong! to win.',
        when: isHumanDiscarding && declareMahjong(game, 0).phase === 'gameOver' },
      { key: 'call', target: 'call', lesson: 'Lesson 5', title: 'You can call this tile',
        text: 'Tap a Call as button to take it and show the group face up, or Ignore to let it go. The countdown waits while this note is open.',
        when: isCallingPhase && (humanCanCall || humanCanClaimDiscardMahjong) },
      { key: 'joker', target: 'joker-exchange', lesson: 'Lesson 6', title: 'A Joker swap is possible',
        text: 'You hold the real tile for a Joker in an exposed group. Tap Joker Exchange, then tap that Joker.',
        when: jokerExchangeTipActive },
      { key: 'next-turn', target: 'next-turn', lesson: 'Lesson 4', title: 'Other players are taking turns',
        text: 'Watch their discards, or tap Next Turn to move things along.',
        when: pendingAction?.kind === 'ai-turn' && hasSkippableWait },
    ];
    return candidates.find(c => c.when && !coachSeen.includes(c.key)) ?? null;
  })();
  const coachKey = coachStep?.key ?? null;
  useEffect(() => { setCoachHold(coachKey !== null); }, [coachKey]);

  // ─── Charleston Helpers ─────────────────────────────────────────
  const currentCharlestonStepInfo = CHARLESTON_STEPS[charlestonStep] || CHARLESTON_STEPS[0];
  const isFirstCharleston = charlestonStep < 3;
  const stepInGroup = isFirstCharleston ? charlestonStep + 1 : charlestonStep - 2;

  const DirectionIcon = currentCharlestonStepInfo.direction === 'right'
    ? ArrowRight
    : currentCharlestonStepInfo.direction === 'left'
      ? ArrowLeft
      : ArrowUp;

  const handleStartCharleston = useCallback(() => {
    if (isPaused) return;
    setCharlestonSubPhase('selecting');
    setCharlestonSelected([]);
    setCharlestonStep(0);
    setGame(prev => ({
      ...prev,
      message: 'First Charleston: select 3 tiles to pass right',
    }));
  }, [isPaused]);

  // Start playing (East discards first — no draw needed since East has 14 tiles)
  const startPlaying = useCallback(() => {
    setCharlestonSubPhase('done');
    setGame(prev => ({
      ...prev,
      phase: 'playing',
      turnPhase: config.playerCount === 1 ? 'drawing' : 'discarding',
      message: config.playerCount === 1
        ? 'Solo practice: draw a tile and continue building your hand'
        : 'East discards first: select a tile to discard',
    }));
  }, [config.playerCount]);

  // Helper: transition to courtesy pass or directly to play
  const goToCourtesyOrPlay = useCallback(() => {
    const oppositeIndex = getPassTarget(0, 'across', config.playerCount);
    setCharlestonSelected([]);
    setCharlestonReceivedCount(0);
    setCharlestonSubPhase('courtesy');
    setGame(prev => ({
      ...prev,
      message: oppositeIndex < 0
        ? 'Courtesy Pass: optionally exchange 0–3 tiles with the remaining pile'
        : 'Courtesy Pass: optionally exchange 0–3 tiles with player across',
    }));
  }, [config.playerCount, startPlaying]);

  const handleCharlestonPass = useCallback(() => {
    if (isPaused) return;
    const stepInfo = CHARLESTON_STEPS[charlestonStep];
    if (!stepInfo) return;
    const blindAllowed = isBlindPassStep(charlestonStep, config.playerCount);
    if (charlestonSelected.length !== 3 && !(blindAllowed && charlestonSelected.length < 3)) return;

    // Everyone passes at once; you receive from the player on the other side.
    const result = executeCharlestonRound(
      game.players, selectedRackIndices(game.players[0].hand), stepInfo.direction, config.playerCount, game.wall,
      { blindAllowed, skill: config.botSkillLevel },
    );
    if (result.players === game.players) return;
    const blindNote = result.blindForwarded > 0
      ? ` You blind-passed ${result.blindForwarded} tile${result.blindForwarded === 1 ? '' : 's'} without looking.`
      : '';
    setGame({
      ...game,
      players: result.players,
      wall: result.wall ?? game.wall,
      message: `Passed ${stepInfo.direction}. You received ${result.humanReceived.length} tile${result.humanReceived.length === 1 ? '' : 's'}.${blindNote}`,
    });

    setCharlestonReceivedCount(result.humanReceived.length);
    setCharlestonSelected([]);

    // Decide next sub-phase
    const nextStep = charlestonStep + 1;
    if (nextStep === 3) {
      // First charleston done — offer optional second
      setCharlestonSubPhase('optOut');
    } else if (nextStep >= 6) {
      // Second charleston done — go to courtesy pass
      goToCourtesyOrPlay();
    } else {
      // Move to next pass
      setCharlestonStep(nextStep);
      setCharlestonSubPhase('passed');
      schedulePendingAction('charleston-next-pass', CHARLESTON_PASS_DELAY_MS);
    }
  }, [isPaused, game, charlestonSelected, charlestonStep, goToCourtesyOrPlay, config.playerCount, config.botSkillLevel, schedulePendingAction]);

  // Courtesy pass handler
  const handleCourtesyPass = useCallback(() => {
    if (isPaused) return;
    if (charlestonSelected.length === 0) {
      // Skip courtesy pass
      startPlaying();
      return;
    }
    // Each side names 0–3 tiles; the pair trades the smaller number.
    const result = executeCourtesyPass(game.players, selectedRackIndices(game.players[0].hand), config.playerCount, game.wall, config.botSkillLevel);
    const partnerName = result.partnerIndex >= 0 ? game.players[result.partnerIndex].name : 'the pile';
    const offered = charlestonSelected.length;
    setGame({
      ...game,
      players: result.players,
      wall: result.wall ?? game.wall,
      message: result.exchanged === offered
        ? `Courtesy pass: traded ${result.exchanged} tile${result.exchanged === 1 ? '' : 's'} with ${partnerName}.`
        : `Courtesy pass: ${partnerName} offered only ${result.exchanged}, so you traded ${result.exchanged} and kept the rest.`,
    });
    setCharlestonSelected([]);
    schedulePendingAction('charleston-start-playing', CHARLESTON_COMPLETE_DELAY_MS);
  }, [isPaused, game, charlestonSelected, config.playerCount, config.botSkillLevel, schedulePendingAction, startPlaying]);

  const handleContinueCharleston = useCallback(() => {
    if (isPaused) return;
    setCharlestonStep(3);
    setCharlestonSubPhase('selecting');
    setCharlestonReceivedCount(0);
  }, [isPaused]);

  const handleEndCharleston = useCallback(() => {
    if (isPaused) return;
    // Declining second charleston — go to courtesy pass
    goToCourtesyOrPlay();
  }, [isPaused, goToCourtesyOrPlay]);

  const handleSkipCharleston = useCallback(() => {
    if (isPaused) return;
    // Skipping Charleston entirely — same start as after it (solo practice draws first), no courtesy pass.
    startPlaying();
  }, [isPaused, startPlaying]);

  const isCharlestonSelecting = game.phase === 'charleston' && (charlestonSubPhase === 'selecting' || charlestonSubPhase === 'courtesy');

  return (
    <>
    {/* Pinned to the screen's edges rather than sized with 100dvh: on iPhone the
        browser bars change the viewport height, and a page left scrolled from the
        setup screen would otherwise show a gap under the game. */}
    <div className="fixed inset-x-0 top-0 flex flex-col overflow-hidden select-none" style={{
      background: '#1A2137', fontFamily: "'Jost', sans-serif",
      height: viewport ? viewport.height : '100dvh',
      // Home-screen app mode draws under the status bar; keep the top bar clear of it.
      paddingTop: 'env(safe-area-inset-top)',
      transform: viewport && viewport.top ? `translateY(${viewport.top}px)` : undefined,
    }}>
      {/* Top Bar */}
      <div className="relative flex items-center justify-between px-3 py-1.5 shrink-0" style={{ background: 'rgba(0,0,0,0.25)' }}>
        <div className="flex items-center gap-2">
          <button
            onClick={onBackToSetup}
            className="px-3 min-h-[44px] rounded-lg text-[0.75rem] uppercase tracking-[0.16em] transition-colors hover:bg-white/10"
            style={{ background: 'rgba(245,237,223,0.1)', color: '#D5A896', fontWeight: 700 }}
          >
            Menu
          </button>
          {/* Restart sits next to Menu, so a stray tap must not end the game: tap once to ask, again to confirm. */}
          <button
            onClick={() => {
              if (confirmNewGame || game.phase === 'gameOver') { setConfirmNewGame(false); handleNewGame(); }
              else setConfirmNewGame(true);
            }}
            className="p-1.5 min-h-[44px] min-w-[44px] justify-center rounded-lg transition-colors hover:bg-white/10 flex items-center gap-1 text-[0.6rem] uppercase tracking-wider whitespace-nowrap"
            style={{ color: confirmNewGame ? '#1A2137' : '#D5A896', background: confirmNewGame ? 'linear-gradient(#D4A074, #C08A5C)' : undefined }}
            title="New Game"
            aria-label={confirmNewGame ? 'Confirm new game' : 'New Game'}
          >
            <RotateCcw size={14} />
            {confirmNewGame && <><span className="wide:hidden">Sure?</span><span className="hidden wide:inline">New game?</span></>}
          </button>
        </div>

        {/* NMJL Card — centred on the screen, the most-used reference during play */}
        <button
          onClick={() => setShowNMJL(true)}
          className="wide:absolute wide:left-1/2 wide:top-1/2 wide:-translate-x-1/2 wide:-translate-y-1/2 shrink-0 px-4 min-h-[44px] rounded-lg text-[0.75rem] uppercase tracking-[0.16em] whitespace-nowrap flex items-center gap-1.5 transition-all hover:brightness-110"
          style={{ background: 'rgba(245,237,223,0.14)', color: '#F5EDDF', fontWeight: 700 }}
          title="Open the NMJL card"
          data-coach="card"
          aria-label="NMJL Card"
        >
          <BookOpen size={13} />
          <span><span className="hidden wide:inline">NMJL </span>Card</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Your seat — lives here on phones so the controls row fits */}
          <span className={`${confirmNewGame ? 'hidden' : 'wide:hidden'} px-2 py-0.5 rounded text-[0.6rem] uppercase`} style={{
            background: 'rgba(255, 250, 240,0.1)', color: '#FFFAF0', fontWeight: 600, letterSpacing: '0.08em',
          }} title="Your seat">
            {humanPlayer.seatWind}
          </span>
          {canPauseGame && (
            <button
              onClick={handlePauseToggle}
              className="px-2 wide:px-3 min-h-[44px] min-w-[44px] justify-center rounded-lg text-[0.75rem] uppercase tracking-[0.16em] transition-colors hover:bg-white/10 flex items-center gap-1.5"
              aria-label={isPaused ? 'Resume game' : 'Pause game'}
              style={{ color: isPaused ? '#1A2137' : '#D5A896', background: isPaused ? 'linear-gradient(#D4A074, #C08A5C)' : 'rgba(245,237,223,0.1)', fontWeight: 700 }}
              title={isPaused ? 'Resume game' : 'Pause game'}
            >
              {isPaused ? <Play size={12} /> : <Pause size={12} />}
              <span className="hidden wide:inline">{isPaused ? 'Resume' : 'Pause'}</span>
            </button>
          )}
          {tipsEnabled && (
            <span className="hidden wide:flex text-[0.55rem] px-2 py-0.5 rounded-full items-center gap-1" style={{
              background: 'rgba(22, 50, 36,0.25)',
              color: '#D5A896',
              border: '1px solid rgba(22, 50, 36,0.35)',
              fontWeight: 600,
              letterSpacing: '0.08em',
            }}>
              <Lightbulb size={9} />
              TIPS
            </span>
          )}
          <span className="text-[0.6rem] px-2 py-0.5 rounded hidden wide:inline-block" style={{
            background: 'rgba(255, 250, 240,0.1)',
            color: 'rgba(255, 250, 240,0.5)',
          }}>
            {siamese ? 'Siamese' : `${config.playerCount}P`} &middot; {config.totalTiles} tiles &middot; {config.jokerCount}J
          </span>
          <button
            onClick={() => setShowHelp(!showHelp)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors hover:bg-white/10"
            style={{ color: '#D5A896' }}
            aria-label="Help"
          >
            <HelpCircle size={18} />
          </button>
        </div>
      </div>

      {/* Game Area */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Playing Surface */}
        <div className="flex-1 flex flex-col min-h-0 relative" style={{
          background: '#1A2137',
        }}>
          {/* Game content overlay */}
          <div className="flex-1 flex flex-col min-h-0 relative z-10">
          {/* Phones: the other players as three chips, in turn order, with a ring on whoever is playing. */}
          {!siamese && config.playerCount >= 2 && (
            <OpponentChips
              players={[1, 2, 3].filter(i => i < config.playerCount).map(i => game.players[i])}
              activeId={game.players[game.currentPlayerIndex]?.id}
              clickableJokerIds={clickableJokerIds}
              onJokerClick={handleJokerExchangeSelect}
            />
          )}

          {/* Top Opponent */}
          {config.playerCount >= 3 && (
            <OpponentRow
              player={game.players[2]}
              isActive={game.currentPlayerIndex === 2}
              showDrawGap={game.phase === 'playing' && game.currentPlayerIndex === 2 && game.turnPhase === 'discarding'}
              clickableJokerIds={clickableJokerIds}
              onJokerClick={handleJokerExchangeSelect}
            />
          )}

          {/* Siamese: Top opponent (shows two rows of face-down tiles) */}
          {siamese && (
            <SiameseOpponentRow
              player={game.players[1]}
              isActive={game.currentPlayerIndex === 1}
              activeRack={activeRack}
              showDrawGap={game.phase === 'playing' && game.currentPlayerIndex === 1 && game.turnPhase === 'discarding'}
              clickableJokerIds={clickableJokerIds}
              onJokerClick={handleJokerExchangeSelect}
            />
          )}

          {/* Middle Section */}
          <div className="flex-1 flex min-h-0">
            {/* Left Opponent or Ghost Wall */}
            {config.playerCount >= 4 && (
              <OpponentColumn
                player={game.players[3]}
                isActive={game.currentPlayerIndex === 3}
                side="left"
                mobileMinWidth={mobileSideWidth}
                showDrawGap={game.phase === 'playing' && game.currentPlayerIndex === 3 && game.turnPhase === 'discarding'}
                clickableJokerIds={clickableJokerIds}
                onJokerClick={handleJokerExchangeSelect}
              />
            )}
            {config.playerCount === 3 && (
              <GhostWall mobileWidth={mobileSideWidth} />
            )}

            {/* Center: Charleston / Discard Pool + Actions
                On mobile reduce padding/gap to keep the discard pool as large
                as possible without the player area being pushed off screen. */}
            <div className="flex-1 flex flex-col items-center justify-center p-3 wide:p-4 mx-2 my-1 wide:m-2 min-h-0 gap-2 rounded-2xl" style={{
              // The felt: same forest table as Gather's seat sheets.
              background: '#163224',
              boxShadow: 'inset 0 0 0 6px #0c1f16',
            }}>
              {game.phase === 'charleston' ? (
                <CharlestonUI
                  subPhase={charlestonSubPhase}
                  stepInfo={currentCharlestonStepInfo}
                  stepInGroup={stepInGroup}
                  isFirstCharleston={isFirstCharleston}
                  charlestonStep={charlestonStep}
                  charlestonSelected={charlestonSelected}
                  onStart={handleStartCharleston}
                  onSkip={handleSkipCharleston}
                  onPass={handleCharlestonPass}
                  onContinue={handleContinueCharleston}
                  onEnd={handleEndCharleston}
                  onCourtesyPass={handleCourtesyPass}
                  onCourtesySkip={startPlaying}
                  blindAllowed={isBlindPassStep(charlestonStep, config.playerCount)}
                  lastPassNote={/^(Passed|Courtesy pass)/.test(game.message) ? game.message : undefined}
                  DirectionIcon={DirectionIcon}
                />
              ) : (
                <>

                  {/* Status */}
                  <div className="text-center">
                    <p style={{ color: '#F5EDDF', fontFamily: "'Jost', sans-serif", fontWeight: 300, fontSize: '1.15rem', lineHeight: 1.25, maxWidth: 340, margin: '0 auto', textWrap: 'balance' as never }}>
                      {game.message}
                    </p>
                    <span className="inline-block mt-1.5" style={{
                      color: '#D5A896', fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase',
                    }}>
                      {tilesRemaining} {siamese ? 'in pool' : 'tiles left'}
                    </span>
                  </div>
                  {/* The latest discard, large, so the felt carries the game (phones and desktop). */}
                  {!isCallingPhase && game.discardPool.length > 0 && (
                    <div className="flex flex-col items-center" data-testid="latest-discard">
                      <TileComponent tile={game.discardPool[game.discardPool.length - 1]} size="lg" />
                    </div>
                  )}

                  {/* Blank Trade / Joker Exchange mode banner */}
                  {(blankTradeMode || jokerExchangeMode) && (
                    <div className="flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-lg" style={{
                      background: 'rgba(175, 107, 79,0.25)',
                      border: '1px solid rgba(175, 107, 79,0.5)',
                      boxShadow: '0 2px 12px rgba(0,0,0,0.3)',
                    }}>
                      <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: '#AF6B4F' }} />
                      <span style={{ color: '#FFFAF0', fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.05em' }}>
                        {blankTradeMode
                          ? (game.discardPool.some(canTakeWithBlank) ? 'BLANK: Tap a discard to take it' : 'BLANK: No discards to take yet')
                          : 'JOKER EXCHANGE: Tap a Joker in any exposed set'}
                      </span>
                      {blankTradeMode && (
                        <button
                          onClick={handleDiscardBlank}
                          className="px-2.5 py-1 rounded text-[0.6rem] uppercase tracking-wider whitespace-nowrap hover:brightness-110 transition-all"
                          style={{ background: '#FFFAF0', color: '#1A2137', fontWeight: 600 }}
                        >
                          Discard Blank
                        </button>
                      )}
                      <button
                        onClick={() => { setBlankTradeMode(null); setJokerExchangeMode(false); setJokerExchangeOptions([]); setGame(prev => ({ ...prev, selectedTileIndex: null })); }}
                        className="px-2.5 py-1 rounded text-[0.6rem] uppercase tracking-wider whitespace-nowrap hover:bg-white/10 transition-colors"
                        style={{ color: '#FFFAF0', border: '1px solid rgba(255, 250, 240,0.3)' }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {/* Discard Area
                      Mobile maxHeight is capped so the bottom rack and controls
                      stay in view while the center discard field remains readable. */}
                  <div ref={discardPoolRef} className={`discard-pool rounded-lg p-2 wide:p-3 w-full ${wideTable ? 'max-w-3xl' : 'max-w-lg'} overflow-auto`} style={{
                    background: blankTradeMode ? 'rgba(175, 107, 79,0.2)' : 'rgba(255, 250, 240,0.1)',
                    border: blankTradeMode ? '2px solid rgba(175, 107, 79,0.6)' : '1px solid rgba(255, 250, 240,0.12)',
                    ['--pool-max' as string]: wideTable ? 'min(40dvh, 26rem)' : config.playerCount >= 3 ? 'min(34dvh, 18rem)' : 'min(42dvh, 20rem)',
                    transition: 'background 0.2s ease, border-color 0.2s ease',
                  } as React.CSSProperties}>
                    <div className="flex flex-wrap gap-1 justify-center min-h-[50px]">
                      {game.discardPool.length === 0 ? (
                        <div className="flex items-center justify-center w-full py-6" style={{
                          color: 'rgba(255, 250, 240,0.2)',
                          fontSize: '0.7rem',
                          letterSpacing: '0.2em',
                        }}>
                          DISCARDS
                        </div>
                      ) : (
                        game.discardPool.map((tile, di) => (
                          <div
                            key={tile.id}
                            className={blankTradeMode && canTakeWithBlank(tile) ? 'cursor-pointer rounded-[3px] transition-all hover:ring-2 hover:ring-[#AF6B4F] hover:scale-110' : ''}
                            style={blankTradeMode && !canTakeWithBlank(tile) ? { opacity: 0.35 } : undefined}
                            title={blankTradeMode && !canTakeWithBlank(tile) ? 'A blank cannot take a Joker or another blank' : undefined}
                            onClick={blankTradeMode && canTakeWithBlank(tile) ? () => handleBlankTradeSelect(di) : undefined}
                          >
                            <TileComponent tile={tile} size={wideTable ? 'md' : 'sm'} />
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Named discard: says which tile goes. Tapping the raised tile again still works. */}
                  {!siamese && isHumanDiscarding && game.selectedTileIndex !== null && !blankTradeMode && !jokerExchangeMode && humanPlayer.hand[game.selectedTileIndex] && (
                    <button
                      onClick={() => handleTileClick(game.selectedTileIndex!)}
                      data-testid="discard-named"
                      className="w-full max-w-xs h-[52px] rounded-lg uppercase tracking-[0.16em] transition-all hover:brightness-110 active:scale-[0.98]"
                      style={{
                        background: 'linear-gradient(#D4A074, #C08A5C)', color: '#1A2137', fontSize: '0.875rem', fontWeight: 700,
                        animation: 'turn-btn-in 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
                      }}
                    >
                      Discard {getTileName(humanPlayer.hand[game.selectedTileIndex])}
                    </button>
                  )}

                  {/* Finish Turn / Next Turn — under the discards, right-aligned, within
                      thumb reach for one-handed play */}
                  {hasSkippableWait && (
                    <div className={`w-full ${wideTable ? 'max-w-3xl' : 'max-w-lg'} flex justify-end`}>
                      <button
                        onClick={handleSkipWait}
                        data-coach="next-turn"
                        className="h-11 px-5 rounded-lg uppercase tracking-[0.16em] whitespace-nowrap flex items-center gap-1.5 transition-all hover:brightness-110 active:scale-95"
                        style={{
                          background: 'linear-gradient(#D4A074, #C08A5C)',
                          color: '#1A2137',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          boxShadow: '0 4px 12px rgba(12,16,26,0.35)',
                          animation: 'turn-btn-in 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)',
                        }}
                      >
                        {pendingAction?.kind === 'call-window' ? 'Finish Turn' : 'Next Turn'}
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  )}

                  {/* Calling UI with Countdown */}
                  {isCallingPhase && game.lastDiscarded && (
                    <div data-coach="call" className="flex items-center gap-4 p-4 rounded-2xl" style={{
                      background: 'rgba(12,16,26,0.45)',
                    }}>
                      <div className="flex flex-col items-center gap-1">
                        <TileComponent tile={game.lastDiscarded} size="lg" />
                        <span style={{
                          color: '#D5A896',
                          fontSize: 12,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                        }}>
                          {game.players[game.lastDiscardedBy!]?.name}
                        </span>
                      </div>
                      <div className="flex flex-col items-center gap-2">
                        <div className="relative flex items-center justify-center" style={{ width: 44, height: 44 }}>
                          <svg width="44" height="44" viewBox="0 0 44 44" style={{ transform: 'rotate(-90deg)' }}>
                            <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255, 250, 240,0.1)" strokeWidth="3" />
                            <circle cx="22" cy="22" r="18" fill="none"
                              stroke={callCountdown !== null && callCountdown <= 3 ? '#D4A074' : '#AF6B4F'}
                              strokeWidth="3" strokeLinecap="round"
                              strokeDasharray={`${2 * Math.PI * 18}`}
                              strokeDashoffset={`${2 * Math.PI * 18 * (1 - (callCountdown ?? 0) / callWindowSeconds)}`}
                              style={{ transition: 'stroke-dashoffset 0.25s linear' }}
                            />
                          </svg>
                          <span className="absolute" style={{
                            color: callCountdown !== null && callCountdown <= 3 ? '#D4A074' : '#FFFAF0',
                            fontSize: '0.85rem', fontWeight: 700, fontFamily: "'Jost', sans-serif",
                          }}>{callCountdown ?? 0}</span>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {humanCanClaimDiscardMahjong && (
                            <button
                              onClick={handleClaimMahjong}
                              className="px-4 min-h-[44px] rounded-lg transition-all uppercase tracking-[0.16em] hover:brightness-110"
                              style={{
                                background: 'linear-gradient(#D4A074, #C08A5C)',
                                color: '#1A2137',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                lineHeight: 1.1,
                              }}
                            >
                              Mahjong!
                            </button>
                          )}
                          {humanCanCall && (
                            <div className="flex flex-col gap-1 items-center">
                              <span style={{
                                color: '#D5A896',
                                fontSize: 12,
                                letterSpacing: '0.06em',
                                textTransform: 'uppercase',
                              }}>
                                Call as
                              </span>
                              <div className="flex gap-1">
                                {humanCallOptions.map(option => (
                                  <button
                                    key={option.size}
                                    onClick={() => handleCall(option.size)}
                                    className="px-3 py-1.5 min-h-[44px] rounded-lg transition-all uppercase tracking-[0.12em] hover:brightness-110"
                                    style={{
                                      background: 'linear-gradient(#D4A074, #C08A5C)',
                                      color: '#1A2137',
                                      fontSize: '0.7rem',
                                      fontWeight: 700,
                                      lineHeight: 1.2,
                                    }}
                                    title={`${option.label} (${option.size} tiles): ${option.matchUsed} matching + ${option.jokersUsed} joker${option.jokersUsed !== 1 ? 's' : ''}`}
                                  >
                                    <div>{option.label}</div>
                                    {option.jokersUsed > 0 && (
                                      <div style={{
                                        fontSize: '0.45rem',
                                        opacity: 0.75,
                                        fontWeight: 400,
                                        letterSpacing: '0.05em',
                                        marginTop: 1,
                                      }}>
                                        +{option.jokersUsed}J
                                      </div>
                                    )}
                                  </button>
                                ))}
                              </div>
                              {callCoaching.length > 0 && (
                                <div className="flex flex-col gap-0.5 mt-1" style={{ maxWidth: 240 }}>
                                  {callCoaching.map(a => (
                                    <p key={a.size} style={{
                                      fontSize: '0.55rem', lineHeight: 1.35,
                                      color: !a.fits ? '#E8A39D' : a.improves ? '#D5A896' : 'rgba(255, 250, 240,0.6)',
                                    }}>
                                      <Lightbulb size={8} className="inline mr-1" style={{ verticalAlign: 'middle' }} />
                                      {a.message}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          <button onClick={handleIgnore}
                            className="px-6 min-h-[44px] rounded-lg transition-all uppercase tracking-[0.16em] hover:bg-white/20"
                            style={{ background: 'rgba(245,237,223,0.12)', color: '#F5EDDF', fontSize: '0.75rem', fontWeight: 700 }}>
                            Ignore
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                </>
              )}
            </div>

            {/* Right Opponent (not shown for 2-player Siamese — opponent is at top) */}
            {config.playerCount >= 2 && !siamese && (
              <OpponentColumn
                player={game.players[1]}
                isActive={game.currentPlayerIndex === 1}
                side="right"
                mobileMinWidth={mobileSideWidth}
                showDrawGap={game.phase === 'playing' && game.currentPlayerIndex === 1 && game.turnPhase === 'discarding'}
                clickableJokerIds={clickableJokerIds}
                onJokerClick={handleJokerExchangeSelect}
              />
            )}
          </div>

          {/* Human Player Exposures (in game area, above player bar) */}
          {(humanPlayer.exposures.length > 0 || (siamese && humanPlayer.exposures2.length > 0)) && (
            <div className="flex flex-col items-center gap-1 px-2 wide:px-4 py-1 wide:py-1.5 shrink-0">
              {/* Rack 1 exposures */}
              {humanPlayer.exposures.length > 0 && (
                <div className="flex items-center gap-2">
                  {siamese && (
                    <span className="text-[0.4rem] uppercase tracking-wider shrink-0" style={{ color: 'rgba(255, 250, 240,0.3)' }}>R1</span>
                  )}
                  {humanPlayer.exposures.map((group, gi) => (
                    <div key={gi} className="flex gap-0.5 px-1 py-0.5 rounded shrink-0" style={{ background: 'rgba(255, 250, 240,0.08)' }}>
                      {group.map((tile) => {
                        const isClickable = clickableJokerIds.has(tile.id);
                        return (
                          <div
                            key={tile.id}
                            className={isClickable ? 'cursor-pointer rounded-[3px] ring-2 ring-[#AF6B4F] animate-pulse transition-all hover:scale-110' : ''}
                            onClick={isClickable ? () => handleJokerExchangeSelect(tile.id) : undefined}
                          >
                            <TileComponent tile={tile} size="sm" />
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
              {/* Rack 2 exposures (Siamese only) */}
              {siamese && humanPlayer.exposures2.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-[0.4rem] uppercase tracking-wider shrink-0" style={{ color: 'rgba(255, 250, 240,0.3)' }}>R2</span>
                  {humanPlayer.exposures2.map((group, gi) => (
                    <div key={`r2-${gi}`} className="flex gap-0.5 px-1 py-0.5 rounded shrink-0" style={{ background: 'rgba(175, 107, 79,0.08)' }}>
                      {group.map((tile) => (
                        <TileComponent key={tile.id} tile={tile} size="sm" />
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {/* Player's Area */}
        <div ref={playerBarRef} className="sticky bottom-0 z-20 shrink-0" style={{ background: '#FFFAF0', paddingBottom: 'env(safe-area-inset-bottom)' }}>
          {/* Controls — py reduced on mobile to keep full player area on-screen */}
          <div className="flex items-center justify-between gap-1 px-2 wide:px-3 py-1" style={{
            borderBottom: '1px solid rgba(26, 33, 55,0.06)',
          }}>
            <div className="flex items-center gap-1 wide:gap-1.5">
              <ArrowUpDown size={12} className="wide:hidden shrink-0" style={{ color: '#694131' }} aria-hidden />
              <button
                onClick={() => handleSort('rank')}
                className={`${CTRL_BTN} hover:bg-[#F5EDDF]`}
                style={{ color: '#1A2137', background: 'rgba(26,33,55,0.06)' }}
                aria-label="Sort by rank"
              >
                <span className="hidden wide:inline">Sort </span>Rank
              </button>
              <button
                onClick={() => handleSort('suit')}
                className={`${CTRL_BTN} hover:bg-[#F5EDDF]`}
                style={{ color: '#1A2137', background: 'rgba(26,33,55,0.06)' }}
                aria-label="Sort by suit"
              >
                <span className="hidden wide:inline">Sort </span>Suit
              </button>
              <button
                onClick={() => setShowAnalyze((v) => !v)}
                className={`${CTRL_BTN} hover:brightness-110`}
                style={{
                  background: showAnalyze ? '#1A2137' : 'rgba(26,33,55,0.06)',
                  color: showAnalyze ? '#F5EDDF' : '#1A2137',
                }}
                title="Strategy analysis for this hand"
                aria-label="Analyze"
                aria-pressed={showAnalyze}
              >
                <Lightbulb size={14} />
                <span className="hidden wide:inline">Analyze</span>
              </button>
            </div>

            <div className="flex items-center gap-1 wide:gap-1.5">
              <div className="relative">
                <button
                  className={`${CTRL_BTN} hover:brightness-110 ${jokerExchangeTipActive ? 'animate-pulse' : ''}`}
                  style={{
                    background: jokerExchangeMode ? 'rgba(26,33,55,0.06)' : '#1A2137',
                    color: jokerExchangeMode ? '#1A2137' : '#F5EDDF',
                    boxShadow: jokerExchangeTipActive
                      ? '0 0 0 3px #D4A074, 0 0 16px rgba(212,160,116,0.6)'
                      : 'none',
                  }}
                  onClick={handleJokerExchangeStart}
                  data-coach="joker-exchange"
                >
                  {jokerExchangeMode ? 'Cancel' : 'Joker Exchange'}
                </button>
                {jokerExchangeTipActive && (
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-1 rounded pointer-events-none"
                    style={{
                      background: 'rgba(175, 107, 79,0.95)',
                      color: '#FFFAF0',
                      fontSize: '0.5rem',
                      fontWeight: 600,
                      letterSpacing: '0.05em',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                    }}>
                    <Lightbulb size={8} className="inline mr-1" style={{ verticalAlign: 'middle' }} />
                    You can swap a tile for a Joker
                    <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0"
                      style={{
                        borderLeft: '4px solid transparent',
                        borderRight: '4px solid transparent',
                        borderTop: '4px solid rgba(175, 107, 79,0.95)',
                      }}
                    />
                  </div>
                )}
              </div>
              <button
                data-coach="mahjong"
                className={`${CTRL_BTN} hover:brightness-110`}
                style={{
                  // One dealer-tile button per screen. Mahjong stays a quiet navy button,
                  // and lights up only at game over, or with tips on when it can be declared.
                  ...(game.phase === 'gameOver' || (tipsEnabled && isHumanDiscarding && declareMahjong(game, 0).phase === 'gameOver')
                    ? { background: 'linear-gradient(#D4A074, #C08A5C)', color: '#1A2137' }
                    : { background: '#1A2137', color: '#F5EDDF' }),
                  cursor: 'pointer',
                }}
                onClick={() => {
                  if (game.phase === 'gameOver') {
                    handleNewGame();
                  } else if (game.phase === 'playing') {
                    handleDeclareMahjong();
                  }
                }}
              >
                {game.phase === 'gameOver'
                  ? (game.winner === 0 ? 'You Win!' : 'Game Over')
                  : 'Mahjong!'}
              </button>
            </div>

            <div className="hidden wide:flex items-center gap-1.5">
              <div className="px-2 py-0.5 rounded" style={{
                background: '#F5EDDF',
                fontSize: '0.6rem',
                color: '#1A2137',
                fontWeight: 600,
                letterSpacing: '0.08em',
              }}>
                {humanPlayer.seatWind.toUpperCase()}
              </div>
              {humanPlayer.exposures.length > 0 && (
                <span className="text-[0.55rem] px-1.5 py-0.5 rounded" style={{
                  background: '#F5EDDF',
                  color: '#694131',
                }}>
                  {humanPlayer.exposures.length} exp
                </span>
              )}
            </div>
          </div>

          {/* Player's Hand(s) */}
          {siamese ? (
            /* ─── Siamese Dual Racks ─── */
            <div className="flex flex-col">
              {([1, 2] as const).map((rackNum) => {
                const rackHand = rackNum === 1 ? humanPlayer.hand : humanPlayer.hand2;
                const rackExposures = rackNum === 1 ? humanPlayer.exposures : humanPlayer.exposures2;
                const rackLocked = rackNum === 1 ? rack1Locked : rack2Locked;
                const isActive = activeRack === rackNum;
                const rackLabel = rackNum === 1 ? 'Rack 1' : 'Rack 2';
                return (
                  <div key={rackNum}
                    className="relative transition-all"
                    style={{
                      background: rackLocked ? '#EDF4EE' : isActive ? '#FFFAF0' : '#F5EDDF',
                      borderTop: rackLocked ? '2px solid #163224' : isActive ? '2px solid #AF6B4F' : '1px solid rgba(26, 33, 55,0.06)',
                      cursor: rackLocked || isActive ? 'default' : 'pointer',
                    }}
                    onClick={!rackLocked && !isActive ? () => handleSwitchRack(rackNum) : undefined}
                  >
                    {/* Rack label */}
                    <div className="flex items-center gap-2 px-3 py-0.5">
                      <span className="text-[0.5rem] uppercase tracking-[0.12em]" style={{
                        color: rackLocked ? '#163224' : isActive ? '#AF6B4F' : '#694131',
                        fontWeight: 700,
                      }}>
                        {rackLabel}
                      </span>
                      {rackLocked && (
                        <span className="text-[0.45rem] px-1.5 py-0.5 rounded" style={{
                          background: 'rgba(22, 50, 36,0.12)',
                          color: '#163224',
                        }}>
                          Mahjong locked
                        </span>
                      )}
                      <span className="text-[0.45rem] px-1.5 py-0.5 rounded" style={{
                        background: rackLocked ? 'rgba(22, 50, 36,0.08)' : isActive ? 'rgba(175, 107, 79,0.1)' : 'rgba(105, 65, 49,0.1)',
                        color: rackLocked ? '#163224' : isActive ? '#AF6B4F' : '#694131',
                      }}>
                        {rackHand.length} tiles
                      </span>
                      {rackExposures.length > 0 && (
                        <span className="text-[0.45rem] px-1.5 py-0.5 rounded" style={{
                          background: 'rgba(22, 50, 36,0.08)',
                          color: '#163224',
                        }}>
                          {rackExposures.length} exp
                        </span>
                      )}
                      {!rackLocked && !isActive && (
                        <span className="text-[0.45rem] ml-auto" style={{ color: '#694131' }}>
                          Tap to switch
                        </span>
                      )}
                    </div>
                    {/* Tiles */}
                    <div className="px-2 py-1 overflow-x-auto" style={{
                      opacity: rackLocked ? 0.9 : isActive ? 1 : 0.6,
                      filter: rackLocked ? 'none' : isActive ? 'none' : 'grayscale(0.3)',
                    }}>
                    <div className="flex items-end w-max mx-auto" style={{ gap: RACK_GAP, minHeight: Math.round(75 * rackScale7), paddingTop: isActive ? tileLift(rackScale7) : 0 }}>
                      {rackHand.map((tile, index) => {
                        if (isActive && !rackLocked) {
                          return (
                            <div key={tile.id} data-tile-id={tile.id} className="relative group">
                            <DraggableHandTile
                              index={index}
                              tileId={tile.id}
                              moveTile={handleMoveTile}
                              onClick={() => handleTileClick(index)}
                            >
                              <TileComponent
                                tile={tile}
                                size="lg"
                                scale={rackScale7}
                                selected={game.selectedTileIndex === index}
                                interactive
                              />
                              {/* Move-to-other-rack button on hover */}
                              {game.turnPhase === 'discarding' && game.currentPlayerIndex === 0 && (
                                <button
                                  className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-20"
                                  style={{
                                    background: '#1A2137',
                                    border: '1px solid rgba(255, 250, 240,0.3)',
                                  }}
                                  onClick={(e) => { e.stopPropagation(); handleMoveTileToOtherRack(index, rackNum); }}
                                  title={`Move to ${rackNum === 1 ? 'Rack 2' : 'Rack 1'}`}
                                >
                                  <ArrowUpDown size={8} style={{ color: '#FFFAF0' }} />
                                </button>
                              )}
                            </DraggableHandTile>
                            </div>
                          );
                        }
                        // Inactive rack: click a tile to move it
                        return (
                          <div key={tile.id}
                            className={rackLocked ? '' : 'cursor-pointer transition-transform hover:scale-105'}
                            onClick={rackLocked ? undefined : (e) => { e.stopPropagation(); handleMoveTileToOtherRack(index, rackNum); }}
                            title={rackLocked ? undefined : `Move to ${rackNum === 1 ? 'Rack 2' : 'Rack 1'}`}
                          >
                            <TileComponent tile={tile} size="lg" scale={rackScale7} />
                          </div>
                        );
                      })}
                    </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ─── Standard Single Rack ─── */
            <div data-coach="rack" ref={rackScrollRef} className="px-2 overflow-x-auto" style={{ paddingTop: rackLift + 2, paddingBottom: 4 }}>
              <div
                className={rackSingleRow ? 'flex items-end w-max mx-auto' : 'grid mx-auto items-end'}
                style={rackSingleRow
                  ? { gap: RACK_GAP, minHeight: Math.round(75 * rackTileScale) }
                  : {
                    gridTemplateColumns: `repeat(7, ${56 * rackTileScale}px)`,
                    gridAutoRows: Math.round(75 * rackTileScale),
                    columnGap: RACK_GAP, rowGap: 4,
                    width: 7 * 56 * rackTileScale + 6 * RACK_GAP,
                    minHeight: 2 * Math.round(75 * rackTileScale) + 4,
                  }}
              >
              {humanPlayer.hand.map((tile, index) => {
                const isCharlestonSelected = isCharlestonSelecting && charlestonSelected.includes(tile.id);
                const isAnalyzeHovered = analyzeHoverId === tile.id;
                return (
                  <div
                    key={tile.id}
                    data-tile-id={tile.id}
                    className="relative"
                    style={isAnalyzeHovered ? {
                      outline: '3px solid #AF6B4F',
                      outlineOffset: 2,
                      borderRadius: 6,
                      zIndex: 5,
                      transition: 'outline 0.1s ease',
                    } : { transition: 'outline 0.1s ease' }}
                  >
                    <DraggableHandTile
                      index={index}
                      tileId={tile.id}
                      moveTile={handleMoveTile}
                      onClick={() => handleTileClick(index)}
                    >
                      <TileComponent
                        tile={tile}
                        size="lg"
                        scale={rackTileScale}
                        selected={isCharlestonSelected || game.selectedTileIndex === index}
                        selectedColor={isCharlestonSelected ? '#AF6B4F' : undefined}
                        interactive
                      />
                      {isCharlestonSelected && (
                        <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center z-10"
                          style={{ background: '#AF6B4F', border: '2px solid #FFFAF0', boxShadow: '0 1px 4px rgba(0,0,0,0.3)' }}>
                          <span style={{ color: '#FFFAF0', fontSize: '0.5rem', fontWeight: 700 }}>
                            {charlestonSelected.indexOf(tile.id) + 1}
                          </span>
                        </div>
                      )}
                    </DraggableHandTile>
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {/* Hint — fixed-height row so the bar keeps its position in every state */}
          <div className="px-2 overflow-hidden whitespace-nowrap [&>div]:truncate" style={{ height: 14 }}>
          {game.phase === 'charleston' && charlestonSubPhase === 'selecting' && (
            <div className="text-center pb-1" style={{
              color: '#AF6B4F',
              fontSize: '0.55rem',
              letterSpacing: '0.05em',
              fontWeight: 600,
            }}>
              Select 3 tiles to pass {currentCharlestonStepInfo.direction} &middot; {charlestonSelected.length}/3 selected &middot; Jokers cannot be passed
            </div>
          )}
          {game.phase === 'charleston' && charlestonSubPhase === 'courtesy' && (
            <div className="text-center pb-1" style={{
              color: '#D4A074',
              fontSize: '0.55rem',
              letterSpacing: '0.05em',
              fontWeight: 600,
            }}>
              Courtesy Pass: select 0–3 tiles to exchange with player across &middot; {charlestonSelected.length}/3
            </div>
          )}
          {blankTradeMode && (
            <div className="text-center pb-1" style={{
              color: '#AF6B4F',
              fontSize: '0.55rem',
              letterSpacing: '0.05em',
              fontWeight: 600,
            }}>
Blank selected: tap a discard above to take it, or choose Discard Blank
            </div>
          )}
          {jokerExchangeMode && (
            <div className="text-center pb-1" style={{
              color: '#AF6B4F',
              fontSize: '0.55rem',
              letterSpacing: '0.05em',
              fontWeight: 600,
            }}>
              Joker Exchange active: tap a highlighted Joker in any exposed set
            </div>
          )}
          {!blankTradeMode && !jokerExchangeMode && game.turnPhase === 'discarding' && game.currentPlayerIndex === 0 && game.phase === 'playing' && (
            <div className="text-center pb-1" style={{
              color: game.selectedTileIndex !== null ? '#AF6B4F' : '#694131',
              fontSize: '0.55rem',
              letterSpacing: '0.05em',
              fontWeight: game.selectedTileIndex !== null ? 600 : 400,
            }}>
              {game.selectedTileIndex !== null
                ? `${tapWord} the raised tile again to discard it`
                : `${tapWord} to select \u00b7 Drag to reorder`}
            </div>
          )}

          </div>

          {/* Plan Bar - Quick Reference Hands */}
          <div className="px-2 pb-1.5 overflow-x-auto" style={{
            borderTop: '1px solid rgba(26, 33, 55,0.06)',
            background: '#FAF7F0',
          }}>
            <div className="flex items-stretch gap-1.5 min-h-[28px]">
              {/* Label */}
              <div className="flex items-center shrink-0 pr-1" style={{ borderRight: '1px solid rgba(26, 33, 55,0.06)' }}>
                <span className="text-[0.5rem] uppercase tracking-[0.12em]" style={{
                  color: '#694131',
                  fontWeight: 600,
                  writingMode: hasPlanHands ? 'vertical-rl' : undefined,
                  textOrientation: hasPlanHands ? 'mixed' : undefined,
                  transform: hasPlanHands ? 'rotate(180deg)' : undefined,
                  lineHeight: 1,
                }}>
                  {hasPlanHands ? 'PLANS' : 'MY PLANS'}
                </span>
              </div>

              {hasPlanHands ? (
                /* Filled plan slots */
                planHands.map((plan, index) => {
                  const label = (['A', 'B', 'C'] as const)[index];
                  const planColors = {
                    A: { bg: '#AF6B4F', border: 'rgba(175, 107, 79,0.2)' },
                    B: { bg: '#1A2137', border: 'rgba(26, 33, 55,0.15)' },
                    C: { bg: '#163224', border: 'rgba(22, 50, 36,0.15)' },
                  };
                  const pc = planColors[label];

                  if (!plan) {
                    return (
                      <button
                        key={`empty-${index}`}
                        onClick={() => setShowNMJL(true)}
                        className="flex items-center gap-1.5 px-2 py-1 rounded transition-colors hover:bg-[#F5EDDF] shrink-0"
                        style={{
                          border: `1px dashed rgba(105, 65, 49,0.35)`,
                          minWidth: 80,
                        }}
                      >
                        <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0" style={{
                          background: 'rgba(105, 65, 49,0.15)',
                          color: '#694131',
                          fontSize: '0.5rem',
                          fontWeight: 700,
                        }}>
                          {label}
                        </span>
                        <span style={{ color: '#694131', fontSize: '0.5rem', letterSpacing: '0.05em' }}>
                          + Add hand
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={`plan-${index}`}
                      className="flex items-center gap-1.5 px-2 py-1 rounded shrink-0 group"
                      style={{
                        background: '#FFFAF0',
                        border: `1px solid ${pc.border}`,
                      }}
                    >
                      <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0" style={{
                        background: pc.bg,
                        color: '#FFFAF0',
                        fontSize: '0.5rem',
                        fontWeight: 700,
                      }}>
                        {label}
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1">
                          <PatternDisplayCompact pattern={plan.pattern} colorPattern={plan.colorPattern} />
                          {plan.concealed && (
                            <span className="text-[0.45rem] px-1 rounded" style={{
                              background: 'rgba(175, 107, 79,0.1)',
                              color: '#AF6B4F',
                              fontWeight: 700,
                            }}>C</span>
                          )}
                        </div>
                        <span style={{ color: '#694131', fontSize: '0.45rem', letterSpacing: '0.05em' }}>
                          {plan.category} &middot; {plan.value}pt
                        </span>
                      </div>
                      {/* Always visible: phones have no hover. A 24 px tap area around an 18 px mark. */}
                      <button
                        onClick={() => handleRemovePlan(index)}
                        className="ml-0.5 -mr-1 w-6 h-6 flex items-center justify-center shrink-0 rounded-full"
                        title={`Remove Plan ${label}`}
                        aria-label={`Remove Plan ${label}`}
                      >
                        <span className="w-[18px] h-[18px] rounded-full flex items-center justify-center" style={{
                          background: 'rgba(175, 107, 79,0.12)',
                          color: '#AF6B4F',
                          fontSize: '0.8rem',
                          lineHeight: 1,
                        }}>&times;</span>
                      </button>
                    </div>
                  );
                })
              ) : (
                /* Empty state */
                <button
                  onClick={() => setShowNMJL(true)}
                  className="flex items-center gap-2 px-3 py-1 rounded transition-colors hover:bg-[#F5EDDF]"
                  style={{
                    border: '1px dashed rgba(105, 65, 49,0.35)',
                  }}
                >
                  <BookOpen size={10} style={{ color: '#694131' }} />
                  <span style={{ color: '#694131', fontSize: '0.55rem', letterSpacing: '0.05em' }}>
                    Open the Card and tap + Plan to keep up to 3 hands here
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* A phone on its side is too short for the table: ask for upright. */}
      <div className="turn-upright" role="alert" aria-live="polite">
        <Smartphone size={40} strokeWidth={1.25} color="#D4A074" aria-hidden />
        <h2 style={{ fontFamily: "'Jost', sans-serif", fontWeight: 300, fontSize: '1.6rem', color: '#F5EDDF', margin: 0 }}>
          Turn your phone upright
        </h2>
        <p style={{ fontFamily: "'Besley', serif", fontSize: '1rem', color: '#D5A896', margin: 0 }}>
          The table fits best that way. Your game is paused where you left it.
        </p>
      </div>

      {/* Help Modal */}
      {coachStep && <CoachMark step={coachStep} onDismiss={() => setCoachSeen(seen => [...seen, coachStep.key])} />}

      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(26, 33, 55,0.75)' }}
          onClick={() => setShowHelp(false)}>
          <div className="rounded-lg p-4 wide:p-6 max-w-md w-full"
            style={{ background: '#FFFAF0', maxHeight: '80vh', overflow: 'auto' }}
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="" style={{
                fontFamily: "'Jost', sans-serif",
                color: '#1A2137',
                fontSize: '1.59rem',
                fontWeight: 300,
              }}>
                Tile key and how to play
              </h3>
              <button onClick={() => setShowHelp(false)}
                className="w-6 h-6 flex items-center justify-center rounded hover:bg-[#F5EDDF]"
                style={{ color: '#694131', fontSize: '1.2rem' }}>&times;</button>
            </div>
            <div className="space-y-3" style={{ color: '#694131', fontSize: '0.75rem', lineHeight: 1.6 }}>
              {/* Cheat sheet: where things are and what to remember, from the lessons */}
              <details className="rounded-md p-2" style={{ background: '#F5EDDF' }}>
                <summary className="cursor-pointer uppercase tracking-[0.1em]" style={{ color: '#1A2137', fontWeight: 700, fontSize: '0.65rem' }}>Cheat sheet: where things are</summary>
                <div className="pt-2"><CheatSheet compact /></div>
              </details>
              {/* Tile Key */}
              <div>
                <p className="mb-1.5 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Tile Key</p>
                <TileKey showBlanks={(config.blankCount ?? 0) > 0} />
              </div>
              {/* Terminology */}
              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1.5 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Terminology</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-0.5" style={{ fontSize: '0.7rem' }}>
                  <span><strong style={{ color: '#1A2137' }}>Run</strong>: consecutive numbers</span>
                  <span><strong style={{ color: '#1A2137' }}>Pair</strong>: 2 like tiles</span>
                  <span><strong style={{ color: '#1A2137' }}>Pung</strong>: 3 like tiles</span>
                  <span><strong style={{ color: '#1A2137' }}>Kong</strong>: 4 like tiles</span>
                  <span><strong style={{ color: '#1A2137' }}>Quint</strong>: 5 like tiles</span>
                  <span><strong style={{ color: '#1A2137' }}>Sextet</strong>: 6 like tiles</span>
                  <span><strong style={{ color: '#1A2137' }}>F</strong>: Flower</span>
                  <span><strong style={{ color: '#1A2137' }}>D</strong>: Dragon</span>
                  <span><strong style={{ color: '#1A2137' }}>X</strong>: Exposed</span>
                  <span><strong style={{ color: '#1A2137' }}>C</strong>: Concealed</span>
                </div>
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Tile Suits &amp; Matching Dragons</p>
                <div className="grid grid-cols-1 gap-0.5" style={{ fontSize: '0.7rem' }}>
                  <span><span style={{ color: '#163224', fontWeight: 700 }}>Bamboo (Bam)</span>: matches <span style={{ color: '#163224', fontWeight: 700 }}>Green Dragon</span></span>
                  <span><span style={{ color: '#1A2137', fontWeight: 700 }}>Character (Crak)</span>: matches <span style={{ color: '#C4453E', fontWeight: 700 }}>Red Dragon</span></span>
                  <span><span style={{ color: '#AF6B4F', fontWeight: 700 }}>Dot</span>: matches <span style={{ color: '#694131', fontWeight: 700 }}>White/Soap Dragon</span></span>
                </div>
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Dealing</p>
                <p>
                  {config.playerCount === 1
                    ? <>Solo practice starts with <strong style={{ color: '#1A2137' }}>13 tiles</strong>, then uses Charleston-style redraws before normal draw-and-discard play.</>
                    : config.playerCount === 2
                      ? <>Siamese deals <strong style={{ color: '#1A2137' }}>28 tiles to East</strong> and <strong style={{ color: '#1A2137' }}>27 to the opponent</strong>. There is no Charleston.</>
                      : <>East receives <strong style={{ color: '#1A2137' }}>14 tiles</strong>, all other players 13. East discards first without drawing.</>}
                </p>
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Charleston</p>
                {config.playerCount === 2 ? (
                  <p>Siamese skips the Charleston entirely so play starts immediately after the 28/27 tile deal.</p>
                ) : config.playerCount === 3 ? (
                  <p>This 3-player mode follows the official NMJL shortcut: no Charleston and no courtesy pass.</p>
                ) : (
                  <>
                    <p><strong style={{ color: '#1A2137' }}>1st Charleston</strong> (compulsory): Pass 3 tiles Right → Across → Left.</p>
                    <p><strong style={{ color: '#1A2137' }}>2nd Charleston</strong> (optional): Left → Across → Right.</p>
                    <p><strong style={{ color: '#1A2137' }}>Courtesy Pass</strong> (optional): Exchange 0–3 tiles with player across after Charleston.</p>
                    <p style={{ color: '#AF6B4F' }}>Jokers may <strong>never</strong> be passed during Charleston.</p>
                  </>
                )}
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Gameplay</p>
                <p>Players draw and discard in turn. Tap a tile once to lift it, tap it again to discard.</p>
                <p><strong style={{ color: '#1A2137' }}>Reorder:</strong> Drag any tile in your hand to rearrange your rack.</p>
                <p><strong style={{ color: '#1A2137' }}>Blank Tiles</strong> (if added in settings): on your turn, tap a blank, then either tap any discard to take it or choose Discard Blank. A blank is never a Joker, cannot take a discarded Joker, cannot be passed in the Charleston, cannot be called once discarded, and you cannot declare Mahjong while holding one.</p>
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Joker Rules</p>
                <p>Jokers substitute in <strong style={{ color: '#1A2137' }}>Pungs, Kongs, Quints, and Sextets</strong> (groups of 3+).</p>
                <p style={{ color: '#AF6B4F' }}>Jokers may <strong>never</strong> be used in a single tile or any part of a pair.</p>
                <p><strong style={{ color: '#1A2137' }}>Joker Exchange:</strong> During your turn, use the "Joker Exchange" button to swap a matching tile from your hand for a Joker in any player's exposed set.</p>
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Claiming Discards</p>
                <p>When an opponent discards, you have <strong style={{ color: '#1A2137' }}>{callWindowSeconds} seconds</strong> to claim. You can use matching tiles and/or Jokers from your hand to form the group.</p>
                <p><strong style={{ color: '#1A2137' }}>Group sizes:</strong> Choose Pung (3), Kong (4), Quint (5), or Sextet (6) when calling. Each button shows how many Jokers will be used.</p>
                <p><strong style={{ color: '#1A2137' }}>Priority:</strong> Mahjong claims always beat exposure claims. For equal claims, next-in-turn has preference.</p>
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Pacing &amp; Pause</p>
                <p>Opponents take about <strong style={{ color: '#1A2137' }}>{OPPONENT_DECISION_SECONDS} seconds</strong> to choose a discard or joker exchange line, giving you time to read table state.</p>
                <p>Use the <strong style={{ color: '#1A2137' }}>Pause</strong> button at any time to freeze timers, turn progress, and countdowns until you resume.</p>
              </div>

              <div style={{ borderTop: '1px solid rgba(26, 33, 55,0.08)', paddingTop: '0.5rem' }}>
                <p className="mb-1 uppercase tracking-[0.1em]" style={{ color: '#AF6B4F', fontWeight: 700, fontSize: '0.6rem' }}>Winning</p>
                <p>Declare <strong style={{ color: '#1A2137' }}>Mahjong</strong> when your hand matches a pattern on the NMJL card. Any tile except a Joker may be called for Mahjong.</p>
                {config.playerCount === 2 && (
                  <p>In Siamese, you can lock a completed rack with Mahjong and keep playing the other rack. You win the game once both racks are complete.</p>
                )}
                <p>Tap <strong style={{ color: '#1A2137' }}>Card</strong> at the top of the screen to view the NMJL reference card and plan hands.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NMJL Card Modal */}
      <NMJLCard isOpen={showNMJL} onClose={() => setShowNMJL(false)} planHands={planHands} onAddPlan={handleAddPlan} onRemovePlan={handleRemovePlan} playerBarHeight={playerBarHeight} />

      {isPaused && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-none" style={{ background: 'rgba(17,18,30,0.4)' }}>
          <div
            className="rounded-xl px-5 py-4 text-center pointer-events-auto"
            style={{ background: 'rgba(26, 33, 55,0.92)', border: '1px solid rgba(212,165,116,0.35)', boxShadow: '0 12px 32px rgba(0,0,0,0.35)' }}
          >
            <div className="flex items-center justify-center gap-2 mb-2" style={{ color: '#FFFAF0' }}>
              <Pause size={16} />
              <span className="uppercase tracking-[0.14em]" style={{ fontSize: '0.72rem', fontWeight: 700 }}>Game Paused</span>
            </div>
            <p style={{ color: 'rgba(255, 250, 240,0.72)', fontSize: '0.72rem', maxWidth: 260 }}>
              Timers and turn progress are frozen. Tap Resume in the top bar to continue from this exact state.
            </p>
          </div>
        </div>
      )}

      {/* Analyze side panel */}
      <AnalyzePanel
        open={showAnalyze}
        game={game}
        playerIndex={0}
        rack={activeRack}
        playerBarHeight={playerBarHeight}
        planHands={planHands}
        onAddPlan={handleAddPlan}
        onClose={() => { setShowAnalyze(false); setAnalyzeHoverId(null); }}
        onTileHover={setAnalyzeHoverId}
      />

      {/* Game Over Modal */}
      {game.phase === 'gameOver' && (
        <GameOverModal
          winner={game.winner}
          players={game.players}
          isDraw={game.winner === null}
          onPlayAgain={handleNewGame}
          onSettings={onBackToSetup}
          planHands={planHands}
          isSiamese={siamese}
          winInfo={game.winInfo}
        />
      )}
    </div>
    </>
  );
}

// ─── Charleston UI Component ─────────────────────────────────────────
function CharlestonUI({
  subPhase,
  stepInfo,
  stepInGroup,
  isFirstCharleston,
  charlestonStep,
  charlestonSelected,
  onStart,
  onSkip,
  onPass,
  onContinue,
  onEnd,
  onCourtesyPass,
  onCourtesySkip,
  DirectionIcon,
  blindAllowed = false,
  lastPassNote,
}: {
  subPhase: string;
  stepInfo: { direction: string; label: string; group: string };
  stepInGroup: number;
  isFirstCharleston: boolean;
  charlestonStep: number;
  charlestonSelected: string[];
  onStart: () => void;
  onSkip: () => void;
  onPass: () => void;
  onContinue: () => void;
  onEnd: () => void;
  onCourtesyPass: () => void;
  onCourtesySkip: () => void;
  DirectionIcon: React.ElementType;
  blindAllowed?: boolean;
  lastPassNote?: string;
}) {
  const canPass = subPhase !== 'passed' && (charlestonSelected.length === 3 || (blindAllowed && charlestonSelected.length < 3));
  const blindCount = 3 - charlestonSelected.length;
  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-md">
      {lastPassNote && subPhase !== 'pre' && subPhase !== 'selecting' && (
        <p className="text-center" style={{ color: '#D5A896', fontSize: '0.65rem' }}>{lastPassNote}</p>
      )}
      {subPhase === 'pre' && (
        <div className="rounded-lg p-5 text-center" style={{
          background: 'rgba(0,0,0,0.35)',
          border: '1px solid rgba(175, 107, 79,0.3)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
        }}>
          <StarburstIcon />
          <h3 className="mt-2 mb-1" style={{
            fontFamily: "'Jost', sans-serif",
            color: '#FFFAF0',
            fontSize: '1.45rem',
            fontWeight: 300,
          }}>
            The Charleston
          </h3>
          <p className="mb-3" style={{
            color: 'rgba(255, 250, 240,0.6)',
            fontSize: '0.7rem',
            lineHeight: 1.5,
            maxWidth: 280,
            margin: '0 auto',
          }}>
            Before play begins, exchange tiles with other players. Pass 3 tiles right, across, then left. You may also do an optional second round.
          </p>
          <div className="flex flex-col gap-2 items-center">
            <button
              onClick={onStart}
              data-coach="charleston-start"
              className="px-8 h-[52px] rounded-lg uppercase tracking-[0.16em] transition-all hover:brightness-110"
              style={{
                background: 'linear-gradient(#D4A074, #C08A5C)',
                color: '#1A2137',
                fontSize: '0.875rem',
                fontWeight: 700,
              }}
            >
              Start Charleston
            </button>
            <button
              onClick={onSkip}
              className="px-4 min-h-[44px] rounded-lg text-[0.75rem] uppercase tracking-[0.16em] transition-colors hover:bg-white/10"
              style={{
                color: '#D5A896',
                background: 'rgba(245,237,223,0.08)',
                fontWeight: 700,
              }}
            >
              Skip &amp; Start Playing
            </button>
          </div>
        </div>
      )}

      {(subPhase === 'selecting' || subPhase === 'passed') && (
        <div className="rounded-lg p-4 w-full" style={{
          background: 'rgba(0,0,0,0.35)',
          border: '1px solid rgba(175, 107, 79,0.25)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
        }}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <span className="text-[0.55rem] uppercase tracking-[0.15em]" style={{
                color: isFirstCharleston ? '#AF6B4F' : '#D5A896',
              }}>
                {stepInfo.group}
              </span>
              <h4 className="" style={{
                fontFamily: "'Jost', sans-serif",
                color: '#FFFAF0',
                fontSize: '1.3rem',
                fontWeight: 300,
              }}>
                Step {stepInGroup} of 3
              </h4>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-md" style={{
              background: 'rgba(175, 107, 79,0.2)',
              border: '1px solid rgba(175, 107, 79,0.3)',
            }}>
              <DirectionIcon size={16} style={{ color: '#AF6B4F' }} />
              <span className="uppercase tracking-wider" style={{
                color: '#FFFAF0',
                fontSize: '0.7rem',
                fontWeight: 600,
              }}>
                {stepInfo.label}
              </span>
            </div>
          </div>

          {/* Progress dots */}
          <div className="flex items-center gap-1.5 mb-3">
            {[0, 1, 2, 3, 4, 5].map(s => {
              const isActive = s === charlestonStep;
              const isDone = s < charlestonStep;
              const isSecondHalf = s >= 3;
              if (isSecondHalf && charlestonStep < 3) return null;
              return (
                <div key={s} className="flex items-center gap-1">
                  {s === 3 && <div className="w-px h-3 mx-0.5" style={{ background: 'rgba(255, 250, 240,0.15)' }} />}
                  <div
                    className="rounded-full transition-all"
                    style={{
                      width: isActive ? 10 : 6,
                      height: isActive ? 10 : 6,
                      background: isDone ? '#163224' : isActive ? '#AF6B4F' : 'rgba(255, 250, 240,0.15)',
                      boxShadow: isActive ? '0 0 8px rgba(175, 107, 79,0.5)' : 'none',
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Selection status */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex gap-1">
                {[0, 1, 2].map(i => (
                  <div key={i} className="rounded-sm flex items-center justify-center"
                    style={{
                      width: 28, height: 36,
                      background: i < charlestonSelected.length ? '#AF6B4F' : 'rgba(255, 250, 240,0.08)',
                      border: `1px solid ${i < charlestonSelected.length ? '#AF6B4F' : 'rgba(255, 250, 240,0.15)'}`,
                      transition: 'all 0.2s ease',
                    }}>
                    {i < charlestonSelected.length ? (
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                        <path d="M2 6L5 9L10 3" stroke="#FFFAF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      <span style={{ color: 'rgba(255, 250, 240,0.2)', fontSize: '0.6rem' }}>?</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={onPass}
              data-coach="pass-tiles"
              disabled={!canPass}
              className="px-5 py-1.5 rounded uppercase tracking-wider transition-all whitespace-nowrap"
              title={blindAllowed && blindCount > 0 ? `Pass ${charlestonSelected.length} of yours and ${blindCount} unseen from the tiles coming to you` : undefined}
              style={{
                background: canPass ? '#AF6B4F' : 'rgba(255, 250, 240,0.08)',
                color: canPass ? '#FFFAF0' : 'rgba(255, 250, 240,0.3)',
                fontSize: '0.7rem',
                fontWeight: 600,
                cursor: canPass ? 'pointer' : 'default',
                boxShadow: canPass ? '0 2px 8px rgba(175, 107, 79,0.4)' : 'none',
              }}
            >
              {blindAllowed && blindCount > 0 ? `Blind Pass · ${blindCount}` : 'Pass Tiles'}
            </button>
          </div>

          <p className="mt-2" style={{
            color: charlestonSelected.length === 3 ? '#D5A896' : 'rgba(255, 250, 240,0.5)',
            fontSize: '0.65rem',
          }}>
            {subPhase === 'passed'
              ? 'Tiles passed!'
              : blindAllowed && blindCount > 0
                ? `${charlestonSelected.length}/3 tiles selected · ${blindCount} will be passed on unseen`
                : `${charlestonSelected.length}/3 tiles selected`}
          </p>

          <p className="mt-2 text-center" style={{
            color: 'rgba(255, 250, 240,0.35)',
            fontSize: '0.55rem',
            letterSpacing: '0.05em',
          }}>
            {subPhase === 'passed'
              ? 'Preparing next pass...'
              : blindAllowed
                ? 'Last pass of this Charleston: select up to 3. Any you leave out are passed on, unseen, from the tiles coming to you'
                : 'Tap tiles in your hand below to select them for passing'}
          </p>
        </div>
      )}

      {subPhase === 'optOut' && (
        <div className="rounded-lg p-5 text-center" style={{
          background: 'rgba(0,0,0,0.35)',
          border: '1px solid rgba(22, 50, 36,0.3)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
        }}>
          <div className="flex items-center justify-center gap-1 mb-2">
            <svg width="16" height="16" viewBox="0 0 12 12" fill="none">
              <path d="M2 6L5 9L10 3" stroke="#163224" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[0.6rem] uppercase tracking-[0.15em]" style={{ color: '#D5A896' }}>
              First Charleston Complete
            </span>
          </div>
          <h4 className="mb-2" style={{
            fontFamily: "'Jost', sans-serif",
            color: '#FFFAF0',
            fontSize: '1.38rem',
            fontWeight: 300,
          }}>
            Play a second Charleston?
          </h4>
          <p className="mb-4" style={{
            color: 'rgba(255, 250, 240,0.5)',
            fontSize: '0.65rem',
            lineHeight: 1.5,
            maxWidth: 260,
            margin: '0 auto',
          }}>
            The second Charleston is optional. You'll pass left, across, then right: the reverse order.
          </p>
          <div className="flex gap-2 justify-center">
            <button
              onClick={onContinue}
              className="px-6 h-11 rounded-lg uppercase tracking-[0.16em] transition-all hover:brightness-110"
              style={{
                background: 'linear-gradient(#D4A074, #C08A5C)',
                color: '#1A2137',
                fontSize: '0.75rem',
                fontWeight: 700,
              }}
            >
              Continue
            </button>
            <button
              onClick={onEnd}
              className="px-6 py-1.5 rounded uppercase tracking-wider transition-all hover:bg-white/10"
              style={{
                color: '#FFFAF0',
                fontSize: '0.7rem',
                fontWeight: 600,
                border: '1px solid rgba(255, 250, 240,0.2)',
              }}
            >
              End &amp; Play
            </button>
          </div>
        </div>
      )}

      {subPhase === 'courtesy' && (
        <div className="rounded-lg p-5 text-center" style={{
          background: 'rgba(0,0,0,0.35)',
          border: '1px solid rgba(212,165,116,0.3)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
        }}>
          <h4 className="mb-1" style={{
            fontFamily: "'Jost', sans-serif",
            color: '#FFFAF0',
            fontSize: '1.38rem',
            fontWeight: 300,
          }}>
            Courtesy Pass
          </h4>
          <p className="mb-3" style={{
            color: 'rgba(255, 250, 240,0.55)',
            fontSize: '0.65rem',
            lineHeight: 1.5,
            maxWidth: 280,
            margin: '0 auto',
          }}>
            Optionally exchange 0–3 tiles with the player across. Select tiles below, then exchange. Jokers cannot be passed.
          </p>
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="flex gap-1">
              {[0, 1, 2].map(i => (
                <div key={i} className="rounded-sm flex items-center justify-center"
                  style={{
                    width: 24, height: 32,
                    background: i < charlestonSelected.length ? '#D4A074' : 'rgba(255, 250, 240,0.08)',
                    border: `1px solid ${i < charlestonSelected.length ? '#D4A074' : 'rgba(255, 250, 240,0.15)'}`,
                    transition: 'all 0.2s ease',
                  }}>
                  {i < charlestonSelected.length ? (
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6L5 9L10 3" stroke="#FFFAF0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span style={{ color: 'rgba(255, 250, 240,0.2)', fontSize: '0.5rem' }}>?</span>
                  )}
                </div>
              ))}
            </div>
            <span style={{
              color: 'rgba(255, 250, 240,0.5)',
              fontSize: '0.6rem',
            }}>
              {charlestonSelected.length}/3 selected
            </span>
          </div>
          <div className="flex gap-2 justify-center">
            <button
              onClick={onCourtesyPass}
              disabled={charlestonSelected.length === 0}
              className="px-5 py-1.5 rounded uppercase tracking-wider transition-all hover:brightness-110"
              style={{
                background: charlestonSelected.length > 0 ? '#D4A074' : 'rgba(255, 250, 240,0.08)',
                color: charlestonSelected.length > 0 ? '#FFFAF0' : 'rgba(255, 250, 240,0.3)',
                fontSize: '0.7rem',
                fontWeight: 600,
                cursor: charlestonSelected.length > 0 ? 'pointer' : 'default',
              }}
            >
              Exchange {charlestonSelected.length > 0 ? `(${charlestonSelected.length})` : ''}
            </button>
            <button
              onClick={onCourtesySkip}
              className="px-5 py-1.5 rounded uppercase tracking-wider transition-all hover:bg-white/10"
              style={{
                color: '#FFFAF0',
                fontSize: '0.7rem',
                fontWeight: 600,
                border: '1px solid rgba(255, 250, 240,0.2)',
              }}
            >
              Skip
            </button>
          </div>
        </div>
      )}

      {subPhase === 'done' && (
        <div className="rounded-lg p-4 text-center" style={{
          background: 'rgba(0,0,0,0.3)',
          border: '1px solid rgba(22, 50, 36,0.25)',
        }}>
          <p style={{
            color: '#D5A896',
            fontSize: '0.75rem',
            fontWeight: 600,
            letterSpacing: '0.1em',
          }}>
            Charleston complete: starting game...
          </p>
        </div>
      )}
    </div>
  );
}

function StarburstIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 28 28" fill="none">
      <path d="M14 0L16.5 10.5L28 14L16.5 17.5L14 28L11.5 17.5L0 14L11.5 10.5Z" fill="#AF6B4F" />
    </svg>
  );
}

const OPPONENT_TILE_SCALE = 0.9;
const MOBILE_TOP_RACK_MASK_HEIGHT = 11;
const MOBILE_SIDE_RACK_MASK_WIDTH = 10;
const MOBILE_TOP_RACK_STEP = 30;
const MOBILE_SIDE_RACK_STEP = 29;
const MOBILE_DRAW_TILE_GAP = 8;
const EXPOSURE_TILE_GAP = 1;
const EXPOSURE_GROUP_GAP = 8;

function renderExposureRows(groups: TileType[][], clickableJokerIds?: Set<string>, onJokerClick?: (id: string) => void, tone: 'default' | 'alt' = 'default') {
  if (groups.length === 0) return null;

  return (
    <div className="flex flex-wrap justify-center" style={{ columnGap: EXPOSURE_GROUP_GAP, rowGap: EXPOSURE_GROUP_GAP }}>
      {groups.map((group, gi) => (
        <div
          key={gi}
          className="flex px-1 py-1 rounded-md"
          style={{ background: tone === 'alt' ? 'rgba(175, 107, 79,0.08)' : 'rgba(255, 250, 240,0.08)', gap: EXPOSURE_TILE_GAP }}
        >
          {group.map((tile) => {
            const isClickable = clickableJokerIds?.has(tile.id);
            return (
              <div
                key={tile.id}
                style={{ transform: `scale(${OPPONENT_TILE_SCALE})`, transformOrigin: 'center center' }}
                className={isClickable ? 'cursor-pointer rounded-[3px] ring-2 ring-[#AF6B4F] animate-pulse transition-all hover:scale-110' : ''}
                onClick={isClickable ? () => onJokerClick?.(tile.id) : undefined}
              >
                <TileComponent tile={tile} size="sm" />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function renderExposureColumns(groups: TileType[][], tileRotation: string, clickableJokerIds?: Set<string>, onJokerClick?: (id: string) => void) {
  if (groups.length === 0) return null;

  return (
    <div className="flex flex-col items-center shrink-0 py-1" style={{ gap: EXPOSURE_GROUP_GAP }}>
      {groups.map((group, gi) => (
        <div key={gi} className="flex flex-col items-center px-1 py-1 rounded-md" style={{ background: 'rgba(255, 250, 240,0.08)', gap: EXPOSURE_TILE_GAP }}>
          {group.map((tile) => {
            const isClickable = clickableJokerIds?.has(tile.id);
            return (
              <div
                key={tile.id}
                style={{ transform: `${tileRotation} scale(${OPPONENT_TILE_SCALE})`, transformOrigin: 'center center' }}
                className={isClickable ? 'cursor-pointer rounded-[3px] ring-2 ring-[#AF6B4F] animate-pulse transition-all hover:scale-110' : ''}
                onClick={isClickable ? () => onJokerClick?.(tile.id) : undefined}
              >
                <TileComponent tile={tile} size="sm" />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function MobileTopConcealedRack({ tileCount, showDrawGap = false }: { tileCount: number; showDrawGap?: boolean }) {
  if (tileCount <= 0) return null;

  const totalWidth = 32 + Math.max(0, tileCount - 1) * MOBILE_TOP_RACK_STEP + (showDrawGap && tileCount > 1 ? MOBILE_DRAW_TILE_GAP : 0);

  return (
    <div className="relative w-full overflow-hidden" style={{ height: MOBILE_TOP_RACK_MASK_HEIGHT }}>
      <div className="absolute left-1/2 top-0 -translate-x-1/2" style={{ width: totalWidth, height: MOBILE_TOP_RACK_MASK_HEIGHT }}>
        {Array.from({ length: tileCount }).map((_, i) => {
          const left = i * MOBILE_TOP_RACK_STEP + (showDrawGap && i === tileCount - 1 && tileCount > 1 ? MOBILE_DRAW_TILE_GAP : 0);
          return (
            <div
              key={i}
              className="absolute"
              style={{
                left,
                top: -(44 - MOBILE_TOP_RACK_MASK_HEIGHT),
                transform: `scale(${OPPONENT_TILE_SCALE})`,
                transformOrigin: 'top center',
              }}
            >
              <TileBack size="sm" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MobileSideConcealedRack({
  tileCount,
  side,
  showDrawGap = false,
}: {
  tileCount: number;
  side: 'left' | 'right';
  showDrawGap?: boolean;
}) {
  if (tileCount <= 0) return null;

  const tileAngle = side === 'left' ? 90 : -90;
  const totalHeight = 32 + Math.max(0, tileCount - 1) * MOBILE_SIDE_RACK_STEP + (showDrawGap && tileCount > 1 ? MOBILE_DRAW_TILE_GAP : 0);
  // A rotated, scaled tile draws from (left - 3.8) to (left + 35.8). Show its
  // inner 10px on both sides: right edge at 10 on the left rack, left edge at 0 on the right.
  const tileLeft = side === 'left' ? MOBILE_SIDE_RACK_MASK_WIDTH - 36 : 4;

  return (
    <div
      className="shrink-0 overflow-y-auto overflow-x-hidden flex flex-col"
      style={{ width: MOBILE_SIDE_RACK_MASK_WIDTH, minWidth: MOBILE_SIDE_RACK_MASK_WIDTH }}
    >
      <div className="relative my-auto shrink-0" style={{ width: 44, height: totalHeight }}>
        {Array.from({ length: tileCount }).map((_, i) => {
          const top = i * MOBILE_SIDE_RACK_STEP + (showDrawGap && i === tileCount - 1 && tileCount > 1 ? MOBILE_DRAW_TILE_GAP : 0);
          return (
            <div
              key={i}
              className="absolute"
              style={{
                top,
                left: tileLeft,
                transform: `rotate(${tileAngle}deg) scale(${OPPONENT_TILE_SCALE})`,
                transformOrigin: 'center center',
              }}
            >
              <TileBack size="sm" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function OpponentRow({
  player,
  isActive,
  showDrawGap = false,
  clickableJokerIds,
  onJokerClick,
}: {
  player: any;
  isActive: boolean;
  showDrawGap?: boolean;
  clickableJokerIds?: Set<string>;
  onJokerClick?: (id: string) => void;
}) {
  const exposureGroups = renderExposureRows(player.exposures, clickableJokerIds, onJokerClick);

  return (
    <div className="flex flex-col items-center shrink-0 px-2">
      <div className="hidden w-full flex-col items-center gap-1 pt-1">
        <MobileTopConcealedRack tileCount={player.hand.length} showDrawGap={showDrawGap} />
        {exposureGroups && <div className="mt-0.5">{exposureGroups}</div>}
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? 'animate-pulse' : ''}`} style={{
            background: isActive ? '#D4A074' : 'rgba(255, 250, 240,0.2)',
          }} />
          <span className="text-[0.5rem] uppercase tracking-wider" style={{ color: 'rgba(255, 250, 240,0.65)' }}>
            {player.name}
          </span>
          <span className="text-[0.45rem] px-1.5 py-0.5 rounded-full" style={{
            background: 'rgba(255, 250, 240,0.08)',
            color: 'rgba(255, 250, 240,0.42)',
          }}>
            {player.seatWind.toUpperCase()} · {player.hand.length} concealed
          </span>
          {showDrawGap && (
            <span className="text-[0.42rem] px-1.5 py-0.5 rounded-full" style={{
              background: 'rgba(212,165,116,0.16)',
              color: '#D4A074',
            }}>
              deciding
            </span>
          )}
        </div>
      </div>

      <div className="hidden wide:flex flex-col items-center py-1.5">
        <div className="flex items-center gap-2 mb-1">
          <div className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'animate-pulse' : ''}`} style={{
            background: isActive ? '#D4A074' : 'rgba(255, 250, 240,0.2)',
          }} />
          <span className="text-[0.6rem] uppercase tracking-wider" style={{ color: 'rgba(255, 250, 240,0.65)' }}>
            {player.name}
          </span>
          <span className="text-[0.5rem] px-1 py-0.5 rounded" style={{
            background: 'rgba(255, 250, 240,0.06)',
            color: 'rgba(255, 250, 240,0.35)',
          }}>
            {player.seatWind.toUpperCase()} &middot; {player.hand.length}
          </span>
        </div>
        <div className="flex gap-0.5 flex-wrap justify-center max-w-md">
          {player.hand.map((_: any, i: number) => (
            <div key={`${player.id}_top_${i}`} style={{ transform: `scale(${OPPONENT_TILE_SCALE})`, transformOrigin: 'top center' }}>
              <TileBack size="sm" />
            </div>
          ))}
        </div>
        {exposureGroups && <div className="mt-1">{exposureGroups}</div>}
      </div>
    </div>
  );
}

function OpponentColumn({
  player,
  isActive,
  side,
  showDrawGap = false,
  mobileMinWidth,
  clickableJokerIds,
  onJokerClick,
}: {
  player: any;
  isActive: boolean;
  side: 'left' | 'right';
  mobileMinWidth?: number;
  showDrawGap?: boolean;
  clickableJokerIds?: Set<string>;
  onJokerClick?: (id: string) => void;
}) {
  const tileRotation = side === 'left' ? 'rotate(90deg)' : 'rotate(-90deg)';

  const wallColumnFull = (
    <div className="flex flex-col gap-0.5 items-center shrink-0">
      {player.hand.map((_: any, i: number) => (
        <TileBack key={`${player.id}_side_${i}`} size="sm" horizontal />
      ))}
    </div>
  );

  const exposuresColumn = renderExposureColumns(player.exposures, tileRotation, clickableJokerIds, onJokerClick);

  // Shrink the side wall to the height the table has, so all of it shows
  // on shorter windows instead of running off the bottom.
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const outer = outerRef.current, inner = innerRef.current;
    if (!outer || !inner) return;
    const measure = () => {
      // Read the wall's full height with no zoom, then put the zoom back.
      const prev = inner.style.zoom;
      inner.style.zoom = '';
      const natural = inner.offsetHeight;
      inner.style.zoom = prev;
      if (!natural || !outer.clientHeight) return;
      const next = Math.min(1, Math.floor((outer.clientHeight / natural) * 100) / 100);
      setFit(f => (Math.abs(f - next) > 0.01 ? next : f));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [player.hand.length, player.exposures.length]);

  return (
    <div ref={outerRef} className="shrink-0 overflow-hidden">
      <div ref={innerRef} className="hidden wide:flex items-start justify-center py-2 px-1" style={{ zoom: fit < 1 ? fit : undefined }}>
        <div className="flex flex-col items-center w-8 shrink-0 pt-0.5">
          <div className={`w-2 h-2 rounded-full mb-1 shrink-0 ${isActive ? 'animate-pulse' : ''}`} style={{
            background: isActive ? '#D4A074' : 'rgba(255, 250, 240,0.2)',
          }} />
          <span className="text-[0.45rem] uppercase tracking-wider mb-0.5 text-center shrink-0" style={{
            color: 'rgba(255, 250, 240,0.55)',
            writingMode: 'vertical-lr',
          }}>
            {player.name.split(' ')[0]}
          </span>
          <span className="text-[0.4rem] shrink-0 px-1 py-0.5 rounded" style={{
            background: 'rgba(255, 250, 240,0.06)',
            color: 'rgba(255, 250, 240,0.3)',
          }}>
            {player.hand.length}
          </span>
        </div>
        {side === 'left' ? (
          <>{wallColumnFull}{exposuresColumn}</>
        ) : (
          <>{exposuresColumn}{wallColumnFull}</>
        )}
      </div>

      <div className={`hidden items-stretch gap-1 py-1 h-full ${side === 'right' ? 'justify-end' : 'justify-start'}`} style={{ minWidth: mobileMinWidth }}>
        {side === 'left' && <MobileSideConcealedRack tileCount={player.hand.length} side={side} showDrawGap={showDrawGap} />}
        <div className="flex flex-col items-center justify-center gap-2 min-h-0">
          <div className="flex flex-col items-center gap-1">
            <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? 'animate-pulse' : ''}`} style={{
              background: isActive ? '#D4A074' : 'rgba(255, 250, 240,0.2)',
            }} />
            <span className="text-[0.42rem] uppercase tracking-[0.18em]" style={{
              color: 'rgba(255, 250, 240,0.45)',
              writingMode: 'vertical-lr',
            }}>
              {player.seatWind.toUpperCase()}
            </span>
            <span className="text-[0.42rem] px-1 py-0.5 rounded-full" style={{
              background: 'rgba(255, 250, 240,0.08)',
              color: 'rgba(255, 250, 240,0.4)',
            }}>
              {player.hand.length}
            </span>
          </div>
          {exposuresColumn}
        </div>
        {side === 'right' && <MobileSideConcealedRack tileCount={player.hand.length} side={side} showDrawGap={showDrawGap} />}
      </div>
    </div>
  );
}

// ─── Phone opponent chips ───────────────────────────────────────────

function OpponentChips({
  players,
  activeId,
  clickableJokerIds,
  onJokerClick,
}: {
  players: any[];
  activeId?: number | string;
  clickableJokerIds?: Set<string>;
  onJokerClick?: (id: string) => void;
}) {
  return (
    <div className="wide:hidden grid gap-2 px-2 pt-2 pb-1 shrink-0" style={{ gridTemplateColumns: `repeat(${players.length}, minmax(0, 1fr))` }}>
      {players.map((p) => {
        const active = p.id === activeId;
        return (
          <div key={p.id} data-testid="opponent-chip" className="rounded-lg px-2.5 py-2 min-w-0" style={{
            background: 'rgba(245,237,223,0.07)',
            boxShadow: active ? '0 0 0 2px #D4A074' : 'none',
            transition: 'box-shadow 0.2s ease',
          }}>
            <div className="flex items-baseline justify-between gap-1">
              <span className="truncate" style={{ fontFamily: "'Jost', sans-serif", fontSize: 11, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#D5A896' }}>
                {p.seatWind}
              </span>
              <span style={{ fontFamily: "'Jost', sans-serif", fontSize: 13, color: '#F5EDDF' }}>{p.hand.length}</span>
            </div>
            {p.exposures.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {p.exposures.map((group: TileType[], gi: number) => (
                  <div key={gi} className="flex" style={{ gap: 1 }}>
                    {group.map((tile) => {
                      const clickable = clickableJokerIds?.has(tile.id);
                      return (
                        <div key={tile.id}
                          onClick={clickable ? () => onJokerClick?.(tile.id) : undefined}
                          className={clickable ? 'cursor-pointer rounded-[3px] ring-2 ring-[#D4A074] animate-pulse' : ''}
                          style={{ width: 14, height: 19, overflow: 'visible' }}>
                          <div style={{ transform: 'scale(0.44)', transformOrigin: 'top left' }}>
                            <TileComponent tile={tile} size="sm" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Siamese Opponent Row (shows two racks of face-down tiles) ────────

function SiameseOpponentRow({
  player,
  isActive,
  activeRack,
  showDrawGap = false,
  clickableJokerIds,
  onJokerClick,
}: {
  player: any;
  isActive: boolean;
  activeRack: 1 | 2;
  showDrawGap?: boolean;
  clickableJokerIds?: Set<string>;
  onJokerClick?: (id: string) => void;
}) {
  const totalTiles = player.hand.length + player.hand2.length;

  const exposureRows = (player.exposures.length > 0 || player.exposures2.length > 0) ? (
    <div className="flex gap-2 flex-wrap justify-center">
      {renderExposureRows(player.exposures, clickableJokerIds, onJokerClick)}
      {renderExposureRows(player.exposures2, clickableJokerIds, onJokerClick, 'alt')}
    </div>
  ) : null;

  return (
    <div className="flex flex-col items-center shrink-0 px-2">
      <div className="wide:hidden w-full flex flex-col items-center gap-1 pt-1">
        <div className="flex items-center gap-1.5 py-0.5 flex-wrap justify-center">
          <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${isActive ? 'animate-pulse' : ''}`} style={{
            background: isActive ? '#D4A074' : 'rgba(255, 250, 240,0.2)',
          }} />
          <span className="text-[0.5rem] uppercase tracking-wider" style={{ color: 'rgba(255, 250, 240,0.55)' }}>
            {player.name}
          </span>
          <span className="text-[0.45rem] px-1 rounded" style={{
            background: 'rgba(255, 250, 240,0.06)',
            color: 'rgba(255, 250, 240,0.3)',
          }}>
            {player.seatWind.toUpperCase()} · {totalTiles}
          </span>
        </div>
        <div className="w-full flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-[0.4rem] uppercase tracking-[0.16em] shrink-0 w-6" style={{ color: 'rgba(255, 250, 240,0.3)' }}>R1</span>
            <div className="flex-1">
              <MobileTopConcealedRack tileCount={player.hand.length} showDrawGap={showDrawGap && activeRack === 1} />
            </div>
            <span className="text-[0.42rem] px-1 py-0.5 rounded-full shrink-0" style={{
              background: 'rgba(255, 250, 240,0.08)',
              color: 'rgba(255, 250, 240,0.42)',
            }}>
              {player.hand.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[0.4rem] uppercase tracking-[0.16em] shrink-0 w-6" style={{ color: 'rgba(255, 250, 240,0.3)' }}>R2</span>
            <div className="flex-1">
              <MobileTopConcealedRack tileCount={player.hand2.length} showDrawGap={showDrawGap && activeRack === 2} />
            </div>
            <span className="text-[0.42rem] px-1 py-0.5 rounded-full shrink-0" style={{
              background: 'rgba(255, 250, 240,0.08)',
              color: 'rgba(255, 250, 240,0.42)',
            }}>
              {player.hand2.length}
            </span>
          </div>
        </div>
        {exposureRows && <div className="mt-1">{exposureRows}</div>}
      </div>
      <div className="hidden wide:flex flex-col items-center py-1.5">
        <div className="flex items-center gap-2 mb-1">
          <div className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'animate-pulse' : ''}`} style={{
            background: isActive ? '#D4A074' : 'rgba(255, 250, 240,0.2)',
          }} />
          <span className="text-[0.6rem] uppercase tracking-wider" style={{ color: 'rgba(255, 250, 240,0.65)' }}>
            {player.name}
          </span>
          <span className="text-[0.5rem] px-1 py-0.5 rounded" style={{
            background: 'rgba(255, 250, 240,0.06)',
            color: 'rgba(255, 250, 240,0.35)',
          }}>
            {player.seatWind.toUpperCase()} &middot; {totalTiles}
          </span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[0.4rem] uppercase tracking-wider shrink-0 w-4 text-right" style={{ color: 'rgba(255, 250, 240,0.25)' }}>R1</span>
            <div className="flex gap-0.5 flex-wrap justify-center max-w-md">
              {player.hand.map((_: any, i: number) => (
                <TileBack key={`${player.id}_r1_${i}`} size="sm" />
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[0.4rem] uppercase tracking-wider shrink-0 w-4 text-right" style={{ color: 'rgba(255, 250, 240,0.25)' }}>R2</span>
            <div className="flex gap-0.5 flex-wrap justify-center max-w-md">
              {player.hand2.map((_: any, i: number) => (
                <TileBack key={`${player.id}_r2_${i}`} size="sm" />
              ))}
            </div>
          </div>
        </div>
        {exposureRows && <div className="mt-1">{exposureRows}</div>}
      </div>

    </div>
  );
}

// ─── Ghost Wall (3-player: indicates the empty 4th seat) ────────────

function GhostWall({ mobileWidth = 6 }: { mobileWidth?: number }) {
  return (
    <div className="shrink-0">
      {/* Mobile: just a hairline placeholder so the flex row still has a left column */}
      <div className="hidden" style={{ width: mobileWidth }} />
      {/* Desktop: labelled ghost column */}
      <div className="hidden wide:flex items-center justify-center py-2 px-2 h-full" style={{ width: 48 }}>
        <div className="flex flex-col items-center gap-1.5">
          <div className="w-2 h-2 rounded-full" style={{ background: 'rgba(255, 250, 240,0.06)' }} />
          <span className="text-[0.4rem] uppercase tracking-wider text-center" style={{
            color: 'rgba(255, 250, 240,0.15)',
            writingMode: 'vertical-lr',
            letterSpacing: '0.15em',
          }}>
            Ghost Wall
          </span>
          <div className="flex flex-col gap-0.5 items-center">
            {[0, 1, 2].map(i => (
              <div key={i} className="rounded-sm" style={{
                width: 16, height: 20,
                background: 'rgba(255, 250, 240,0.03)',
                border: '1px dashed rgba(255, 250, 240,0.06)',
              }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
