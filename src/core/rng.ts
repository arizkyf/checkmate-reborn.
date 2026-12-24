/**
 * Deterministic PRNG (Mulberry32) for reproducible roguelite runs.
 * Using the same seed will always produce the exact same sequence.
 */
export interface SeededRng {
  readonly seed: number;
  /** Returns a float in [0, 1). */
  next: () => number;
  /** Returns an integer in [min, max] (inclusive). */
  int: (min: number, max: number) => number;
  /** Returns true with the given probability (0..1). */
  chance: (probability: number) => boolean;
  /** Picks one random element from a non-empty array. */
  pick: <T>(items: readonly T[]) => T;
  /** Returns a shuffled copy of the array (Fisher-Yates). */
  shuffle: <T>(items: readonly T[]) => T[];
}

export function generateRunSeed(): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0];
  }
  return (Date.now() ^ (Math.random() * 0x100000000)) >>> 0;
}

export function createSeededRng(seed: number): SeededRng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => {
    if (max <= min) return min;
    return min + Math.floor(next() * (max - min + 1));
  };

  const chance = (probability: number): boolean => {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return next() < probability;
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new Error('SeededRng.pick called on an empty array');
    }
    return items[Math.floor(next() * items.length)];
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };

  return { seed: seed >>> 0, next, int, chance, pick, shuffle };
}