export type AchievementCategory = 'epic' | 'tactical' | 'goofy';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  echoReward: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // Keren & Epik
  {
    id: 'first_blood',
    title: 'First Blood',
    description: 'Menangkan Battle 1 untuk pertama kalinya.',
    category: 'epic',
    echoReward: 15,
  },
  {
    id: 'unscathed',
    title: 'Unscathed',
    description: 'Menangkan sebuah battle tanpa ada bidak yang memiliki Scar.',
    category: 'epic',
    echoReward: 25,
  },
  {
    id: 'against_all_odds',
    title: 'Against All Odds',
    description: 'Selesaikan seluruh run (Victory).',
    category: 'epic',
    echoReward: 50,
  },
  {
    id: 'tactician',
    title: 'Tactician',
    description: 'Menangkan battle atau run dengan minimal 1 bidak ber-Variant.',
    category: 'epic',
    echoReward: 20,
  },
  {
    id: 'martyrs_pact',
    title: "Martyr's Pact",
    description:
      'Aktifkan ledakan Martyr Scar (mutual destruction) dan tetap menang battle.',
    category: 'epic',
    echoReward: 30,
  },

  // Taktis & Unik
  {
    id: 'time_lord',
    title: 'Time Lord',
    description:
      'Gunakan Forbidden Relic (Time Freeze) untuk memaksa giliran AI dilewati.',
    category: 'tactical',
    echoReward: 20,
  },
  {
    id: 'high_roller',
    title: 'High Roller',
    description: 'Kumpulkan minimal 50 koin dalam satu run.',
    category: 'tactical',
    echoReward: 20,
  },
  {
    id: 'clean_slate',
    title: 'Clean Slate',
    description: 'Bersihkan (Cleanse) Scar dari bidak di Shop atau Mystery Event.',
    category: 'tactical',
    echoReward: 15,
  },

  // Konyol & Kocak
  {
    id: 'speedrun_kalah',
    title: 'Speedrun Kalah',
    description: 'Menyerah (Resign) atau kalah di giliran kurang dari 5.',
    category: 'goofy',
    echoReward: 10,
  },
  {
    id: 'sakit_banget',
    title: 'Sakit Banget, Bang',
    description:
      'Kena checkmate atau kalah saat masih punya Forbidden Relic yang belum dipakai.',
    category: 'goofy',
    echoReward: 15,
  },
  {
    id: 'pacifist_terpaksa',
    title: 'Pacifist (Terpaksa)',
    description:
      'Selesaikan sebuah battle dengan hasil Draw (Stalemate / Threefold / 50-move).',
    category: 'goofy',
    echoReward: 15,
  },
  {
    id: 'survivor_capek',
    title: 'Survivor (Tapi Capek)',
    description: 'Selesaikan 3 run (menang maupun kalah).',
    category: 'goofy',
    echoReward: 25,
  },
];

export interface AchievementCheckContext {
  totalRuns: number;
  outcome: 'victory' | 'defeat' | 'battle_win' | 'draw';
  battleNumber: number;
  turnNumber?: number;
  coins?: number;
  forbiddenRelics?: number;
  hasAnyScar?: boolean;
  hasAnyVariant?: boolean;
  triggeredMartyrExplosion?: boolean;
  usedTimeFreeze?: boolean;
  cleansedScar?: boolean;
  alreadyUnlocked: string[];
}

/** Mengembalikan daftar achievement baru yang baru saja terpenuhi. */
export function evaluateNewAchievements(
  ctx: AchievementCheckContext
): AchievementDef[] {
  const unlocked = new Set(ctx.alreadyUnlocked);
  const newlyUnlocked: AchievementDef[] = [];

  function check(id: string, condition: boolean) {
    if (condition && !unlocked.has(id)) {
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) newlyUnlocked.push(def);
    }
  }

  const isWin = ctx.outcome === 'battle_win' || ctx.outcome === 'victory';

  // Keren & Epik
  check('first_blood', isWin && ctx.battleNumber >= 1);
  check('unscathed', isWin && ctx.hasAnyScar === false);
  check('against_all_odds', ctx.outcome === 'victory');
  check('tactician', isWin && Boolean(ctx.hasAnyVariant));
  check('martyrs_pact', isWin && Boolean(ctx.triggeredMartyrExplosion));

  // Taktis & Unik
  check('time_lord', Boolean(ctx.usedTimeFreeze));
  check('high_roller', (ctx.coins ?? 0) >= 50);
  check('clean_slate', Boolean(ctx.cleansedScar));

  // Konyol & Kocak
  check(
    'speedrun_kalah',
    ctx.outcome === 'defeat' &&
      typeof ctx.turnNumber === 'number' &&
      ctx.turnNumber < 5
  );
  check(
    'sakit_banget',
    ctx.outcome === 'defeat' && (ctx.forbiddenRelics ?? 0) > 0
  );
  check('pacifist_terpaksa', ctx.outcome === 'draw');
  check('survivor_capek', ctx.totalRuns >= 3);

  return newlyUnlocked;
}