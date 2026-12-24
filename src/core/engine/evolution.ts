import {
  PAWN_DIRECTION,
  SCAR_METADATA,
  VARIANT_BASE_PIECE,
} from '../constants';
import type {
  BoardMap,
  Move,
  MutationId,
  Piece,
  PieceType,
  ScarId,
  Square,
  VariantId,
} from '../types';
import { coordToSquare, offsetSquare, squareToCoord } from './coordinates';

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
- Validates that a piece's Variant, Mutation, and Scar combination is legal
- under Prototype v0.2 and Technical Errata v0.2.1 (E3 & E8).
 */
export function validatePieceEvolution(
  pieceType: PieceType,
  variant: VariantId,
  mutation: MutationId,
  scar: ScarId
): void {
  if (variant !== null && VARIANT_BASE_PIECE[variant] !== pieceType) {
    throw new Error(
      `Variant "${variant}" requires base piece "${VARIANT_BASE_PIECE[variant]}", got "${pieceType}"`
    );
  }

  if (
    scar !== null &&
    SCAR_METADATA[scar].basePiece !== undefined &&
    SCAR_METADATA[scar].basePiece !== pieceType
  ) {
    throw new Error(
      `Scar "${scar}" requires base piece "${SCAR_METADATA[scar].basePiece}", got "${pieceType}"`
    );
  }

  if (variant === 'phantom_knight' && mutation === 'bloodbound') {
    throw new Error(
      'Combination forbidden: Bloodbound mutation cannot be combined with Phantom Knight (Errata E3)'
    );
  }
}

/**
- Returns true if both squares along the 2-step orthogonal leg of a Knight L-move
- from `from` to `to` are unoccupied (Spec 6.2 & Errata E6).
 */
export function isWoundedKnightPathClear(
  board: BoardMap,
  from: Square,
  to: Square
): boolean {
  const fromCoord = squareToCoord(from);
  const toCoord = squareToCoord(to);
  const df = toCoord.file - fromCoord.file;
  const dr = toCoord.rank - fromCoord.rank;
  const absDf = Math.abs(df);
  const absDr = Math.abs(dr);

  if (!((absDf === 2 && absDr === 1) || (absDf === 1 && absDr === 2))) {
    return false;
  }

  let sq1: Square | null;
  let sq2: Square | null;

  if (absDf === 2) {
    const stepF = Math.sign(df);
    sq1 = coordToSquare({ file: fromCoord.file + stepF, rank: fromCoord.rank });
    sq2 = coordToSquare({
      file: fromCoord.file + stepF * 2,
      rank: fromCoord.rank,
    });
  } else {
    const stepR = Math.sign(dr);
    sq1 = coordToSquare({ file: fromCoord.file, rank: fromCoord.rank + stepR });
    sq2 = coordToSquare({
      file: fromCoord.file,
      rank: fromCoord.rank + stepR * 2,
    });
  }

  return Boolean(sq1 && sq2 && !board[sq1] && !board[sq2]);
}

/**
- Generates the extra 1-square orthogonal non-capture moves for Wounded Knight (Spec 6.2).
- King safety and no-check restrictions are enforced in legalMoves.ts.
 */
export function generateWoundedStepMoves(
  board: BoardMap,
  knight: Piece
): Move[] {
  if (knight.type !== 'knight' || knight.scar !== 'wounded_knight') {
    return [];
  }

  const moves: Move[] = [];
  for (const [df, dr] of ORTHOGONAL_DIRS) {
    const targetSq = offsetSquare(knight.position, df, dr);
    if (!targetSq) continue;

    if (!board[targetSq]) {
      moves.push({
        from: knight.position,
        to: targetSq,
        pieceId: knight.id,
        pieceType: knight.type,
        side: knight.side,
        specialAction: 'wounded_step',
      });
    }
  }

  return moves;
}

/**
- Generates the 1-square backward retreat toward the player's home rank
- for a Bloodbound piece after a successful capture (Spec 6.1, Errata E2).
 */
export function generateBloodboundRetreatMoves(
  board: BoardMap,
  piece: Piece
): Move[] {
  if (piece.mutation !== 'bloodbound') {
    return [];
  }

  const retreatSq = offsetSquare(
    piece.position,
    0,
    -PAWN_DIRECTION[piece.side]
  );
  if (!retreatSq || board[retreatSq]) {
    return [];
  }

  return [
    {
      from: piece.position,
      to: retreatSq,
      pieceId: piece.id,
      pieceType: piece.type,
      side: piece.side,
      specialAction: 'bloodbound_retreat',
    },
  ];
}