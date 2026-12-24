import {
  getAllPieces,
  isProtectedByGuardianPawn,
  squareToCoord,
} from '../core/engine';
import type { GameState, Piece, PieceType, Side } from '../core/types';

export const MATE_SCORE = 100_000;

export const PIECE_VALUES: Record<PieceType, number> = {
  pawn: 100,
  knight: 320,
  bishop: 330,
  rook: 500,
  queen: 900,
  king: 0,
};

function getPositionalBonus(piece: Piece): number {
  const { file, rank } = squareToCoord(piece.position);
  const centerDist = Math.abs(file - 3.5) + Math.abs(rank - 3.5);
  const advanceRank = piece.side === 'white' ? rank : 7 - rank;

  switch (piece.type) {
    case 'pawn':
      // Reward advancing pawns and central control (d/e files).
      return advanceRank * 10 + (file >= 2 && file <= 5 ? 8 : 0);
    case 'knight':
    case 'bishop':
      return Math.round((7 - centerDist) * 6);
    case 'queen':
      return Math.round((7 - centerDist) * 2);
    case 'rook':
      return advanceRank >= 5 ? 10 : 0;
    case 'king':
      return 0;
  }
}

function getEvolutionBonus(state: GameState, piece: Piece): number {
  let bonus = 0;

  if (piece.variant === 'phantom_knight' && !piece.abilityState.abilityUsed) {
    bonus += 35;
  } else if (piece.variant === 'siege_rook' && !piece.abilityState.abilityUsed) {
    bonus += 45;
  } else if (piece.variant === 'guardian_pawn') {
    bonus += 20;
    // Extra value if actively protecting an allied non-King piece behind it.
    const behindRank =
      squareToCoord(piece.position).rank + (piece.side === 'white' ? -1 : 1);
    if (behindRank >= 0 && behindRank <= 7) {
      const fileChar = piece.position[0];
      const behindSq = `${fileChar}${behindRank + 1}` as Piece['position'];
      if (isProtectedByGuardianPawn(state.board, behindSq)) {
        bonus += 25;
      }
    }
  }

  if (piece.mutation === 'bloodbound') {
    bonus += 25;
  }

  if (piece.scar === 'wounded_knight') {
    bonus -= 45;
  }

  return bonus;
}

function scoreMaterialOnly(state: GameState, perspective: Side): number {
  let total = 0;
  for (const piece of getAllPieces(state.board)) {
    const val = PIECE_VALUES[piece.type];
    total += piece.side === perspective ? val : -val;
  }
  return total;
}

/**
 * Evaluates a `GameState` from `perspective`'s point of view.
 * Uses `ply` so faster checkmates score higher than slower ones.
 */
export function evaluateGameState(
  state: GameState,
  perspective: Side,
  ply = 0
): number {
  if (state.status === 'checkmate') {
    return state.winner === perspective ? MATE_SCORE - ply : -MATE_SCORE + ply;
  }

  if (
    state.status === 'stalemate' ||
    state.status === 'draw_repetition' ||
    state.status === 'draw_insufficient_material' ||
    state.status === 'draw_fifty_move'
  ) {
    const matDiff = scoreMaterialOnly(state, perspective);
    // Avoid draws when winning; welcome draws when losing.
    if (matDiff > 150) return -40;
    if (matDiff < -150) return 40;
    return 0;
  }

  let score = 0;
  for (const piece of getAllPieces(state.board)) {
    const value =
      PIECE_VALUES[piece.type] +
      getPositionalBonus(piece) +
      getEvolutionBonus(state, piece);

    score += piece.side === perspective ? value : -value;
  }

  if (state.isInCheck) {
    score += state.sideToMove === perspective ? -25 : 25;
  }

  return score;
}
