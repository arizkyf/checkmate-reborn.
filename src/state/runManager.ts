import type { ActiveVariantId } from '../core/constants';
import { VARIANT_BASE_PIECE } from '../core/constants';
import { applyMove, skipBonusAction } from '../core/engine';
import type { Move } from '../core/types';
import {
  createBasePlayerArmy,
  createBattleGameState,
  getBattleDefinition,
} from './battles';
import {
  appendMoveToPlaytestLog,
  createInitialBattleLog,
  createInitialPlaytestRunLog,
} from './playtestLog';
import { applyRewardSelection, getCapturedPlayerKnightIds } from './rewards';
import type {
  BattleNumber,
  BoardMode,
  PlaytestBattleLog,
  PlaytestRunLog,
  RewardSelection,
  RosterPiece,
  RunState,
} from './types';

export const STARTING_VARIANT_POOL: readonly ActiveVariantId[] = [
  'phantom_knight',
  'guardian_pawn',
  'siege_rook',
];

function cloneArmy(army: readonly RosterPiece[]): RosterPiece[] {
  return army.map((piece) => ({ ...piece }));
}

/** Picks 1 of the 3 starting variants with uniform probability. */
export function pickRandomStartingVariant(
  rng: () => number = Math.random
): ActiveVariantId {
  const index = Math.min(
    STARTING_VARIANT_POOL.length - 1,
    Math.floor(rng() * STARTING_VARIANT_POOL.length)
  );
  return STARTING_VARIANT_POOL[index];
}

/** Returns an idle setup RunState before starting a run. */
export function createSetupRunState(
  boardMode: BoardMode = 'full_16v16'
): RunState {
  return {
    runId: '',
    boardMode,
    phase: 'run_setup',
    startingVariant: null,
    isDebugStartingVariant: false,
    battleNumber: 1,
    army: createBasePlayerArmy(boardMode),
    battleStartSnapshot: null,
    rematchUsedForBattle: false,
    capturedKnightIds: [],
    lastAppliedScarNotice: null,
    lastOutcomeReason: null,
    currentGameState: null,
    playtestLog: null,
  };
}

function assignStartingVariantToArmy(
  army: readonly RosterPiece[],
  variant: ActiveVariantId
): RosterPiece[] {
  const requiredBase = VARIANT_BASE_PIECE[variant];
  let assigned = false;

  return army.map((piece) => {
    if (!assigned && piece.type === requiredBase) {
      assigned = true;
      return { ...piece, variant };
    }
    return { ...piece };
  });
}

/**
 * Starts a new 3-battle run. Uses random starting variant in normal mode,
 * or `debugVariant` when manually selected in Debug Mode (Errata E12).
 */
export function createNewRunState(options?: {
  debugVariant?: ActiveVariantId;
  boardMode?: BoardMode;
  rng?: () => number;
  runId?: string;
  nowMs?: number;
}): RunState {
  const boardMode = options?.boardMode ?? 'prototype_8v8';
  const startingVariant =
    options?.debugVariant ?? pickRandomStartingVariant(options?.rng);
  const isDebugStartingVariant = options?.debugVariant !== undefined;
  const army = assignStartingVariantToArmy(
    createBasePlayerArmy(boardMode),
    startingVariant
  );
  const battleNumber: BattleNumber = 1;
  const battleState = createBattleGameState(army, battleNumber, boardMode);
  const nowMs = options?.nowMs ?? Date.now();
  const runId = options?.runId ?? `run-${nowMs}`;

  return {
    runId,
    boardMode,
    phase: 'in_battle',
    startingVariant,
    isDebugStartingVariant,
    battleNumber,
    army,
    battleStartSnapshot: {
      battleNumber,
      army: cloneArmy(army),
    },
    rematchUsedForBattle: false,
    capturedKnightIds: [],
    lastAppliedScarNotice: null,
    lastOutcomeReason: null,
    currentGameState: battleState,
    playtestLog: createInitialPlaytestRunLog({
      runId,
      boardMode,
      startingVariant,
      isDebugStartingVariant,
      nowMs,
    }),
  };
}

function isDrawStatus(status: string): boolean {
  return (
    status === 'stalemate' ||
    status === 'draw_repetition' ||
    status === 'draw_insufficient_material' ||
    status === 'draw_fifty_move'
  );
}

