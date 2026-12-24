import {
  applyMove,
  getAllLegalMoves,
  skipBonusAction,
  squareToCoord,
} from '../core/engine';
import type { SeededRng } from '../core/rng';
import type { GameState, Move, Side } from '../core/types';
import { evaluateGameState, MATE_SCORE, PIECE_VALUES } from './evaluator';

export type AIAction =
  | { type: 'move'; move: Move }
  | { type: 'skip' };

export interface AISearchOptions {
  maxDepth?: number;
  maxTimeMs?: number;
  /** Probability (0..1) of picking a sub-optimal move from the top candidates. */
  subOptimalChance?: number;
  /** How many top-ranked moves to consider when sub-optimal triggers (default 3). */
  topK?: number;
  /** Optional seeded RNG for reproducible sub-optimal choices. */
  rng?: SeededRng;
}

export interface AISearchResult {
  action: AIAction;
  score: number;
  depthReached: number;
  nodesEvaluated: number;
  elapsedMs: number;
}

interface SearchContext {
  aiSide: Side;
  deadlineMs: number;
  nodesEvaluated: number;
  aborted: boolean;
}

interface ScoredAction {
  action: AIAction;
  score: number;
}

function getMoveOrderScore(move: Move): number {
  let score = 0;

  if (move.capturedPieceType) {
    // MVV-LVA: prefer capturing high-value pieces with lower-value attackers.
    score +=
      10_000 +
      PIECE_VALUES[move.capturedPieceType] * 10 -
      PIECE_VALUES[move.pieceType];
  }

  if (move.specialAction === 'siege_breaker') {
    score += 500;
  } else if (
    move.specialAction === 'castling_kingside' ||
    move.specialAction === 'castling_queenside'
  ) {
    score += 120;
  }

  if (move.promotion) {
    score += 8_000 + PIECE_VALUES[move.promotion];
  }

  const toCoord = squareToCoord(move.to);
  const centerDist = Math.abs(toCoord.file - 3.5) + Math.abs(toCoord.rank - 3.5);
  score += Math.round((7 - centerDist) * 4);

  return score;
}

function getOrderedActions(state: GameState): Array<{
  action: AIAction;
  nextState: GameState;
  orderScore: number;
}> {
  const legalMoves = getAllLegalMoves(state);
  const entries = legalMoves.map((move) => {
    const nextState = applyMove(state, move);
    let orderScore = getMoveOrderScore(move);
    if (nextState.status === 'checkmate') {
      orderScore += 1_000_000;
    } else if (nextState.isInCheck) {
      orderScore += 2_000;
    }
    return {
      action: { type: 'move', move } as AIAction,
      nextState,
      orderScore,
    };
  });

  if (state.turnPhase === 'bonus_action') {
    const skippedState = skipBonusAction(state);
    entries.push({
      action: { type: 'skip' },
      nextState: skippedState,
      orderScore: skippedState.isInCheck ? 1_500 : 10,
    });
  }

  entries.sort((a, b) => b.orderScore - a.orderScore);
  return entries;
}

function isTerminal(state: GameState): boolean {
  return state.status !== 'playing' && state.status !== 'check';
}

