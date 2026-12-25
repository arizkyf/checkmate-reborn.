import type { BoardMap, GameState, Move, Piece, Side, Square } from '../types';
import { isKingInCheck, isSquareAttackedBy } from './attacks';
import { cloneBoard, getAllPieces, getPieceAt } from './board';
import { getOpponentSide } from './coordinates';
import { generateBloodboundRetreatMoves } from './evolution';
import { isPieceSealedByBoss } from './hazard';
import { generatePseudoLegalMovesForPiece } from './pseudoMoves';
import { generatePhantomStepMoves } from './variants';

function isGameActive(state: GameState): boolean {
  return state.status === 'playing' || state.status === 'check';
}

/**
 * Applies a move onto a cloned board without mutating the input board.
 * Updates position, hasMoved, promotion type, castling Rook movement, and ability consumption.
 */
export function applyMoveToBoard(board: BoardMap, move: Move): BoardMap {
  const nextBoard = cloneBoard(board);
  const movingPiece = nextBoard[move.from];

  if (!movingPiece) {
    throw new Error(`No piece at source square ${move.from}`);
  }

  delete nextBoard[move.from];

  const abilityUsed =
    movingPiece.abilityState.abilityUsed ||
    move.specialAction === 'siege_breaker' ||
    move.specialAction === 'phantom_step';

  const updatedPiece: Piece = {
    ...movingPiece,
    position: move.to,
    hasMoved: true,
    type: move.promotion ?? movingPiece.type,
    abilityState: {
      ...movingPiece.abilityState,
      abilityUsed,
    },
  };

  nextBoard[move.to] = updatedPiece;

  if (
    move.specialAction === 'castling_kingside' ||
    move.specialAction === 'castling_queenside'
  ) {
    const rank = move.side === 'white' ? '1' : '8';
    const rookFrom = (
      move.specialAction === 'castling_kingside' ? `h${rank}` : `a${rank}`
    ) as Square;
    const rookTo = (
      move.specialAction === 'castling_kingside' ? `f${rank}` : `d${rank}`
    ) as Square;
    const rook = nextBoard[rookFrom];
    if (!rook) {
      throw new Error(`Castling rook missing at ${rookFrom}`);
    }
    delete nextBoard[rookFrom];
    nextBoard[rookTo] = {
      ...rook,
      position: rookTo,
      hasMoved: true,
      abilityState: { ...rook.abilityState },
    };
  }

  return nextBoard;
}

/**
 * Generates legal kingside (O-O) and queenside (O-O-O) castling moves for `king`
 * when castling is enabled (Full 16v16 mode).
 */
export function generateLegalCastlingMoves(
  board: BoardMap,
  king: Piece
): Move[] {
  const rank = king.side === 'white' ? '1' : '8';
  const expectedKingSq = `e${rank}` as Square;

  if (
    king.type !== 'king' ||
    king.hasMoved ||
    king.position !== expectedKingSq ||
    isKingInCheck(board, king.side)
  ) {
    return [];
  }

  const moves: Move[] = [];
  const opponent = getOpponentSide(king.side);

  // Kingside castling (O-O): e1->g1 / e8->g8
  const kRookSq = `h${rank}` as Square;
  const kRook = getPieceAt(board, kRookSq);
  const fSq = `f${rank}` as Square;
  const gSq = `g${rank}` as Square;
  if (
    kRook &&
    kRook.side === king.side &&
    kRook.type === 'rook' &&
    !kRook.hasMoved &&
    !getPieceAt(board, fSq) &&
    !getPieceAt(board, gSq) &&
    !isSquareAttackedBy(board, fSq, opponent) &&
    !isSquareAttackedBy(board, gSq, opponent)
  ) {
    moves.push({
      from: king.position,
      to: gSq,
      pieceId: king.id,
      pieceType: 'king',
      side: king.side,
      specialAction: 'castling_kingside',
    });
  }

  // Queenside castling (O-O-O): e1->c1 / e8->c8
  const qRookSq = `a${rank}` as Square;
  const qRook = getPieceAt(board, qRookSq);
  const bSq = `b${rank}` as Square;
  const cSq = `c${rank}` as Square;
  const dSq = `d${rank}` as Square;
  if (
    qRook &&
    qRook.side === king.side &&
    qRook.type === 'rook' &&
    !qRook.hasMoved &&
    !getPieceAt(board, bSq) &&
    !getPieceAt(board, cSq) &&
    !getPieceAt(board, dSq) &&
    !isSquareAttackedBy(board, dSq, opponent) &&
    !isSquareAttackedBy(board, cSq, opponent)
  ) {
    moves.push({
      from: king.position,
      to: cSq,
      pieceId: king.id,
      pieceType: 'king',
      side: king.side,
      specialAction: 'castling_queenside',
    });
  }

  return moves;
}

