import { describe, expect, it } from 'vitest';
import type { Move, Square } from '../../types';
import {
  applyMove,
  buildRepetitionKey,
  createCustomGameState,
  getAllLegalMoves,
  getLegalMovesForSquare,
  getPieceAt,
  skipBonusAction,
} from '../index';

function findMove(
  moves: Move[],
  to: Square,
  specialAction?: Move['specialAction']
): Move | undefined {
  return moves.find(
    (m) =>
      m.to === to &&
      (specialAction === undefined || m.specialAction === specialAction)
  );
}

describe('Phase 2: Phantom Knight (Phantom Step)', () => {
  it('enters bonus_action after capture, allows non-capture L-move, and consumes abilityUsed (1x per battle)', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wpk',
        type: 'knight',
        side: 'white',
        position: 'c3',
        variant: 'phantom_knight',
      },
      { id: 'bp1', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      { id: 'bp2', type: 'pawn', side: 'black', position: 'b6', hasMoved: true },
      { id: 'bp3', type: 'pawn', side: 'black', position: 'f4', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const captureMove = findMove(getLegalMovesForSquare(state, 'c3'), 'd5')!;
    expect(captureMove).toBeDefined();

    const afterCapture = applyMove(state, captureMove);
    expect(afterCapture.turnPhase).toBe('bonus_action');
    expect(afterCapture.sideToMove).toBe('white');
    expect(afterCapture.pendingBonusAction).toEqual({
      kind: 'phantom_step',
      pieceId: 'wpk',
      square: 'd5',
    });

    // Only the Phantom Knight at d5 has legal moves during bonus_action, and cannot capture f4.
    expect(getLegalMovesForSquare(afterCapture, 'a1')).toHaveLength(0);
    const bonusMoves = getLegalMovesForSquare(afterCapture, 'd5');
    expect(bonusMoves.length).toBeGreaterThan(0);
    expect(bonusMoves.every((m) => m.specialAction === 'phantom_step')).toBe(true);
    expect(bonusMoves.map((m) => m.to)).not.toContain('f4'); // no capture on Phantom Step

    const stepMove = findMove(bonusMoves, 'e3', 'phantom_step')!;
    expect(stepMove).toBeDefined();

    const afterBonus = applyMove(afterCapture, stepMove);
    expect(afterBonus.turnPhase).toBe('main_action');
    expect(afterBonus.pendingBonusAction).toBeNull();
    expect(afterBonus.sideToMove).toBe('black');

    const knight = getPieceAt(afterBonus.board, 'e3');
    expect(knight?.abilityState.abilityUsed).toBe(true);
  });

  it('consumes abilityUsed when Phantom Step is skipped (Errata E4) and does not trigger a second time', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wpk',
        type: 'knight',
        side: 'white',
        position: 'c3',
        variant: 'phantom_knight',
      },
      { id: 'bp1', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      { id: 'bp2', type: 'pawn', side: 'black', position: 'e7' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const afterCapture = applyMove(
      state,
      findMove(getLegalMovesForSquare(state, 'c3'), 'd5')!
    );
    expect(afterCapture.turnPhase).toBe('bonus_action');

    const afterSkip = skipBonusAction(afterCapture);
    expect(afterSkip.turnPhase).toBe('main_action');
    expect(afterSkip.pendingBonusAction).toBeNull();
    expect(afterSkip.sideToMove).toBe('black');
    expect(getPieceAt(afterSkip.board, 'd5')?.abilityState.abilityUsed).toBe(
      true
    );

    // Black moves king, then White captures again with the same Phantom Knight -> should NOT enter bonus_action.
    const afterBlack = applyMove(
      afterSkip,
      findMove(getLegalMovesForSquare(afterSkip, 'h8'), 'g8')!
    );
    const secondCapture = findMove(
      getLegalMovesForSquare(afterBlack, 'd5'),
      'e7'
    )!;
    const afterSecondCapture = applyMove(afterBlack, secondCapture);
    expect(afterSecondCapture.turnPhase).toBe('main_action');
    expect(afterSecondCapture.sideToMove).toBe('black');
  });

  it('forbids direct check and discovered check during Phantom Step (Errata E4)', () => {
    // White Rook on e1 is blocked by Black Pawn on e4? No, let Phantom Knight capture on e4,
    // uncovering a potential discovered check along e-file to Black King on e8!
    // Wait: if Knight captures on e4 while White Rook is on e1 and Black King is on e8,
    // the capture ITSELF doesn't check because Knight is on e4; then moving Knight away in Phantom Step
    // would uncover Rook e1 -> King e8 (discovered check), which MUST be forbidden!
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      { id: 'wr', type: 'rook', side: 'white', position: 'e1' },
      {
        id: 'wpk',
        type: 'knight',
        side: 'white',
        position: 'c3',
        variant: 'phantom_knight',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'e4', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);

    const afterCapture = applyMove(
      state,
      findMove(getLegalMovesForSquare(state, 'c3'), 'e4')!
    );

    // Any Phantom Step move off the e-file exposes Black King e8 to White Rook e1 (discovered check)!
    // And there are no Knight L-squares on the e-file from e4 -> 0 legal Phantom Step moves,
    // so the engine cleanly ends the turn without allowing discovered check.
    expect(afterCapture.turnPhase).toBe('main_action');
    expect(afterCapture.sideToMove).toBe('black');

    // Now test partial restriction: Knight on d5 can jump to f6 (checks h7? No, checks g8? Let's put King on h7)
    // King on h7: f6 checks h7 directly (forbidden), while c7/b6/e3 do NOT check h7 (allowed).
    const directCheckState = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wpk',
        type: 'knight',
        side: 'white',
        position: 'c3',
        variant: 'phantom_knight',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'h7' },
    ]);

    const afterDirectCapture = applyMove(
      directCheckState,
      findMove(getLegalMovesForSquare(directCheckState, 'c3'), 'd5')!
    );
    expect(afterDirectCapture.turnPhase).toBe('bonus_action');
    const bonusTargets = getLegalMovesForSquare(afterDirectCapture, 'd5').map(
      (m) => m.to
    );
    expect(bonusTargets).not.toContain('f6'); // f6 directly checks Black King on h7
    expect(bonusTargets).toContain('e3');
  });

  it('enforces own King safety on Phantom Step (Errata E9)', () => {
    // White King on e1, White Phantom Knight captures on e4 while Black Rook sits on e8 ->
    // Knight on e4 is pinned to White King on e1, so moving off e-file in bonus_action is illegal!
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wpk',
        type: 'knight',
        side: 'white',
        position: 'c3',
        variant: 'phantom_knight',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'e4', hasMoved: true },
      { id: 'br', type: 'rook', side: 'black', position: 'e8' },
      { id: 'bk', type: 'king', side: 'black', position: 'a8' },
    ]);

    const afterCapture = applyMove(
      state,
      findMove(getLegalMovesForSquare(state, 'c3'), 'e4')!
    );

    // Because any Phantom Step off e4 exposes White King e1 to Black Rook e8, no bonus move is legal.
    expect(afterCapture.turnPhase).toBe('main_action');
    expect(afterCapture.sideToMove).toBe('black');
    expect(getAllLegalMoves(afterCapture).length).toBeGreaterThan(0);
  });
});

