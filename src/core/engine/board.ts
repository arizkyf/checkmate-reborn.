import { ALL_SQUARES, DEFAULT_ABILITY_STATE } from '../constants';
import type {
  AbilityState,
  BoardMap,
  GameState,
  MutationId,
  Piece,
  ScarId,
  Side,
  Square,
  StartingPieceSpec,
  VariantId,
} from '../types';
import { validatePieceEvolution } from './evolution';

export interface CustomPieceSpec extends StartingPieceSpec {
  hasMoved?: boolean;
  variant?: VariantId;
  mutation?: MutationId;
  scar?: ScarId;
  abilityState?: AbilityState;
}

/** Creates a fresh Piece instance from a starting or custom spec, validating evolution rules. */
export function createPieceFromSpec(spec: CustomPieceSpec): Piece {
  const variant = spec.variant ?? null;
  const mutation = spec.mutation ?? null;
  const scar = spec.scar ?? null;

  validatePieceEvolution(spec.type, variant, mutation, scar);

  return {
    id: spec.id,
    type: spec.type,
    side: spec.side,
    position: spec.position,
    hasMoved: spec.hasMoved ?? false,
    variant,
    mutation,
    scar,
    abilityState: spec.abilityState
      ? { ...spec.abilityState }
      : { ...DEFAULT_ABILITY_STATE },
  };
}

/** Returns the piece occupying a given square, or null if empty. */
export function getPieceAt(board: BoardMap, square: Square): Piece | null {
  return board[square] ?? null;
}

/** Returns all pieces currently on the board, optionally filtered by side. */
export function getAllPieces(board: BoardMap, side?: Side): Piece[] {
  const pieces: Piece[] = [];
  for (const square of ALL_SQUARES) {
    const piece = board[square];
    if (piece && (!side || piece.side === side)) {
      pieces.push(piece);
    }
  }
  return pieces;
}

/** Finds the current square of the specified side's King, or null if absent. */
export function findKingSquare(board: BoardMap, side: Side): Square | null {
  for (const square of ALL_SQUARES) {
    const piece = board[square];
    if (piece && piece.side === side && piece.type === 'king') {
      return square;
    }
  }
  return null;
}

/** Returns a deep-cloned BoardMap with cloned Piece objects. */
export function cloneBoard(board: BoardMap): BoardMap {
  const copy: BoardMap = {};
  for (const square of ALL_SQUARES) {
    const piece = board[square];
    if (piece) {
      copy[square] = {
        ...piece,
        abilityState: { ...piece.abilityState },
      };
    }
  }
  return copy;
}

/** Builds a BoardMap from a list of piece specs. Throws if duplicate squares exist. */
export function buildBoardFromSpecs(
  specs: readonly CustomPieceSpec[]
): BoardMap {
  const board: BoardMap = {};
  for (const spec of specs) {
    if (board[spec.position]) {
      throw new Error(`Duplicate piece placement on square ${spec.position}`);
    }
    board[spec.position] = createPieceFromSpec(spec);
  }
  return board;
}

/**
 * Assigns or replaces a Variant on the piece at `square`.
 * Preserves existing Mutation and Scar (Errata E8) and rejects invalid combinations (Errata E3).
 */
export function assignPieceVariant(
  state: GameState,
  square: Square,
  variant: VariantId
): GameState {
  const target = getPieceAt(state.board, square);
  if (!target) {
    throw new Error(`No piece at square ${square}`);
  }

  validatePieceEvolution(target.type, variant, target.mutation, target.scar);

  const nextBoard = cloneBoard(state.board);
  nextBoard[square] = {
    ...target,
    variant,
    abilityState: { ...DEFAULT_ABILITY_STATE },
  };

  return {
    ...state,
    board: nextBoard,
  };
}

/**
 * Assigns or clears a Mutation on the piece at `square`.
 * Enforces Errata E3 (rejects bloodbound + phantom_knight).
 */
export function assignPieceMutation(
  state: GameState,
  square: Square,
  mutation: MutationId
): GameState {
  const target = getPieceAt(state.board, square);
  if (!target) {
    throw new Error(`No piece at square ${square}`);
  }

  validatePieceEvolution(target.type, target.variant, mutation, target.scar);

  const nextBoard = cloneBoard(state.board);
  nextBoard[square] = {
    ...target,
    mutation,
    abilityState: { ...target.abilityState },
  };

  return {
    ...state,
    board: nextBoard,
  };
}

/**
 * Assigns or clears a Scar on the piece at `square`.
 * Enforces base piece validation (wounded_knight only on knights).
 */
export function assignPieceScar(
  state: GameState,
  square: Square,
  scar: ScarId
): GameState {
  const target = getPieceAt(state.board, square);
  if (!target) {
    throw new Error(`No piece at square ${square}`);
  }

  validatePieceEvolution(target.type, target.variant, target.mutation, scar);

  const nextBoard = cloneBoard(state.board);
  nextBoard[square] = {
    ...target,
    scar,
    abilityState: { ...target.abilityState },
  };

  return {
    ...state,
    board: nextBoard,
  };
}

/** Serializes a GameState to a JSON string for persistence and restore. */
export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

/** Restores a GameState from a serialized JSON snapshot. */
export function deserializeGameState(json: string): GameState {
  const parsed = JSON.parse(json) as GameState;
  return {
    ...parsed,
    castlingEnabled: parsed.castlingEnabled ?? false,
    board: cloneBoard(parsed.board),
    pendingBonusAction: parsed.pendingBonusAction
      ? { ...parsed.pendingBonusAction }
      : null,
    moveHistory: parsed.moveHistory.map((record) => ({
      ...record,
      move: { ...record.move },
    })),
    repetitionCounts: { ...parsed.repetitionCounts },
  };
}
