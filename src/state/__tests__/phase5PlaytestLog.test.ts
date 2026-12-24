import { describe, expect, it } from 'vitest';
import {
  createCustomGameState,
  getAllLegalMoves,
  getAllPieces,
} from '../../core/engine';
import {
  applyBattleMove,
  chooseRewardAndAdvance,
  createBasePlayerArmy,
  createBattleGameState,
  createNewRunState,
  resolveBattleEnd,
  serializePlaytestLog,
  skipBattleBonus,
  startDrawRematch,
} from '../index';
import type { RunState } from '../types';

describe('Phase 5: Full Board 16v16 & Playtest Log Export (Errata E13 & E14)', () => {
  it('validates Full 16v16 formations across all 3 battles (16 pieces per side, no opening check or capture)', () => {
    const fullArmy = createBasePlayerArmy('full_16v16');
    expect(fullArmy).toHaveLength(16);

    for (const battleNum of [1, 2, 3] as const) {
      const state = createBattleGameState(fullArmy, battleNum, 'full_16v16');
      expect(getAllPieces(state.board, 'white')).toHaveLength(16);
      expect(getAllPieces(state.board, 'black')).toHaveLength(16);
      expect(state.status).toBe('playing');
      expect(state.isInCheck).toBe(false);

      const whiteMoves = getAllLegalMoves(state, 'white');
      expect(whiteMoves.length).toBeGreaterThan(0);
      expect(whiteMoves.every((m) => !m.capturedPieceId)).toBe(true);
    }
  });

  it('logs moves, board snapshots, captures, Guardian stats, AI timing, rewards, rematch, and exports valid JSON', () => {
    let run = createNewRunState({
      debugVariant: 'guardian_pawn',
      boardMode: 'full_16v16',
      runId: 'playtest-log-test',
      nowMs: 1_000,
    });

    expect(run.playtestLog).not.toBeNull();
    expect(run.playtestLog?.boardMode).toBe('full_16v16');
    expect(run.playtestLog?.startingVariant).toBe('guardian_pawn');

    // Play a White move: d2 -> d3 (actually d2 is guardian_pawn protecting d1 Queen!).
    const gState = run.currentGameState!;
    const whiteMove = getAllLegalMoves(gState).find(
      (m) => m.from === 'e2' && m.to === 'e4'
    )!;
    run = applyBattleMove(run, whiteMove);

    // Play a Black move with recorded AI response time.
    const blackMove = getAllLegalMoves(run.currentGameState!).find(
      (m) => m.from === 'b8' && m.to === 'c6'
    )!;
    run = applyBattleMove(run, blackMove, 145);

    const b1Log = run.playtestLog!.battles[0];
    expect(b1Log.moveHistory).toHaveLength(2);
    expect(b1Log.moveHistory[0].boardStateAfter.length).toBe(32);
    expect(b1Log.moveHistory[1].aiResponseTimeMs).toBe(145);
    // Guardian Pawn on d2 protected Queen on d1 on White's turn, and Black's d7 Guardian Pawn protected d8 Queen on Black's turn!
    expect(b1Log.guardianProtectionStats.activeProtectionTurns).toBe(2);

    // Verify skipping a Bloodbound bonus logs ability activation.
    const customBlood = createCustomGameState([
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
    let bloodRun: RunState = {
      ...run,
      currentGameState: customBlood,
    };
    const cap = getAllLegalMoves(customBlood).find(
      (m) => m.from === 'd2' && m.to === 'd5'
    )!;
    bloodRun = applyBattleMove(bloodRun, cap);
    expect(bloodRun.currentGameState?.turnPhase).toBe('bonus_action');
    bloodRun = skipBattleBonus(bloodRun);

    const latestLog = bloodRun.playtestLog!.battles[0];
    expect(latestLog.captureHistory).toHaveLength(1);
    expect(latestLog.abilityActivations).toContain('skip_bloodbound_retreat');

    // Verify draw rematch + reward selection logging + JSON serialization.
    const stalemateGame = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'f6' },
        { id: 'wq', type: 'queen', side: 'white', position: 'g6' },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
      ],
      'black'
    );
    const drawResolved = resolveBattleEnd(
      { ...bloodRun, currentGameState: stalemateGame },
      5_000
    );
    expect(drawResolved.phase).toBe('draw_rematch');
    expect(drawResolved.playtestLog!.battles[0].drawAndRematch.endedInDraw).toBe(
      true
    );
    expect(
      drawResolved.playtestLog!.battles[0].drawAndRematch.rematchTriggered
    ).toBe(true);

    const rematched = startDrawRematch(drawResolved, 6_000);
    expect(rematched.playtestLog!.battles).toHaveLength(2);
    expect(rematched.playtestLog!.battles[1].isRematch).toBe(true);

    // Simulate winning Battle 1 on rematch (with surviving Knights so no scar prompt) and choosing a reward.
    const wonGame = createCustomGameState(
      [
        { id: 'wk', type: 'king', side: 'white', position: 'f6' },
        { id: 'wq', type: 'queen', side: 'white', position: 'g7' },
        { id: 'w-knight-b1', type: 'knight', side: 'white', position: 'b1' },
        { id: 'w-knight-g1', type: 'knight', side: 'white', position: 'g1' },
        { id: 'bk', type: 'king', side: 'black', position: 'h8' },
      ],
      'black'
    );
    const wonResolved = resolveBattleEnd(
      { ...rematched, currentGameState: wonGame },
      10_000
    );
    const advanced = chooseRewardAndAdvance(
      wonResolved,
      { kind: 'mutation', pieceId: 'w-queen-d1' },
      11_000
    );

    const json = serializePlaytestLog(advanced.playtestLog!);
    const parsed = JSON.parse(json) as typeof advanced.playtestLog;
    expect(parsed?.runId).toBe('playtest-log-test');
    expect(parsed?.battles).toHaveLength(3); // B1, B1 rematch, B2 started
    expect(parsed?.battles[1].rewardSelected).toEqual({
      kind: 'mutation',
      pieceId: 'w-queen-d1',
    });
    expect(parsed?.battles[1].battleDurationMs).toBe(4000);
  });
});
