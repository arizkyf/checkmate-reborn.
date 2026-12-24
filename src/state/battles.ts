import {
  DEFAULT_ABILITY_STATE,
  FILES,
  STARTING_FORMATION,
} from '../core/constants';
import { createCustomGameState, type CustomPieceSpec } from '../core/engine';
import type { GameState, PieceType, Square } from '../core/types';
import type {
  BattleDefinition,
  BattleNumber,
  BoardMode,
  RosterPiece,
} from './types';

const BACK_RANK_ORDER: readonly PieceType[] = [
  'rook',
  'knight',
  'bishop',
  'queen',
  'king',
  'bishop',
  'knight',
  'rook',
];

function createStandardFullFormation(side: 'white' | 'black'): CustomPieceSpec[] {
  const backRank = side === 'white' ? 1 : 8;
  const pawnRank = side === 'white' ? 2 : 7;
  const prefix = side === 'white' ? 'w' : 'b';

  const backPieces: CustomPieceSpec[] = FILES.map((file, idx) => {
    const type = BACK_RANK_ORDER[idx];
    const pos = `${file}${backRank}` as Square;
    return {
      id: `${prefix}-${type}-${pos}`,
      type,
      side,
      position: pos,
    };
  });

  const pawns: CustomPieceSpec[] = FILES.map((file) => {
    const pos = `${file}${pawnRank}` as Square;
    return {
      id: `${prefix}-pawn-${pos}`,
      type: 'pawn',
      side,
      position: pos,
    };
  });

  return [...backPieces, ...pawns];
}

export const FULL_WHITE_FORMATION: readonly CustomPieceSpec[] =
  createStandardFullFormation('white');

/**
 * Prototype 8v8 enemy formations per Spec v0.2 (Section 2.4) & Errata E1/E11.
 */
export const PROTOTYPE_BATTLE_DEFINITIONS: Record<
  BattleNumber,
  BattleDefinition
> = {
  1: {
    battleNumber: 1,
    theme: 'the_guard',
    title: 'Battle 1: The Guard',
    description:
      'Menguji kemampuan membaca pertahanan dan mencari celah di formasi bertahan.',
    enemyFormation: [
      { id: 'b1-rook-a8', type: 'rook', side: 'black', position: 'a8' },
      { id: 'b1-knight-b8', type: 'knight', side: 'black', position: 'b8' },
      { id: 'b1-bishop-c8', type: 'bishop', side: 'black', position: 'c8' },
      { id: 'b1-queen-d8', type: 'queen', side: 'black', position: 'd8' },
      { id: 'b1-king-e8', type: 'king', side: 'black', position: 'e8' },
      { id: 'b1-knight-f8', type: 'knight', side: 'black', position: 'f8' },
      { id: 'b1-pawn-a7', type: 'pawn', side: 'black', position: 'a7' },
      {
        id: 'b1-pawn-d7',
        type: 'pawn',
        side: 'black',
        position: 'd7',
        variant: 'guardian_pawn',
      },
    ],
  },
  2: {
    battleNumber: 2,
    theme: 'the_aggressor',
    title: 'Battle 2: The Aggressor',
    description:
      'Menguji kemampuan menghadapi tekanan piece aktif dan ancaman langsung.',
    enemyFormation: [
      { id: 'b2-rook-a8', type: 'rook', side: 'black', position: 'a8' },
      { id: 'b2-queen-d8', type: 'queen', side: 'black', position: 'd8' },
      { id: 'b2-king-e8', type: 'king', side: 'black', position: 'e8' },
      { id: 'b2-pawn-d7', type: 'pawn', side: 'black', position: 'd7' },
      { id: 'b2-pawn-e7', type: 'pawn', side: 'black', position: 'e7' },
      { id: 'b2-knight-c6', type: 'knight', side: 'black', position: 'c6' },
      { id: 'b2-knight-f6', type: 'knight', side: 'black', position: 'f6' },
      { id: 'b2-bishop-c5', type: 'bishop', side: 'black', position: 'c5' },
    ],
  },
  3: {
    battleNumber: 3,
    theme: 'the_strategist',
    title: 'Battle 3: The Strategist',
    description:
      'Menguji kemampuan menghadapi posisi kompleks dan kombinasi variant lawan.',
    enemyFormation: [
      {
        id: 'b3-rook-f8',
        type: 'rook',
        side: 'black',
        position: 'f8',
        variant: 'siege_rook',
      },
      { id: 'b3-queen-d8', type: 'queen', side: 'black', position: 'd8' },
      { id: 'b3-king-e8', type: 'king', side: 'black', position: 'e8' },
      { id: 'b3-bishop-b7', type: 'bishop', side: 'black', position: 'b7' },
      {
        id: 'b3-pawn-d7',
        type: 'pawn',
        side: 'black',
        position: 'd7',
        variant: 'guardian_pawn',
      },
      { id: 'b3-pawn-g7', type: 'pawn', side: 'black', position: 'g7' },
      {
        id: 'b3-knight-c6',
        type: 'knight',
        side: 'black',
        position: 'c6',
        variant: 'phantom_knight',
      },
      { id: 'b3-knight-f6', type: 'knight', side: 'black', position: 'f6' },
    ],
  },
};

