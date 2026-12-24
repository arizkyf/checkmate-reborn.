export type MetaUpgradeId =
  | 'starting_coins_10'
  | 'starting_relic'
  | 'starting_mutation';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  title: string;
  description: string;
  cost: number;
}

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'starting_coins_10',
    title: 'Kantong Emas',
    description: 'Mulai setiap run baru dengan tambahan +10 koin.',
    cost: 40,
  },
  {
    id: 'starting_relic',
    title: 'Peninggalan Kuno',
    description: 'Mulai setiap run baru dengan 1 Forbidden Relic (Time Freeze).',
    cost: 80,
  },
  {
    id: 'starting_mutation',
    title: 'Darah Terkutuk',
    description: 'Mulai setiap run baru dengan 1 bidak acak yang sudah memiliki Mutation.',
    cost: 120,
  },
];