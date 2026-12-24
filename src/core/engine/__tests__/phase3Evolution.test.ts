import { describe, expect, it } from 'vitest';
import type { Move, Square } from '../../types';
import {
  applyMove,
  assignPieceMutation,
  assignPieceScar,
  assignPieceVariant,
  buildRepetitionKey,
  createCustomGameState,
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

describe('Phase 3: Bloodbound Mutation (Retreat after Capture)', () => {
  it('triggers immediate 1-square retreat toward home rank after capture and executes cleanly', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wr',
        type: 'rook',
        side: 'white',
        position: 'd2',
        mutation: 'bloodbound',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const captureMove = findMove(getLegalMovesForSquare(state, 'd2'), 'd5')!;
    const afterCapture = applyMove(state, captureMove);

    expect(afterCapture.turnPhase).toBe('bonus_action');
    expect(afterCapture.sideToMove).toBe('white');
    expect(afterCapture.pendingBonusAction).toEqual({
      kind: 'bloodbound_retreat',
      pieceId: 'wr',
      square: 'd5',
    });

    // Only d4 (1 square toward White home rank 1) is legal in bonus_action.
    const retreatMoves = getLegalMovesForSquare(afterCapture, 'd5');
    expect(retreatMoves).toHaveLength(1);
    expect(retreatMoves[0].to).toBe('d4');
    expect(retreatMoves[0].specialAction).toBe('bloodbound_retreat');

    const afterRetreat = applyMove(afterCapture, retreatMoves[0]);
    expect(afterRetreat.turnPhase).toBe('main_action');
    expect(afterRetreat.pendingBonusAction).toBeNull();
    expect(afterRetreat.sideToMove).toBe('black');
    expect(getPieceAt(afterRetreat.board, 'd4')?.id).toBe('wr');
  });

  it('works toward rank 8 for Black and forfeits retreat immediately when skipped (no delayed retreat, Errata E2)', () => {
    const state = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'a1' },
        { id: 'wp', type: 'pawn', side: 'white', position: 'd4', hasMoved: true },
        {
          id: 'br',
          type: 'rook',
          side: 'black',
          position: 'd7',
          mutation: 'bloodbound',
        },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
      ],
      'black'
    );

    const afterCapture = applyMove(
      state,
      findMove(getLegalMovesForSquare(state, 'd7'), 'd4')!
    );
    expect(afterCapture.turnPhase).toBe('bonus_action');
    expect(getLegalMovesForSquare(afterCapture, 'd4').map((m) => m.to)).toEqual([
      'd5', // toward Black home rank 8
    ]);

    // Skipping ends the turn and forfeits the retreat opportunity without storing any charge.
    const afterSkip = skipBonusAction(afterCapture);
    expect(afterSkip.turnPhase).toBe('main_action');
    expect(afterSkip.pendingBonusAction).toBeNull();
    expect(afterSkip.sideToMove).toBe('white');
    expect(getPieceAt(afterSkip.board, 'd4')?.id).toBe('br');

    // On Black's next non-capturing move, there is no stored retreat charge.
    const afterWhite = applyMove(
      afterSkip,
      findMove(getLegalMovesForSquare(afterSkip, 'a1'), 'a2')!
    );
    const afterBlackQuiet = applyMove(
      afterWhite,
      findMove(getLegalMovesForSquare(afterWhite, 'd4'), 'e4')!
    );
    expect(afterBlackQuiet.turnPhase).toBe('main_action');
    expect(afterBlackQuiet.sideToMove).toBe('white');
  });

  it('does not allow retreat onto an occupied square, into check, or producing check/discovered check (Spec 6.1, Errata E9)', () => {
    // Case 1: Retreat square is occupied -> no retreat opportunity, turn ends directly.
    const occupiedRetreat = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      { id: 'wp_block', type: 'pawn', side: 'white', position: 'd4', hasMoved: true },
      {
        id: 'wr',
        type: 'rook',
        side: 'white',
        position: 'a5',
        mutation: 'bloodbound',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);
    const afterOccupied = applyMove(
      occupiedRetreat,
      findMove(getLegalMovesForSquare(occupiedRetreat, 'a5'), 'd5')!
    );
    expect(afterOccupied.turnPhase).toBe('main_action');
    expect(afterOccupied.sideToMove).toBe('black');

    // Case 2: Retreat would uncover a discovered check from White Bishop a1 -> Black King h8!
    // White Queen at c5 captures Black Pawn at d5 (on d5, blocking Bishop a2 -> King g8? Let's use a2-g8 diagonal: a2 Bishop, d5 Queen, g8 Black King).
    const discoveredCheckSetup = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'h1' },
      { id: 'wb', type: 'bishop', side: 'white', position: 'a2' },
      {
        id: 'wq',
        type: 'queen',
        side: 'white',
        position: 'c5',
        mutation: 'bloodbound',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'g8' },
    ]);
    const afterDiscoveredSetup = applyMove(
      discoveredCheckSetup,
      findMove(getLegalMovesForSquare(discoveredCheckSetup, 'c5'), 'd5')!
    );
    // Retreating d5->d4 would uncover Bishop a2 -> Black King g8 (discovered check)!
    // So retreat is illegal -> 0 legal retreat moves -> turn ends cleanly.
    expect(afterDiscoveredSetup.turnPhase).toBe('main_action');
    expect(afterDiscoveredSetup.sideToMove).toBe('black');
  });

  it('prevents a Bloodbound Pawn that retreated back to its starting rank from double-stepping (Errata E7)', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wp',
        type: 'pawn',
        side: 'white',
        position: 'd2',
        mutation: 'bloodbound',
      },
      { id: 'bp', type: 'pawn', side: 'black', position: 'e3', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    // Pawn captures d2 -> e3, then retreats e3 -> e2 (back onto rank 2).
    const afterCapture = applyMove(
      state,
      findMove(getLegalMovesForSquare(state, 'd2'), 'e3')!
    );
    expect(afterCapture.turnPhase).toBe('bonus_action');
    const afterRetreat = applyMove(
      afterCapture,
      findMove(getLegalMovesForSquare(afterCapture, 'e3'), 'e2', 'bloodbound_retreat')!
    );

    const retreatedPawn = getPieceAt(afterRetreat.board, 'e2');
    expect(retreatedPawn?.hasMoved).toBe(true);

    const afterBlack = applyMove(
      afterRetreat,
      findMove(getLegalMovesForSquare(afterRetreat, 'h8'), 'g8')!
    );

    // Back on rank 2, it can only single-step to e3, NOT double-step to e4.
    const nextTargets = getLegalMovesForSquare(afterBlack, 'e2').map(
      (m) => m.to
    );
    expect(nextTargets).toEqual(['e3']);
  });
});

