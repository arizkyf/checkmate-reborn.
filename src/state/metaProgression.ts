export interface BattleWins {
  battle1: number;
  battle2: number;
  battle3: number;
}

export interface MetaProgression {
  totalRuns: number;
  victories: number;
  defeats: number;
  battleWins: BattleWins;
  echoes: number;
  unlockedAchievements: string[];
  lastUpdatedAt: string;
}

const META_STORAGE_KEY = 'checkmate_reborn_meta_v1';

export function createDefaultMetaProgression(): MetaProgression {
  return {
    totalRuns: 0,
    victories: 0,
    defeats: 0,
    battleWins: {
      battle1: 0,
      battle2: 0,
      battle3: 0,
    },
    echoes: 0,
    unlockedAchievements: [],
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function loadMetaProgression(): MetaProgression {
  if (typeof window === 'undefined') {
    return createDefaultMetaProgression();
  }

  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return createDefaultMetaProgression();

    const parsed = JSON.parse(raw) as Partial<MetaProgression>;
    return {
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      victories: typeof parsed.victories === 'number' ? parsed.victories : 0,
      defeats: typeof parsed.defeats === 'number' ? parsed.defeats : 0,
      battleWins: {
        battle1:
          typeof parsed.battleWins?.battle1 === 'number'
            ? parsed.battleWins.battle1
            : 0,
        battle2:
          typeof parsed.battleWins?.battle2 === 'number'
            ? parsed.battleWins.battle2
            : 0,
        battle3:
          typeof parsed.battleWins?.battle3 === 'number'
            ? parsed.battleWins.battle3
            : 0,
      },
      echoes: typeof parsed.echoes === 'number' ? parsed.echoes : 0,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements.filter(
            (id): id is string => typeof id === 'string'
          )
        : [],
      lastUpdatedAt:
        typeof parsed.lastUpdatedAt === 'string'
          ? parsed.lastUpdatedAt
          : new Date().toISOString(),
    };
  } catch {
    return createDefaultMetaProgression();
  }
}

export function saveMetaProgression(meta: MetaProgression): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function recordBattleWin(
  meta: MetaProgression,
  battleNumber: number
): MetaProgression {
  const nextWins = { ...meta.battleWins };
  if (battleNumber === 1) nextWins.battle1 += 1;
  else if (battleNumber === 2) nextWins.battle2 += 1;
  else if (battleNumber >= 3) nextWins.battle3 += 1;

  const next: MetaProgression = {
    ...meta,
    battleWins: nextWins,
    echoes: meta.echoes + 10,
    lastUpdatedAt: new Date().toISOString(),
  };

  saveMetaProgression(next);
  return next;
}

export function recordRunEnd(
  meta: MetaProgression,
  outcome: 'victory' | 'defeat',
  finalBattleNumber: number
): MetaProgression {
  const nextWins = { ...meta.battleWins };
  if (outcome === 'victory') {
    if (finalBattleNumber === 1) nextWins.battle1 += 1;
    else if (finalBattleNumber === 2) nextWins.battle2 += 1;
    else if (finalBattleNumber >= 3) nextWins.battle3 += 1;
  }

  const echoBonus = outcome === 'victory' ? 50 : 15;
  const next: MetaProgression = {
    ...meta,
    totalRuns: meta.totalRuns + 1,
    victories: meta.victories + (outcome === 'victory' ? 1 : 0),
    defeats: meta.defeats + (outcome === 'defeat' ? 1 : 0),
    battleWins: nextWins,
    echoes: meta.echoes + echoBonus,
    lastUpdatedAt: new Date().toISOString(),
  };

  saveMetaProgression(next);
  return next;
}

export function resetMetaProgression(): MetaProgression {
  const fresh = createDefaultMetaProgression();
  saveMetaProgression(fresh);
  return fresh;
}