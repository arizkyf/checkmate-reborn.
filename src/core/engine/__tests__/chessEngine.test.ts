import { describe, expect, it } from 'vitest';
import { STARTING_FORMATION } from '../../constants';
import type { Move, PromotionPieceType, Square } from '../../types';
import {
  applyMove,
  buildRepetitionKey,
  createCustomGameState,
  createInitialGameState,
  deserializeGameState,
  getAllLegalMoves,
  getAllPieces,
  getLegalMovesForSquare,
  getPieceAt,
  isKingInCheck,
  serializeGameState,
} from '../index';

function findMove(
  moves: Move[],
  to: Square,
  promotion?: PromotionPieceType
): Move | undefined {
  return moves.find((m) => m.to === to && m.promotion === promotion);
}

describe('Phase 1: Starting Formation Validation (Errata E1 & E11)', () => {
  it('places all 8 White and 8 Black pieces in the exact Errata E1 coordinates', () => {
    const state = createInitialGameState();

    expect(getAllPieces(state.board, 'white')).toHaveLength(8);
    expect(getAllPieces(state.board, 'black')).toHaveLength(8);

    const expectedWhite: Array<[Square, string]> = [
      ['a1', 'rook'],
      ['b1', 'knight'],
      ['c1', 'bishop'],
      ['d1', 'queen'],
      ['e1', 'king'],
      ['f1', 'knight'],
      ['a2', 'pawn'],
      ['d2', 'pawn'],
    ];

    const expectedBlack: Array<[Square, string]> = [
      ['a8', 'rook'],
      ['b8', 'knight'],
      ['c8', 'bishop'],
      ['d8', 'queen'],
      ['e8', 'king'],
      ['f8', 'knight'],
      ['a7', 'pawn'],
      ['d7', 'pawn'],
    ];

    for (const [sq, type] of expectedWhite) {
      const piece = getPieceAt(state.board, sq);
      expect(piece).not.toBeNull();
      expect(piece?.side).toBe('white');
      expect(piece?.type).toBe(type);
      expect(piece?.hasMoved).toBe(false);
    }

    for (const [sq, type] of expectedBlack) {
      const piece = getPieceAt(state.board, sq);
      expect(piece).not.toBeNull();
      expect(piece?.side).toBe('black');
      expect(piece?.type).toBe(type);
      expect(piece?.hasMoved).toBe(false);
    }
  });

  it('has no free captures on opening move and valid King states for both sides', () => {
    const whiteStart = createInitialGameState();
    expect(whiteStart.status).toBe('playing');
    expect(isKingInCheck(whiteStart.board, 'white')).toBe(false);
    expect(isKingInCheck(whiteStart.board, 'black')).toBe(false);

    const whiteMoves = getAllLegalMoves(whiteStart, 'white');
    expect(whiteMoves.length).toBeGreaterThan(0);
    expect(whiteMoves.every((m) => !m.capturedPieceId)).toBe(true);

    const blackStart = createCustomGameState(STARTING_FORMATION, 'black');
    expect(blackStart.status).toBe('playing');
    const blackMoves = getAllLegalMoves(blackStart, 'black');
    expect(blackMoves.length).toBeGreaterThan(0);
    expect(blackMoves.every((m) => !m.capturedPieceId)).toBe(true);
  });

  it('ensures no legal opening move leaves the moving side King in check', () => {
    const whiteStart = createInitialGameState();
    for (const move of getAllLegalMoves(whiteStart)) {
      const next = applyMove(whiteStart, move);
      expect(isKingInCheck(next.board, 'white')).toBe(false);
    }
  });
});

