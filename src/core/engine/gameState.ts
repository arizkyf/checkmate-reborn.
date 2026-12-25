import {
  FIFTY_MOVE_HALF_MOVE_LIMIT,
  STARTING_FORMATION,
  THREEFOLD_REPETITION_COUNT,
} from '../constants';
import type {
  BoardMap,
  BonusActionKind,
  BossRuleState,
  GameState,
  GameStatus,
  HazardEvent,
  Move,
  MoveRecord,
  Piece,
  Side,
  Square,
} from '../types';
import { isKingInCheck } from './attacks';
import {
  buildBoardFromSpecs,
  cloneBoard,
  type CustomPieceSpec,
  getPieceAt,
} from './board';
import { getOpponentSide } from './coordinates';
import {
  applyIronBastionSeal,
  cloneBossRule,
  releaseOrGuardIronBastion,
  telegraphIronBastion,
} from './hazard';
import {
  applyMoveToBoard,
  getLegalBloodboundRetreatMovesForBoard,
  getLegalMovesForBoardSide,
  getLegalMovesForSquare,
  getLegalPhantomStepMovesForBoard,
} from './legalMoves';
import { buildRepetitionKey, hasInsufficientMaterial } from './repetition';

interface StatusEvaluation {
  status: GameStatus;
  winner: Side | null;
  isInCheck: boolean;
}

/** Evaluates check, checkmate, stalemate, and draw conditions for `sideToMove`. */
export function evaluateBoardStatus(
  board: BoardMap,
  sideToMove: Side,
  repetitionCounts: Record<string, number>,
  currentRepetitionKey: string,
  halfMoveClock: number,
  castlingEnabled = false,
  bossRule: BossRuleState | null = null
): StatusEvaluation {
  const inCheck = isKingInCheck(board, sideToMove);
  const legalMoves = getLegalMovesForBoardSide(
    board,
    sideToMove,
    castlingEnabled,
    bossRule
  );

  if (legalMoves.length === 0) {
    if (inCheck) {
      return {
        status: 'checkmate',
        winner: getOpponentSide(sideToMove),
        isInCheck: true,
      };
    }
    return {
      status: 'stalemate',
      winner: null,
      isInCheck: false,
    };
  }

  if ((repetitionCounts[currentRepetitionKey] ?? 0) >= THREEFOLD_REPETITION_COUNT) {
    return {
      status: 'draw_repetition',
      winner: null,
      isInCheck: inCheck,
    };
  }

  if (hasInsufficientMaterial(board)) {
    return {
      status: 'draw_insufficient_material',
      winner: null,
      isInCheck: inCheck,
    };
  }

  if (halfMoveClock >= FIFTY_MOVE_HALF_MOVE_LIMIT) {
    return {
      status: 'draw_fifty_move',
      winner: null,
      isInCheck: inCheck,
    };
  }

  return {
    status: inCheck ? 'check' : 'playing',
    winner: null,
    isInCheck: inCheck,
  };
}

/** Creates the standard initial GameState using Errata E1 formation. */
export function createInitialGameState(): GameState {
  return createCustomGameState(STARTING_FORMATION, 'white');
}

/** Creates a GameState from an arbitrary piece layout (useful for unit tests and scenario setup). */
export function createCustomGameState(
  specs: readonly CustomPieceSpec[],
  sideToMove: Side = 'white',
  halfMoveClock = 0,
  options?: {
    castlingEnabled?: boolean;
    bossRule?: BossRuleState | null;
  }
): GameState {
  const castlingEnabled = options?.castlingEnabled ?? false;
  const bossRule = cloneBossRule(options?.bossRule);
  const board = buildBoardFromSpecs(specs);
  const initialKey = buildRepetitionKey(board, sideToMove, castlingEnabled);
  const repetitionCounts: Record<string, number> = { [initialKey]: 1 };
  const evaluation = evaluateBoardStatus(
    board,
    sideToMove,
    repetitionCounts,
    initialKey,
    halfMoveClock,
    castlingEnabled,
    bossRule
  );

  return {
    board,
    sideToMove,
    turnPhase: 'main_action',
    pendingBonusAction: null,
    castlingEnabled,
    turnNumber: 1,
    halfMoveClock,
    moveHistory: [],
    repetitionCounts,
    status: evaluation.status,
    winner: evaluation.winner,
    isInCheck: evaluation.isInCheck,
    bossRule,
  };
}

