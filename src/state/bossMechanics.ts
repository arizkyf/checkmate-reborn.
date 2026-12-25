import { createIronBastionRule } from '../core/engine/hazard';
import type { BossRuleState } from '../core/types';
import type { BattleNumber } from './types';

export type BossMechanicId = 'iron_bastion';

export interface BossMechanicSpec {
  id: BossMechanicId;
  name: string;
  triggerEveryTurns: number;
  summary: string;
  pulseBanter: string;
}

const IRON_BASTION_SPEC: BossMechanicSpec = {
  id: 'iron_bastion',
  name: 'Iron Bastion',
  triggerEveryTurns: 3,
  summary:
    'Setiap 3 giliran White, bidak non-Raja termahal ditandai lalu tersegel 1 giliran (tidak bisa bergerak, tetap menyerang).',
  pulseBanter: 'Benteng besi terkunci. Coba tembus kalau bisa.',
};

export function getBossMechanicForBattle(
  battleNumber: BattleNumber
): BossMechanicSpec | null {
  return battleNumber === 2 ? IRON_BASTION_SPEC : null;
}

export function createInitialBossRuleForBattle(
  battleNumber: BattleNumber
): BossRuleState | null {
  return battleNumber === 2 ? createIronBastionRule() : null;
}