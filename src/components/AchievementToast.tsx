export interface AchievementToastItem {
  id: string;
  title: string;
  description?: string;
}

interface AchievementToastProps {
  toast: AchievementToastItem | null;
  onDismiss: () => void;
}

export function AchievementToast({
  toast,
  onDismiss,
}: AchievementToastProps) {
  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto flex items-start gap-3 rounded-xl border border-amber-500/70 bg-stone-950/95 px-4 py-3 text-stone-100 shadow-2xl ring-1 ring-amber-400/25"
      >
        <span className="mt-0.5 text-xl leading-none" aria-hidden="true">
          🏆
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            Achievement Unlocked
          </div>
          <div className="text-sm font-bold text-stone-100">{toast.title}</div>
          {toast.description && (
            <p className="mt-0.5 text-xs text-stone-400">
              {toast.description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi achievement"
          className="rounded px-1.5 py-0.5 text-xs text-stone-400 transition hover:bg-stone-800 hover:text-stone-100"
        >
          ✕
        </button>
      </div>
    </div>
  );
}