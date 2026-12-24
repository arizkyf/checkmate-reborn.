import { clearRunState, loadRunState } from './index';
import { loadMetaProgression, type MetaProgression } from './metaProgression';
import { isSfxMuted, setSfxMuted } from './soundEffect';
import { clearTombstone, loadTombstone } from './tombstone';

const META_STORAGE_KEYS = [
  'checkmate_reborn_meta_v1',
  'checkmate_reborn_meta',
  'meta_progression',
];

export interface SaveSnapshot {
  exportedAt: string;
  sfxMuted: boolean;
  runState: ReturnType<typeof loadRunState>;
  tombstone: ReturnType<typeof loadTombstone>;
  meta: MetaProgression;
}

export function exportSaveSnapshot(): SaveSnapshot {
  return {
    exportedAt: new Date().toISOString(),
    sfxMuted: isSfxMuted(),
    runState: loadRunState(),
    tombstone: loadTombstone(),
    meta: loadMetaProgression(),
  };
}

export function downloadSaveSnapshotJson(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const snapshot = exportSaveSnapshot();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `checkmate-reborn-save-${snapshot.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function resetAllSaveData(): void {
  clearRunState();
  clearTombstone();
  setSfxMuted(false);

  if (typeof window !== 'undefined') {
    for (const key of META_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  }
}