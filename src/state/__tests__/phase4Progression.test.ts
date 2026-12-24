import { describe, expect, it } from 'vitest';
import {
  createCustomGameState,
  getAllLegalMoves,
  getAllPieces,
  getPieceAt,
} from '../../core/engine';
import {
  applyRewardSelection,
  BATTLE_DEFINITIONS,
  chooseRewardAndAdvance,
  createBasePlayerArmy,
  createBattleGameState,
  createNewRunState,
  getAvailableRewards,
  loadRunState,
  resolveBattleEnd,
  RUN_STORAGE_KEY,
  saveRunState,
  selectScarKnight,
  startDrawRematch,
} from '../index';
import type { RosterPiece, RunState } from '../types';

function makeWinningBattleGameState(
  army: readonly RosterPiece[],
  missingKnightIds: string[] = []
) {
  const specs = army
    .filter((p) => !missingKnightIds.includes(p.id))
    .map((p) => ({
      id: p.id,
      type: p.type,
      side: 'white' as const,
      position: p.startingPosition,
      variant: p.variant,
      mutation: p.mutation,
      scar: p.scar,
      abilityState: { abilityUsed: true, remainingCharges: 0 },
    }));

  // Replace positions cleanly for a checkmated Black King in corner h8
  // by placing White Queen at g7 and White King at f6, plus remaining surviving army pieces safely.
  const filtered = specs.map((p) => {
    if (p.type === 'queen') return { ...p, position: 'g7' as const };
    if (p.type === 'king') return { ...p, position: 'f6' as const };
    return p;
  });

  return createCustomGameState(
    [...filtered, { id: 'bk', type: 'king', side: 'black', position: 'h8' }],
    'black'
  );
}

describe('Phase 4: Battle Formations & Starting Variant', () => {
  it('validates all 3 battle enemy formations (8 pieces, no opening check or free capture)', () => {
    const baseArmy = createBasePlayerArmy();

    for (const battleNum of [1, 2, 3] as const) {
      const state = createBattleGameState(baseArmy, battleNum);
      expect(getAllPieces(state.board, 'white')).toHaveLength(8);
      expect(getAllPieces(state.board, 'black')).toHaveLength(8);
      expect(state.status).toBe('playing');
      expect(state.isInCheck).toBe(false);

      const whiteMoves = getAllLegalMoves(state, 'white');
      expect(whiteMoves.length).toBeGreaterThan(0);
      expect(whiteMoves.every((m) => !m.capturedPieceId)).toBe(true);
    }
  });

  it('selects random starting variant in normal mode and exact variant in debug mode (Errata E12)', () => {
    const r0 = createNewRunState({ rng: () => 0.0 });
    const r1 = createNewRunState({ rng: () => 0.4 });
    const r2 = createNewRunState({ rng: () => 0.9 });

    expect(r0.startingVariant).toBe('phantom_knight');
    expect(r1.startingVariant).toBe('guardian_pawn');
    expect(r2.startingVariant).toBe('siege_rook');
    expect(r0.isDebugStartingVariant).toBe(false);

    const debugRun = createNewRunState({ debugVariant: 'siege_rook' });
    expect(debugRun.startingVariant).toBe('siege_rook');
    expect(debugRun.isDebugStartingVariant).toBe(true);
    expect(
      debugRun.army.find((p) => p.type === 'rook')?.variant
    ).toBe('siege_rook');
  });
});

