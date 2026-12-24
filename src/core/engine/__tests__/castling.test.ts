import { describe, expect, it } from 'vitest';
import { createBasePlayerArmy, createBattleGameState } from '../../../state';
import {
  applyMove,
  buildRepetitionKey,
  createCustomGameState,
  getLegalMovesForSquare,
  getPieceAt,
} from '../index';

describe('Castling (O-O and O-O-O) when castlingEnabled is true', () => {
  it('enables castling in full_16v16 battles and keeps it disabled in prototype_8v8', () => {
    const fullState = createBattleGameState(
      createBasePlayerArmy('full_16v16'),
      1,
      'full_16v16'
    );
    const protoState = createBattleGameState(
      createBasePlayerArmy('prototype_8v8'),
      1,
      'prototype_8v8'
    );

    expect(fullState.castlingEnabled).toBe(true);
    expect(protoState.castlingEnabled).toBe(false);
  });

  it('executes White kingside (O-O) and queenside (O-O-O) castling and moves both King and Rook', () => {
    const base = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        { id: 'wra', type: 'rook', side: 'white', position: 'a1' },
        { id: 'wrh', type: 'rook', side: 'white', position: 'h1' },
        { id: 'bk', type: 'king', side: 'black', position: 'e8' },
      ],
      'white',
      0,
      { castlingEnabled: true }
    );

    const kingMoves = getLegalMovesForSquare(base, 'e1');
    const shortCastle = kingMoves.find(
      (m) => m.to === 'g1' && m.specialAction === 'castling_kingside'
    )!;
    const longCastle = kingMoves.find(
      (m) => m.to === 'c1' && m.specialAction === 'castling_queenside'
    )!;

    expect(shortCastle).toBeDefined();
    expect(longCastle).toBeDefined();

    const afterShort = applyMove(base, shortCastle);
    expect(getPieceAt(afterShort.board, 'g1')?.id).toBe('wk');
    expect(getPieceAt(afterShort.board, 'f1')?.id).toBe('wrh');
    expect(getPieceAt(afterShort.board, 'f1')?.hasMoved).toBe(true);
    expect(getPieceAt(afterShort.board, 'h1')).toBeNull();

    const afterLong = applyMove(base, longCastle);
    expect(getPieceAt(afterLong.board, 'c1')?.id).toBe('wk');
    expect(getPieceAt(afterLong.board, 'd1')?.id).toBe('wra');
    expect(getPieceAt(afterLong.board, 'd1')?.hasMoved).toBe(true);
    expect(getPieceAt(afterLong.board, 'a1')).toBeNull();
  });

  it('executes Black kingside and queenside castling', () => {
    const base = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        { id: 'bk', type: 'king', side: 'black', position: 'e8' },
        { id: 'bra', type: 'rook', side: 'black', position: 'a8' },
        { id: 'brh', type: 'rook', side: 'black', position: 'h8' },
      ],
      'black',
      0,
      { castlingEnabled: true }
    );

    const kingMoves = getLegalMovesForSquare(base, 'e8');
    const shortCastle = kingMoves.find(
      (m) => m.to === 'g8' && m.specialAction === 'castling_kingside'
    )!;
    const longCastle = kingMoves.find(
      (m) => m.to === 'c8' && m.specialAction === 'castling_queenside'
    )!;

    const afterShort = applyMove(base, shortCastle);
    expect(getPieceAt(afterShort.board, 'g8')?.id).toBe('bk');
    expect(getPieceAt(afterShort.board, 'f8')?.id).toBe('brh');

    const afterLong = applyMove(base, longCastle);
    expect(getPieceAt(afterLong.board, 'c8')?.id).toBe('bk');
    expect(getPieceAt(afterLong.board, 'd8')?.id).toBe('bra');
  });

  it('forbids castling when blocked, moved, in check, or passing through/into attacked squares (while allowing b1 attacked on O-O-O)', () => {
    // Passing through f1 attacked by Black Rook f8 -> O-O illegal, O-O-O still legal.
    // Also b1 attacked by Black Rook b8 -> O-O-O STILL legal in standard chess!
    const state = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        { id: 'wra', type: 'rook', side: 'white', position: 'a1' },
        { id: 'wrh', type: 'rook', side: 'white', position: 'h1' },
        { id: 'brf', type: 'rook', side: 'black', position: 'f8' },
        { id: 'brb', type: 'rook', side: 'black', position: 'b8' },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
      ],
      'white',
      0,
      { castlingEnabled: true }
    );
    const targets = getLegalMovesForSquare(state, 'e1').map((m) => m.to);
    expect(targets).not.toContain('g1'); // f1 attacked
    expect(targets).toContain('c1'); // b1 attacked does NOT block O-O-O

    // In check -> neither castling legal.
    const inCheck = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        { id: 'wra', type: 'rook', side: 'white', position: 'a1' },
        { id: 'wrh', type: 'rook', side: 'white', position: 'h1' },
        { id: 'bre', type: 'rook', side: 'black', position: 'e8' },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
      ],
      'white',
      0,
      { castlingEnabled: true }
    );
    const checkTargets = getLegalMovesForSquare(inCheck, 'e1').map((m) => m.to);
    expect(checkTargets).not.toContain('g1');
    expect(checkTargets).not.toContain('c1');

    // Moved rook on h1 -> O-O illegal, O-O-O still legal.
    const rookMoved = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        { id: 'wra', type: 'rook', side: 'white', position: 'a1' },
        {
          id: 'wrh',
          type: 'rook',
          side: 'white',
          position: 'h1',
          hasMoved: true,
        },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
      ],
      'white',
      0,
      { castlingEnabled: true }
    );
    const movedRookTargets = getLegalMovesForSquare(rookMoved, 'e1').map(
      (m) => m.to
    );
    expect(movedRookTargets).not.toContain('g1');
    expect(movedRookTargets).toContain('c1');
  });

  it('includes castling rights in repetitionKey when castlingEnabled is true', () => {
    const unmoved = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        { id: 'wrh', type: 'rook', side: 'white', position: 'h1' },
        { id: 'bk', type: 'king', side: 'black', position: 'e8' },
      ],
      'white',
      0,
      { castlingEnabled: true }
    );
    const movedRook = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'e1' },
        {
          id: 'wrh',
          type: 'rook',
          side: 'white',
          position: 'h1',
          hasMoved: true,
        },
        { id: 'bk', type: 'king', side: 'black', position: 'e8' },
      ],
      'white',
      0,
      { castlingEnabled: true }
    );

    expect(buildRepetitionKey(unmoved.board, 'white', true)).not.toBe(
      buildRepetitionKey(movedRook.board, 'white', true)
    );
  });
});