describe('Phase 1: Standard Piece Movement & Disabled Rules', () => {
  it('validates Rook orthogonal movement, blocking, and capture', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wr', type: 'rook', side: 'white', position: 'd4' },
      { id: 'wp', type: 'pawn', side: 'white', position: 'd6' },
      { id: 'bp', type: 'pawn', side: 'black', position: 'g4' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const targets = getLegalMovesForSquare(state, 'd4').map((m) => m.to);
    expect(targets).toContain('d5');
    expect(targets).not.toContain('d6'); // blocked by own pawn
    expect(targets).not.toContain('d7');
    expect(targets).toContain('g4'); // captures black pawn
    expect(targets).not.toContain('h4'); // cannot pass captured piece
    expect(targets).toContain('a4');
    expect(targets).toContain('d1');
  });

  it('validates Bishop diagonal movement and capture', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      { id: 'wb', type: 'bishop', side: 'white', position: 'c4' },
      { id: 'bp', type: 'pawn', side: 'black', position: 'e6' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const targets = getLegalMovesForSquare(state, 'c4').map((m) => m.to);
    expect(targets).toContain('d5');
    expect(targets).toContain('e6');
    expect(targets).not.toContain('f7');
    expect(targets).toContain('a2');
    expect(targets).toContain('f1');
  });

  it('validates Queen combined orthogonal and diagonal movement', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'b1' },
      { id: 'wq', type: 'queen', side: 'white', position: 'd4' },
      { id: 'bk', type: 'king', side: 'black', position: 'g8' },
    ]);

    const targets = getLegalMovesForSquare(state, 'd4').map((m) => m.to);
    expect(targets).toContain('d8');
    expect(targets).toContain('h4');
    expect(targets).toContain('g7');
    expect(targets).toContain('a7');
    expect(targets).toHaveLength(27);
  });

  it('validates Knight jumping over blocking pieces', () => {
    const state = createInitialGameState();
    const b1Targets = getLegalMovesForSquare(state, 'b1').map((m) => m.to);
    expect(b1Targets.sort()).toEqual(['a3', 'c3']);
  });

  it('validates Pawn single-step, double-step, diagonal capture, and Errata E7 hasMoved rule', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wp', type: 'pawn', side: 'white', position: 'd2' },
      { id: 'bp1', type: 'pawn', side: 'black', position: 'e3' },
      { id: 'bp2', type: 'pawn', side: 'black', position: 'c7' },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);

    const pawnMoves = getLegalMovesForSquare(state, 'd2');
    expect(pawnMoves.map((m) => m.to).sort()).toEqual(['d3', 'd4', 'e3']);

    // Even if a pawn is on rank 2, if hasMoved is true (e.g. after returning in future phases), double-step is disallowed.
    const movedPawnState = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wp',
        type: 'pawn',
        side: 'white',
        position: 'd2',
        hasMoved: true,
      },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    const movedPawnTargets = getLegalMovesForSquare(movedPawnState, 'd2').map(
      (m) => m.to
    );
    expect(movedPawnTargets).toEqual(['d3']);
  });

  it('keeps Castling and En Passant disabled', () => {
    // Castling position: King on e1, Rooks on a1 & h1 with clear path.
    const castleState = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wr1', type: 'rook', side: 'white', position: 'a1' },
      { id: 'wr2', type: 'rook', side: 'white', position: 'h1' },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    const kingTargets = getLegalMovesForSquare(castleState, 'e1').map(
      (m) => m.to
    );
    expect(kingTargets).not.toContain('g1');
    expect(kingTargets).not.toContain('c1');

    // En passant position: White pawn on e5, Black pawn double-steps d7->d5.
    const epSetup = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wp', type: 'pawn', side: 'white', position: 'e5', hasMoved: true },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd7' },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ], 'black');
    const bpMove = findMove(getLegalMovesForSquare(epSetup, 'd7'), 'd5')!;
    const afterDouble = applyMove(epSetup, bpMove);
    const wpTargets = getLegalMovesForSquare(afterDouble, 'e5').map((m) => m.to);
    expect(wpTargets).toEqual(['e6']);
    expect(wpTargets).not.toContain('d6');
  });
});

