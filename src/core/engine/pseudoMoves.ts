import {
  PAWN_DIRECTION,
  PAWN_PROMOTION_RANK,
  PAWN_START_RANK,
  PROMOTION_PIECES,
} from '../constants';
import type { BoardMap, Move, Piece, Side, Square } from '../types';
import { getAllPieces, getPieceAt } from './board';
import { coordToSquare, offsetSquare, squareToCoord } from './coordinates';
import {
  generateWoundedStepMoves,
  isWoundedKnightPathClear,
} from './evolution';
import { canCaptureTarget, generateSiegeBreakerMoves } from './variants';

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

function createMove(
  piece: Piece,
  to: Square,
  capturedPiece?: Piece | null,
  promotion?: Move['promotion']
): Move {
  const move: Move = {
    from: piece.position,
    to,
    pieceId: piece.id,
    pieceType: piece.type,
    side: piece.side,
  };
  if (capturedPiece) {
    move.capturedPieceId = capturedPiece.id;
    move.capturedPieceType = capturedPiece.type;
  }
  if (promotion) {
    move.promotion = promotion;
  }
  return move;
}

function generateSlidingMoves(
  board: BoardMap,
  piece: Piece,
  directions: readonly [number, number][]
): Move[] {
  const moves: Move[] = [];
  const { file, rank } = squareToCoord(piece.position);

  for (const [df, dr] of directions) {
    let step = 1;
    while (true) {
      const targetSq = coordToSquare({
        file: file + df * step,
        rank: rank + dr * step,
      });
      if (!targetSq) break;

      const occupant = getPieceAt(board, targetSq);
      if (!occupant) {
        moves.push(createMove(piece, targetSq));
      } else {
        if (canCaptureTarget(board, piece, occupant)) {
          moves.push(createMove(piece, targetSq, occupant));
        }
        break;
      }
      step += 1;
    }
  }

  return moves;
}

function generateOffsetMoves(
  board: BoardMap,
  piece: Piece,
  offsets: readonly [number, number][]
): Move[] {
  const moves: Move[] = [];
  for (const [df, dr] of offsets) {
    const targetSq = offsetSquare(piece.position, df, dr);
    if (!targetSq) continue;

    const occupant = getPieceAt(board, targetSq);
    if (!occupant) {
      moves.push(createMove(piece, targetSq));
    } else if (canCaptureTarget(board, piece, occupant)) {
      moves.push(createMove(piece, targetSq, occupant));
    }
  }
  return moves;
}

function generateKnightMoves(board: BoardMap, piece: Piece): Move[] {
  const isWounded = piece.scar === 'wounded_knight';
  const moves: Move[] = [];

  for (const [df, dr] of KNIGHT_OFFSETS) {
    const targetSq = offsetSquare(piece.position, df, dr);
    if (!targetSq) continue;

    // Wounded Knight cannot jump over pieces on its 2-square orthogonal leg (Errata E6).
    if (isWounded && !isWoundedKnightPathClear(board, piece.position, targetSq)) {
      continue;
    }

    const occupant = getPieceAt(board, targetSq);
    if (!occupant) {
      moves.push(createMove(piece, targetSq));
    } else if (canCaptureTarget(board, piece, occupant)) {
      moves.push(createMove(piece, targetSq, occupant));
    }
  }

  if (isWounded) {
    moves.push(...generateWoundedStepMoves(board, piece));
  }

  return moves;
}

function pushPawnTarget(
  moves: Move[],
  piece: Piece,
  targetSq: Square,
  capturedPiece?: Piece | null
): void {
  const targetRank = Number(targetSq[1]);
  if (targetRank === PAWN_PROMOTION_RANK[piece.side]) {
    for (const promoType of PROMOTION_PIECES) {
      moves.push(createMove(piece, targetSq, capturedPiece, promoType));
    }
  } else {
    moves.push(createMove(piece, targetSq, capturedPiece));
  }
}

function generatePawnMoves(board: BoardMap, piece: Piece): Move[] {
  const moves: Move[] = [];
  const dir = PAWN_DIRECTION[piece.side];
  const currentRank = Number(piece.position[1]);

  // Forward 1 square.
  const oneStepSq = offsetSquare(piece.position, 0, dir);
  if (oneStepSq && !getPieceAt(board, oneStepSq)) {
    pushPawnTarget(moves, piece, oneStepSq);

    // Forward 2 squares: only if Pawn has never moved and is on its starting rank (Errata E7).
    if (!piece.hasMoved && currentRank === PAWN_START_RANK[piece.side]) {
      const twoStepSq = offsetSquare(piece.position, 0, dir * 2);
      if (twoStepSq && !getPieceAt(board, twoStepSq)) {
        moves.push(createMove(piece, twoStepSq));
      }
    }
  }

  // Diagonal captures (En passant is disabled; Guardian Pawn may block capture).
  for (const dFile of [-1, 1]) {
    const diagSq = offsetSquare(piece.position, dFile, dir);
    if (!diagSq) continue;
    const occupant = getPieceAt(board, diagSq);
    if (occupant && canCaptureTarget(board, piece, occupant)) {
      pushPawnTarget(moves, piece, diagSq, occupant);
    }
  }

  return moves;
}

/**
 * Generates pseudo-legal main-action moves for a single piece without checking King safety.
 * Castling and En Passant are disabled; Phase 2 Variants and Phase 3 Scars apply here.
 */
export function generatePseudoLegalMovesForPiece(
  board: BoardMap,
  piece: Piece
): Move[] {
  switch (piece.type) {
    case 'pawn':
      return generatePawnMoves(board, piece);
    case 'knight':
      return generateKnightMoves(board, piece);
    case 'bishop':
      return generateSlidingMoves(board, piece, DIAGONAL_DIRS);
    case 'rook': {
      const standardMoves = generateSlidingMoves(board, piece, ORTHOGONAL_DIRS);
      const siegeMoves = generateSiegeBreakerMoves(board, piece);
      return [...standardMoves, ...siegeMoves];
    }
    case 'queen':
      return generateSlidingMoves(board, piece, [
        ...ORTHOGONAL_DIRS,
        ...DIAGONAL_DIRS,
      ]);
    case 'king':
      return generateOffsetMoves(board, piece, KING_OFFSETS);
  }
}

/** Generates all pseudo-legal main-action moves for `side` without checking King safety. */
export function generateAllPseudoLegalMoves(
  board: BoardMap,
  side: Side
): Move[] {
  const pieces = getAllPieces(board, side);
  return pieces.flatMap((piece) =>
    generatePseudoLegalMovesForPiece(board, piece)
  );
}
