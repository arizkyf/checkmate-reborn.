import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BANTER_AVATARS,
  type BanterMessage,
  chooseBestAIAction,
  generateAIBanter,
  generateDefeatedBanter,
  generateResignBanter,
} from './ai';
import {
  AchievementToast,
  type AchievementToastItem,
} from './components/AchievementToast';
import {
  type BloodAltarChoice,
  BloodAltarView,
} from './components/BloodAltarView';
import {
  BoardPlayerBar,
  computeMaterialSummary,
} from './components/BoardPlayerBar';
import { ChessBoard } from './components/ChessBoard';
import { DrawRematchScreen } from './components/DrawRematchScreen';
import { MetaStatsPanel } from './components/MetaStatsPanel';
import {
  type MysteryChoice,
  MysteryEventView,
} from './components/MysteryEventView';
import { PIECE_UNICODE } from './components/pieceSymbols';
import { PromotionModal } from './components/PromotionModal';
import { RewardSelectionScreen } from './components/RewardSelectionScreen';
import { RunMap } from './components/RunMap';
import { RunOutcomeScreen } from './components/RunOutcomeScreen';
import { RunSetupScreen } from './components/RunSetupScreen';
import { ScarSelectionScreen } from './components/ScarSelectionScreen';
import { SelectedPieceInfo } from './components/SelectedPieceInfo';
import { SetupFooterPanels } from './components/SetupFooterPanels';
import { type ShopItem, ShopView } from './components/ShopView';
import {
  type ActiveVariantId,
  MUTATION_METADATA,
  SCAR_METADATA,
  VARIANT_METADATA,
} from './core/constants';
import {
  applySwapFate,
  applyTimeFreeze,
  getAllPieces,
  getLegalMovesForSquare,
  getPieceAt,
} from './core/engine';
import {
  addCoins,
  advanceToNextNode,
  createInitialRunState,
  getCurrentNodeMeta,
  getRunRng,
  type Node2Branch,
  type RunState as RogueRunState,
  selectNode2Branch,
  spendCoins,
} from './core/run';
import type {
  GameStatus,
  HazardEvent,
  Move,
  PendingBonusAction,
  PromotionPieceType,
  Square,
} from './core/types';
import {
  applyBattleMove,
  archivePlaytestLog,
  type BoardMode,
  chooseRewardAndAdvance,
  clearRunState,
  createNewRunState,
  createSetupRunState,
  getAvailableRewards,
  getBattleDefinition,
  loadRunState,
  pickRandomLegalAction,
  resignBattle,
  type RewardSelection,
  type RunState,
  saveRunState,
  selectScarKnight,
  skipBattleBonus,
  startDrawRematch,
} from './state';
import { getBossMechanicForBattle } from './state/bossMechanics';
import {
  loadMetaProgression,
  type MetaProgression,
  purchaseMetaUpgrade,
  recordBattleWin,
  recordRunEnd,
  unlockAchievements,
} from './state/metaProgression';
import type { MetaUpgradeId } from './state/metaUpgrades';
import { uploadPlaytestLogToSheet } from './state/playtestLog';
import {
  downloadSaveSnapshotJson,
  resetAllSaveData,
} from './state/saveData';
import { isSfxMuted, playSfx, setSfxMuted } from './state/soundEffect';
import {
  clearTombstone,
  loadTombstone,
  saveTombstone,
  type TombstoneData,
} from './state/tombstone';

type BlackControlMode = 'smart_ai' | 'random' | 'manual';

const DEFAULT_FEEDBACK_FORM_URL = 'https://forms.gle/f54uLVRy9fhbPwGa9';
const FEEDBACK_FORM_URL =
  (import.meta.env.VITE_FEEDBACK_FORM_URL as string | undefined)?.trim() ||
  DEFAULT_FEEDBACK_FORM_URL;

function extractAchievementIds(meta: MetaProgression): string[] {
  const raw = (meta as unknown as { unlockedAchievements?: unknown })
    .unlockedAchievements;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (typeof entry === 'string') return entry;
      if (entry && typeof entry === 'object' && 'id' in entry) {
        return String((entry as { id: unknown }).id);
      }
      return '';
    })
    .filter(Boolean);
}