function movesMatch(a: Move, b: Move): boolean {
  return (
    a.from === b.from &&
    a.to === b.to &&
    (a.promotion ?? undefined) === (b.promotion ?? undefined) &&
    (a.specialAction ?? undefined) === (b.specialAction ?? undefined)
  );
}

function finalizeTurn(
  prevState: GameState,
  nextBoard: BoardMap,
  nextHalfMoveClock: number,
  recordedMove?: Move
): GameState {
  const nextSide = getOpponentSide(prevState.sideToMove);
  const nextTurnNumber =
    prevState.sideToMove === 'black'
      ? prevState.turnNumber + 1
      : prevState.turnNumber;

  const prevInCheck = isKingInCheck(nextBoard, prevState.sideToMove);
  let nextBossRule = cloneBossRule(prevState.bossRule);
  let hazardEvent: HazardEvent | null = null;

  if (nextBossRule && prevState.sideToMove === 'white') {
    const sealResult = applyIronBastionSeal({
      ...prevState,
      board: nextBoard,
      isInCheck: prevInCheck,
      bossRule: nextBossRule,
    });
    nextBossRule = sealResult.bossRule;
    hazardEvent = sealResult.event;
  }

  const nextRepetitionKey = buildRepetitionKey(
    nextBoard,
    nextSide,
    prevState.castlingEnabled
  );
  const nextRepetitionCounts: Record<string, number> = {
    ...prevState.repetitionCounts,
    [nextRepetitionKey]: (prevState.repetitionCounts[nextRepetitionKey] ?? 0) + 1,
  };

  let evaluation = evaluateBoardStatus(
    nextBoard,
    nextSide,
    nextRepetitionCounts,
    nextRepetitionKey,
    nextHalfMoveClock,
    prevState.castlingEnabled,
    nextBossRule
  );

  if (nextBossRule && nextSide === 'white') {
    const candidateMoves = getLegalMovesForBoardSide(
      nextBoard,
      'white',
      prevState.castlingEnabled,
      nextBossRule
    );
    const guardResult = releaseOrGuardIronBastion(
      {
        ...prevState,
        board: nextBoard,
        sideToMove: 'white',
        turnNumber: nextTurnNumber,
        isInCheck: evaluation.isInCheck,
        bossRule: nextBossRule,
      },
      candidateMoves
    );
    nextBossRule = guardResult.bossRule;
    if (guardResult.event) {
      hazardEvent = guardResult.event;
    }

    const telegraphResult = telegraphIronBastion({
      ...prevState,
      board: nextBoard,
      sideToMove: 'white',
      turnNumber: nextTurnNumber,
      isInCheck: evaluation.isInCheck,
      bossRule: nextBossRule,
    });
    nextBossRule = telegraphResult.bossRule;
    if (!hazardEvent && telegraphResult.event) {
      hazardEvent = telegraphResult.event;
    }

    evaluation = evaluateBoardStatus(
      nextBoard,
      nextSide,
      nextRepetitionCounts,
      nextRepetitionKey,
      nextHalfMoveClock,
      prevState.castlingEnabled,
      nextBossRule
    );
  }

  const nextHistory: MoveRecord[] = recordedMove
    ? [
        ...prevState.moveHistory,
        {
          move: recordedMove,
          repetitionKey: nextRepetitionKey,
          isCheck: evaluation.isInCheck,
          turnNumber: prevState.turnNumber,
          hazardEvent,
        },
      ]
    : prevState.moveHistory;

  return {
    board: nextBoard,
    sideToMove: nextSide,
    turnPhase: 'main_action',
    pendingBonusAction: null,
    castlingEnabled: prevState.castlingEnabled,
    turnNumber: nextTurnNumber,
    halfMoveClock: nextHalfMoveClock,
    moveHistory: nextHistory,
    repetitionCounts: nextRepetitionCounts,
    status: evaluation.status,
    winner: evaluation.winner,
    isInCheck: evaluation.isInCheck,
    bossRule: nextBossRule,
  };
}

function getTriggeredBonusAction(
  movingPieceBefore: Piece,
  nextBoard: BoardMap,
  destination: Move['to'],
  side: Side
): BonusActionKind | null {
  if (
    movingPieceBefore.variant === 'phantom_knight' &&
    !movingPieceBefore.abilityState.abilityUsed
  ) {
    const bonusMoves = getLegalPhantomStepMovesForBoard(
      nextBoard,
      destination,
      side
    );
    if (bonusMoves.length > 0) {
      return 'phantom_step';
    }
  }

  if (movingPieceBefore.mutation === 'bloodbound') {
    const retreatMoves = getLegalBloodboundRetreatMovesForBoard(
      nextBoard,
      destination,
      side
    );
    if (retreatMoves.length > 0) {
      return 'bloodbound_retreat';
    }
  }

  return null;
}