describe('Phase 3: Forbidden Combinations & Persistence (Errata E3 & E8)', () => {
  it('explicitly rejects bloodbound + phantom_knight across creation and mutation/variant assignment (Errata E3)', () => {
    expect(() =>
      createCustomGameState([
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        {
          id: 'wn',
          type: 'knight',
          side: 'white',
          position: 'b1',
          variant: 'phantom_knight',
          mutation: 'bloodbound',
        },
        { id: 'bk', type: 'king', side: 'black', position: 'e8' },
      ])
    ).toThrow(/Errata E3/i);

    const withPhantom = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wn',
        type: 'knight',
        side: 'white',
        position: 'b1',
        variant: 'phantom_knight',
      },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    expect(() => assignPieceMutation(withPhantom, 'b1', 'bloodbound')).toThrow(
      /Errata E3/i
    );

    const withBloodbound = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wn',
        type: 'knight',
        side: 'white',
        position: 'b1',
        mutation: 'bloodbound',
      },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    expect(() =>
      assignPieceVariant(withBloodbound, 'b1', 'phantom_knight')
    ).toThrow(/Errata E3/i);
  });

  it('preserves existing mutation and scar on variant replacement and keeps Siege Rook unused when skipping Bloodbound retreat (Errata E8)', () => {
    // Knight with Wounded Knight scar receives Phantom Knight variant -> keeps Wounded Knight scar.
    const wounded = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      {
        id: 'wn',
        type: 'knight',
        side: 'white',
        position: 'b1',
        scar: 'wounded_knight',
      },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    const upgraded = assignPieceVariant(wounded, 'b1', 'phantom_knight');
    const upgradedKnight = getPieceAt(upgraded.board, 'b1');
    expect(upgradedKnight?.variant).toBe('phantom_knight');
    expect(upgradedKnight?.scar).toBe('wounded_knight');

    // Rook with Bloodbound mutation receives Siege Rook variant -> keeps Bloodbound mutation.
    const bloodRook = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wr',
        type: 'rook',
        side: 'white',
        position: 'd1',
        mutation: 'bloodbound',
      },
      { id: 'bp1', type: 'pawn', side: 'black', position: 'd4', hasMoved: true },
      { id: 'bp2', type: 'pawn', side: 'black', position: 'd7' },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);
    const siegeBlood = assignPieceVariant(bloodRook, 'd1', 'siege_rook');
    expect(getPieceAt(siegeBlood.board, 'd1')?.variant).toBe('siege_rook');
    expect(getPieceAt(siegeBlood.board, 'd1')?.mutation).toBe('bloodbound');

    // Normal capture triggers Bloodbound retreat; skipping it does NOT burn Siege Breaker!
    const afterNormalCapture = applyMove(
      siegeBlood,
      findMove(getLegalMovesForSquare(siegeBlood, 'd1'), 'd4')!
    );
    expect(afterNormalCapture.pendingBonusAction?.kind).toBe(
      'bloodbound_retreat'
    );
    const afterSkip = skipBonusAction(afterNormalCapture);
    expect(getPieceAt(afterSkip.board, 'd4')?.abilityState.abilityUsed).toBe(
      false
    );
  });

  it('rejects wounded_knight scar on non-Knight pieces', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wr', type: 'rook', side: 'white', position: 'a1' },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);

    expect(() => assignPieceScar(state, 'a1', 'wounded_knight')).toThrow();
  });
});

