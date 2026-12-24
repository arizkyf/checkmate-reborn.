import type { AISearchOptions } from '../ai/search';
import { createSeededRng, generateRunSeed, type SeededRng } from './rng';

export type NodeId = 1 | 2 | 3 | 4 | 5;
export type Node2Branch = 'battle' | 'mystery';
export type RunStatus = 'active' | 'victory' | 'defeat';

export type NodeType =
  | 'opening_duel'
  | 'branch_battle'
  | 'branch_mystery'
  | 'shop'
  | 'mini_fight'
  | 'boss';

export interface RunNodeMeta {
  id: NodeId;
  type: NodeType;
  label: string;
  coinReward: number;
  aiConfig?: Pick<AISearchOptions, 'maxDepth' | 'subOptimalChance' | 'topK'>;
}

export interface RunState {
  seed: number;
  currentNode: NodeId;
  node2Branch: Node2Branch | null;
  coins: number;
  status: RunStatus;
  /** Earned meta-currency for this run (awarded on victory or defeat). */
  echoEarned: number;
}

export const NODE_CONFIGS: Record<NodeType, Omit<RunNodeMeta, 'id'>> = {
  opening_duel: {
    type: 'opening_duel',
    label: 'Opening Duel',
    coinReward: 40,
    aiConfig: { maxDepth: 2, subOptimalChance: 0.4, topK: 3 },
  },
  branch_battle: {
    type: 'branch_battle',
    label: 'Skirmish',
    coinReward: 60,
    aiConfig: { maxDepth: 2, subOptimalChance: 0.2, topK: 3 },
  },
  branch_mystery: {
    type: 'branch_mystery',
    label: 'Unknown (?)',
    coinReward: 20,
  },
  shop: {
    type: 'shop',
    label: 'Merchant',
    coinReward: 0,
  },
  mini_fight: {
    type: 'mini_fight',
    label: 'Mini Fight',
    coinReward: 50,
    aiConfig: { maxDepth: 3, subOptimalChance: 0.15, topK: 2 },
  },
  boss: {
    type: 'boss',
    label: 'Boss Battle',
    coinReward: 100,
    aiConfig: { maxDepth: 3, subOptimalChance: 0, topK: 2 },
  },
};

export function createInitialRunState(seed: number = generateRunSeed()): RunState {
  return {
    seed,
    currentNode: 1,
    node2Branch: null,
    coins: 0,
    status: 'active',
    echoEarned: 0,
  };
}

export function getRunRng(run: RunState): SeededRng {
  return createSeededRng(run.seed);
}

export function getCurrentNodeMeta(run: RunState): RunNodeMeta {
  switch (run.currentNode) {
    case 1:
      return { id: 1, ...NODE_CONFIGS.opening_duel };
    case 2:
      return run.node2Branch === 'mystery'
        ? { id: 2, ...NODE_CONFIGS.branch_mystery }
        : { id: 2, ...NODE_CONFIGS.branch_battle };
    case 3:
      return { id: 3, ...NODE_CONFIGS.shop };
    case 4:
      return { id: 4, ...NODE_CONFIGS.mini_fight };
    case 5:
      return { id: 5, ...NODE_CONFIGS.boss };
  }
}

export function selectNode2Branch(run: RunState, branch: Node2Branch): RunState {
  if (run.status !== 'active' || run.currentNode !== 2) return run;
  return { ...run, node2Branch: branch };
}

export function addCoins(run: RunState, amount: number): RunState {
  if (amount <= 0) return run;
  return { ...run, coins: run.coins + amount };
}

export function spendCoins(run: RunState, amount: number): RunState {
  if (amount <= 0 || run.coins < amount) return run;
  return { ...run, coins: run.coins - amount };
}

export function advanceToNextNode(run: RunState): RunState {
  if (run.status !== 'active') return run;
  if (run.currentNode >= 5) {
    return finishRun(run, 'victory');
  }
  const nextNode = (run.currentNode + 1) as NodeId;
  return { ...run, currentNode: nextNode };
}

/**
 * Ends the run (single-life structure).
 * Awards Echo based on how far the player reached so every defeat still progresses meta.
 */
export function finishRun(
  run: RunState,
  outcome: 'victory' | 'defeat'
): RunState {
  const baseEcho = run.currentNode * 15;
  const bonusEcho = outcome === 'victory' ? 50 : 0;
  return {
    ...run,
    status: outcome,
    echoEarned: baseEcho + bonusEcho,
  };
}