/**
 * Validates and applies a Move, returning a new immutable GameState.
 * Supports multi-action turns (Phantom Step and Bloodbound Retreat) per Errata E2, E4 & E9.
 * Supports Martyr Scar mutual destruction when a piece with `martyr_scar` is captured by a non-King.
 */
export function applyMove(state: GameState, move: Move): GameState {
  if (state.status !== 'playing' && state.status !== 'check') {
    throw new Error(`Cannot apply move when game status is "${state.status}"`);
  }

  const legalMoves = getLegalMovesForSquare(state, move.from);
  const matchedMove = legalMoves.find((candidate) => movesMatch(candidate, move));

  if (!matchedMove) {
    throw new Error(
      `Illegal move from ${move.from} to ${move.to}${
        move.promotion ? ` (${move.promotion})` : ''
      }`
    );
  }

  if (state.turnPhase === 'bonus_action') {
    const nextBoard = applyMoveToBoard(state.board, matchedMove);
    return finalizeTurn(state, nextBoard, state.halfMoveClock, matchedMove);
  }

  const movingPieceBefore = getPieceAt(state.board, matchedMove.from);
  const capturedPiece = getPieceAt(state.board, matchedMove.to);
  const nextBoard = applyMoveToBoard(state.board, matchedMove);
  const nextHalfMoveClock =
    matchedMove.pieceType === 'pawn' || capturedPiece
      ? 0
      : state.halfMoveClock + 1;

  // Martyr Scar: if the captured piece has `martyr_scar`, the attacking non-King piece is also destroyed.
  if (
    capturedPiece?.scar === 'martyr_scar' &&
    movingPieceBefore &&
    movingPieceBefore.type !== 'king'
  ) {
    delete nextBoard[matchedMove.to];
    return finalizeTurn(state, nextBoard, nextHalfMoveClock, {
      ...matchedMove,
      specialAction: 'martyr_explosion',
    });
  }

  if (movingPieceBefore && matchedMove.capturedPieceId) {
    const opponent = getOpponentSide(state.sideToMove);
    const oppCheckmated =
      isKingInCheck(nextBoard, opponent) &&
      getLegalMovesForBoardSide(
        nextBoard,
        opponent,
        state.castlingEnabled,
        state.bossRule ?? null
      ).length === 0;

    if (!oppCheckmated) {
      const triggeredKind = getTriggeredBonusAction(
        movingPieceBefore,
        nextBoard,
        matchedMove.to,
        state.sideToMove
      );

      if (triggeredKind) {
        const intermediateKey = buildRepetitionKey(
          nextBoard,
          state.sideToMove,
          state.castlingEnabled
        );
        const oppInCheck = isKingInCheck(nextBoard, opponent);

        return {
          board: nextBoard,
          sideToMove: state.sideToMove,
          turnPhase: 'bonus_action',
          pendingBonusAction: {
            kind: triggeredKind,
            pieceId: movingPieceBefore.id,
            square: matchedMove.to,
          },
          castlingEnabled: state.castlingEnabled,
          turnNumber: state.turnNumber,
          halfMoveClock: nextHalfMoveClock,
          moveHistory: [
            ...state.moveHistory,
            {
              move: matchedMove,
              repetitionKey: intermediateKey,
              isCheck: oppInCheck,
              turnNumber: state.turnNumber,
              hazardEvent: null,
            },
          ],
          repetitionCounts: state.repetitionCounts,
          status: 'playing',
          winner: null,
          isInCheck: false,
          bossRule: cloneBossRule(state.bossRule),
        };
      }
    }
  }

  return finalizeTurn(state, nextBoard, nextHalfMoveClock, matchedMove);
}

/**
 * Skips the optional bonus action during `turnPhase === 'bonus_action'`.
 * - For Phantom Step: marks `abilityUsed = true` (Errata E4).
 * - For Bloodbound Retreat: forfeits this capture's retreat immediately without
 *   altering `abilityState.abilityUsed` (Errata E2).
 */