describe('Phase 2: Guardian Pawn (Guardian Protection)', () => {
  it('protects allied non-King piece directly behind it from enemy Knight & Pawn, but not Rook/Bishop/Queen', () => {
    const baseSpecs = [
      { id: 'wk', type: 'king' as const, side: 'white' as const, position: 'a1' as const },
      {
        id: 'wgp',
        type: 'pawn' as const,
        side: 'white' as const,
        position: 'd4' as const,
        hasMoved: true,
        variant: 'guardian_pawn' as const,
      },
      { id: 'wq', type: 'queen' as const, side: 'white' as const, position: 'd3' as const },
      { id: 'bn', type: 'knight' as const, side: 'black' as const, position: 'f4' as const },
      { id: 'bp', type: 'pawn' as const, side: 'black' as const, position: 'e4' as const, hasMoved: true },
      { id: 'br', type: 'rook' as const, side: 'black' as const, position: 'h3' as const },
      { id: 'bb', type: 'bishop' as const, side: 'black' as const, position: 'b5' as const },
      { id: 'bq', type: 'queen' as const, side: 'black' as const, position: 'd1' as const },
      { id: 'bk', type: 'king' as const, side: 'black' as const, position: 'h8' as const },
    ];

    const blackTurn = createCustomGameState(baseSpecs, 'black');

    // Protected Queen at d3 CANNOT be captured by Black Knight (f4) or Black Pawn (e4).
    expect(getLegalMovesForSquare(blackTurn, 'f4').map((m) => m.to)).not.toContain('d3');
    expect(getLegalMovesForSquare(blackTurn, 'e4').map((m) => m.to)).not.toContain('d3');

    // Protected Queen at d3 CAN still be captured by Rook (h3), Bishop (b5), and Queen (d1).
    expect(getLegalMovesForSquare(blackTurn, 'h3').map((m) => m.to)).toContain('d3');
    expect(getLegalMovesForSquare(blackTurn, 'b5').map((m) => m.to)).toContain('d3');
    expect(getLegalMovesForSquare(blackTurn, 'd1').map((m) => m.to)).toContain('d3');
  });

  it('works symmetrically for Black Guardian Pawn and stops when Guardian Pawn moves or is captured', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      { id: 'wn', type: 'knight', side: 'white', position: 'f5' },
      { id: 'wr', type: 'rook', side: 'white', position: 'd2' },
      {
        id: 'bgp',
        type: 'pawn',
        side: 'black',
        position: 'd5',
        hasMoved: true,
        variant: 'guardian_pawn',
      },
      { id: 'bq', type: 'queen', side: 'black', position: 'd6' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    // White Knight at f5 cannot capture Black Queen at d6 protected by Black Guardian Pawn at d5.
    expect(getLegalMovesForSquare(state, 'f5').map((m) => m.to)).not.toContain('d6');

    // White Rook captures Black Guardian Pawn at d5 -> protection ends!
    const afterRookTakes = applyMove(
      state,
      findMove(getLegalMovesForSquare(state, 'd2'), 'd5')!
    );
    const afterBlackMoves = applyMove(
      afterRookTakes,
      findMove(getLegalMovesForSquare(afterRookTakes, 'h8'), 'g8')!
    );

    expect(
      getLegalMovesForSquare(afterBlackMoves, 'f5').map((m) => m.to)
    ).toContain('d6');
  });

  it('never protects an allied King', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'd3' },
      {
        id: 'wgp',
        type: 'pawn',
        side: 'white',
        position: 'd4',
        hasMoved: true,
        variant: 'guardian_pawn',
      },
      { id: 'bn', type: 'knight', side: 'black', position: 'f4' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    // White King on d3 is in check from Black Knight on f4 despite Guardian Pawn on d4.
    expect(state.isInCheck).toBe(true);
    expect(state.status).toBe('check');
  });
});