describe('Phase 4: Battle Transitions & Scar Trigger (0, 1, 2 Knights)', () => {
  it('0 Knights captured: enters reward_selection directly with no scar applied', () => {
    const run = createNewRunState({ debugVariant: 'siege_rook' });
    const wonState = makeWinningBattleGameState(run.army, []);

    const resolved = resolveBattleEnd({ ...run, currentGameState: wonState });
    expect(resolved.phase).toBe('reward_selection');
    expect(resolved.capturedKnightIds).toEqual([]);
    expect(resolved.army.every((p) => p.scar === null)).toBe(true);
  });

  it('1 Knight captured: auto-applies wounded_knight to that Knight before reward_selection', () => {
    const run = createNewRunState({ debugVariant: 'siege_rook' });
    const wonState = makeWinningBattleGameState(run.army, ['w-knight-f1']);

    const resolved = resolveBattleEnd({ ...run, currentGameState: wonState });
    expect(resolved.phase).toBe('reward_selection');
    expect(resolved.capturedKnightIds).toEqual(['w-knight-f1']);
    expect(
      resolved.army.find((p) => p.id === 'w-knight-f1')?.scar
    ).toBe('wounded_knight');
    expect(
      resolved.army.find((p) => p.id === 'w-knight-b1')?.scar
    ).toBeNull();
  });

  it('2 Knights captured: enters scar_selection, applies scar to player choice, and transitions to reward_selection', () => {
    const run = createNewRunState({ debugVariant: 'siege_rook' });
    const wonState = makeWinningBattleGameState(run.army, [
      'w-knight-b1',
      'w-knight-f1',
    ]);

    const resolved = resolveBattleEnd({ ...run, currentGameState: wonState });
    expect(resolved.phase).toBe('scar_selection');
    expect(resolved.capturedKnightIds).toEqual(['w-knight-b1', 'w-knight-f1']);

    const afterScarChoice = selectScarKnight(resolved, 'w-knight-b1');
    expect(afterScarChoice.phase).toBe('reward_selection');
    expect(
      afterScarChoice.army.find((p) => p.id === 'w-knight-b1')?.scar
    ).toBe('wounded_knight');
    expect(
      afterScarChoice.army.find((p) => p.id === 'w-knight-f1')?.scar
    ).toBeNull();
  });

  it('resets captured pieces, hasMoved, and abilityUsed across battles while preserving variant, mutation, and scar (Spec 3.4)', () => {
    const run = createNewRunState({ debugVariant: 'siege_rook' });
    const wonState = makeWinningBattleGameState(run.army, ['w-knight-b1']);

    const resolved = resolveBattleEnd({ ...run, currentGameState: wonState });
    // Choose Bloodbound mutation on Queen d1 as reward -> advances to Battle 2.
    const battle2Run = chooseRewardAndAdvance(resolved, {
      kind: 'mutation',
      pieceId: 'w-queen-d1',
    });

    expect(battle2Run.phase).toBe('in_battle');
    expect(battle2Run.battleNumber).toBe(2);

    const b2Game = battle2Run.currentGameState!;
    // Captured Knight w-knight-b1 returned alive at b1 with its new scar!
    const revivedKnight = getPieceAt(b2Game.board, 'b1');
    expect(revivedKnight?.id).toBe('w-knight-b1');
    expect(revivedKnight?.scar).toBe('wounded_knight');
    expect(revivedKnight?.hasMoved).toBe(false);

    // Siege Rook abilityUsed reset to false, variant preserved.
    const rook = getPieceAt(b2Game.board, 'a1');
    expect(rook?.variant).toBe('siege_rook');
    expect(rook?.abilityState.abilityUsed).toBe(false);

    // Queen keeps Bloodbound mutation.
    const queen = getPieceAt(b2Game.board, 'd1');
    expect(queen?.mutation).toBe('bloodbound');
    expect(queen?.hasMoved).toBe(false);

    // Enemy formation matches Battle 2 (The Aggressor).
    expect(getAllPieces(b2Game.board, 'black')).toHaveLength(
      BATTLE_DEFINITIONS[2].enemyFormation.length
    );
  });

  it('ends run with run_victory after winning Battle 3', () => {
    const run = createNewRunState({ debugVariant: 'guardian_pawn' });
    const b3Run: RunState = {
      ...run,
      battleNumber: 3,
      currentGameState: makeWinningBattleGameState(run.army, []),
    };
    const resolved = resolveBattleEnd(b3Run);
    expect(resolved.phase).toBe('run_victory');
  });
});

