import { ALL_SQUARES } from '../constants';
import type { BoardMap, Side } from '../types';
import { getAllPieces } from './board';
import { squareToCoord } from './coordinates';

/**
 * Builds a deterministic repetition key per Technical Errata v0.2.1 (E10).
 * Includes:
 * - Side to move
 * - All piece positions, sides, and types
 * - Pawn hasMoved state (relevant for double-step eligibility; non-pawns omit hasMoved)
 * - Placeholder fields for variant, mutation, scar, abilityUsed, and remainingCharges
 */
function getCastlingRightsToken(board: BoardMap): string {
  const checkSide = (
    side: Side,
    kingSq: 'e1' | 'e8',
    kRookSq: 'h1' | 'h8',
    qRookSq: 'a1' | 'a8',
    kChar: string,
    qChar: string
  ): string => {
    const king = board[kingSq];
    if (!king || king.side !== side || king.type !== 'king' || king.hasMoved) {
      return '';
    }
    let token = '';
    const kRook = board[kRookSq];
    if (kRook && kRook.side === side && kRook.type === 'rook' && !kRook.hasMoved) {
      token += kChar;
    }
    const qRook = board[qRookSq];
    if (qRook && qRook.side === side && qRook.type === 'rook' && !qRook.hasMoved) {
      token += qChar;
    }
    return token;
  };

  const rights =
    checkSide('white', 'e1', 'h1', 'a1', 'K', 'Q') +
    checkSide('black', 'e8', 'h8', 'a8', 'k', 'q');
  return rights || '-';
}

export function buildRepetitionKey(
  board: BoardMap,
  sideToMove: Side,
  castlingEnabled = false
): string {
  const pieceTokens: string[] = [];

  for (const square of ALL_SQUARES) {
    const piece = board[square];
    if (!piece) {
      continue;
    }

    // Only Pawn hasMoved affects legal moves (double-step per E7/E10).
    const pawnMovedFlag = piece.type === 'pawn' ? (piece.hasMoved ? '1' : '0') : '-';
    const variant = piece.variant ?? '-';
    const mutation = piece.mutation ?? '-';
    const scar = piece.scar ?? '-';
    const abilityUsed = piece.abilityState.abilityUsed ? '1' : '0';
    const charges = String(piece.abilityState.remainingCharges);

    pieceTokens.push(
      `${square}:${piece.side[0]}:${piece.type}:${pawnMovedFlag}:${variant}:${mutation}:${scar}:${abilityUsed}:${charges}`
    );
  }

  const baseKey = `${sideToMove}|${pieceTokens.join('|')}`;
  return castlingEnabled
    ? `${baseKey}|c:${getCastlingRightsToken(board)}`
    : baseKey;
}

/**
 * Detects standard chess insufficient mating material:
 * - K vs K
 * - K+B vs K or K+N vs K
 * - K+B vs K+B when both bishops occupy the same square color
 */
export function hasInsufficientMaterial(board: BoardMap): boolean {
  const pieces = getAllPieces(board);
  const nonKings = pieces.filter((p) => p.type !== 'king');

  if (nonKings.length === 0) {
    return true;
  }

  if (
    nonKings.some(
      (p) => p.type === 'pawn' || p.type === 'rook' || p.type === 'queen'
    )
  ) {
    return false;
  }

  if (nonKings.length === 1) {
    // Single knight or single bishop cannot force checkmate.
    return nonKings[0].type === 'bishop' || nonKings[0].type === 'knight';
  }

  if (
    nonKings.length === 2 &&
    nonKings[0].type === 'bishop' &&
    nonKings[1].type === 'bishop' &&
    nonKings[0].side !== nonKings[1].side
  ) {
    const c0 = squareToCoord(nonKings[0].position);
    const c1 = squareToCoord(nonKings[1].position);
    const color0 = (c0.file + c0.rank) % 2;
    const color1 = (c1.file + c1.rank) % 2;
    return color0 === color1;
  }

  return false;
}