function alphaBeta(
  state: GameState,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  ctx: SearchContext
): number {
  ctx.nodesEvaluated += 1;

  if (ctx.nodesEvaluated % 32 === 0 && Date.now() >= ctx.deadlineMs) {
    ctx.aborted = true;
    return 0;
  }

  if (isTerminal(state) || depth <= 0) {
    return evaluateGameState(state, ctx.aiSide, ply);
  }

  const ordered = getOrderedActions(state);
  if (ordered.length === 0) {
    return evaluateGameState(state, ctx.aiSide, ply);
  }

  const maximizing = state.sideToMove === ctx.aiSide;

  if (maximizing) {
    let best = -Infinity;
    for (const entry of ordered) {
      // Bonus action completes the current turn without advancing opponent ply depth.
      const nextDepth =
        entry.nextState.sideToMove === state.sideToMove ? depth : depth - 1;
      const val = alphaBeta(
        entry.nextState,
        nextDepth,
        ply + 1,
        alpha,
        beta,
        ctx
      );
      if (ctx.aborted) return 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  let best = Infinity;
  for (const entry of ordered) {
    const nextDepth =
      entry.nextState.sideToMove === state.sideToMove ? depth : depth - 1;
    const val = alphaBeta(
      entry.nextState,
      nextDepth,
      ply + 1,
      alpha,
      beta,
      ctx
    );
    if (ctx.aborted) return 0;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * Selects the best legal action (Move or Skip Bonus) for `state.sideToMove`
 * using the shared rules engine with iterative-deepening Alpha-Beta search.
 * Supports optional sub-optimal move selection for roguelite node difficulty scaling.
 */
export function chooseBestAIAction(
  state: GameState,
  options: AISearchOptions = {}
): AISearchResult | null {
  if (isTerminal(state)) {
    return null;
  }

  const startMs = Date.now();
  const maxDepth = options.maxDepth ?? 3;
  const maxTimeMs = options.maxTimeMs ?? 2400;
  const deadlineMs = startMs + maxTimeMs;

  const rootActions = getOrderedActions(state);
  if (rootActions.length === 0) {
    return null;
  }

  let bestAction = rootActions[0].action;
  let bestScore = -Infinity;
  let lastCompletedScored: ScoredAction[] = [];
  let depthReached = 0;
  let totalNodes = 0;

  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const ctx: SearchContext = {
      aiSide: state.sideToMove,
      deadlineMs: depth === 1 ? startMs + 10_000 : deadlineMs,
      nodesEvaluated: 0,
      aborted: false,
    };

    let currentBestAction = rootActions[0].action;
    let currentBestScore = -Infinity;
    const currentScored: ScoredAction[] = [];
    let alpha = -Infinity;
    const beta = Infinity;

    // Order previously found best action first at root for stronger pruning.
    const sortedRoot = [...rootActions].sort((a, b) => {
      const aIsPrev = a.action === bestAction ? 1 : 0;
      const bIsPrev = b.action === bestAction ? 1 : 0;
      return bIsPrev - aIsPrev;
    });

    for (const entry of sortedRoot) {
      const nextDepth =
        entry.nextState.sideToMove === state.sideToMove ? depth : depth - 1;
      const val = alphaBeta(
        entry.nextState,
        nextDepth,
        1,
        alpha,
        beta,
        ctx
      );
      if (ctx.aborted) {
        break;
      }
      currentScored.push({ action: entry.action, score: val });
      if (val > currentBestScore) {
        currentBestScore = val;
        currentBestAction = entry.action;
      }
      if (currentBestScore > alpha) {
        alpha = currentBestScore;
      }
    }

    totalNodes += ctx.nodesEvaluated;

    if (ctx.aborted) {
      break;
    }

    currentScored.sort((a, b) => b.score - a.score);
    lastCompletedScored = currentScored;
    bestAction = currentBestAction;
    bestScore = currentBestScore;
    depthReached = depth;

    // Stop early if forced checkmate has already been found.
    if (bestScore >= MATE_SCORE - 50) {
      break;
    }

    if (Date.now() >= deadlineMs) {
      break;
    }
  }

  // Optional sub-optimal move selection for roguelite difficulty curve.
  const subOptimalChance = options.subOptimalChance ?? 0;
  const topK = Math.max(2, options.topK ?? 3);
  const canPickSubOptimal =
    subOptimalChance > 0 &&
    bestScore < MATE_SCORE - 50 &&
    lastCompletedScored.length > 1;

  if (canPickSubOptimal) {
    const roll = options.rng ? options.rng.next() : Math.random();
    if (roll < subOptimalChance) {
      const alternatives = lastCompletedScored.slice(1, topK);
      const chosen = options.rng
        ? options.rng.pick(alternatives)
        : alternatives[Math.floor(Math.random() * alternatives.length)];
      bestAction = chosen.action;
      bestScore = chosen.score;
    }
  }

  return {
    action: bestAction,
    score: bestScore,
    depthReached,
    nodesEvaluated: totalNodes,
    elapsedMs: Date.now() - startMs,
  };
}