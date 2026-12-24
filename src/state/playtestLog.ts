import type { ActiveVariantId } from '../core/constants';
import { PAWN_DIRECTION } from '../core/constants';
import {
  getAllPieces,
  getOpponentSide,
  isProtectedByGuardianPawn,
  offsetSquare,
} from '../core/engine';
import type { BoardMap, GameState, Move, Side } from '../core/types';
import { getBattleDefinition } from './battles';
import type {
  BattleNumber,
  BoardMode,
  GuardianPawnStats,
  LoggedPieceSnapshot,
  PlaytestBattleLog,
  PlaytestRunLog,
} from './types';

const PLAYTEST_BUILD_VERSION = 'v0.2-live'; // ganti jadi 'v0.3-roguelite-dev' di branch dev

const KNIGHT_OFFSETS: readonly [number, number][] = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

export function snapshotBoardPieces(board: BoardMap): LoggedPieceSnapshot[] {
  return getAllPieces(board).map((p) => ({
    id: p.id,
    type: p.type,
    side: p.side,
    position: p.position,
    hasMoved: p.hasMoved,
    variant: p.variant,
    mutation: p.mutation,
    scar: p.scar,
    abilityUsed: p.abilityState.abilityUsed,
  }));
}

export function createInitialBattleLog(
  battleNumber: BattleNumber,
  boardMode: BoardMode,
  isRematch: boolean,
  nowMs: number = Date.now()
): PlaytestBattleLog {
  const def = getBattleDefinition(battleNumber, boardMode);
  return {
    battleNumber,
    enemyTheme: def.theme,
    enemyFormation: def.enemyFormation,
    isRematch,
    startedAtMs: nowMs,
    endedAtMs: null,
    battleDurationMs: null,
    moveHistory: [],
    abilityActivations: [],
    captureHistory: [],
    guardianProtectionStats: {
      activeProtectionTurns: 0,
      blockedCapturesCount: 0,
    },
    scarsApplied: [],
    rewardSelected: null,
    drawAndRematch: {
      endedInDraw: false,
      drawReason: null,
      rematchTriggered: false,
    },
    battleOutcome: 'in_progress',
  };
}

export function createInitialPlaytestRunLog(params: {
  runId: string;
  boardMode: BoardMode;
  startingVariant: ActiveVariantId;
  isDebugStartingVariant: boolean;
  nowMs?: number;
}): PlaytestRunLog {
  const nowMs = params.nowMs ?? Date.now();
  return {
    runId: params.runId,
    boardMode: params.boardMode,
    startingVariant: params.startingVariant,
    isDebugStartingVariant: params.isDebugStartingVariant,
    startedAtIso: new Date(nowMs).toISOString(),
    battles: [createInitialBattleLog(1, params.boardMode, false, nowMs)],
    finalOutcome: 'in_progress',
  };
}

export function evaluateGuardianStatsOnTurn(
  board: BoardMap,
  sideToAct: Side
): GuardianPawnStats {
  const allPieces = getAllPieces(board);
  const protectedSquares = allPieces
    .filter((p) => isProtectedByGuardianPawn(board, p.position))
    .map((p) => p.position);

  const activeProtectionTurns = protectedSquares.length > 0 ? 1 : 0;

  let blockedCapturesCount = 0;
  const attackers = allPieces.filter(
    (p) => p.side === sideToAct && (p.type === 'knight' || p.type === 'pawn')
  );

  for (const attacker of attackers) {
    if (attacker.type === 'knight') {
      for (const [df, dr] of KNIGHT_OFFSETS) {
        const sq = offsetSquare(attacker.position, df, dr);
        if (!sq) continue;
        const target = board[sq];
        if (
          target &&
          target.side === getOpponentSide(sideToAct) &&
          isProtectedByGuardianPawn(board, sq)
        ) {
          blockedCapturesCount += 1;
        }
      }
    } else {
      const dir = PAWN_DIRECTION[attacker.side];
      for (const df of [-1, 1]) {
        const sq = offsetSquare(attacker.position, df, dir);
        if (!sq) continue;
        const target = board[sq];
        if (
          target &&
          target.side === getOpponentSide(sideToAct) &&
          isProtectedByGuardianPawn(board, sq)
        ) {
          blockedCapturesCount += 1;
        }
      }
    }
  }

  return { activeProtectionTurns, blockedCapturesCount };
}