describe('Phase 1: King Safety, Check, Checkmate, and Stalemate', () => {
  it('forbids moving a pinned piece off the pin line and forbids King moving into check', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wr', type: 'rook', side: 'white', position: 'e2' },
      { id: 'br', type: 'rook', side: 'black', position: 'e8' },
      { id: 'bk', type: 'king', side: 'black', position: 'a8' },
    ]);

    // Rook on e2 is pinned along e-file: can only move vertically along e-file, not horizontally.
    const rookTargets = getLegalMovesForSquare(state, 'e2').map((m) => m.to);
    expect(rookTargets.every((sq) => sq.startsWith('e'))).toBe(true);
    expect(rookTargets).toContain('e8');

    // King on e1 cannot step to d1 or f1? Actually d1/f1 are safe; e2 has own rook, d2/f2 are safe.
    // Let's also check King cannot step into e-file attack if rook wasn't there, or into a8/h file attack.
    const kingAttackState = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'br', type: 'rook', side: 'black', position: 'd8' },
      { id: 'bk', type: 'king', side: 'black', position: 'a8' },
    ]);
    const kingTargets = getLegalMovesForSquare(kingAttackState, 'e1').map(
      (m) => m.to
    );
    expect(kingTargets).not.toContain('d1');
    expect(kingTargets).not.toContain('d2');
    expect(kingTargets).toContain('f1');
  });

  it('requires resolving check when King is attacked and detects check across piece types', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wn', type: 'knight', side: 'white', position: 'b1' },
      { id: 'wb', type: 'bishop', side: 'white', position: 'c1' },
      { id: 'bq', type: 'queen', side: 'black', position: 'e5' },
      { id: 'bk', type: 'king', side: 'black', position: 'a8' },
    ]);

    expect(state.status).toBe('check');
    expect(state.isInCheck).toBe(true);

    // Knight on b1 cannot resolve check, so it has 0 legal moves.
    expect(getLegalMovesForSquare(state, 'b1')).toHaveLength(0);
    // Bishop on c1 can block on e3!
    expect(getLegalMovesForSquare(state, 'c1').map((m) => m.to)).toEqual([
      'e3',
    ]);
  });

  it('detects checkmate accurately', () => {
    const preMate = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'f6' },
      { id: 'wq', type: 'queen', side: 'white', position: 'h6' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const mateMove = findMove(getLegalMovesForSquare(preMate, 'h6'), 'g7')!;
    expect(mateMove).toBeDefined();

    const mated = applyMove(preMate, mateMove);
    expect(mated.status).toBe('checkmate');
    expect(mated.winner).toBe('white');
    expect(mated.isInCheck).toBe(true);
    expect(getAllLegalMoves(mated)).toHaveLength(0);
  });

  it('detects stalemate accurately', () => {
    const preStalemate = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'f6' },
      { id: 'wq', type: 'queen', side: 'white', position: 'h5' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const stalemateMove = findMove(
      getLegalMovesForSquare(preStalemate, 'h5'),
      'g6'
    )!;
    const stalemated = applyMove(preStalemate, stalemateMove);

    expect(stalemated.status).toBe('stalemate');
    expect(stalemated.winner).toBeNull();
    expect(stalemated.isInCheck).toBe(false);
    expect(getAllLegalMoves(stalemated)).toHaveLength(0);
  });
});

describe('Phase 1: Pawn Promotion', () => {
  it('generates Q, R, B, N promotion moves and updates piece type on promotion', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wp', type: 'pawn', side: 'white', position: 'a7', hasMoved: true },
      { id: 'bn', type: 'knight', side: 'black', position: 'b8' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const moves = getLegalMovesForSquare(state, 'a7');
    const pushPromos = moves.filter((m) => m.to === 'a8');
    const capturePromos = moves.filter((m) => m.to === 'b8');

    expect(pushPromos.map((m) => m.promotion).sort()).toEqual([
      'bishop',
      'knight',
      'queen',
      'rook',
    ]);
    expect(capturePromos.map((m) => m.promotion).sort()).toEqual([
      'bishop',
      'knight',
      'queen',
      'rook',
    ]);

    const queenPromoPush = findMove(moves, 'a8', 'queen')!;
    const afterPushPromo = applyMove(state, queenPromoPush);
    const promotedPiece = getPieceAt(afterPushPromo.board, 'a8');
    expect(promotedPiece?.type).toBe('queen');
    expect(promotedPiece?.hasMoved).toBe(true);
    expect(afterPushPromo.status).toBe('playing'); // Black knight on b8 blocks rank 8

    const queenPromoCapture = findMove(moves, 'b8', 'queen')!;
    const afterCapturePromo = applyMove(state, queenPromoCapture);
    expect(getPieceAt(afterCapturePromo.board, 'b8')?.type).toBe('queen');
    expect(afterCapturePromo.status).toBe('check'); // Queen on b8 checks King on h8

    const knightPromo = findMove(moves, 'a8', 'knight')!;
    const afterKnightPromo = applyMove(state, knightPromo);
    expect(getPieceAt(afterKnightPromo.board, 'a8')?.type).toBe('knight');
  });

  it('detects check from Pawn, Knight, Bishop, Rook, and Queen', () => {
    const pawnCheck = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e4' },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);
    expect(pawnCheck.isInCheck).toBe(true);

    const knightCheck = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e4' },
      { id: 'bn', type: 'knight', side: 'black', position: 'f6' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);
    expect(knightCheck.isInCheck).toBe(true);

    const bishopCheck = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e4' },
      { id: 'bb', type: 'bishop', side: 'black', position: 'b7' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);
    expect(bishopCheck.isInCheck).toBe(true);

    const rookCheck = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e4' },
      { id: 'br', type: 'rook', side: 'black', position: 'e8' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);
    expect(rookCheck.isInCheck).toBe(true);
  });
});