export function skipBonusAction(state: GameState): GameState {
  if (state.status !== 'playing' && state.status !== 'check') {
    throw new Error(
      `Cannot skip bonus action when game status is "${state.status}"`
    );
  }
  if (state.turnPhase !== 'bonus_action' || !state.pendingBonusAction) {
    throw new Error('No pending bonus action to skip');
  }

  const nextBoard = cloneBoard(state.board);
  const pendingPiece = nextBoard[state.pendingBonusAction.square];
  if (!pendingPiece) {
    throw new Error(
      `Pending bonus action piece missing at ${state.pendingBonusAction.square}`
    );
  }

  if (state.pendingBonusAction.kind === 'phantom_step') {
    nextBoard[state.pendingBonusAction.square] = {
      ...pendingPiece,
      abilityState: {
        ...pendingPiece.abilityState,
        abilityUsed: true,
      },
    };
  }

  return finalizeTurn(state, nextBoard, state.halfMoveClock);
}

/**
 * Swaps two friendly pieces on the board and recalculates check/status legally.
 * Rejects swaps that leave the acting side's King in check.
 */
export function applySwapFate(
  state: GameState,
  firstSquare: Square,
  secondSquare: Square
): GameState {
  if (state.status !== 'playing' && state.status !== 'check') {
    throw new Error(`Cannot swap fate when game status is "${state.status}"`);
  }
  if (firstSquare === secondSquare) {
    throw new Error('Cannot swap a square with itself');
  }

  const pieceA = state.board[firstSquare];
  const pieceB = state.board[secondSquare];
  if (
    !pieceA ||
    !pieceB ||
    pieceA.side !== state.sideToMove ||
    pieceB.side !== state.sideToMove
  ) {
    throw new Error('Swap Fate requires two friendly pieces');
  }

  const nextBoard = cloneBoard(state.board);
  nextBoard[firstSquare] = {
    ...pieceB,
    position: firstSquare,
    abilityState: { ...pieceB.abilityState },
  };
  nextBoard[secondSquare] = {
    ...pieceA,
    position: secondSquare,
    abilityState: { ...pieceA.abilityState },
  };

  if (isKingInCheck(nextBoard, state.sideToMove)) {
    throw new Error('Swap Fate cannot leave own King in check');
  }

  const nextBossRule = cloneBossRule(state.bossRule);
  if (nextBossRule?.sealedPieceId) {
    const sealedEntry = Object.entries(nextBoard).find(
      ([, p]) => p?.id === nextBossRule.sealedPieceId
    );
    nextBossRule.sealedSquare = sealedEntry ? (sealedEntry[0] as Square) : null;
  }

  const repKey = buildRepetitionKey(
    nextBoard,
    state.sideToMove,
    state.castlingEnabled
  );
  const evaluation = evaluateBoardStatus(
    nextBoard,
    state.sideToMove,
    state.repetitionCounts,
    repKey,
    state.halfMoveClock,
    state.castlingEnabled,
    nextBossRule
  );

  return {
    ...state,
    board: nextBoard,
    status: evaluation.status,
    winner: evaluation.winner,
    isInCheck: evaluation.isInCheck,
    bossRule: nextBossRule,
  };
}

/**
 * Skips Black's turn via Time Freeze only when Black is not currently in check,
 * returning control to White and recalculating board status.
 */
export function applyTimeFreeze(state: GameState): GameState {
  if (state.status !== 'playing' && state.status !== 'check') {
    throw new Error(
      `Cannot apply time freeze when game status is "${state.status}"`
    );
  }
  if (state.sideToMove !== 'black') {
    return state;
  }
  if (isKingInCheck(state.board, 'black')) {
    throw new Error('Cannot freeze time while Black King is in check');
  }

  const nextTurnNumber = state.turnNumber + 1;
  const nextBossRule = cloneBossRule(state.bossRule);
  const repKey = buildRepetitionKey(
    state.board,
    'white',
    state.castlingEnabled
  );
  const evaluation = evaluateBoardStatus(
    state.board,
    'white',
    state.repetitionCounts,
    repKey,
    state.halfMoveClock,
    state.castlingEnabled,
    nextBossRule
  );

  return {
    ...state,
    sideToMove: 'white',
    turnPhase: 'main_action',
    pendingBonusAction: null,
    turnNumber: nextTurnNumber,
    status: evaluation.status,
    winner: evaluation.winner,
    isInCheck: evaluation.isInCheck,
    bossRule: nextBossRule,
  };
}