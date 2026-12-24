import type { ActiveVariantId } from '../core/constants';
import { getAllPieces, validatePieceEvolution } from '../core/engine';
import type { BoardMap, PieceType } from '../core/types';
import type {
  PieceRewardTarget,
  RewardOption,
  RewardSelection,
  RosterPiece,
  VariantRewardTarget,
} from './types';

const VARIANT_FOR_BASE_PIECE: Partial<Record<PieceType, ActiveVariantId>> = {
  knight: 'phantom_knight',
  pawn: 'guardian_pawn',
  rook: 'siege_rook',
};

/**
 * Returns IDs of the player's starting Knights that are no longer on `finalBoard`
 * (i.e. captured during the battle).
 */
export function getCapturedPlayerKnightIds(
  armyBeforeBattle: readonly RosterPiece[],
  finalBoard: BoardMap
): string[] {
  const survivingIds = new Set(
    getAllPieces(finalBoard, 'white').map((piece) => piece.id)
  );

  return armyBeforeBattle
    .filter((piece) => piece.type === 'knight' && !survivingIds.has(piece.id))
    .map((piece) => piece.id);
}

/**
 * Builds up to 3 valid reward choices for the current `army` (Spec Part 7).
 * Omits any reward category that has zero valid/legal targets (e.g. Recovery when
 * no piece has a scar; Bloodbound on Phantom Knight per Errata E3).
 */
export function getAvailableRewards(
  army: readonly RosterPiece[]
): RewardOption[] {
  const rewards: RewardOption[] = [];

  // 1. New Variant
  const variantTargets: VariantRewardTarget[] = [];
  for (const piece of army) {
    const candidateVariant = VARIANT_FOR_BASE_PIECE[piece.type];
    if (!candidateVariant || piece.variant === candidateVariant) {
      continue;
    }

    try {
      validatePieceEvolution(
        piece.type,
        candidateVariant,
        piece.mutation,
        piece.scar
      );
      variantTargets.push({
        pieceId: piece.id,
        pieceType: piece.type,
        startingPosition: piece.startingPosition,
        variant: candidateVariant,
      });
    } catch {
      // Excluded (e.g. Phantom Knight cannot be applied to a Bloodbound piece per Errata E3).
    }
  }
  if (variantTargets.length > 0) {
    rewards.push({
      kind: 'new_variant',
      title: 'New Variant',
      description:
        'Ubah satu piece menjadi Variant khusus. Mutation dan Scar yang sudah ada tetap melekat.',
      targets: variantTargets,
    });
  }

  // 2. Mutation (Bloodbound)
  const mutationTargets: PieceRewardTarget[] = [];
  for (const piece of army) {
    if (piece.mutation === 'bloodbound') {
      continue;
    }
    try {
      validatePieceEvolution(
        piece.type,
        piece.variant,
        'bloodbound',
        piece.scar
      );
      mutationTargets.push({
        pieceId: piece.id,
        pieceType: piece.type,
        startingPosition: piece.startingPosition,
      });
    } catch {
      // Excluded (e.g. Phantom Knight cannot receive Bloodbound per Errata E3).
    }
  }
  if (mutationTargets.length > 0) {
    rewards.push({
      kind: 'mutation',
      title: 'Mutation: Bloodbound',
      description:
        'Berikan mutasi Bloodbound (retreat 1 kotak ke arah home rank setelah capture) pada satu piece yang valid.',
      mutation: 'bloodbound',
      targets: mutationTargets,
    });
  }

  // 3. Recovery (remove scar)
  const recoveryTargets: PieceRewardTarget[] = army
    .filter((piece) => piece.scar !== null)
    .map((piece) => ({
      pieceId: piece.id,
      pieceType: piece.type,
      startingPosition: piece.startingPosition,
    }));
  if (recoveryTargets.length > 0) {
    rewards.push({
      kind: 'recovery',
      title: 'Recovery',
      description: 'Pulihkan Scar dari satu piece yang terluka.',
      targets: recoveryTargets,
    });
  }

  return rewards;
}

/**
 * Applies a chosen reward to `army`, enforcing Errata E3 & E8
 * (preserving existing mutation/scar during variant replacement).
 */
export function applyRewardSelection(
  army: readonly RosterPiece[],
  selection: RewardSelection
): RosterPiece[] {
  const targetExists = army.some((p) => p.id === selection.pieceId);
  if (!targetExists) {
    throw new Error(`Reward target piece "${selection.pieceId}" not found in army`);
  }

  return army.map((piece) => {
    if (piece.id !== selection.pieceId) {
      return { ...piece };
    }

    switch (selection.kind) {
      case 'new_variant': {
        validatePieceEvolution(
          piece.type,
          selection.variant,
          piece.mutation,
          piece.scar
        );
        return {
          ...piece,
          variant: selection.variant,
        };
      }
      case 'mutation': {
        if (piece.mutation === 'bloodbound') {
          throw new Error(`Piece "${piece.id}" already has Bloodbound mutation`);
        }
        validatePieceEvolution(
          piece.type,
          piece.variant,
          'bloodbound',
          piece.scar
        );
        return {
          ...piece,
          mutation: 'bloodbound',
        };
      }
      case 'recovery': {
        if (piece.scar === null) {
          throw new Error(`Piece "${piece.id}" has no scar to recover`);
        }
        return {
          ...piece,
          scar: null,
        };
      }
    }
  });
}