describe('Phase 2: Siege Rook (Siege Breaker)', () => {
  it('captures an enemy piece by jumping over exactly one enemy piece, consumes abilityUsed, and evaluates check on final state (Errata E5)', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wsr',
        type: 'rook',
        side: 'white',
        position: 'd1',
        variant: 'siege_rook',
      },
      { id: 'bp1', type: 'pawn', side: 'black', position: 'd4', hasMoved: true },
      { id: 'bq', type: 'queen', side: 'black', position: 'd7' },
      { id: 'bn', type: 'knight', side: 'black', position: 'b1' },
      { id: 'bk', type: 'king', side: 'black', position: 'h7' },
    ]);

    const rookMoves = getLegalMovesForSquare(state, 'd1');
    const siegeMove = findMove(rookMoves, 'd7', 'siege_breaker')!;
    expect(siegeMove).toBeDefined();

    // Jumping over enemy pawn d4 does NOT mean d1 checks h7 before moving;
    // after capturing d7, Siege Rook on d7 checks Black King on h7!
    expect(state.isInCheck).toBe(false);

    const afterSiege = applyMove(state, siegeMove);
    expect(getPieceAt(afterSiege.board, 'd4')?.id).toBe('bp1'); // skipped piece stays
    expect(getPieceAt(afterSiege.board, 'd7')?.id).toBe('wsr'); // Siege Rook moved to d7
    expect(getPieceAt(afterSiege.board, 'd7')?.abilityState.abilityUsed).toBe(
      true
    );
    expect(afterSiege.status).toBe('check'); // Errata E5: evaluated from final board state
    expect(afterSiege.isInCheck).toBe(true);

    // After Black moves King out of check, Siege Breaker cannot be used a second time (1x per battle).
    const afterBlack = applyMove(
      afterSiege,
      findMove(getLegalMovesForSquare(afterSiege, 'h7'), 'h8')!
    );
    const secondMoves = getLegalMovesForSquare(afterBlack, 'd7');
    expect(
      secondMoves.some((m) => m.specialAction === 'siege_breaker')
    ).toBe(false);
  });

  it('forbids Siege Breaker through allied pieces, through 2+ enemy pieces, onto enemy King, or violating King safety', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wsr',
        type: 'rook',
        side: 'white',
        position: 'd1',
        variant: 'siege_rook',
      },
      // Allied pawn blocks d-file -> cannot pass allied piece
      { id: 'wp', type: 'pawn', side: 'white', position: 'd3', hasMoved: true },
      { id: 'bq', type: 'queen', side: 'black', position: 'd6' },
      // Two enemy pawns on rank 1 to the left (c1, b1) -> cannot pass 2 pieces to hit a1
      { id: 'bp1', type: 'pawn', side: 'black', position: 'c1', hasMoved: true },
      { id: 'bp2', type: 'pawn', side: 'black', position: 'b1', hasMoved: true },
      { id: 'br1', type: 'rook', side: 'black', position: 'a1' },
      // Black King behind 1 enemy piece on e-file test setup separately below
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const rookMoves = getLegalMovesForSquare(state, 'd1');
    expect(findMove(rookMoves, 'd6', 'siege_breaker')).toBeUndefined(); // blocked by allied pawn
    expect(findMove(rookMoves, 'a1', 'siege_breaker')).toBeUndefined(); // 2 enemy pieces between

    // Test cannot capture enemy King via Siege Breaker
    const kingTargetState = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wsr',
        type: 'rook',
        side: 'white',
        position: 'd1',
        variant: 'siege_rook',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd4', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'd8' },
    ]);
    expect(
      findMove(
        getLegalMovesForSquare(kingTargetState, 'd1'),
        'd8',
        'siege_breaker'
      )
    ).toBeUndefined();
    expect(kingTargetState.isInCheck).toBe(false); // Errata E5: blocked by d4 so not check

    // Test King safety: Siege Rook pinned along rank 1 cannot use Siege Breaker vertically
    const pinnedState = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wsr',
        type: 'rook',
        side: 'white',
        position: 'd1',
        variant: 'siege_rook',
      },
      { id: 'br_pin', type: 'rook', side: 'black', position: 'h1' },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd4', hasMoved: true },
      { id: 'bq', type: 'queen', side: 'black', position: 'd7' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);
    expect(
      findMove(
        getLegalMovesForSquare(pinnedState, 'd1'),
        'd7',
        'siege_breaker'
      )
    ).toBeUndefined();
  });
});

describe('Phase 2: Repetition Key with Variant & abilityUsed (Errata E10)', () => {
  it('differentiates repetitionKey when variant or abilityUsed differs', () => {
    const standard = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wr', type: 'rook', side: 'white', position: 'a1' },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    const siegeUnused = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wr',
        type: 'rook',
        side: 'white',
        position: 'a1',
        variant: 'siege_rook',
      },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    const siegeUsed = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wr',
        type: 'rook',
        side: 'white',
        position: 'a1',
        variant: 'siege_rook',
        abilityState: { abilityUsed: true, remainingCharges: 0 },
      },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);

    const keyStd = buildRepetitionKey(standard.board, 'white');
    const keyUnused = buildRepetitionKey(siegeUnused.board, 'white');
    const keyUsed = buildRepetitionKey(siegeUsed.board, 'white');

    expect(keyStd).not.toBe(keyUnused);
    expect(keyUnused).not.toBe(keyUsed);
  });
});