function formatAchievementTitle(id: string): string {
  return id
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

function formatStatus(
  status: GameStatus,
  sideToMove: 'white' | 'black',
  winner: 'white' | 'black' | null,
  turnPhase: 'main_action' | 'bonus_action',
  pendingBonus: PendingBonusAction | null
): string {
  const turnLabel = sideToMove === 'white' ? 'White' : 'Black';
  if (turnPhase === 'bonus_action') {
    const bonusLabel =
      pendingBonus?.kind === 'bloodbound_retreat'
        ? 'Bloodbound Retreat'
        : 'Phantom Step';
    return `${turnLabel} — ${bonusLabel} (Bonus Action)`;
  }

  switch (status) {
    case 'playing':
      return `${turnLabel} to move`;
    case 'check':
      return `${turnLabel} is in CHECK`;
    case 'checkmate':
      return `Checkmate — ${winner === 'white' ? 'White' : 'Black'} wins`;
    case 'stalemate':
      return 'Draw — Stalemate';
    case 'draw_repetition':
      return 'Draw — Threefold Repetition';
    case 'draw_insufficient_material':
      return 'Draw — Insufficient Material';
    case 'draw_fifty_move':
      return 'Draw — Fifty-Move Rule';
  }
}

function formatSpecialTag(action?: Move['specialAction']): string {
  switch (action) {
    case 'phantom_step':
      return ' [Phantom Step]';
    case 'siege_breaker':
      return ' [Siege Breaker]';
    case 'bloodbound_retreat':
      return ' [Bloodbound Retreat]';
    case 'wounded_step':
      return ' [Wounded Step]';
    case 'martyr_explosion':
      return ' [Martyr]';
    case 'castling_kingside':
      return ' [O-O]';
    case 'castling_queenside':
      return ' [O-O-O]';
    default:
      return '';
  }
}

function formatHazardTag(event?: HazardEvent | null): string {
  if (!event) return '';
  switch (event.kind) {
    case 'telegraphed':
      return ` [Telegraph ${event.square.toUpperCase()}]`;
    case 'sealed':
      return ` [Segel ${event.square.toUpperCase()}]`;
    case 'broken':
      return ` [Segel Batal ${event.square.toUpperCase()}]`;
    case 'released':
      return ` [Segel Lepas ${event.square.toUpperCase()}]`;
  }
}

const BANTER_STYLES: Record<BanterMessage['tone'], string> = {
  roast: 'border-rose-600/70 bg-rose-950/75 text-rose-100',
  threat: 'border-amber-600/70 bg-amber-950/75 text-amber-100',
  impressed: 'border-sky-600/70 bg-sky-950/75 text-sky-100',
  neutral: 'border-stone-700 bg-stone-900/90 text-stone-200',
};

export function App() {
  const [runState, setRunState] = useState<RunState>(() => {
    return loadRunState() ?? createSetupRunState('full_16v16');
  });

  // 5-Node Roguelite overlay state
  const [rogueRun, setRogueRun] = useState<RogueRunState>(() =>
    createInitialRunState()
  );
  const [meta, setMeta] = useState<MetaProgression>(() =>
    loadMetaProgression()
  );
  const [achievementToasts, setAchievementToasts] = useState<
    AchievementToastItem[]
  >([]);
  const seenAchievementIdsRef = useRef<Set<string>>(
    new Set(extractAchievementIds(loadMetaProgression()))
  );
  const [sfxMuted, setSfxMutedState] = useState<boolean>(() => isSfxMuted());
  const [confirmResetSave, setConfirmResetSave] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const prevHistoryLengthRef = useRef<number>(
    loadRunState()?.currentGameState?.moveHistory.length ?? 0
  );

  const [tombstone, setTombstone] = useState<TombstoneData | null>(() =>
    loadTombstone()
  );
  const [showRunMap, setShowRunMap] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showMysteryEvent, setShowMysteryEvent] = useState(false);
  const [showBloodAltar, setShowBloodAltar] = useState(false);
  const [purchasedShopIds, setPurchasedShopIds] = useState<string[]>([]);
  const [forbiddenRelics, setForbiddenRelics] = useState(0);
  const [timeFreezeActive, setTimeFreezeActive] = useState(false);
  const [swapFateCharges, setSwapFateCharges] = useState(1);
  const [swapFateMode, setSwapFateMode] = useState(false);
  const [swapFirstSquare, setSwapFirstSquare] = useState<Square | null>(null);

  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [inspectedSquare, setInspectedSquare] = useState<Square | null>(null);
  const [blackControl, setBlackControl] = useState<BlackControlMode>('smart_ai');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [banter, setBanter] = useState<BanterMessage | null>(null);
  const [prevAiScore, setPrevAiScore] = useState<number | null>(null);
  const [lastPlayerMove, setLastPlayerMove] = useState<Move | undefined>(
    undefined
  );
  const [lastAiInfo, setLastAiInfo] = useState<{
    elapsedMs: number;
    depth: number;
  } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    options: Move[];
  } | null>(null);

  function handleToggleSfxMute() {
    setSfxMutedState((prev) => {
      const next = !prev;
      setSfxMuted(next);
      return next;
    });
  }

  function handleExportSave() {
    downloadSaveSnapshotJson();
    setSaveNotice('Snapshot JSON berhasil diunduh.');
  }

  function handleResetSaveData() {
    resetAllSaveData();
    const freshMeta = loadMetaProgression();
    seenAchievementIdsRef.current = new Set(extractAchievementIds(freshMeta));
    setMeta(freshMeta);
    setTombstone(null);
    setRogueRun(createInitialRunState());
    setRunState(createSetupRunState(runState.boardMode));
    setPurchasedShopIds([]);
    setForbiddenRelics(0);
    setSwapFateCharges(1);
    setSfxMutedState(false);
    setAchievementToasts([]);
    setConfirmResetSave(false);
    setSaveNotice('Semua save data lokal berhasil direset.');
    resetBattleUiState();
  }

  function commitMeta(updater: (prev: MetaProgression) => MetaProgression) {
    setMeta((prev) => {
      const next = updater(prev);
      const nextIds = extractAchievementIds(next);
      const newlyUnlocked = nextIds.filter(
        (id) => !seenAchievementIdsRef.current.has(id)
      );

      if (newlyUnlocked.length > 0) {
        for (const id of newlyUnlocked) {
          seenAchievementIdsRef.current.add(id);
        }
        playSfx('achievement');
        setAchievementToasts((queue) => [
          ...queue,
          ...newlyUnlocked.map((id) => ({
            id,
            title: formatAchievementTitle(id),
            description: 'Tercatat di Meta Progression.',
          })),
        ]);
      }

      return next;
    });
  }

  useEffect(() => {
    if (achievementToasts.length === 0) return;
    const timer = window.setTimeout(() => {
      setAchievementToasts((prev) => prev.slice(1));
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [achievementToasts]);

  useEffect(() => {
    const history = runState.currentGameState?.moveHistory;
    if (!history) {
      prevHistoryLengthRef.current = 0;
      return;
    }

    if (history.length > prevHistoryLengthRef.current) {
      const latest = history[history.length - 1];
      if (latest.move.specialAction === 'martyr_explosion') {
        playSfx('martyr');
      } else if (latest.isCheck) {
        playSfx('check');
      } else if (latest.move.capturedPieceType) {
        playSfx('capture');
      } else {
        playSfx('move');
      }
    }

    prevHistoryLengthRef.current = history.length;
  }, [runState.currentGameState?.moveHistory]);

  useEffect(() => {
    if (runState.phase === 'run_setup') {
      clearRunState();
    } else {
      saveRunState(runState);
    }

    if (runState.phase === 'draw_rematch') {
      commitMeta(
        (prev) =>
          unlockAchievements(prev, {
            outcome: 'draw',
            battleNumber: runState.battleNumber,
            coins: rogueRun.coins,
          }).meta
      );
    }

    if (
      (runState.phase === 'run_victory' || runState.phase === 'run_failed') &&
      runState.playtestLog
    ) {
      archivePlaytestLog(runState.playtestLog);
      void uploadPlaytestLogToSheet(runState.playtestLog);

      if (runState.phase === 'run_failed' && runState.currentGameState) {
        const whiteKing = getAllPieces(
          runState.currentGameState.board,
          'white'
        ).find((p) => p.type === 'king');
        if (whiteKing) {
          const nextTombstone: TombstoneData = {
            square: whiteKing.position,
            battleNumber: runState.battleNumber,
            createdAt: new Date().toISOString(),
          };
          saveTombstone(nextTombstone);
          setTombstone(nextTombstone);
        }
      }

      const hasAnyScar = runState.army.some((p) => Boolean(p.scar));
      const hasAnyVariant = runState.army.some((p) => Boolean(p.variant));
      const triggeredMartyrExplosion =
        runState.currentGameState?.moveHistory.some(
          (h) => h.move.specialAction === 'martyr_explosion'
        ) ?? false;

      commitMeta((prev) =>
        recordRunEnd(
          prev,
          runState.phase === 'run_victory' ? 'victory' : 'defeat',
          runState.battleNumber,
          {
            turnNumber: runState.currentGameState?.turnNumber,
            coins: rogueRun.coins,
            forbiddenRelics,
            hasAnyScar,
            hasAnyVariant,
            triggeredMartyrExplosion,
          }
        )
      );
    }
  }, [runState, rogueRun.coins, forbiddenRelics]);

  // Trigger achievement High Roller saat koin >= 50
  useEffect(() => {
    if (rogueRun.coins >= 50) {
      commitMeta(
        (prev) =>
          unlockAchievements(prev, {
            outcome: 'battle_win',
            battleNumber: 0,
            coins: rogueRun.coins,
          }).meta
      );
    }
  }, [rogueRun.coins]);

  const gameState = runState.currentGameState;
  const activeBossMechanic = useMemo(
    () => getBossMechanicForBattle(runState.battleNumber),
    [runState.battleNumber]
  );

  useEffect(() => {
    if (
      timeFreezeActive &&
      runState.phase === 'in_battle' &&
      gameState &&
      gameState.sideToMove === 'black' &&
      (gameState.status === 'playing' || gameState.status === 'check')
    ) {
      try {
        const nextGameState = applyTimeFreeze(gameState);
        setRunState((prev) =>
          prev.currentGameState
            ? { ...prev, currentGameState: nextGameState }
            : prev
        );
        setBanter({
          tone: 'impressed',
          text: 'Hei... curang! Kenapa waktuku dibekukan?!',
        });
      } catch {
        setForbiddenRelics((prev) => prev + 1);
        setBanter({
          tone: 'threat',
          text: 'Time Freeze gagal: Raja Black sedang dalam skak.',
        });
      } finally {
        setTimeFreezeActive(false);
      }
      return;
    }

    if (
      showRunMap ||
      showShop ||
      showMysteryEvent ||
      showBloodAltar ||
      blackControl === 'manual' ||
      runState.phase !== 'in_battle' ||
      !gameState ||
      gameState.sideToMove !== 'black' ||
      (gameState.status !== 'playing' && gameState.status !== 'check')
    ) {
      setIsAiThinking(false);
      return;
    }

    setIsAiThinking(true);
    const battleTheme = getBattleDefinition(
      runState.battleNumber,
      runState.boardMode
    ).theme;

    const timer = window.setTimeout(() => {
      if (blackControl === 'smart_ai') {
        const nodeMeta = getCurrentNodeMeta(rogueRun);
        const aiConfig = nodeMeta.aiConfig ?? {
          maxDepth: 3,
          subOptimalChance: 0,
          topK: 2,
        };
        const result = chooseBestAIAction(gameState, {
          ...aiConfig,
          maxTimeMs: 2400,
          rng: getRunRng(rogueRun),
        });
        if (result) {
          setLastAiInfo({
            elapsedMs: result.elapsedMs,
            depth: result.depthReached,
          });
          const aiMove =
            result.action.type === 'move' ? result.action.move : undefined;
          const nextRun =
            result.action.type === 'skip'
              ? skipBattleBonus(runState, result.elapsedMs)
              : applyBattleMove(runState, result.action.move, result.elapsedMs);

          const statusAfter =
            nextRun.currentGameState?.status ?? gameState.status;
          const latestHazard =
            nextRun.currentGameState?.moveHistory[
              nextRun.currentGameState.moveHistory.length - 1
            ]?.hazardEvent;

          if (latestHazard && activeBossMechanic) {
            setBanter({
              tone: 'threat',
              text: `[${activeBossMechanic.name}] ${formatHazardTag(latestHazard).trim()}`,
            });
          } else {
            setBanter(
              generateAIBanter({
                theme: battleTheme,
                playerMove: lastPlayerMove,
                aiMove,
                aiScore: result.score,
                prevAiScore,
                statusAfter,
                turnNumber: gameState.turnNumber,
              })
            );
          }
          setPrevAiScore(result.score);
          setRunState(nextRun);
          setSelectedSquare(null);
        }
      } else {
        const startMs = Date.now();
        const action = pickRandomLegalAction(gameState);
        const elapsedMs = Date.now() - startMs;
        if (action) {
          setRunState((prev) =>
            action.type === 'skip'
              ? skipBattleBonus(prev, elapsedMs)
              : applyBattleMove(prev, action.move, elapsedMs)
          );
          setSelectedSquare(null);
        }
      }
      setIsAiThinking(false);
    }, 120);

    return () => window.clearTimeout(timer);
  }, [
    timeFreezeActive,
    showRunMap,
    showShop,
    showMysteryEvent,
    showBloodAltar,
    blackControl,
    runState,
    gameState,
    lastPlayerMove,
    prevAiScore,
    rogueRun,
    activeBossMechanic,
  ]);

  const activeSelectedSquare =
    gameState?.turnPhase === 'bonus_action'
      ? gameState.pendingBonusAction?.square ?? null
      : selectedSquare;

  const legalMovesForSelected = useMemo(() => {
    if (!gameState || !activeSelectedSquare || swapFateMode) return [];
    return getLegalMovesForSquare(gameState, activeSelectedSquare);
  }, [gameState, activeSelectedSquare, swapFateMode]);

  const inspectedPiece = useMemo(() => {
    if (!gameState) return null;
    const sq = activeSelectedSquare ?? inspectedSquare;
    return sq ? getPieceAt(gameState.board, sq) : null;
  }, [gameState, activeSelectedSquare, inspectedSquare]);

  const alivePlayerIds = useMemo(() => {
    if (!gameState) return new Set<string>();
    return new Set(getAllPieces(gameState.board, 'white').map((p) => p.id));
  }, [gameState]);

  const modifiedArmyPieces = useMemo(() => {
    return runState.army.filter((p) => p.variant || p.mutation || p.scar);
  }, [runState.army]);

  const materialSummary = useMemo(() => {
    if (!gameState) {
      return {
        whiteCapturedBlack: [],
        blackCapturedWhite: [],
        whiteAdvantage: 0,
        blackAdvantage: 0,
      };
    }
    return computeMaterialSummary(gameState.board, gameState.moveHistory);
  }, [gameState]);

  function resetBattleUiState() {
    setSelectedSquare(null);
    setInspectedSquare(null);
    setPendingPromotion(null);
    setConfirmResign(false);
    setBanter(null);
    setPrevAiScore(null);
    setLastPlayerMove(undefined);
    setLastAiInfo(null);
    setTimeFreezeActive(false);
    setSwapFateMode(false);
    setSwapFirstSquare(null);
    prevHistoryLengthRef.current = 0;
  }

  function handlePurchaseMetaUpgrade(upgradeId: MetaUpgradeId) {
    commitMeta((prev) => purchaseMetaUpgrade(prev, upgradeId));
  }

  function checkAndClaimTombstone(destination: Square, side: 'white' | 'black') {
    if (!tombstone || side !== 'white' || destination !== tombstone.square) {
      return;
    }

    clearTombstone();
    setTombstone(null);
    applyRandomMutation();
    playSfx('tombstone');
    setBanter({
      tone: 'impressed',
      text: `Batu nisan di ${destination} terserap! Bidakmu mendapat Mutation.`,
    });
  }

  function cleanseOneScar() {
    let didCleanse = false;
    setRunState((prev) => {
      const idx = prev.army.findIndex((p) => Boolean(p.scar));
      if (idx === -1) return prev;
      didCleanse = true;
      const targetId = prev.army[idx].id;
      const nextArmy = [...prev.army];
      nextArmy[idx] = { ...nextArmy[idx], scar: null };

      let nextGameState = prev.currentGameState;
      if (prev.currentGameState) {
        const nextBoard = { ...prev.currentGameState.board };
        for (const [sq, piece] of Object.entries(nextBoard) as Array<
          [Square, (typeof nextBoard)[Square]]
        >) {
          if (piece && piece.id === targetId) {
            nextBoard[sq] = { ...piece, scar: null };
          }
        }
        nextGameState = { ...prev.currentGameState, board: nextBoard };
      }

      return { ...prev, army: nextArmy, currentGameState: nextGameState };
    });

    if (didCleanse) {
      commitMeta(
        (prev) =>
          unlockAchievements(prev, {
            outcome: 'battle_win',
            battleNumber: 0,
            cleansedScar: true,
          }).meta
      );
    }
  }

  function applyRandomMutation() {
    const mutationIds = Object.keys(MUTATION_METADATA) as Array<
      keyof typeof MUTATION_METADATA
    >;
    if (mutationIds.length === 0) return;

    const rng = getRunRng(rogueRun);
    const chosenMutation = rng.pick(mutationIds);

    setRunState((prev) => {
      const candidates = prev.army
        .map((p, idx) => ({ p, idx }))
        .filter(({ p }) => p.type !== 'king' && !p.mutation);
      if (candidates.length === 0) return prev;

      const target = rng.pick(candidates);
      const nextArmy = [...prev.army];
      nextArmy[target.idx] = { ...target.p, mutation: chosenMutation };

      let nextGameState = prev.currentGameState;
      if (prev.currentGameState) {
        const nextBoard = { ...prev.currentGameState.board };
        for (const [sq, piece] of Object.entries(nextBoard) as Array<
          [Square, (typeof nextBoard)[Square]]
        >) {
          if (piece && piece.id === target.p.id) {
            nextBoard[sq] = { ...piece, mutation: chosenMutation };
          }
        }
        nextGameState = { ...prev.currentGameState, board: nextBoard };
      }

      return { ...prev, army: nextArmy, currentGameState: nextGameState };
    });
  }

  function applyRandomMartyrScar() {
    const rng = getRunRng(rogueRun);

    setRunState((prev) => {
      const candidates = prev.army
        .map((p, idx) => ({ p, idx }))
        .filter(({ p }) => p.type !== 'king' && !p.scar);
      if (candidates.length === 0) return prev;

      const target = rng.pick(candidates);
      const nextArmy = [...prev.army];
      nextArmy[target.idx] = { ...target.p, scar: 'martyr_scar' };

      let nextGameState = prev.currentGameState;
      if (prev.currentGameState) {
        const nextBoard = { ...prev.currentGameState.board };
        for (const [sq, piece] of Object.entries(nextBoard) as Array<
          [Square, (typeof nextBoard)[Square]]
        >) {
          if (piece && piece.id === target.p.id) {
            nextBoard[sq] = { ...piece, scar: 'martyr_scar' };
          }
        }
        nextGameState = { ...prev.currentGameState, board: nextBoard };
      }

      return { ...prev, army: nextArmy, currentGameState: nextGameState };
    });
  }

  function handleStartNormalRun(boardMode: BoardMode) {
    const hasBonusCoins = meta.unlockedUpgrades.includes('starting_coins_10');
    const hasStartingRelic = meta.unlockedUpgrades.includes('starting_relic');
    const hasStartingMutation =
      meta.unlockedUpgrades.includes('starting_mutation');

    const freshRogueRun = createInitialRunState();
    setRunState(createNewRunState({ boardMode }));
    setRogueRun(hasBonusCoins ? addCoins(freshRogueRun, 10) : freshRogueRun);
    setPurchasedShopIds([]);
    setForbiddenRelics(hasStartingRelic ? 1 : 0);
    setSwapFateCharges(1);
    setTimeFreezeActive(false);
    setConfirmResetSave(false);
    setSaveNotice(null);
    setShowShop(false);
    setShowMysteryEvent(false);
    setShowBloodAltar(false);
    setShowRunMap(true);
    resetBattleUiState();

    if (hasStartingMutation) {
      applyRandomMutation();
    }
  }

  function handleStartDebugRun(
    variant: ActiveVariantId,
    boardMode: BoardMode
  ) {
    const hasBonusCoins = meta.unlockedUpgrades.includes('starting_coins_10');
    const hasStartingRelic = meta.unlockedUpgrades.includes('starting_relic');
    const hasStartingMutation =
      meta.unlockedUpgrades.includes('starting_mutation');

    const freshRogueRun = createInitialRunState();
    setRunState(createNewRunState({ debugVariant: variant, boardMode }));
    setRogueRun(hasBonusCoins ? addCoins(freshRogueRun, 10) : freshRogueRun);
    setPurchasedShopIds([]);
    setForbiddenRelics(hasStartingRelic ? 1 : 0);
    setSwapFateCharges(1);
    setTimeFreezeActive(false);
    setConfirmResetSave(false);
    setSaveNotice(null);
    setShowShop(false);
    setShowMysteryEvent(false);
    setShowBloodAltar(false);
    setShowRunMap(true);
    resetBattleUiState();

    if (hasStartingMutation) {
      applyRandomMutation();
    }
  }

  function handleAbandonToSetup() {
    setRunState(createSetupRunState(runState.boardMode));
    setRogueRun(createInitialRunState());
    setPurchasedShopIds([]);
    setForbiddenRelics(0);
    setSwapFateCharges(1);
    setTimeFreezeActive(false);
    setConfirmResetSave(false);
    setShowRunMap(false);
    setShowShop(false);
    setShowMysteryEvent(false);
    setShowBloodAltar(false);
    resetBattleUiState();
  }

  function handleSelectNode2Branch(branch: Node2Branch) {
    setRogueRun((prev) => selectNode2Branch(prev, branch));
  }

  function handleEnterCurrentNode() {
    const nodeMeta = getCurrentNodeMeta(rogueRun);
    if (nodeMeta.type === 'shop') {
      setShowRunMap(false);
      setShowMysteryEvent(false);
      setShowBloodAltar(false);
      setShowShop(true);
      return;
    }
    if (nodeMeta.type === 'branch_mystery') {
      setShowRunMap(false);
      setShowShop(false);
      setShowBloodAltar(false);
      setShowMysteryEvent(true);
      return;
    }
    setShowRunMap(false);
    setShowShop(false);
    setShowMysteryEvent(false);
    setShowBloodAltar(false);
  }

  function handleSelectMysteryChoice(choice: MysteryChoice) {
    if (choice.cleansesScar) {
      cleanseOneScar();
    }
    if (choice.grantsRelic) {
      setForbiddenRelics((prev) => prev + 1);
    }
    if (choice.grantsMartyrScar) {
      applyRandomMartyrScar();
    }
    setRogueRun((prev) => advanceToNextNode(addCoins(prev, choice.coinDelta)));
    setShowMysteryEvent(false);
    setShowRunMap(true);
  }

  function handleSelectBloodAltarChoice(choice: BloodAltarChoice) {
    if (choice.coinDelta < 0) {
      setRogueRun((prev) => spendCoins(prev, Math.abs(choice.coinDelta)));
    }
    if (choice.grantsRelic) {
      setForbiddenRelics((prev) => prev + 1);
    }
    if (choice.grantsMartyrScar) {
      applyRandomMartyrScar();
    }
    if (choice.grantsMutation) {
      applyRandomMutation();
    }
    setShowBloodAltar(false);
    setShowRunMap(true);
  }

  function handleBuyShopItem(item: ShopItem) {
    if (purchasedShopIds.includes(item.id) || rogueRun.coins < item.price) {
      return;
    }
    setRogueRun((prev) => spendCoins(prev, item.price));
    setPurchasedShopIds((prev) => [...prev, item.id]);

    if (item.id === 'cleanse_scar') {
      cleanseOneScar();
    } else if (item.id === 'mutation_scroll') {
      applyRandomMutation();
    } else if (item.id === 'forbidden_relic') {
      setForbiddenRelics((prev) => prev + 1);
    }
  }

  function handleActivateRelic() {
    if (
      forbiddenRelics <= 0 ||
      timeFreezeActive ||
      runState.phase !== 'in_battle' ||
      !gameState ||
      gameState.sideToMove !== 'white' ||
      (gameState.status !== 'playing' && gameState.status !== 'check')
    ) {
      return;
    }
    setForbiddenRelics((prev) => prev - 1);
    setTimeFreezeActive(true);
    playSfx('tombstone');
    commitMeta(
      (prev) =>
        unlockAchievements(prev, {
          outcome: 'battle_win',
          battleNumber: 0,
          usedTimeFreeze: true,
        }).meta
    );
  }

  function handleLeaveShop() {
    setShowShop(false);
    setRogueRun((prev) => advanceToNextNode(prev));
    setShowRunMap(true);
  }

  function handleConfirmResign() {
    if (runState.phase !== 'in_battle') return;
    const battleTheme = getBattleDefinition(
      runState.battleNumber,
      runState.boardMode
    ).theme;
    setBanter(generateResignBanter(battleTheme));
    setRunState((prev) => resignBattle(prev));
    setConfirmResign(false);
    setSelectedSquare(null);
  }

  function handleSquareClick(square: Square) {
    if (
      runState.phase !== 'in_battle' ||
      !gameState ||
      pendingPromotion ||
      isAiThinking
    ) {
      return;
    }

    const isGameOver =
      gameState.status !== 'playing' && gameState.status !== 'check';
    if (isGameOver) return;

    if (swapFateMode) {
      const clickedPiece = getPieceAt(gameState.board, square);
      if (!clickedPiece || clickedPiece.side !== 'white') {
        return;
      }

      if (!swapFirstSquare) {
        setSwapFirstSquare(square);
        setSelectedSquare(square);
        return;
      }

      if (swapFirstSquare === square) {
        setSwapFirstSquare(null);
        setSelectedSquare(null);
        return;
      }

      try {
        const nextGameState = applySwapFate(gameState, swapFirstSquare, square);
        setRunState((prev) =>
          prev.currentGameState
            ? { ...prev, currentGameState: nextGameState }
            : prev
        );
        setSwapFateCharges((prev) => Math.max(0, prev - 1));
        setSwapFateMode(false);
        setSwapFirstSquare(null);
        setSelectedSquare(null);
        playSfx('move');
        setBanter({
          tone: 'impressed',
          text: `Swap Fate! Posisi ${swapFirstSquare.toUpperCase()} & ${square.toUpperCase()} tertukar.`,
        });
      } catch {
        setBanter({
          tone: 'threat',
          text: 'Swap Fate tidak valid: tidak boleh membiarkan Raja dalam skak.',
        });
      }
      return;
    }

    if (gameState.turnPhase === 'bonus_action') {
      const matchingBonus = legalMovesForSelected.filter(
        (m) => m.to === square
      );
      if (matchingBonus.length > 0) {
        const chosen = matchingBonus[0];
        if (chosen.side === 'white') setLastPlayerMove(chosen);
        const nextRun = applyBattleMove(runState, chosen);
        if (
          nextRun.currentGameState?.status === 'checkmate' &&
          nextRun.currentGameState.winner === 'white'
        ) {
          const battleTheme = getBattleDefinition(
            runState.battleNumber,
            runState.boardMode
          ).theme;
          setBanter(generateDefeatedBanter(battleTheme));
        }
        setRunState(nextRun);
        checkAndClaimTombstone(chosen.to, chosen.side);
        setSelectedSquare(null);
        setInspectedSquare(chosen.to);
      }
      return;
    }

    if (selectedSquare) {
      if (square === selectedSquare) {
        setSelectedSquare(null);
        return;
      }

      const matchingMoves = legalMovesForSelected.filter((m) => m.to === square);
      if (matchingMoves.length > 0) {
        if (matchingMoves.some((m) => m.promotion)) {
          setPendingPromotion({
            from: selectedSquare,
            to: square,
            options: matchingMoves,
          });
          return;
        }

        const chosen = matchingMoves[0];
        if (chosen.side === 'white') setLastPlayerMove(chosen);
        const nextRun = applyBattleMove(runState, chosen);
        if (
          nextRun.currentGameState?.status === 'checkmate' &&
          nextRun.currentGameState.winner === 'white'
        ) {
          const battleTheme = getBattleDefinition(
            runState.battleNumber,
            runState.boardMode
          ).theme;
          setBanter(generateDefeatedBanter(battleTheme));
        }
        setRunState(nextRun);
        checkAndClaimTombstone(chosen.to, chosen.side);
        const nextBonusSq =
          nextRun.currentGameState?.turnPhase === 'bonus_action'
            ? nextRun.currentGameState.pendingBonusAction?.square ?? null
            : null;
        setSelectedSquare(nextBonusSq);
        setInspectedSquare(chosen.to);
        return;
      }
    }

    const clickedPiece = getPieceAt(gameState.board, square);
    if (clickedPiece) {
      setInspectedSquare(square);
    }

    if (clickedPiece && clickedPiece.side === gameState.sideToMove) {
      if (blackControl !== 'manual' && clickedPiece.side === 'black') {
        setSelectedSquare(null);
        return;
      }
      setSelectedSquare(square);
    } else {
      setSelectedSquare(null);
    }
  }

  function handleSkipBonus() {
    if (
      runState.phase !== 'in_battle' ||
      gameState?.turnPhase !== 'bonus_action' ||
      isAiThinking
    ) {
      return;
    }
    setRunState((prev) => skipBattleBonus(prev));
    setSelectedSquare(null);
  }

  function handlePromotionSelect(pieceType: PromotionPieceType) {
    if (!pendingPromotion) return;
    const chosen = pendingPromotion.options.find(
      (m) => m.promotion === pieceType
    );
    if (!chosen) return;

    if (chosen.side === 'white') setLastPlayerMove(chosen);
    const nextRun = applyBattleMove(runState, chosen);
    if (
      nextRun.currentGameState?.status === 'checkmate' &&
      nextRun.currentGameState.winner === 'white'
    ) {
      const battleTheme = getBattleDefinition(
        runState.battleNumber,
        runState.boardMode
      ).theme;
      setBanter(generateDefeatedBanter(battleTheme));
    }
    setRunState(nextRun);
    checkAndClaimTombstone(chosen.to, chosen.side);
    setPendingPromotion(null);
    const nextBonusSq =
      nextRun.currentGameState?.turnPhase === 'bonus_action'
        ? nextRun.currentGameState.pendingBonusAction?.square ?? null
        : null;
    setSelectedSquare(nextBonusSq);
    setInspectedSquare(chosen.to);
  }

  function handleSelectScarKnight(knightId: string) {
    setRunState((prev) => selectScarKnight(prev, knightId));
  }

  function handleSelectReward(selection: RewardSelection) {
    const nodeMeta = getCurrentNodeMeta(rogueRun);
    const hasAnyScar = runState.army.some((p) => Boolean(p.scar));
    const hasAnyVariant = runState.army.some((p) => Boolean(p.variant));
    const triggeredMartyrExplosion =
      runState.currentGameState?.moveHistory.some(
        (h) => h.move.specialAction === 'martyr_explosion'
      ) ?? false;

    commitMeta((prev) =>
      recordBattleWin(prev, runState.battleNumber, {
        hasAnyScar,
        hasAnyVariant,
        triggeredMartyrExplosion,
        coins: rogueRun.coins + nodeMeta.coinReward,
      })
    );
    setRunState((prev) => chooseRewardAndAdvance(prev, selection));
    setRogueRun((prev) =>
      advanceToNextNode(addCoins(prev, nodeMeta.coinReward))
    );
    setShowRunMap(true);
    resetBattleUiState();
  }

  function handleStartRematch() {
    setRunState((prev) => startDrawRematch(prev));
    resetBattleUiState();
  }

  const toastOverlay = (
    <AchievementToast
      toast={achievementToasts[0] ?? null}
      onDismiss={() => setAchievementToasts((prev) => prev.slice(1))}
    />
  );

  if (runState.phase === 'run_setup') {
    return (
      <>
        <main className="chess-bg-pattern min-h-screen px-4 py-3 text-stone-100 lg:flex lg:flex-col lg:justify-center">
          <div className="mx-auto w-full max-w-4xl space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-950/80 px-3.5 py-1.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-stone-300">Save Data</span>
                {saveNotice && (
                  <span className="rounded bg-emerald-950/80 px-2 py-0.5 text-[11px] text-emerald-300 ring-1 ring-emerald-600/40">
                    {saveNotice}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportSave}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1 font-semibold text-stone-200 transition hover:bg-stone-700"
                >
                  Export JSON
                </button>
                {!confirmResetSave ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetSave(true)}
                    className="rounded-lg border border-rose-800/70 bg-rose-950/50 px-3 py-1 font-semibold text-rose-200 transition hover:bg-rose-900/70"
                  >
                    Reset Save
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleResetSaveData}
                      className="rounded-lg bg-rose-600 px-3 py-1 font-bold text-white transition hover:bg-rose-500"
                    >
                      Ya, Hapus Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetSave(false)}
                      className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-stone-300 hover:bg-stone-700"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
            </div>

            <MetaStatsPanel
              meta={meta}
              onPurchaseUpgrade={handlePurchaseMetaUpgrade}
            />
            <RunSetupScreen
              onStartNormalRun={handleStartNormalRun}
              onStartDebugRun={handleStartDebugRun}
            />
            <SetupFooterPanels feedbackFormUrl={FEEDBACK_FORM_URL} />
          </div>
        </main>
        {toastOverlay}
      </>
    );
  }

  if (showRunMap) {
    return (
      <>
        <main className="chess-bg-pattern flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-10 text-stone-100">
          <RunMap
            run={rogueRun}
            onSelectBranch={handleSelectNode2Branch}
            onEnterNode={handleEnterCurrentNode}
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowRunMap(false);
                setShowBloodAltar(true);
              }}
              className="rounded-lg border border-rose-700/70 bg-rose-950/60 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-900/70"
            >
              🩸 Kunjungi Blood Altar
            </button>
          </div>

          {import.meta.env.DEV && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-zinc-950/80 px-3 py-2 text-xs">
              <span className="font-mono text-amber-300">[DEV]</span>
              <button
                type="button"
                onClick={() => {
                  const nodeMeta = getCurrentNodeMeta(rogueRun);
                  setRogueRun((prev) =>
                    advanceToNextNode(addCoins(prev, nodeMeta.coinReward))
                  );
                }}
                className="rounded bg-amber-500/20 px-2 py-1 font-semibold text-amber-200 hover:bg-amber-500/30"
              >
                Simulate Win Node (+Coins & Next)
              </button>
            </div>
          )}
        </main>
        {toastOverlay}
      </>
    );
  }

  if (showMysteryEvent) {
    return (
      <>
        <main className="chess-bg-pattern flex min-h-screen items-center px-4 py-10 text-stone-100">
          <MysteryEventView
            seed={rogueRun.seed}
            onSelectChoice={handleSelectMysteryChoice}
          />
        </main>
        {toastOverlay}
      </>
    );
  }

  if (showBloodAltar) {
    return (
      <>
        <main className="chess-bg-pattern flex min-h-screen items-center px-4 py-10 text-stone-100">
          <BloodAltarView
            coins={rogueRun.coins}
            onSelectChoice={handleSelectBloodAltarChoice}
          />
        </main>
        {toastOverlay}
      </>
    );
  }

  if (showShop) {
    return (
      <>
        <main className="chess-bg-pattern flex min-h-screen items-center px-4 py-10 text-stone-100">
          <ShopView
            coins={rogueRun.coins}
            purchasedIds={purchasedShopIds}
            onBuy={handleBuyShopItem}
            onLeave={handleLeaveShop}
          />
        </main>
        {toastOverlay}
      </>
    );
  }

  if (runState.phase === 'scar_selection') {
    const capturedKnights = runState.army.filter((p) =>
      runState.capturedKnightIds.includes(p.id)
    );
    return (
      <>
        <main className="chess-bg-pattern min-h-screen px-4 py-10 text-stone-100">
          <ScarSelectionScreen
            knights={capturedKnights}
            reason={runState.lastOutcomeReason}
            onSelectKnight={handleSelectScarKnight}
          />
        </main>
        {toastOverlay}
      </>
    );
  }

  if (runState.phase === 'reward_selection') {
    const availableRewards = getAvailableRewards(runState.army);
    const battleTheme = getBattleDefinition(
      runState.battleNumber,
      runState.boardMode
    ).theme;
    const rewardAvatar = BANTER_AVATARS[battleTheme];
    return (
      <>
        <main className="chess-bg-pattern min-h-screen px-4 py-10 text-stone-100">
          <RewardSelectionScreen
            battleNumber={runState.battleNumber}
            scarNotice={runState.lastAppliedScarNotice}
            rewards={availableRewards}
            onSelectReward={handleSelectReward}
            aiBanter={blackControl === 'smart_ai' ? banter : null}
            aiName={rewardAvatar.name}
            aiEmoji={rewardAvatar.emoji}
            aiAccentClass={rewardAvatar.accentClass}
          />
        </main>
        {toastOverlay}
      </>
    );
  }

  if (runState.phase === 'draw_rematch') {
    return (
      <>
        <main className="chess-bg-pattern min-h-screen px-4 py-10 text-stone-100">
          <DrawRematchScreen
            battleNumber={runState.battleNumber}
            reason={runState.lastOutcomeReason}
            onStartRematch={handleStartRematch}
          />
        </main>
        {toastOverlay}
      </>
    );
  }

  if (runState.phase === 'run_victory' || runState.phase === 'run_failed') {
    const battleTheme = getBattleDefinition(
      runState.battleNumber,
      runState.boardMode
    ).theme;
    const outcomeAvatar = BANTER_AVATARS[battleTheme];
    return (
      <>
        <main className="chess-bg-pattern min-h-screen px-4 py-10 text-stone-100">
          <RunOutcomeScreen
            victory={runState.phase === 'run_victory'}
            reason={runState.lastOutcomeReason}
            army={runState.army}
            playtestLog={runState.playtestLog}
            onStartNewRun={handleAbandonToSetup}
            aiBanter={blackControl === 'smart_ai' ? banter : null}
            aiName={outcomeAvatar.name}
            aiEmoji={outcomeAvatar.emoji}
            aiAccentClass={outcomeAvatar.accentClass}
          />
        </main>
        {toastOverlay}
      </>
    );
  }

  if (!gameState) {
    return toastOverlay;
  }

  const battleDef = getBattleDefinition(
    runState.battleNumber,
    runState.boardMode
  );
  const currentNodeMeta = getCurrentNodeMeta(rogueRun);
  const isGameOver =
    gameState.status !== 'playing' && gameState.status !== 'check';
  const statusText = formatStatus(
    gameState.status,
    gameState.sideToMove,
    gameState.winner,
    gameState.turnPhase,
    gameState.pendingBonusAction
  );
  const isBloodboundBonus =
    gameState.pendingBonusAction?.kind === 'bloodbound_retreat';
  const avatar = BANTER_AVATARS[battleDef.theme];
  const activeBanter: BanterMessage = banter ?? {
    tone: 'neutral',
    text: 'Ayo mulai. Tunjukkan langkah pertamamu.',
  };
  const bossRule = gameState.bossRule;

  return (
    <>
      <main className="chess-bg-pattern min-h-screen px-3 py-2.5 text-stone-100 lg:h-screen lg:overflow-hidden">
        <div className="mx-auto flex h-full max-w-6xl flex-col items-center gap-4 lg:flex-row lg:items-center lg:justify-center lg:gap-6">
          <div className="flex flex-col items-center gap-1.5">
            {/* AI Opponent Header */}
            <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/90 px-3 py-1.5 shadow">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 text-xl shadow-md ${
                    blackControl === 'smart_ai'
                      ? avatar.accentClass
                      : 'border-stone-700 bg-stone-950 text-stone-100'
                  }`}
                  title={avatar.name}
                >
                  {blackControl === 'smart_ai' ? avatar.emoji : '♚'}
                </div>

                <div className="flex min-w-0 flex-col">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-200">
                      {battleDef.title.split(': ')[1] ?? 'Opponent'} (Black)
                    </span>
                    {isAiThinking ? (
                      <span className="animate-pulse rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        Berpikir...
                      </span>
                    ) : !isGameOver && gameState.sideToMove === 'black' ? (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                        title="Giliran aktif"
                      />
                    ) : null}
                  </div>

                  {blackControl === 'smart_ai' && (
                    <p
                      className={`truncate text-xs italic ${
                        BANTER_STYLES[activeBanter.tone]
                          .split(' ')
                          .filter((c) => c.startsWith('text-'))
                          .join(' ') || 'text-stone-300'
                      }`}
                    >
                      “{activeBanter.text}”
                    </p>
                  )}
                </div>
              </div>

              <div className="flex min-h-[20px] shrink-0 items-center gap-2">
                {materialSummary.blackCapturedWhite.length > 0 && (
                  <div className="flex flex-wrap items-center gap-0.5 text-base leading-none">
                    {materialSummary.blackCapturedWhite.map((type, idx) => (
                      <span
                        key={`black-cap-${idx}`}
                        className="text-stone-200 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]"
                      >
                        {PIECE_UNICODE.white[type]}
                      </span>
                    ))}
                  </div>
                )}
                {materialSummary.blackAdvantage > 0 && (
                  <span className="rounded bg-emerald-600/25 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/40">
                    +{materialSummary.blackAdvantage}
                  </span>
                )}
              </div>
            </div>

            <ChessBoard
              gameState={gameState}
              selectedSquare={activeSelectedSquare}
              legalMoves={legalMovesForSelected}
              onSquareClick={handleSquareClick}
              tombstoneSquare={tombstone?.square ?? null}
            />

            <BoardPlayerBar
              side="white"
              label="You (White)"
              isActiveTurn={!isGameOver && gameState.sideToMove === 'white'}
              capturedPieces={materialSummary.whiteCapturedBlack}
              materialLead={materialSummary.whiteAdvantage}
            />
          </div>

          <aside className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-stone-800 bg-stone-900 p-3.5 lg:max-h-[calc(100vh-1.5rem)] lg:overflow-y-auto">
            <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-stone-100">
                  {battleDef.title}
                </h1>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  Node {rogueRun.currentNode}/5 · {currentNodeMeta.label}
                </span>
                {activeBossMechanic && (
                  <span
                    title={activeBossMechanic.summary}
                    className="rounded bg-rose-950/90 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 ring-1 ring-rose-600/60"
                  >
                    Boss: {activeBossMechanic.name}
                    {bossRule?.sealedSquare
                      ? ` · Segel ${bossRule.sealedSquare.toUpperCase()}`
                      : bossRule?.telegraphedSquare
                        ? ` · Target ${bossRule.telegraphedSquare.toUpperCase()}`
                        : ''}
                  </span>
                )}
                <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-semibold text-stone-400">
                  {runState.boardMode === 'full_16v16' ? '16v16' : '8v8'}
                </span>
                <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                  {rogueRun.coins}c
                </span>
                {forbiddenRelics > 0 && (
                  <span className="rounded bg-purple-900/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-purple-200">
                    Relic ×{forbiddenRelics}
                  </span>
                )}
                {runState.rematchUsedForBattle && (
                  <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-stone-950">
                    Rematch
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleSfxMute}
                  title={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
                  className="rounded border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] font-medium text-stone-300 transition hover:bg-stone-700 hover:text-stone-100"
                >
                  {sfxMuted ? '🔇 Muted' : '🔊 SFX'}
                </button>
                <button
                  type="button"
                  onClick={handleAbandonToSetup}
                  className="rounded border border-stone-700 bg-stone-800 px-2.5 py-1 text-[11px] font-medium text-stone-300 transition hover:bg-stone-700 hover:text-stone-100"
                >
                  Main Menu
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs uppercase tracking-wider text-stone-400">
                  Battle Status (Turn {gameState.turnNumber})
                </div>
                <div
                  className={`text-sm font-semibold ${
                    gameState.turnPhase === 'bonus_action'
                      ? isBloodboundBonus
                        ? 'text-rose-300'
                        : 'text-violet-300'
                      : gameState.status === 'check'
                        ? 'text-rose-400'
                        : isGameOver
                          ? 'text-amber-300'
                          : 'text-stone-100'
                  }`}
                >
                  {statusText}
                </div>
              </div>

              {!isGameOver && (
                <div>
                  {!confirmResign ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResign(true)}
                      className="rounded-lg border border-rose-700/70 bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-900/70"
                    >
                      Menyerah
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleConfirmResign}
                        className="rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-rose-500"
                      >
                        Ya, Menyerah
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResign(false)}
                        className="rounded-md border border-stone-700 bg-stone-800 px-2 py-1 text-[11px] text-stone-300 hover:bg-stone-700"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {tombstone && (
              <div className="rounded-lg border border-stone-600/70 bg-stone-950/80 px-3 py-2 text-xs text-stone-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-amber-300">
                    🪦 Tombstone Echo: {tombstone.square.toUpperCase()}
                  </span>
                  <span className="rounded bg-stone-800 px-1.5 py-0.5 font-mono text-[10px] text-stone-400">
                    B{tombstone.battleNumber}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-stone-400">
                  Langkahkan bidak White ke kotak{' '}
                  <strong className="text-stone-200">{tombstone.square}</strong>{' '}
                  untuk menyerap Mutation acak.
                </p>
              </div>
            )}

            {(forbiddenRelics > 0 || timeFreezeActive) &&
              !isGameOver &&
              gameState.sideToMove === 'white' &&
              gameState.turnPhase === 'main_action' && (
                <button
                  type="button"
                  disabled={timeFreezeActive}
                  onClick={handleActivateRelic}
                  className={`w-full rounded-lg border px-3 py-2 text-xs font-bold transition ${
                    timeFreezeActive
                      ? 'cursor-not-allowed border-purple-500/50 bg-purple-950/60 text-purple-300'
                      : 'border-purple-500 bg-purple-600/20 text-purple-200 hover:bg-purple-600/35'
                  }`}
                >
                  {timeFreezeActive
                    ? '⏳ Time Freeze Aktif — Langkah berikutnya milikmu lagi!'
                    : `⚡ Use Forbidden Relic: Skip AI Turn (×${forbiddenRelics})`}
                </button>
              )}

            {(swapFateCharges > 0 || swapFateMode) &&
              !isGameOver &&
              gameState.sideToMove === 'white' &&
              gameState.turnPhase === 'main_action' && (
                <button
                  type="button"
                  onClick={() => {
                    setSwapFateMode((prev) => !prev);
                    setSwapFirstSquare(null);
                    setSelectedSquare(null);
                  }}
                  className={`w-full rounded-lg border px-3 py-2 text-xs font-bold transition ${
                    swapFateMode
                      ? 'border-sky-400 bg-sky-900/60 text-sky-100'
                      : 'border-sky-600/80 bg-sky-950/50 text-sky-200 hover:bg-sky-900/60'
                  }`}
                >
                  {swapFateMode
                    ? swapFirstSquare
                      ? `🔀 Pilih bidak White kedua untuk tukar dengan ${swapFirstSquare.toUpperCase()} (Klik lagi untuk batal)`
                      : '🔀 Pilih bidak White pertama di papan (Klik lagi untuk batal)'
                    : `🔀 Use Swap Fate: Tukar 2 Bidak (×${swapFateCharges})`}
                </button>
              )}

            {gameState.turnPhase === 'bonus_action' &&
              gameState.sideToMove === 'white' && (
                <div
                  className={`rounded-lg border p-3 ${
                    isBloodboundBonus
                      ? 'border-rose-700/70 bg-rose-950/60'
                      : 'border-violet-700/70 bg-violet-950/60'
                  }`}
                >
                  <p className="text-xs text-stone-200">
                    {isBloodboundBonus ? (
                      <>
                        <strong>Bloodbound Retreat:</strong> Pilih kotak mundur 1
                        langkah atau lewati (kesempatan hangus di giliran ini).
                      </>
                    ) : (
                      <>
                        <strong>Phantom Step:</strong> Pilih kotak tujuan atau
                        lewati (ability 1× per battle dianggap terpakai).
                      </>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={handleSkipBonus}
                    className={`mt-2 w-full rounded-md px-3 py-1.5 text-xs font-semibold text-white transition ${
                      isBloodboundBonus
                        ? 'bg-rose-600 hover:bg-rose-500'
                        : 'bg-violet-600 hover:bg-violet-500'
                    }`}
                  >
                    Skip Bonus Move
                  </button>
                </div>
              )}

            <div>
              <div className="mb-1 text-xs uppercase tracking-wider text-stone-400">
                Selected Piece Inspector
              </div>
              <SelectedPieceInfo piece={inspectedPiece} />
            </div>

            {import.meta.env.DEV && (
              <div className="rounded-lg border border-stone-800 bg-stone-950/70 p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-stone-300">
                    Black Opponent (Dev)
                  </span>
                  <select
                    aria-label="Black Opponent Mode"
                    value={blackControl}
                    onChange={(e) =>
                      setBlackControl(e.target.value as BlackControlMode)
                    }
                    className="rounded border border-stone-700 bg-stone-800 px-2 py-1 text-xs text-stone-100"
                  >
                    <option value="smart_ai">Smart AI (Phase 5)</option>
                    <option value="random">Random Legal Move</option>
                    <option value="manual">Manual 2-Player</option>
                  </select>
                </div>
                {lastAiInfo && blackControl === 'smart_ai' && (
                  <div className="mt-1 text-[11px] text-stone-400">
                    AI terakhir: {lastAiInfo.elapsedMs} ms (depth{' '}
                    {lastAiInfo.depth})
                  </div>
                )}
              </div>
            )}

            {modifiedArmyPieces.length > 0 && (
              <div>
                <div className="mb-1 text-xs uppercase tracking-wider text-stone-400">
                  Active Modifiers ({modifiedArmyPieces.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {modifiedArmyPieces.map((p) => {
                    const alive = alivePlayerIds.has(p.id);
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${
                          alive
                            ? 'border-stone-700 bg-stone-950/80 text-stone-200'
                            : 'border-stone-900 bg-stone-950/30 text-stone-500 line-through opacity-60'
                        }`}
                      >
                        <span>{PIECE_UNICODE.white[p.type]}</span>
                        <span className="font-mono text-[10px] text-stone-400">
                          {p.startingPosition}
                        </span>
                        {p.variant && (
                          <span className="rounded bg-violet-700 px-1 py-0.5 text-[9px] font-bold text-white">
                            {VARIANT_METADATA[p.variant].shortCode}
                          </span>
                        )}
                        {p.mutation && (
                          <span className="rounded bg-rose-700 px-1 py-0.5 text-[9px] font-bold text-white">
                            {MUTATION_METADATA[p.mutation].shortCode}
                          </span>
                        )}
                        {p.scar && (
                          <span className="rounded bg-amber-700 px-1 py-0.5 text-[9px] font-bold text-white">
                            {SCAR_METADATA[p.scar].shortCode}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <div className="mb-1 text-xs uppercase tracking-wider text-stone-400">
                Move History ({gameState.moveHistory.length})
              </div>
              <div className="max-h-56 overflow-y-auto rounded-lg border border-stone-800 bg-stone-950/70 p-2 text-xs">
                {gameState.moveHistory.length === 0 ? (
                  <p className="py-3 text-center text-stone-500">
                    Klik piece White untuk memulai battle.
                  </p>
                ) : (
                  <ol className="space-y-1">
                    {gameState.moveHistory.map((entry, idx) => (
                      <li
                        key={`${idx}-${entry.move.from}-${entry.move.to}`}
                        className="flex items-center justify-between rounded px-2 py-1 text-stone-300 odd:bg-stone-900/50"
                      >
                        <span>
                          <span className="mr-2 text-stone-500">
                            {idx + 1}.
                          </span>
                          <span className="font-medium capitalize">
                            {entry.move.side}
                          </span>{' '}
                          {entry.move.pieceType} {entry.move.from}→
                          {entry.move.to}
                          {entry.move.capturedPieceType
                            ? ` (×${entry.move.capturedPieceType})`
                            : ''}
                          {entry.move.promotion
                            ? ` =${entry.move.promotion[0].toUpperCase()}`
                            : ''}
                          {formatSpecialTag(entry.move.specialAction)}
                          {formatHazardTag(entry.hazardEvent)}
                        </span>
                        {entry.isCheck && (
                          <span className="font-semibold text-rose-400">+</span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          </aside>
        </div>

        {pendingPromotion && (
          <PromotionModal
            side={gameState.sideToMove}
            onSelect={handlePromotionSelect}
            onCancel={() => setPendingPromotion(null)}
          />
        )}
      </main>
      {toastOverlay}
    </>
  );
}

export default App;