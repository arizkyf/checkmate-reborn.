import type {
  AbilityState,
  FileChar,
  MutationId,
  PieceType,
  PromotionPieceType,
  RankNumber,
  ScarId,
  Side,
  Square,
  StartingPieceSpec,
  VariantId,
} from './types';

export const BOARD_SIZE = 8;

export const FILES: readonly FileChar[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export const RANKS: readonly RankNumber[] = [1, 2, 3, 4, 5, 6, 7, 8];

export const ALL_SQUARES: readonly Square[] = RANKS.flatMap((rank) =>
  FILES.map((file) => `${file}${rank}` as Square)
);

export const PROMOTION_PIECES: readonly PromotionPieceType[] = [
  'queen',
  'rook',
  'bishop',
  'knight',
];

export const PAWN_DIRECTION: Record<Side, 1 | -1> = {
  white: 1,
  black: -1,
};

export const PAWN_START_RANK: Record<Side, RankNumber> = {
  white: 2,
  black: 7,
};

export const PAWN_PROMOTION_RANK: Record<Side, RankNumber> = {
  white: 8,
  black: 1,
};

export const DEFAULT_ABILITY_STATE: Readonly<AbilityState> = {
  abilityUsed: false,
  remainingCharges: 0,
};

export const THREEFOLD_REPETITION_COUNT = 3;
export const FIFTY_MOVE_HALF_MOVE_LIMIT = 100;

export type ActiveVariantId = Exclude<VariantId, null>;
export type ActiveMutationId = Exclude<MutationId, null>;
export type ActiveScarId = Exclude<ScarId, null>;

export const VARIANT_BASE_PIECE: Record<ActiveVariantId, PieceType> = {
  phantom_knight: 'knight',
  guardian_pawn: 'pawn',
  siege_rook: 'rook',
};

export const VARIANT_METADATA: Record<
  ActiveVariantId,
  { name: string; shortCode: string; hasActiveUseLimit: boolean; description: string }
> = {
  phantom_knight: {
    name: 'Phantom Knight',
    shortCode: 'PK',
    hasActiveUseLimit: true,
    description:
      '1× per battle: setelah capture, dapat melakukan 1 bonus gerak L ke kotak kosong (tidak boleh capture atau check lawan).',
  },
  guardian_pawn: {
    name: 'Guardian Pawn',
    shortCode: 'GP',
    hasActiveUseLimit: false,
    description:
      'Melindungi 1 allied non-King piece tepat di belakangnya (arah home rank) dari capture Knight & Pawn lawan.',
  },
  siege_rook: {
    name: 'Siege Rook',
    shortCode: 'SR',
    hasActiveUseLimit: true,
    description:
      '1× per battle: dapat menangkap enemy piece dengan melewati tepat 1 enemy piece di jalur orthogonal yang sama.',
  },
};

export const MUTATION_METADATA: Record<
  ActiveMutationId,
  { name: string; shortCode: string; description: string }
> = {
  bloodbound: {
    name: 'Bloodbound',
    shortCode: 'BB',
    description:
      'Setelah capture berhasil, boleh langsung mundur 1 kotak kosong ke arah home rank (opsional, hangus jika dilewati, tidak boleh check).',
  },
};

export const SCAR_METADATA: Record<
  ActiveScarId,
  { name: string; shortCode: string; basePiece?: PieceType; description: string }
> = {
  wounded_knight: {
    name: 'Wounded Knight',
    shortCode: 'WK',
    basePiece: 'knight',
    description:
      'Kehilangan kemampuan melompat pada gerak L (2 kotak jalur orthogonal harus kosong). Mendapat gerak tambahan 1 kotak orthogonal kosong (no capture/check).',
  },
  martyr_scar: {
    name: 'Martyr Scar',
    shortCode: 'MS',
    description:
      'Jika bidak ini ditangkap oleh lawan (selain King), bidak penyerang ikut hancur bersama dirinya.',
  },
};

/**
- Starting formation per Technical Errata v0.2.1 (E1):
- White: Rook a1, Knight b1 & f1, Bishop c1, Queen d1, King e1, Pawn a2 & d2.
- Black: Rook a8, Knight b8 & f8, Bishop c8, Queen d8, King e8, Pawn a7 & d7.
 */
export const STARTING_FORMATION: readonly StartingPieceSpec[] = [
  // White (8 pieces)
  { id: 'w-rook-a1', type: 'rook', side: 'white', position: 'a1' },
  { id: 'w-knight-b1', type: 'knight', side: 'white', position: 'b1' },
  { id: 'w-bishop-c1', type: 'bishop', side: 'white', position: 'c1' },
  { id: 'w-queen-d1', type: 'queen', side: 'white', position: 'd1' },
  { id: 'w-king-e1', type: 'king', side: 'white', position: 'e1' },
  { id: 'w-knight-f1', type: 'knight', side: 'white', position: 'f1' },
  { id: 'w-pawn-a2', type: 'pawn', side: 'white', position: 'a2' },
  { id: 'w-pawn-d2', type: 'pawn', side: 'white', position: 'd2' },

  // Black (8 pieces)
  { id: 'b-rook-a8', type: 'rook', side: 'black', position: 'a8' },
  { id: 'b-knight-b8', type: 'knight', side: 'black', position: 'b8' },
  { id: 'b-bishop-c8', type: 'bishop', side: 'black', position: 'c8' },
  { id: 'b-queen-d8', type: 'queen', side: 'black', position: 'd8' },
  { id: 'b-king-e8', type: 'king', side: 'black', position: 'e8' },
  { id: 'b-knight-f8', type: 'knight', side: 'black', position: 'f8' },
  { id: 'b-pawn-a7', type: 'pawn', side: 'black', position: 'a7' },
  { id: 'b-pawn-d7', type: 'pawn', side: 'black', position: 'd7' },
];