export function getAbilityActivationLabel(
  actionType: 'move' | 'skip_bonus',
  move?: Move,
  skippedKind?: 'phantom_step' | 'bloodbound_retreat'
): string | null {
  if (actionType === 'skip_bonus') {
    return skippedKind ? `skip_${skippedKind}` : 'skip_bonus';
  }
  return move?.specialAction ?? null;
}

export function appendMoveToPlaytestLog(
  log: PlaytestRunLog,
  params: {
    prevState: GameState;
    nextState: GameState;
    actionType: 'move' | 'skip_bonus';
    move?: Move;
    skippedKind?: 'phantom_step' | 'bloodbound_retreat';
    aiResponseTimeMs?: number | null;
  }
): PlaytestRunLog {
  if (log.battles.length === 0) return log;

  const currentIdx = log.battles.length - 1;
  const currentBattle = log.battles[currentIdx];
  const ply = currentBattle.moveHistory.length + 1;

  const abilityActivation = getAbilityActivationLabel(
    params.actionType,
    params.move,
    params.skippedKind
  );

  const guardianDelta = evaluateGuardianStatsOnTurn(
    params.prevState.board,
    params.prevState.sideToMove
  );

  const moveEntry = {
    ply,
    turnNumber: params.prevState.turnNumber,
    side: params.prevState.sideToMove,
    turnPhase: params.prevState.turnPhase,
    actionType: params.actionType,
    from: params.move?.from,
    to: params.move?.to,
    pieceId: params.move?.pieceId,
    pieceType: params.move?.pieceType,
    capturedPieceId: params.move?.capturedPieceId,
    capturedPieceType: params.move?.capturedPieceType,
    promotion: params.move?.promotion,
    specialAction: params.move?.specialAction,
    abilityActivation,
    aiResponseTimeMs: params.aiResponseTimeMs ?? null,
    isCheck: params.nextState.isInCheck,
    statusAfter: params.nextState.status,
    boardStateAfter: snapshotBoardPieces(params.nextState.board),
  };

  const nextCaptures =
    params.move?.capturedPieceId && params.move.capturedPieceType
      ? [
          ...currentBattle.captureHistory,
          {
            ply,
            turnNumber: params.prevState.turnNumber,
            attackerSide: params.move.side,
            attackerId: params.move.pieceId,
            capturedId: params.move.capturedPieceId,
            capturedType: params.move.capturedPieceType,
            square: params.move.to,
          },
        ]
      : currentBattle.captureHistory;

  const nextAbilities = abilityActivation
    ? [...currentBattle.abilityActivations, abilityActivation]
    : currentBattle.abilityActivations;

  const updatedBattle: PlaytestBattleLog = {
    ...currentBattle,
    moveHistory: [...currentBattle.moveHistory, moveEntry],
    abilityActivations: nextAbilities,
    captureHistory: nextCaptures,
    guardianProtectionStats: {
      activeProtectionTurns:
        currentBattle.guardianProtectionStats.activeProtectionTurns +
        guardianDelta.activeProtectionTurns,
      blockedCapturesCount:
        currentBattle.guardianProtectionStats.blockedCapturesCount +
        guardianDelta.blockedCapturesCount,
    },
  };

  const nextBattles = [...log.battles];
  nextBattles[currentIdx] = updatedBattle;

  return {
    ...log,
    battles: nextBattles,
  };
}

export function serializePlaytestLog(log: PlaytestRunLog): string {
  return JSON.stringify(log, null, 2);
}

export function downloadPlaytestLogJson(log: PlaytestRunLog): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const json = serializePlaytestLog(log);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `checkmate-reborn-playtest-${log.runId}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function uploadPlaytestLogToSheet(
  log: PlaytestRunLog
): Promise<void> {
  if (typeof window === 'undefined') return;
  const isProdHost = window.location.hostname === 'checkmate-reborn.pages.dev';
  if (!isProdHost) {
    console.info(
      `[PlaytestLog] Skip upload di environment non-prod (${window.location.hostname})`
    );
    return;
  }

  const webhookUrl = import.meta.env.VITE_PLAYTEST_WEBHOOK_URL as
    | string
    | undefined;
  if (!webhookUrl) return;

  const payload = {
    ...log,
    env: 'prod',
    buildVersion: PLAYTEST_BUILD_VERSION,
  };

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    console.warn('Gagal mengirim playtest log ke Google Sheets:', error);
  }
}