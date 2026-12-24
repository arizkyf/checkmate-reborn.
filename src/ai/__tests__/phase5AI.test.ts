import { describe, expect, it } from 'vitest';
import {
  applyMove,
  createCustomGameState,
  getAllLegalMoves,
  getPieceAt,
} from '../../core/engine';
import { createBasePlayerArmy, createBattleGameState } from '../../state';
import { chooseBestAIAction, MATE_SCORE } from '../index';

describe('Phase 5: Custom AI Engine (Spec Part 8)', () => {
  it('always returns a legal move from the shared rules engine and finishes under 3s on Full 16v16 board', () => {
    const army = createBasePlayerArmy('full_16v16');
    const state = createBattleGameState(army, 1, 'full_16v16');

    // Play 1 White move (e2 -> e4) so Black AI responds on a full 16v16 board.
    const whiteMove = getAllLegalMoves(state).find(
      (m) => m.from === 'e2' && m.to === 'e4'
    )!;
    const afterWhite = applyMove(state, whiteMove);

    const result = chooseBestAIAction(afterWhite, {
      maxDepth: 3,
      maxTimeMs: 2400,
    });
    expect(result).not.toBeNull();
    expect(result!.elapsedMs).toBeLessThan(3000);
    const action = result!.action;
    expect(action.type).toBe('move');

    if (action.type === 'move') {
      const legalMoves = getAllLegalMoves(afterWhite);
      expect(
        legalMoves.some(
          (m) =>
            m.from === action.move.from &&
            m.to === action.move.to
        )
      ).toBe(true);
    }
  });

  it('finds immediate checkmate (Mate-in-1) and forced Mate-in-2 (Spec 8.3)', () => {
    // Mate-in-1 for Black: Queen h5 -> h2# supported by Bishop c7.
    const mateIn1 = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'h1' },
        { id: 'wp', type: 'pawn', side: 'white', position: 'g2', hasMoved: true },
        { id: 'bk', type: 'king', side: 'black', position: 'a8' },
        { id: 'bq', type: 'queen', side: 'black', position: 'h5' },
        { id: 'bb', type: 'bishop', side: 'black', position: 'c7' },
      ],
      'black'
    );
    const res1 = chooseBestAIAction(mateIn1, { maxDepth: 3, maxTimeMs: 2400 })!;
    expect(res1.action.type).toBe('move');
    if (res1.action.type === 'move') {
      const after = applyMove(mateIn1, res1.action.move);
      expect(after.status).toBe('checkmate');
      expect(after.winner).toBe('black');
    }

    // Forced Mate-in-2 for Black (no Mate-in-1 exists):
    // White: King g1, Pawns f2, g2, h2, Rook a1.
    // Black: King a8, Queen h4, Rook e2.
    // 1... Qh4xf2+ forces 2. Kg1-h1 (only legal move), then 2... Qf2xg2# (protected by Re2)!
    const mateIn2 = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'g1' },
        { id: 'wpf', type: 'pawn', side: 'white', position: 'f2' },
        { id: 'wpg', type: 'pawn', side: 'white', position: 'g2' },
        { id: 'wph', type: 'pawn', side: 'white', position: 'h2' },
        { id: 'wr', type: 'rook', side: 'white', position: 'a1' },
        { id: 'bk', type: 'king', side: 'black', position: 'b8' },
        { id: 'bq', type: 'queen', side: 'black', position: 'h4' },
        { id: 'br', type: 'rook', side: 'black', position: 'e2' },
      ],
      'black'
    );

    const res2 = chooseBestAIAction(mateIn2, { maxDepth: 3, maxTimeMs: 2400 })!;
    expect(res2.elapsedMs).toBeLessThan(3000);
    expect(res2.depthReached).toBeGreaterThanOrEqual(3);
    expect(res2.score).toBeGreaterThanOrEqual(MATE_SCORE - 10);
    expect(res2.action.type).toBe('move');
    if (res2.action.type === 'move') {
      expect(res2.action.move.from).toBe('h4');
      expect(res2.action.move.to).toBe('f2');
      // Verify the chosen first move forces mate after White's only response.
      const afterBlack1 = applyMove(mateIn2, res2.action.move);
      expect(afterBlack1.isInCheck).toBe(true);
      const whiteResponses = getAllLegalMoves(afterBlack1);
      expect(whiteResponses).toHaveLength(1);

      const afterWhite1 = applyMove(afterBlack1, whiteResponses[0]);
      const resBlack2 = chooseBestAIAction(afterWhite1, {
        maxDepth: 2,
        maxTimeMs: 1500,
      })!;
      expect(resBlack2.action.type).toBe('move');
      if (resBlack2.action.type === 'move') {
        const finalState = applyMove(afterWhite1, resBlack2.action.move);
        expect(finalState.status).toBe('checkmate');
        expect(finalState.winner).toBe('black');
      }
    }
  });

  it('captures hanging high-value piece and legally utilizes Siege Breaker', () => {
    const siegeState = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'a1' },
        { id: 'wp', type: 'pawn', side: 'white', position: 'd5', hasMoved: true },
        { id: 'wq', type: 'queen', side: 'white', position: 'd2' },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
        {
          id: 'bsr',
          type: 'rook',
          side: 'black',
          position: 'd8',
          variant: 'siege_rook',
        },
      ],
      'black'
    );

    const res = chooseBestAIAction(siegeState, { maxDepth: 2, maxTimeMs: 2000 })!;
    expect(res.action.type).toBe('move');
    if (res.action.type === 'move') {
      expect(res.action.move.from).toBe('d8');
      expect(res.action.move.to).toBe('d2');
      expect(res.action.move.specialAction).toBe('siege_breaker');
    }
  });

  it('handles bonus_action (Phantom Step / Bloodbound Retreat) cleanly without illegal moves', () => {
    // Black Bloodbound Rook captures on d2 where White Bishop on a5 attacks d2!
    // Retreating d2 -> d3 escapes the Bishop on a5!
    const state = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'a1' },
        { id: 'wb', type: 'bishop', side: 'white', position: 'a5' },
        { id: 'wp', type: 'pawn', side: 'white', position: 'd2' },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
        {
          id: 'bbr',
          type: 'rook',
          side: 'black',
          position: 'd7',
          mutation: 'bloodbound',
        },
      ],
      'black'
    );

    const captureMove = getAllLegalMoves(state).find(
      (m) => m.from === 'd7' && m.to === 'd2'
    )!;
    const afterCapture = applyMove(state, captureMove);
    expect(afterCapture.turnPhase).toBe('bonus_action');
    expect(afterCapture.sideToMove).toBe('black');

    const bonusDecision = chooseBestAIAction(afterCapture, {
      maxDepth: 2,
      maxTimeMs: 1500,
    })!;
    expect(bonusDecision.action.type).toBe('move');
    if (bonusDecision.action.type === 'move') {
      expect(bonusDecision.action.move.specialAction).toBe(
        'bloodbound_retreat'
      );
      expect(bonusDecision.action.move.to).toBe('d3');
      const afterBonus = applyMove(afterCapture, bonusDecision.action.move);
      expect(afterBonus.turnPhase).toBe('main_action');
      expect(getPieceAt(afterBonus.board, 'd3')?.id).toBe('bbr');
    }
  });
});
