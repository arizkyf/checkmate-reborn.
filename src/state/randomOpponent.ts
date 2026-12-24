import { getAllLegalMoves } from '../core/engine';
import type { GameState, Move } from '../core/types';

export type RandomAction =
  | { type: 'move'; move: Move }
  | { type: 'skip' };

/**
 * Simple placeholder opponent action picker for Phase 4 playtesting before Phase 5 AI.
 * Picks a random legal move from the shared rules engine (or skips bonus_action if none/random).
 */
export function pickRandomLegalAction(
  state: GameState,
  rng: () => number = Math.random
): RandomAction | null {
  if (state.status !== 'playing' && state.status !== 'check') {
    return null;
  }

  const legalMoves = getAllLegalMoves(state);
  if (state.turnPhase === 'bonus_action' && legalMoves.length === 0) {
    return { type: 'skip' };
  }

  if (legalMoves.length === 0) {
    return null;
  }

  const idx = Math.min(
    legalMoves.length - 1,
    Math.floor(rng() * legalMoves.length)
  );
  return { type: 'move', move: legalMoves[idx] };
}