function describeDrawStatus(status: string): string {
  switch (status) {
    case 'stalemate':
      return 'Stalemate';
    case 'draw_repetition':
      return 'Threefold Repetition';
    case 'draw_insufficient_material':
      return 'Insufficient Material';
    case 'draw_fifty_move':
      return 'Fifty-Move Rule';
    default:
      return 'Draw';
  }
}

function applyScarToKnight(
  army: readonly RosterPiece[],
  knightId: string
): { nextArmy: RosterPiece[]; notice: string } {
  let targetPos = '';
  let alreadyScarred = false;

  const nextArmy = army.map((piece) => {
    if (piece.id !== knightId) {
      return { ...piece };
    }
    targetPos = piece.startingPosition;
    alreadyScarred = piece.scar === 'wounded_knight';
    return {
      ...piece,
      scar: 'wounded_knight' as const,
    };
  });

  const notice = alreadyScarred
    ? `Knight (${targetPos}) tertangkap saat battle (sudah memiliki scar Wounded Knight).`
    : `Knight (${targetPos}) tertangkap saat battle dan menerima scar Wounded Knight!`;

  return { nextArmy, notice };
}

function updateCurrentBattleLog(
  log: PlaytestRunLog | null,
  updater: (battle: PlaytestBattleLog) => PlaytestBattleLog,
  finalOutcome?: PlaytestRunLog['finalOutcome']
): PlaytestRunLog | null {
  if (!log || log.battles.length === 0) return log;
  const idx = log.battles.length - 1;
  const nextBattles = [...log.battles];
  nextBattles[idx] = updater(nextBattles[idx]);
  return {
    ...log,
    battles: nextBattles,
    finalOutcome: finalOutcome ?? log.finalOutcome,
  };
}

/**
 * Resolves battle completion transitions (victory, scar trigger, reward, draw rematch, failed run)
 * and finalizes the corresponding battle entry in `playtestLog`.
 */
export function resolveBattleEnd(
  runState: RunState,
  nowMs: number = Date.now()
): RunState {
  const game = runState.currentGameState;
  if (!game) {
    return runState;
  }

  if (game.status === 'playing' || game.status === 'check') {
    return runState;
  }

  const battleDef = getBattleDefinition(
    runState.battleNumber,
    runState.boardMode
  );

  if (game.status === 'checkmate' && game.winner === 'white') {
    if (runState.battleNumber === 3) {
      return {
        ...runState,
        phase: 'run_victory',
        lastOutcomeReason: 'Berhasil mengalahkan Battle 3: The Strategist!',
        playtestLog: updateCurrentBattleLog(
          runState.playtestLog,
          (b) => ({
            ...b,
            endedAtMs: nowMs,
            battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
            battleOutcome: 'victory',
          }),
          'victory'
        ),
      };
    }

    const capturedKnights = getCapturedPlayerKnightIds(
      runState.army,
      game.board
    );

    if (capturedKnights.length === 0) {
      return {
        ...runState,
        phase: 'reward_selection',
        capturedKnightIds: [],
        lastAppliedScarNotice: null,
        lastOutcomeReason: `${battleDef.title} dimenangkan tanpa Knight tertangkap.`,
        playtestLog: updateCurrentBattleLog(runState.playtestLog, (b) => ({
          ...b,
          endedAtMs: nowMs,
          battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
          battleOutcome: 'victory',
        })),
      };
    }

    if (capturedKnights.length === 1) {
      const { nextArmy, notice } = applyScarToKnight(
        runState.army,
        capturedKnights[0]
      );
      return {
        ...runState,
        phase: 'reward_selection',
        army: nextArmy,
        capturedKnightIds: capturedKnights,
        lastAppliedScarNotice: notice,
        lastOutcomeReason: `${battleDef.title} dimenangkan!`,
        playtestLog: updateCurrentBattleLog(runState.playtestLog, (b) => ({
          ...b,
          endedAtMs: nowMs,
          battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
          scarsApplied: [
            ...b.scarsApplied,
            `${capturedKnights[0]}:wounded_knight`,
          ],
          battleOutcome: 'victory',
        })),
      };
    }

    // Both Knights captured -> player must choose which Knight receives Wounded Knight (Spec 6.3).
    return {
      ...runState,
      phase: 'scar_selection',
      capturedKnightIds: capturedKnights,
      lastAppliedScarNotice: null,
      lastOutcomeReason:
        'Kedua Knight Anda tertangkap saat battle. Pilih satu Knight untuk menerima scar Wounded Knight.',
      playtestLog: updateCurrentBattleLog(runState.playtestLog, (b) => ({
        ...b,
        endedAtMs: nowMs,
        battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
        battleOutcome: 'victory',
      })),
    };
  }

  if (game.status === 'checkmate' && game.winner === 'black') {
    return {
      ...runState,
      phase: 'run_failed',
      lastOutcomeReason: `Kalah checkmate pada ${battleDef.title}.`,
      playtestLog: updateCurrentBattleLog(
        runState.playtestLog,
        (b) => ({
          ...b,
          endedAtMs: nowMs,
          battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
          battleOutcome: 'defeat_checkmate',
        }),
        'failed'
      ),
    };
  }

  if (isDrawStatus(game.status)) {
    const drawName = describeDrawStatus(game.status);
    if (!runState.rematchUsedForBattle) {
      return {
        ...runState,
        phase: 'draw_rematch',
        lastOutcomeReason: `Battle berakhir draw (${drawName}). Anda memiliki 1 kesempatan rematch.`,
        playtestLog: updateCurrentBattleLog(runState.playtestLog, (b) => ({
          ...b,
          endedAtMs: nowMs,
          battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
          drawAndRematch: {
            endedInDraw: true,
            drawReason: drawName,
            rematchTriggered: true,
          },
          battleOutcome: 'draw_rematch_triggered',
        })),
      };
    }

    return {
      ...runState,
      phase: 'run_failed',
      lastOutcomeReason: `Rematch kembali berakhir draw (${drawName}). Run gagal.`,
      playtestLog: updateCurrentBattleLog(
        runState.playtestLog,
        (b) => ({
          ...b,
          endedAtMs: nowMs,
          battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
          drawAndRematch: {
            endedInDraw: true,
            drawReason: drawName,
            rematchTriggered: false,
          },
          battleOutcome: 'draw_failed_run',
        }),
        'failed'
      ),
    };
  }

  return runState;
}

