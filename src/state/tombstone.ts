import type { Square } from '../core/types';

export interface TombstoneData {
  square: Square;
  battleNumber: number;
  createdAt: string;
}

const TOMBSTONE_STORAGE_KEY = 'checkmate_reborn_tombstone_v1';

export function loadTombstone(): TombstoneData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(TOMBSTONE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TombstoneData>;
    if (typeof parsed.square !== 'string') return null;
    return {
      square: parsed.square as Square,
      battleNumber:
        typeof parsed.battleNumber === 'number' ? parsed.battleNumber : 1,
      createdAt:
        typeof parsed.createdAt === 'string'
          ? parsed.createdAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveTombstone(data: TombstoneData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOMBSTONE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function clearTombstone(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOMBSTONE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}