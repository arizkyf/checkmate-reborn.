import {
  FIFTY_MOVE_HALF_MOVE_LIMIT,
  STARTING_FORMATION,
  THREEFOLD_REPETITION_COUNT,
} from '../constants';
import type {
  BoardMap,
  BonusActionKind,
  GameState,
  GameStatus,
  Move,
  MoveRecord,
  Piece,
  Side,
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
  castlingEnabled = false
): StatusEvaluation {
  const inCheck = isKingInCheck(board, sideToMove);
  const legalMoves = getLegalMovesForBoardSide(
    board,
    sideToMove,
    castlingEnabled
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
  options?: { castlingEnabled?: boolean }
): GameState {
  const castlingEnabled = options?.castlingEnabled ?? false;
  const board = buildBoardFromSpecs(specs);
  const initialKey = buildRepetitionKey(board, sideToMove, castlingEnabled);
  const repetitionCounts: Record<string, number> = { [initialKey]: 1 };
  const evaluation = evaluateBoardStatus(
    board,
    sideToMove,
    repetitionCounts,
    initialKey,
    halfMoveClock,
    castlingEnabled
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

  const nextRepetitionKey = buildRepetitionKey(
    nextBoard,
    nextSide,
    prevState.castlingEnabled
  );
  const nextRepetitionCounts: Record<string, number> = {
    ...prevState.repetitionCounts,
    [nextRepetitionKey]: (prevState.repetitionCounts[nextRepetitionKey] ?? 0) + 1,
  };

  const evaluation = evaluateBoardStatus(
    nextBoard,
    nextSide,
    nextRepetitionCounts,
    nextRepetitionKey,
    nextHalfMoveClock,
    prevState.castlingEnabled
  );

  const nextHistory: MoveRecord[] = recordedMove
    ? [
        ...prevState.moveHistory,
        {
          move: recordedMove,
          repetitionKey: nextRepetitionKey,
          isCheck: evaluation.isInCheck,
          turnNumber: prevState.turnNumber,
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
- Validates and applies a Move, returning a new immutable GameState.
- Supports multi-action turns (Phantom Step and Bloodbound Retreat) per Errata E2, E4 & E9.
- Supports Martyr Scar mutual destruction when a piece with `martyr_scar` is captured by a non-King.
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
      getLegalMovesForBoardSide(nextBoard, opponent, state.castlingEnabled)
        .length === 0;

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
            },
          ],
          repetitionCounts: state.repetitionCounts,
          status: 'playing',
          winner: null,
          isInCheck: false,
        };
      }
    }
  }

  return finalizeTurn(state, nextBoard, nextHalfMoveClock, matchedMove);
}

/**
- Skips the optional bonus action during `turnPhase === 'bonus_action'`.
- - For Phantom Step: marks `abilityUsed = true` (Errata E4).
- - For Bloodbound Retreat: forfeits this capture's retreat immediately without
-   altering `abilityState.abilityUsed` (Errata E2).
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