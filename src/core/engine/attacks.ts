import { PAWN_DIRECTION } from '../constants';
import type { BoardMap, Side, Square } from '../types';
import { findKingSquare, getPieceAt } from './board';
import { coordToSquare, getOpponentSide, squareToCoord } from './coordinates';
import { isWoundedKnightPathClear } from './evolution';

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

const KING_OFFSETS: readonly [number, number][] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const DIAGONAL_DIRS: readonly [number, number][] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * Returns true if `targetSquare` is attacked by at least one piece belonging to `attackerSide`.
 * Accounts for Wounded Knight non-jumping path restriction (Errata E6).
 */
export function isSquareAttackedBy(
  board: BoardMap,
  targetSquare: Square,
  attackerSide: Side
): boolean {
  const { file, rank } = squareToCoord(targetSquare);

  // Pawn attacks come from one rank behind the target relative to attacker movement direction.
  const pawnOriginRank = rank - PAWN_DIRECTION[attackerSide];
  for (const dFile of [-1, 1]) {
    const originSq = coordToSquare({
      file: file + dFile,
      rank: pawnOriginRank,
    });
    if (!originSq) continue;
    const piece = getPieceAt(board, originSq);
    if (piece && piece.side === attackerSide && piece.type === 'pawn') {
      return true;
    }
  }

  // Knight attacks (Wounded Knight cannot jump over pieces on its orthogonal leg).
  for (const [df, dr] of KNIGHT_OFFSETS) {
    const sq = coordToSquare({ file: file + df, rank: rank + dr });
    if (!sq) continue;
    const piece = getPieceAt(board, sq);
    if (piece && piece.side === attackerSide && piece.type === 'knight') {
      if (
        piece.scar === 'wounded_knight' &&
        !isWoundedKnightPathClear(board, sq, targetSquare)
      ) {
        continue;
      }
      return true;
    }
  }

  // Adjacent King attacks.
  for (const [df, dr] of KING_OFFSETS) {
    const sq = coordToSquare({ file: file + df, rank: rank + dr });
    if (!sq) continue;
    const piece = getPieceAt(board, sq);
    if (piece && piece.side === attackerSide && piece.type === 'king') {
      return true;
    }
  }

  // Orthogonal rays (Rook / Queen).
  for (const [df, dr] of ORTHOGONAL_DIRS) {
    let step = 1;
    while (true) {
      const sq = coordToSquare({
        file: file + df * step,
        rank: rank + dr * step,
      });
      if (!sq) break;
      const piece = getPieceAt(board, sq);
      if (piece) {
        if (
          piece.side === attackerSide &&
          (piece.type === 'rook' || piece.type === 'queen')
        ) {
          return true;
        }
        break;
      }
      step += 1;
    }
  }

  // Diagonal rays (Bishop / Queen).
  for (const [df, dr] of DIAGONAL_DIRS) {
    let step = 1;
    while (true) {
      const sq = coordToSquare({
        file: file + df * step,
        rank: rank + dr * step,
      });
      if (!sq) break;
      const piece = getPieceAt(board, sq);
      if (piece) {
        if (
          piece.side === attackerSide &&
          (piece.type === 'bishop' || piece.type === 'queen')
        ) {
          return true;
        }
        break;
      }
      step += 1;
    }
  }

  return false;
}

/** Returns true if `side`'s King is currently under attack. */
export function isKingInCheck(board: BoardMap, side: Side): boolean {
  const kingSquare = findKingSquare(board, side);
  if (!kingSquare) {
    return false;
  }
  return isSquareAttackedBy(board, kingSquare, getOpponentSide(side));
}