describe('Phase 3: Wounded Knight Scar (Errata E6 & Spec 6.2)', () => {
  it('blocks L-moves when either orthogonal path square is occupied and allows L-moves when clear', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wwk',
        type: 'knight',
        side: 'white',
        position: 'd4',
        scar: 'wounded_knight',
      },
      // Blocks step 1 upward (d5) -> blocks c6 and e6
      { id: 'wp_block', type: 'pawn', side: 'white', position: 'd5', hasMoved: true },
      // Blocks step 2 rightward (f4) -> blocks g5 and g3
      { id: 'bp_block', type: 'pawn', side: 'black', position: 'f4', hasMoved: true },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    const targets = getLegalMovesForSquare(state, 'd4').map((m) => m.to);
    expect(targets).not.toContain('c6');
    expect(targets).not.toContain('e6');
    expect(targets).not.toContain('g5');
    expect(targets).not.toContain('g3');

    // Downward (d3, d2 empty) -> c2 and e2 ARE legal; leftward (c4, b4 empty) -> b5 and b3 ARE legal.
    expect(targets).toContain('c2');
    expect(targets).toContain('e2');
    expect(targets).toContain('b5');
    expect(targets).toContain('b3');
  });

  it('prevents a blocked Wounded Knight from giving check through pieces', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'c6' },
      { id: 'wp', type: 'pawn', side: 'white', position: 'd5', hasMoved: true },
      {
        id: 'bwk',
        type: 'knight',
        side: 'black',
        position: 'd4',
        scar: 'wounded_knight',
      },
      { id: 'bk', type: 'king', side: 'black', position: 'h8' },
    ]);

    // Pawn at d5 blocks d4->d5->d6->c6 path, so White King at c6 is NOT in check.
    expect(state.isInCheck).toBe(false);
    expect(state.status).toBe('playing');
  });

  it('allows 1-square orthogonal step to empty squares only, forbidding capture, check, and self-check', () => {
    const state = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'a1' },
      {
        id: 'wwk',
        type: 'knight',
        side: 'white',
        position: 'd4',
        scar: 'wounded_knight',
      },
      // Enemy pawn adjacent at d5 -> cannot capture via wounded_step
      { id: 'bp', type: 'pawn', side: 'black', position: 'd5', hasMoved: true },
      // Black King at g5: stepping d4 -> e4 puts Black King at g5 in L-check from e4 (forbidden)!
      { id: 'bk', type: 'king', side: 'black', position: 'g5' },
    ]);

    const moves = getLegalMovesForSquare(state, 'd4');
    const stepMoves = moves.filter((m) => m.specialAction === 'wounded_step');
    const stepTargets = stepMoves.map((m) => m.to);

    expect(stepTargets).not.toContain('d5'); // occupied by enemy pawn (no capture)
    expect(stepTargets).not.toContain('e4'); // e4 would give check to Black King on g5
    expect(stepTargets).toContain('c4');
    expect(stepTargets).toContain('d3');
  });
});

describe('Phase 3: Repetition Key with Mutation & Scar (Errata E10)', () => {
  it('differentiates repetitionKey when mutation or scar differs', () => {
    const base = createCustomGameState([
      { id: 'wk', type: 'king', side: 'white', position: 'e1' },
      { id: 'wn', type: 'knight', side: 'white', position: 'b1' },
      { id: 'bk', type: 'king', side: 'black', position: 'e8' },
    ]);
    const blood = assignPieceMutation(base, 'b1', 'bloodbound');
    const wounded = assignPieceScar(base, 'b1', 'wounded_knight');
    const both = assignPieceScar(blood, 'b1', 'wounded_knight');

    const kBase = buildRepetitionKey(base.board, 'white');
    const kBlood = buildRepetitionKey(blood.board, 'white');
    const kWounded = buildRepetitionKey(wounded.board, 'white');
    const kBoth = buildRepetitionKey(both.board, 'white');

    expect(new Set([kBase, kBlood, kWounded, kBoth]).size).toBe(4);
  });
});