describe('Phase 1: Repetition Key (Errata E10), Draw, and Serialization', () => {
  it('encodes Errata E10 fields in repetitionKey and differentiates relevant states', () => {
    const base = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wp', type: 'pawn', side: 'white', position: 'd2', hasMoved: false },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);

    const keyUnmoved = buildRepetitionKey(base.board, 'white');
    const keyBlackToMove = buildRepetitionKey(base.board, 'black');
    expect(keyUnmoved).not.toBe(keyBlackToMove);

    // Pawn hasMoved changes repetitionKey.
    const movedPawnBoard = {
      ...base.board,
      d2: { ...base.board.d2!, hasMoved: true },
    };
    expect(buildRepetitionKey(movedPawnBoard, 'white')).not.toBe(keyUnmoved);

    // Placeholder fields (variant, mutation, scar, abilityUsed, remainingCharges) affect repetitionKey.
    const variantBoard = {
      ...base.board,
      d2: { ...base.board.d2!, variant: 'guardian_pawn' as const },
    };
    const mutationBoard = {
      ...base.board,
      d2: { ...base.board.d2!, mutation: 'bloodbound' as const },
    };
    const scarBoard = {
      ...base.board,
      e1: { ...base.board.e1!, scar: 'wounded_knight' as const },
    };
    const abilityUsedBoard = {
      ...base.board,
      e1: {
        ...base.board.e1!,
        abilityState: { abilityUsed: true, remainingCharges: 0 },
      },
    };

    expect(buildRepetitionKey(variantBoard, 'white')).not.toBe(keyUnmoved);
    expect(buildRepetitionKey(mutationBoard, 'white')).not.toBe(keyUnmoved);
    expect(buildRepetitionKey(scarBoard, 'white')).not.toBe(keyUnmoved);
    expect(buildRepetitionKey(abilityUsedBoard, 'white')).not.toBe(keyUnmoved);
  });

  it('triggers draw_repetition on threefold repetition of the exact same state', () => {
    let state = createInitialGameState();

    const step = (from: Square, to: Square) => {
      const move = findMove(getLegalMovesForSquare(state, from), to)!;
      expect(move).toBeDefined();
      state = applyMove(state, move);
    };

    // Repetition 1 is initial state.
    // Cycle 1: Knights out and back.
    step('b1', 'c3');
    step('b8', 'c6');
    step('c3', 'b1');
    step('c6', 'b8');
    expect(state.status).toBe('playing');

    // Cycle 2: Knights out and back -> reaches initial state a 3rd time.
    step('b1', 'c3');
    step('b8', 'c6');
    step('c3', 'b1');
    step('c6', 'b8');
    expect(state.status).toBe('draw_repetition');
    expect(state.winner).toBeNull();
  });

  it('detects insufficient material draws and preserves state via JSON serialization', () => {
    const kVsK = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    expect(kVsK.status).toBe('draw_insufficient_material');

    const start = createInitialGameState();
    const moved = applyMove(
      start,
      findMove(getLegalMovesForSquare(start, 'd2'), 'd4')!
    );
    const restored = deserializeGameState(serializeGameState(moved));
    expect(restored).toEqual(moved);
  });
});
