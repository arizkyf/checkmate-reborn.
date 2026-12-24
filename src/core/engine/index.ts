export {
  coordToSquare,
  getOpponentSide,
  isValidCoord,
  offsetSquare,
  squareToCoord,
} from './coordinates';

export {
  assignPieceMutation,
  assignPieceScar,
  assignPieceVariant,
  buildBoardFromSpecs,
  cloneBoard,
  createPieceFromSpec,
  type CustomPieceSpec,
  deserializeGameState,
  findKingSquare,
  getAllPieces,
  getPieceAt,
  serializeGameState,
} from './board';

export { isKingInCheck, isSquareAttackedBy } from './attacks';

export {
  generateAllPseudoLegalMoves,
  generatePseudoLegalMovesForPiece,
} from './pseudoMoves';

export {
  applyMoveToBoard,
  generateLegalCastlingMoves,
  getAllLegalMoves,
  getLegalBloodboundRetreatMovesForBoard,
  getLegalMovesForBoardSide,
  getLegalMovesForSquare,
  getLegalPhantomStepMovesForBoard,
} from './legalMoves';

export { buildRepetitionKey, hasInsufficientMaterial } from './repetition';

export {
  applyMove,
  createCustomGameState,
  createInitialGameState,
  evaluateBoardStatus,
  skipBonusAction,
} from './gameState';

export {
  canCaptureTarget,
  generatePhantomStepMoves,
  generateSiegeBreakerMoves,
  isProtectedByGuardianPawn,
} from './variants';

export {
  generateBloodboundRetreatMoves,
  generateWoundedStepMoves,
  isWoundedKnightPathClear,
  validatePieceEvolution,
} from './evolution';
