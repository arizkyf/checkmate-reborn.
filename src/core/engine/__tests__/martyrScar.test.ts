import { describe, expect, it } from 'vitest';
import { createCustomGameState, applyMove } from '../gameState';
import { getPieceAt } from '../board';

describe('Martyr Scar mutual destruction', () => {
  it('destroys both the martyr piece and a non-King attacker on capture', () => {
    const state = createCustomGameState(
      [
        { id: 'w-king', type: 'king', side: 'white', position: 'e1' },
        {
          id: 'w-knight',
          type: 'knight',
          side: 'white',
          position: 'd4',
          scar: 'martyr_scar',
        },
        { id: 'b-king', type: 'king', side: 'black', position: 'e8' },
        { id: 'b-rook', type: 'rook', side: 'black', position: 'd7' },
      ],
      'black'
    );

    const next = applyMove(state, {
      from: 'd7',
      to: 'd4',
      pieceId: 'b-rook',
      pieceType: 'rook',
      side: 'black',
    });

    expect(getPieceAt(next.board, 'd4')).toBeNull();
    expect(getPieceAt(next.board, 'd7')).toBeNull();
    expect(next.sideToMove).toBe('white');
    expect(next.turnPhase).toBe('main_action');
  });

  it('does not destroy the attacking King when it captures a martyr piece', () => {
    const state = createCustomGameState(
      [
        { id: 'w-king', type: 'king', side: 'white', position: 'a1' },
        {
          id: 'w-pawn',
          type: 'pawn',
          side: 'white',
          position: 'd7',
          scar: 'martyr_scar',
        },
        { id: 'b-king', type: 'king', side: 'black', position: 'e8' },
      ],
      'black'
    );

    const next = applyMove(state, {
      from: 'e8',
      to: 'd7',
      pieceId: 'b-king',
      pieceType: 'king',
      side: 'black',
    });

    const kingAfter = getPieceAt(next.board, 'd7');
    expect(kingAfter?.id).toBe('b-king');
    expect(kingAfter?.type).toBe('king');
  });

  it('skips bonus actions (e.g. bloodbound_retreat) when attacker is destroyed by martyr_scar', () => {
    const state = createCustomGameState(
      [
        { id: 'w-king', type: 'king', side: 'white', position: 'e1' },
        {
          id: 'w-pawn',
          type: 'pawn',
          side: 'white',
          position: 'd4',
          scar: 'martyr_scar',
        },
        { id: 'b-king', type: 'king', side: 'black', position: 'e8' },
        {
          id: 'b-rook',
          type: 'rook',
          side: 'black',
          position: 'd7',
          mutation: 'bloodbound',
        },
      ],
      'black'
    );

    const next = applyMove(state, {
      from: 'd7',
      to: 'd4',
      pieceId: 'b-rook',
      pieceType: 'rook',
      side: 'black',
    });

    expect(getPieceAt(next.board, 'd4')).toBeNull();
    expect(next.turnPhase).toBe('main_action');
    expect(next.pendingBonusAction).toBeNull();
    expect(next.sideToMove).toBe('white');
  });
});