/** Applies a chess move inside the active battle, updates Playtest Log, and resolves post-battle transitions. */
export function applyBattleMove(
  runState: RunState,
  move: Move,
  aiResponseTimeMs: number | null = null
): RunState {
  if (runState.phase !== 'in_battle' || !runState.currentGameState) {
    throw new Error('Cannot apply battle move outside active battle');
  }

  const prevState = runState.currentGameState;
  const nextGameState = applyMove(prevState, move);
  const nextLog = runState.playtestLog
    ? appendMoveToPlaytestLog(runState.playtestLog, {
        prevState,
        nextState: nextGameState,
        actionType: 'move',
        move,
        aiResponseTimeMs,
      })
    : null;

  return resolveBattleEnd({
    ...runState,
    currentGameState: nextGameState,
    playtestLog: nextLog,
  });
}

/** Skips a pending bonus move inside the active battle, logs it, and resolves post-battle transitions. */
export function skipBattleBonus(
  runState: RunState,
  aiResponseTimeMs: number | null = null
): RunState {
  if (runState.phase !== 'in_battle' || !runState.currentGameState) {
    throw new Error('Cannot skip bonus move outside active battle');
  }

  const prevState = runState.currentGameState;
  const skippedKind = prevState.pendingBonusAction?.kind;
  const nextGameState = skipBonusAction(prevState);
  const nextLog = runState.playtestLog
    ? appendMoveToPlaytestLog(runState.playtestLog, {
        prevState,
        nextState: nextGameState,
        actionType: 'skip_bonus',
        skippedKind,
        aiResponseTimeMs,
      })
    : null;

  return resolveBattleEnd({
    ...runState,
    currentGameState: nextGameState,
    playtestLog: nextLog,
  });
}