describe('Phase 4: Reward Validity Filtering & Errata E3/E8', () => {
  it('omits Recovery when no piece has a scar and includes Recovery when scarred', () => {
    const cleanArmy = createBasePlayerArmy();
    const cleanRewards = getAvailableRewards(cleanArmy);
    expect(cleanRewards.map((r) => r.kind)).toEqual([
      'new_variant',
      'mutation',
    ]);

    const scarredArmy = cleanArmy.map((p) =>
      p.id === 'w-knight-b1' ? { ...p, scar: 'wounded_knight' as const } : p
    );
    const scarredRewards = getAvailableRewards(scarredArmy);
    expect(scarredRewards.map((r) => r.kind)).toEqual([
      'new_variant',
      'mutation',
      'recovery',
    ]);
  });

  it('excludes Phantom Knight from Bloodbound targets and preserves scar/mutation on variant replacement (Errata E3 & E8)', () => {
    const army = createBasePlayerArmy().map((p) => {
      if (p.id === 'w-knight-b1') {
        return { ...p, variant: 'phantom_knight' as const };
      }
      if (p.id === 'w-knight-f1') {
        return {
          ...p,
          mutation: 'bloodbound' as const,
          scar: 'wounded_knight' as const,
        };
      }
      return p;
    });

    const rewards = getAvailableRewards(army);
    const mutReward = rewards.find((r) => r.kind === 'mutation')!;
    expect(mutReward).toBeDefined();
    expect(mutReward.targets.map((t) => t.pieceId)).not.toContain(
      'w-knight-b1'
    );

    // New Variant must NOT offer phantom_knight to w-knight-f1 (already Bloodbound).
    const varReward = rewards.find((r) => r.kind === 'new_variant')!;
    expect(varReward.targets.map((t) => t.pieceId)).not.toContain(
      'w-knight-f1'
    );

    // Variant replacement on w-knight-b1 (with scar) keeps its scar intact (Errata E8).
    const knightWithScar = createBasePlayerArmy().map((p) =>
      p.id === 'w-knight-b1' ? { ...p, scar: 'wounded_knight' as const } : p
    );
    const afterVariant = applyRewardSelection(knightWithScar, {
      kind: 'new_variant',
      pieceId: 'w-knight-b1',
      variant: 'phantom_knight',
    });
    const updatedKnight = afterVariant.find((p) => p.id === 'w-knight-b1');
    expect(updatedKnight?.variant).toBe('phantom_knight');
    expect(updatedKnight?.scar).toBe('wounded_knight');
  });
});

describe('Phase 4: Draw & Rematch System and Persistence', () => {
  it('grants 1 rematch restoring battleStartSnapshot on first draw, and fails run on second draw (Spec 4.4)', () => {
    const baseRun = createNewRunState({ debugVariant: 'guardian_pawn' });
    // Simulate Battle 2 army carrying a mutation & scar at battle start.
    const armyWithEvolution = baseRun.army.map((p) => {
      if (p.id === 'w-queen-d1') return { ...p, mutation: 'bloodbound' as const };
      if (p.id === 'w-knight-b1') return { ...p, scar: 'wounded_knight' as const };
      return p;
    });
    const battle2Run: RunState = {
      ...baseRun,
      battleNumber: 2,
      army: armyWithEvolution,
      battleStartSnapshot: {
        battleNumber: 2,
        army: armyWithEvolution.map((p) => ({ ...p })),
      },
      rematchUsedForBattle: false,
      currentGameState: createCustomGameState(
        [
          { id: 'wk', type: 'king', side: 'white', position: 'f6' },
          { id: 'wq', type: 'queen', side: 'white', position: 'g6' },
          { id: 'bk', type: 'king', side: 'black', position: 'h8' },
        ],
        'black'
      ), // Stalemate draw
    };

    const firstDraw = resolveBattleEnd(battle2Run);
    expect(firstDraw.phase).toBe('draw_rematch');

    const rematched = startDrawRematch(firstDraw);
    expect(rematched.phase).toBe('in_battle');
    expect(rematched.rematchUsedForBattle).toBe(true);
    expect(rematched.battleNumber).toBe(2);
    expect(
      getPieceAt(rematched.currentGameState!.board, 'd1')?.mutation
    ).toBe('bloodbound');
    expect(
      getPieceAt(rematched.currentGameState!.board, 'b1')?.scar
    ).toBe('wounded_knight');

    // Second draw during rematch -> failed run!
    const secondDraw = resolveBattleEnd({
      ...rematched,
      currentGameState: createCustomGameState(
        [
          { id: 'wk', type: 'king', side: 'white', position: 'f6' },
          { id: 'wq', type: 'queen', side: 'white', position: 'g6' },
          { id: 'bk', type: 'king', side: 'black', position: 'h8' },
        ],
        'black'
      ),
    });
    expect(secondDraw.phase).toBe('run_failed');
  });

  it('persists and restores RunState in localStorage without changing startingVariant', () => {
    const store = new Map<string, string>();
    const mockWindow = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    };
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = mockWindow;

    try {
      const run = createNewRunState({
        debugVariant: 'phantom_knight',
        runId: 'test-run-1',
      });
      saveRunState(run);
      expect(store.has(RUN_STORAGE_KEY)).toBe(true);

      const loaded = loadRunState();
      expect(loaded).not.toBeNull();
      expect(loaded?.runId).toBe('test-run-1');
      expect(loaded?.startingVariant).toBe('phantom_knight');
      expect(loaded?.battleNumber).toBe(1);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
