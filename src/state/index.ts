export type {
  BattleDefinition,
  BattleNumber,
  BattleStartSnapshot,
  BattleTheme,
  BoardMode,
  GuardianPawnStats,
  LoggedPieceSnapshot,
  PieceRewardTarget,
  PlaytestBattleLog,
  PlaytestCaptureEntry,
  PlaytestMoveLogEntry,
  PlaytestRunLog,
  RewardKind,
  RewardOption,
  RewardSelection,
  RosterPiece,
  RunPhase,
  RunState,
  VariantRewardTarget,
} from './types';

export {
  BATTLE_DEFINITIONS,
  createBasePlayerArmy,
  createBattleGameState,
  FULL_BATTLE_DEFINITIONS,
  FULL_WHITE_FORMATION,
  getBattleDefinition,
  PROTOTYPE_BATTLE_DEFINITIONS,
} from './battles';

export {
  applyRewardSelection,
  getAvailableRewards,
  getCapturedPlayerKnightIds,
} from './rewards';

export {
  applyBattleMove,
  chooseRewardAndAdvance,
  createNewRunState,
  createSetupRunState,
  pickRandomStartingVariant,
  resignBattle,
  resolveBattleEnd,
  selectScarKnight,
  skipBattleBonus,
  STARTING_VARIANT_POOL,
  startDrawRematch,
} from './runManager';

export {
  archivePlaytestLog,
  clearRunState,
  loadArchivedPlaytestLogs,
  loadRunState,
  LOG_ARCHIVE_STORAGE_KEY,
  RUN_STORAGE_KEY,
  saveRunState,
} from './storage';

export {
  appendMoveToPlaytestLog,
  createInitialBattleLog,
  createInitialPlaytestRunLog,
  downloadPlaytestLogJson,
  evaluateGuardianStatsOnTurn,
  serializePlaytestLog,
  snapshotBoardPieces,
} from './playtestLog';

export { pickRandomLegalAction, type RandomAction } from './randomOpponent';