function buildFullBlackBattle1(): CustomPieceSpec[] {
  return createStandardFullFormation('black').map((p) =>
    p.position === 'd7' ? { ...p, variant: 'guardian_pawn' as const } : p
  );
}

function buildFullBlackBattle2(): CustomPieceSpec[] {
  // Aggressive 16-piece formation: Knights forward on c6/f6, Bishop on c5, central pawns e5/d6,
  // zero opening free captures or checks against White.
  return createStandardFullFormation('black').map((p) => {
    if (p.position === 'b8') return { ...p, position: 'c6' as const };
    if (p.position === 'g8') return { ...p, position: 'f6' as const };
    if (p.position === 'f8') return { ...p, position: 'c5' as const };
    if (p.position === 'e7') return { ...p, position: 'e5' as const };
    if (p.position === 'd7') return { ...p, position: 'd6' as const };
    return p;
  });
}

function buildFullBlackBattle3(): CustomPieceSpec[] {
  // Strategist 16-piece formation with Siege Rook (h8), Phantom Knight (g8), Guardian Pawn (d7).
  return createStandardFullFormation('black').map((p) => {
    if (p.position === 'h8') return { ...p, variant: 'siege_rook' as const };
    if (p.position === 'g8') {
      return { ...p, position: 'f6' as const, variant: 'phantom_knight' as const };
    }
    if (p.position === 'd7') return { ...p, variant: 'guardian_pawn' as const };
    if (p.position === 'b8') return { ...p, position: 'c6' as const };
    return p;
  });
}

/**
 * Full 16v16 enemy formations for playtest mode.
 */
export const FULL_BATTLE_DEFINITIONS: Record<BattleNumber, BattleDefinition> = {
  1: {
    ...PROTOTYPE_BATTLE_DEFINITIONS[1],
    enemyFormation: buildFullBlackBattle1(),
  },
  2: {
    ...PROTOTYPE_BATTLE_DEFINITIONS[2],
    enemyFormation: buildFullBlackBattle2(),
  },
  3: {
    ...PROTOTYPE_BATTLE_DEFINITIONS[3],
    enemyFormation: buildFullBlackBattle3(),
  },
};

export const BATTLE_DEFINITIONS = PROTOTYPE_BATTLE_DEFINITIONS;

export function getBattleDefinition(
  battleNumber: BattleNumber,
  boardMode: BoardMode = 'prototype_8v8'
): BattleDefinition {
  return boardMode === 'full_16v16'
    ? FULL_BATTLE_DEFINITIONS[battleNumber]
    : PROTOTYPE_BATTLE_DEFINITIONS[battleNumber];
}

/**
 * Creates a fresh White RosterPiece[] for either prototype 8v8 or full 16v16 mode.
 */
export function createBasePlayerArmy(
  boardMode: BoardMode = 'prototype_8v8'
): RosterPiece[] {
  const source =
    boardMode === 'full_16v16'
      ? FULL_WHITE_FORMATION
      : STARTING_FORMATION.filter((spec) => spec.side === 'white');

  return source.map((spec) => ({
    id: spec.id,
    type: spec.type,
    startingPosition: spec.position,
    variant: null,
    mutation: null,
    scar: null,
  }));
}

/**
 * Builds a fresh GameState for `battleNumber`:
 * - All player pieces return alive at their starting positions (Spec 3.4)
 * - `hasMoved` and `abilityState` reset per battle
 * - `variant`, `mutation`, and `scar` persist from `army`
 */
export function createBattleGameState(
  army: readonly RosterPiece[],
  battleNumber: BattleNumber,
  boardMode: BoardMode = 'prototype_8v8'
): GameState {
  const playerSpecs: CustomPieceSpec[] = army.map((piece) => ({
    id: piece.id,
    type: piece.type,
    side: 'white',
    position: piece.startingPosition,
    hasMoved: false,
    variant: piece.variant,
    mutation: piece.mutation,
    scar: piece.scar,
    abilityState: { ...DEFAULT_ABILITY_STATE },
  }));

  const enemySpecs = getBattleDefinition(battleNumber, boardMode).enemyFormation;
  return createCustomGameState([...playerSpecs, ...enemySpecs], 'white', 0, {
    castlingEnabled: boardMode === 'full_16v16',
  });
}
