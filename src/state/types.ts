import type { ActiveVariantId } from '../core/constants';
import type { CustomPieceSpec } from '../core/engine';
import type {
  GameState,
  MutationId,
  PieceType,
  ScarId,
  Side,
  SpecialActionKind,
  Square,
  TurnPhase,
  VariantId,
} from '../core/types';

export type BattleNumber = 1 | 2 | 3;

export type BattleTheme = 'the_guard' | 'the_aggressor' | 'the_strategist';

export type BoardMode = 'full_16v16' | 'prototype_8v8';

export interface RosterPiece {
  id: string;
  type: PieceType;
  startingPosition: Square;
  variant: VariantId;
  mutation: MutationId;
  scar: ScarId;
}

export interface BattleDefinition {
  battleNumber: BattleNumber;
  theme: BattleTheme;
  title: string;
  description: string;
  enemyFormation: readonly CustomPieceSpec[];
}

export type RewardKind = 'new_variant' | 'mutation' | 'recovery';

export interface VariantRewardTarget {
  pieceId: string;
  pieceType: PieceType;
  startingPosition: Square;
  variant: ActiveVariantId;
}

export interface PieceRewardTarget {
  pieceId: string;
  pieceType: PieceType;
  startingPosition: Square;
}

export type RewardOption =
  | {
      kind: 'new_variant';
      title: string;
      description: string;
      targets: VariantRewardTarget[];
    }
  | {
      kind: 'mutation';
      title: string;
      description: string;
      mutation: 'bloodbound';
      targets: PieceRewardTarget[];
    }
  | {
      kind: 'recovery';
      title: string;
      description: string;
      targets: PieceRewardTarget[];
    };

export type RewardSelection =
  | { kind: 'new_variant'; pieceId: string; variant: ActiveVariantId }
  | { kind: 'mutation'; pieceId: string }
  | { kind: 'recovery'; pieceId: string };

export type RunPhase =
  | 'run_setup'
  | 'in_battle'
  | 'scar_selection'
  | 'reward_selection'
  | 'draw_rematch'
  | 'run_victory'
  | 'run_failed';

export interface BattleStartSnapshot {
  battleNumber: BattleNumber;
  army: RosterPiece[];
}

export interface LoggedPieceSnapshot {
  id: string;
  type: PieceType;
  side: Side;
  position: Square;
  hasMoved: boolean;
  variant: VariantId;
  mutation: MutationId;
  scar: ScarId;
  abilityUsed: boolean;
}

export interface PlaytestMoveLogEntry {
  ply: number;
  turnNumber: number;
  side: Side;
  turnPhase: TurnPhase;
  actionType: 'move' | 'skip_bonus';
  from?: Square;
  to?: Square;
  pieceId?: string;
  pieceType?: PieceType;
  capturedPieceId?: string;
  capturedPieceType?: PieceType;
  promotion?: PieceType;
  specialAction?: SpecialActionKind;
  abilityActivation: string | null;
  aiResponseTimeMs: number | null;
  isCheck: boolean;
  statusAfter: GameState['status'];
  boardStateAfter: LoggedPieceSnapshot[];
}

export interface PlaytestCaptureEntry {
  ply: number;
  turnNumber: number;
  attackerSide: Side;
  attackerId: string;
  capturedId: string;
  capturedType: PieceType;
  square: Square;
}

export interface GuardianPawnStats {
  activeProtectionTurns: number;
  blockedCapturesCount: number;
}

export interface PlaytestBattleLog {
  battleNumber: BattleNumber;
  enemyTheme: BattleTheme;
  enemyFormation: readonly CustomPieceSpec[];
  isRematch: boolean;
  startedAtMs: number;
  endedAtMs: number | null;
  battleDurationMs: number | null;
  moveHistory: PlaytestMoveLogEntry[];
  abilityActivations: string[];
  captureHistory: PlaytestCaptureEntry[];
  guardianProtectionStats: GuardianPawnStats;
  scarsApplied: string[];
  rewardSelected: RewardSelection | null;
  drawAndRematch: {
    endedInDraw: boolean;
    drawReason: string | null;
    rematchTriggered: boolean;
  };
  battleOutcome:
    | 'in_progress'
    | 'victory'
    | 'defeat_checkmate'
    | 'defeat_resigned'
    | 'draw_rematch_triggered'
    | 'draw_failed_run';
}

export interface PlaytestRunLog {
  runId: string;
  boardMode: BoardMode;
  startingVariant: ActiveVariantId;
  isDebugStartingVariant: boolean;
  startedAtIso: string;
  battles: PlaytestBattleLog[];
  finalOutcome: 'in_progress' | 'victory' | 'failed';
}

export interface RunState {
  runId: string;
  boardMode: BoardMode;
  phase: RunPhase;
  startingVariant: ActiveVariantId | null;
  isDebugStartingVariant: boolean;
  battleNumber: BattleNumber;
  army: RosterPiece[];
  battleStartSnapshot: BattleStartSnapshot | null;
  rematchUsedForBattle: boolean;
  capturedKnightIds: string[];
  lastAppliedScarNotice: string | null;
  lastOutcomeReason: string | null;
  currentGameState: GameState | null;
  playtestLog: PlaytestRunLog | null;
}