/** Applies Wounded Knight scar to the player's chosen Knight when both Knights fell (Spec 6.3). */
export function selectScarKnight(
  runState: RunState,
  knightId: string
): RunState {
  if (runState.phase !== 'scar_selection') {
    throw new Error('Scar selection is not active');
  }
  if (!runState.capturedKnightIds.includes(knightId)) {
    throw new Error(`Knight "${knightId}" was not among captured Knights`);
  }

  const { nextArmy, notice } = applyScarToKnight(runState.army, knightId);
  return {
    ...runState,
    phase: 'reward_selection',
    army: nextArmy,
    lastAppliedScarNotice: notice,
    playtestLog: updateCurrentBattleLog(runState.playtestLog, (b) => ({
      ...b,
      scarsApplied: [...b.scarsApplied, `${knightId}:wounded_knight`],
    })),
  };
}

/** Applies the selected reward and advances to the next battle (Spec 3.4 & Part 7). */
export function chooseRewardAndAdvance(
  runState: RunState,
  selection: RewardSelection,
  nowMs: number = Date.now()
): RunState {
  if (runState.phase !== 'reward_selection') {
    throw new Error('Reward selection is not active');
  }
  if (runState.battleNumber >= 3) {
    throw new Error('No next battle after Battle 3');
  }

  const updatedArmy = applyRewardSelection(runState.army, selection);
  const nextBattle = (runState.battleNumber + 1) as BattleNumber;
  const nextGameState = createBattleGameState(
    updatedArmy,
    nextBattle,
    runState.boardMode
  );

  let nextLog = updateCurrentBattleLog(runState.playtestLog, (b) => ({
    ...b,
    rewardSelected: selection,
  }));

  if (nextLog) {
    nextLog = {
      ...nextLog,
      battles: [
        ...nextLog.battles,
        createInitialBattleLog(nextBattle, runState.boardMode, false, nowMs),
      ],
    };
  }

  return {
    ...runState,
    phase: 'in_battle',
    battleNumber: nextBattle,
    army: updatedArmy,
    battleStartSnapshot: {
      battleNumber: nextBattle,
      army: cloneArmy(updatedArmy),
    },
    rematchUsedForBattle: false,
    capturedKnightIds: [],
    lastAppliedScarNotice: null,
    lastOutcomeReason: null,
    currentGameState: nextGameState,
    playtestLog: nextLog,
  };
}

/**
 * Restores the battle to its initial snapshot (army, mutation, scar, board)
 * for the single allowed draw rematch (Spec 4.4).
 */
export function startDrawRematch(
  runState: RunState,
  nowMs: number = Date.now()
): RunState {
  if (runState.phase !== 'draw_rematch' || !runState.battleStartSnapshot) {
    throw new Error('Draw rematch is not available');
  }

  const restoredArmy = cloneArmy(runState.battleStartSnapshot.army);
  const restoredBattle = runState.battleStartSnapshot.battleNumber;
  const freshGameState = createBattleGameState(
    restoredArmy,
    restoredBattle,
    runState.boardMode
  );

  const nextLog = runState.playtestLog
    ? {
        ...runState.playtestLog,
        battles: [
          ...runState.playtestLog.battles,
          createInitialBattleLog(
            restoredBattle,
            runState.boardMode,
            true,
            nowMs
          ),
        ],
      }
    : null;

  return {
    ...runState,
    phase: 'in_battle',
    battleNumber: restoredBattle,
    army: restoredArmy,
    rematchUsedForBattle: true,
    capturedKnightIds: [],
    lastAppliedScarNotice: null,
    lastOutcomeReason: null,
    currentGameState: freshGameState,
    playtestLog: nextLog,
  };
}

/**
 * Resigns the active battle officially, marking `battleOutcome: 'defeat_resigned'`
 * and ending the run as `run_failed` while preserving the Playtest Log.
 */
export function resignBattle(
  runState: RunState,
  nowMs: number = Date.now()
): RunState {
  if (runState.phase !== 'in_battle') {
    throw new Error('Cannot resign outside an active battle');
  }

  const battleDef = getBattleDefinition(
    runState.battleNumber,
    runState.boardMode
  );

  return {
    ...runState,
    phase: 'run_failed',
    lastOutcomeReason: `Anda menyerah pada ${battleDef.title}.`,
    playtestLog: updateCurrentBattleLog(
      runState.playtestLog,
      (b) => ({
        ...b,
        endedAtMs: nowMs,
        battleDurationMs: Math.max(0, nowMs - b.startedAtMs),
        battleOutcome: 'defeat_resigned',
      }),
      'failed'
    ),
  };
}
