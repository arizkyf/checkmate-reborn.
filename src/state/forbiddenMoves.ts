export type ForbiddenMoveId = 'swap_fate';

export interface ForbiddenMoveDef {
  id: ForbiddenMoveId;
  title: string;
  description: string;
  cost: number;
}

export const FORBIDDEN_MOVES: ForbiddenMoveDef[] = [
  {
    id: 'swap_fate',
    title: 'Swap Fate',
    description:
      'Tukar posisi 2 bidak White mana pun di papan tanpa mengakhiri giliranmu.',
    cost: 20,
  },
];