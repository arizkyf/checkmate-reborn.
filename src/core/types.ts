export type FileChar = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';

export type RankNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type Square = `${FileChar}${RankNumber}`;

export interface BoardCoord {
  /** 0-indexed file: 0 ('a') through 7 ('h') */
  file: number;
  /** 0-indexed rank: 0 (rank 1) through 7 (rank 8) */
  rank: number;
}

export type Side = 'white' | 'black';

export type PieceType =
  | 'king'
  | 'queen'
  | 'rook'
  | 'bishop'
  | 'knight'
  | 'pawn';

export type PromotionPieceType = 'queen' | 'rook' | 'bishop' | 'knight';

export type VariantId = 'phantom_knight' | 'guardian_pawn' | 'siege_rook' | null;

export type MutationId = 'bloodbound' | null;

export type ScarId = 'wounded_knight' | 'martyr_scar' | null;

export type TurnPhase = 'main_action' | 'bonus_action';

export type BonusActionKind = 'phantom_step' | 'bloodbound_retreat';

export interface PendingBonusAction {
  kind: BonusActionKind;
  pieceId: string;
  square: Square;
}

export interface AbilityState {
  abilityUsed: boolean;
  remainingCharges: number;
}

export interface Piece {
  id: string;
  type: PieceType;
  side: Side;
  position: Square;
  /** Tracks whether the piece (specifically Pawns per Errata E7 & E10) has moved from its starting square */
  hasMoved: boolean;
  variant: VariantId;
  mutation: MutationId;
  scar: ScarId;
  abilityState: AbilityState;
}

export type BoardMap = Partial<Record<Square, Piece>>;

export type SpecialActionKind =
  | 'phantom_step'
  | 'siege_breaker'
  | 'bloodbound_retreat'
  | 'wounded_step'
  | 'martyr_explosion'
  | 'castling_kingside'
  | 'castling_queenside';

export interface Move {
  from: Square;
  to: Square;
  pieceId: string;
  pieceType: PieceType;
  side: Side;
  capturedPieceId?: string;
  capturedPieceType?: PieceType;
  promotion?: PromotionPieceType;
  specialAction?: SpecialActionKind;
}

export type BossRuleId = 'iron_bastion';

export interface BossRuleState {
  id: BossRuleId;
  name: string;
  everyTurns: number;
  telegraphedSquare: Square | null;
  sealedSquare: Square | null;
  sealedPieceId: string | null;
  sealedTurnsRemaining: number;
}

export type HazardEventKind = 'telegraphed' | 'sealed' | 'broken' | 'released';

export interface HazardEvent {
  kind: HazardEventKind;
  square: Square;
  pieceId?: string;
}

export interface MoveRecord {
  move: Move;
  repetitionKey: string;
  isCheck: boolean;
  turnNumber: number;
  hazardEvent?: HazardEvent | null;
}

export type GameStatus =
  | 'playing'
  | 'check'
  | 'checkmate'
  | 'stalemate'
  | 'draw_repetition'
  | 'draw_insufficient_material'
  | 'draw_fifty_move';

export interface GameState {
  board: BoardMap;
  sideToMove: Side;
  turnPhase: TurnPhase;
  pendingBonusAction: PendingBonusAction | null;
  castlingEnabled: boolean;
  turnNumber: number;
  halfMoveClock: number;
  moveHistory: MoveRecord[];
  repetitionCounts: Record<string, number>;
  status: GameStatus;
  winner: Side | null;
  isInCheck: boolean;
  bossRule?: BossRuleState | null;
}

export interface StartingPieceSpec {
  id: string;
  type: PieceType;
  side: Side;
  position: Square;
}