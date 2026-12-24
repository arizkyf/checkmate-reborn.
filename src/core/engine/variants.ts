import { PAWN_DIRECTION } from '../constants';
import type { BoardMap, Move, Piece, Square } from '../types';
import { getPieceAt } from './board';
import { coordToSquare, offsetSquare, squareToCoord } from './coordinates';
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

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Returns true if the piece at `targetSquare` is protected by an allied Guardian Pawn
 * standing directly in front of it (so the target sits directly behind the Guardian Pawn
 * toward the player's home rank). Kings are never protected (Spec 5.2).
 */
export function isProtectedByGuardianPawn(
  board: BoardMap,
  targetSquare: Square
): boolean {
  const targetPiece = getPieceAt(board, targetSquare);
  if (!targetPiece || targetPiece.type === 'king') {
    return false;
  }

  const guardianSquare = offsetSquare(
    targetSquare,
    0,
    PAWN_DIRECTION[targetPiece.side]
  );
  if (!guardianSquare) {
    return false;
  }

  const frontPiece = getPieceAt(board, guardianSquare);
  return (
    frontPiece !== null &&
    frontPiece.side === targetPiece.side &&
    frontPiece.type === 'pawn' &&
    frontPiece.variant === 'guardian_pawn'
  );
}

/**
 * Determines whether `attacker` may legally capture `targetPiece`, accounting for
 * King invulnerability (Spec 4.2) and Guardian Pawn protection against Knight/Pawn (Spec 5.2).
 */
export function canCaptureTarget(
  board: BoardMap,
  attacker: Piece,
  targetPiece: Piece
): boolean {
  if (targetPiece.side === attacker.side || targetPiece.type === 'king') {
    return false;
  }

  if (attacker.type === 'knight' || attacker.type === 'pawn') {
    if (isProtectedByGuardianPawn(board, targetPiece.position)) {
      return false;
    }
  }

  return true;
}

/**
 * Generates Siege Breaker captures for a Siege Rook (`abilityUsed === false`).
 * Scans orthogonal rays for an enemy piece to jump over, followed by empty squares,
 * and captures the first enemy non-King piece beyond it (Spec 5.3).
 */
export function generateSiegeBreakerMoves(
  board: BoardMap,
  rook: Piece
): Move[] {
  if (
    rook.type !== 'rook' ||
    rook.variant !== 'siege_rook' ||
    rook.abilityState.abilityUsed
  ) {
    return [];
  }

  const moves: Move[] = [];
  const { file, rank } = squareToCoord(rook.position);

  for (const [df, dr] of ORTHOGONAL_DIRS) {
    let step = 1;
    let skippedEnemy = false;

    while (true) {
      const targetSq = coordToSquare({
        file: file + df * step,
        rank: rank + dr * step,
      });
      if (!targetSq) break;

      const occupant = getPieceAt(board, targetSq);
      if (!skippedEnemy) {
        if (occupant) {
          if (occupant.side === rook.side) {
            break;
          }
          skippedEnemy = true;
        }
      } else if (occupant) {
        if (canCaptureTarget(board, rook, occupant)) {
          moves.push({
            from: rook.position,
            to: targetSq,
            pieceId: rook.id,
            pieceType: rook.type,
            side: rook.side,
            capturedPieceId: occupant.id,
            capturedPieceType: occupant.type,
            specialAction: 'siege_breaker',
          });
        }
        break;
      }

      step += 1;
    }
  }

  return moves;
}

/**
 * Generates pseudo-legal Phantom Step moves (non-capture Knight L-moves to empty squares).
 * Respects Wounded Knight path restrictions if the Knight also carries that scar (Errata E6 & E8).
 */
export function generatePhantomStepMoves(
  board: BoardMap,
  knight: Piece
): Move[] {
  if (
    knight.type !== 'knight' ||
    knight.variant !== 'phantom_knight' ||
    knight.abilityState.abilityUsed
  ) {
    return [];
  }

  const moves: Move[] = [];
  for (const [df, dr] of KNIGHT_OFFSETS) {
    const targetSq = offsetSquare(knight.position, df, dr);
    if (!targetSq || getPieceAt(board, targetSq)) continue;

    if (
      knight.scar === 'wounded_knight' &&
      !isWoundedKnightPathClear(board, knight.position, targetSq)
    ) {
      continue;
    }

    moves.push({
      from: knight.position,
      to: targetSq,
      pieceId: knight.id,
      pieceType: knight.type,
      side: knight.side,
      specialAction: 'phantom_step',
    });
  }

  return moves;
}