function filterNonCheckingBonusMoves(
  board: BoardMap,
  side: Side,
  moves: Move[]
): Move[] {
  const opponent = getOpponentSide(side);
  return moves.filter((move) => {
    const nextBoard = applyMoveToBoard(board, move);
    return (
      !isKingInCheck(nextBoard, side) && !isKingInCheck(nextBoard, opponent)
    );
  });
}

/**
 * Returns legal Phantom Step moves for a Phantom Knight at `square` on `board`.
 * Enforces both own King safety and no check/discovered check to opponent (Errata E4).
 */
export function getLegalPhantomStepMovesForBoard(
  board: BoardMap,
  square: Square,
  side: Side
): Move[] {
  const piece = getPieceAt(board, square);
  if (!piece || piece.side !== side) {
    return [];
  }
  return filterNonCheckingBonusMoves(
    board,
    side,
    generatePhantomStepMoves(board, piece)
  );
}

/**
 * Returns legal Bloodbound retreat moves for a piece at `square` on `board`.
 * Enforces empty target, own King safety, and no check/discovered check to opponent (Spec 6.1, Errata E9).
 */
export function getLegalBloodboundRetreatMovesForBoard(
  board: BoardMap,
  square: Square,
  side: Side
): Move[] {
  const piece = getPieceAt(board, square);
  if (!piece || piece.side !== side) {
    return [];
  }
  return filterNonCheckingBonusMoves(
    board,
    side,
    generateBloodboundRetreatMoves(board, piece)
  );
}

function filterLegalMainActionMoves(
  board: BoardMap,
  side: Side,
  pseudoMoves: Move[]
): Move[] {
  const opponent = getOpponentSide(side);

  return pseudoMoves.filter((move) => {
    const nextBoard = applyMoveToBoard(board, move);
    if (isKingInCheck(nextBoard, side)) {
      return false;
    }
    // Wounded Knight's 1-square orthogonal step cannot produce check (Spec 6.2).
    if (
      move.specialAction === 'wounded_step' &&
      isKingInCheck(nextBoard, opponent)
    ) {
      return false;
    }
    return true;
  });
}

/**
 * Returns all legal moves for a piece at `square` given the current `GameState`.
 * Handles both `main_action` and `bonus_action` turn phases (Errata E2, E4 & E9).
 */
export function getLegalMovesForSquare(
  state: GameState,
  square: Square
): Move[] {
  if (!isGameActive(state)) {
    return [];
  }

  if (state.turnPhase === 'bonus_action') {
    if (
      !state.pendingBonusAction ||
      state.pendingBonusAction.square !== square
    ) {
      return [];
    }

    return state.pendingBonusAction.kind === 'phantom_step'
      ? getLegalPhantomStepMovesForBoard(state.board, square, state.sideToMove)
      : getLegalBloodboundRetreatMovesForBoard(
          state.board,
          square,
          state.sideToMove
        );
  }

  const piece = getPieceAt(state.board, square);
  if (!piece || piece.side !== state.sideToMove) {
    return [];
  }

  if (piece.side === 'white' && isPieceSealedByBoss(state, piece.id)) {
    return [];
  }

  const pseudoMoves = generatePseudoLegalMovesForPiece(state.board, piece);
  const legal = filterLegalMainActionMoves(
    state.board,
    state.sideToMove,
    pseudoMoves
  );

  if (state.castlingEnabled && piece.type === 'king') {
    legal.push(...generateLegalCastlingMoves(state.board, piece));
  }

  return legal;
}

/**
 * Computes all legal main-action moves on a raw BoardMap for `side` (used for status evaluation).
 */
export function getLegalMovesForBoardSide(
  board: BoardMap,
  side: Side,
  castlingEnabled = false,
  bossRule: GameState['bossRule'] = null
): Move[] {
  const pieces = getAllPieces(board, side);
  const legalMoves: Move[] = [];

  for (const piece of pieces) {
    if (side === 'white' && isPieceSealedByBoss({ bossRule }, piece.id)) {
      continue;
    }
    const pseudoMoves = generatePseudoLegalMovesForPiece(board, piece);
    legalMoves.push(...filterLegalMainActionMoves(board, side, pseudoMoves));
    if (castlingEnabled && piece.type === 'king') {
      legalMoves.push(...generateLegalCastlingMoves(board, piece));
    }
  }

  return legalMoves;
}

/** Returns all legal moves for `state.sideToMove` in the active turn phase. */
export function getAllLegalMoves(
  state: GameState,
  side: Side = state.sideToMove
): Move[] {
  if (!isGameActive(state) || side !== state.sideToMove) {
    return [];
  }

  if (state.turnPhase === 'bonus_action') {
    return state.pendingBonusAction
      ? getLegalMovesForSquare(state, state.pendingBonusAction.square)
      : [];
  }

  return getLegalMovesForBoardSide(
    state.board,
    side,
    state.castlingEnabled,
    state.bossRule ?? null
  );
}