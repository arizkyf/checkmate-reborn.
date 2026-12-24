import type { PlaytestRunLog, RunState } from './types';

export const RUN_STORAGE_KEY = 'checkmate_reborn_run_v1';
export const LOG_ARCHIVE_STORAGE_KEY = 'checkmate_reborn_log_archive_v1';
const MAX_ARCHIVED_RUNS = 10;

/** Persists the current RunState to localStorage if available. */
export function saveRunState(state: RunState): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  window.localStorage.setItem(RUN_STORAGE_KEY, JSON.stringify(state));
}

/** Loads a previously saved RunState from localStorage, or returns null. */
export function loadRunState(): RunState | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  const raw = window.localStorage.getItem(RUN_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as RunState;
    if (!parsed || typeof parsed.phase !== 'string' || !Array.isArray(parsed.army)) {
      return null;
    }
    const boardMode = parsed.boardMode ?? 'prototype_8v8';
    return {
      ...parsed,
      boardMode,
      playtestLog: parsed.playtestLog ?? null,
      currentGameState: parsed.currentGameState
        ? {
            ...parsed.currentGameState,
            castlingEnabled:
              parsed.currentGameState.castlingEnabled ??
              boardMode === 'full_16v16',
          }
        : null,
    };
  } catch {
    return null;
  }
}

/** Clears persisted run state from localStorage. */
export function clearRunState(): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  window.localStorage.removeItem(RUN_STORAGE_KEY);
}

/** Saves or updates a finished PlaytestRunLog in the local archive (max 10 runs). */
export function archivePlaytestLog(log: PlaytestRunLog): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  const existing = loadArchivedPlaytestLogs().filter(
    (entry) => entry.runId !== log.runId
  );
  const updated = [log, ...existing].slice(0, MAX_ARCHIVED_RUNS);
  window.localStorage.setItem(LOG_ARCHIVE_STORAGE_KEY, JSON.stringify(updated));
}

/** Loads archived PlaytestRunLogs from localStorage. */
export function loadArchivedPlaytestLogs(): PlaytestRunLog[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  const raw = window.localStorage.getItem(LOG_ARCHIVE_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as PlaytestRunLog[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
