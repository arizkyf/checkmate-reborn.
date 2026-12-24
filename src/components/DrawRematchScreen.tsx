import type { BattleNumber } from '../state';

interface DrawRematchScreenProps {
  battleNumber: BattleNumber;
  reason: string | null;
  onStartRematch: () => void;
}

export function DrawRematchScreen({
  battleNumber,
  reason,
  onStartRematch,
}: DrawRematchScreenProps) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-amber-700/70 bg-stone-900 p-6 shadow-2xl">
      <div className="text-xs font-semibold uppercase tracking-widest text-amber-400">
        Draw Detected — Battle {battleNumber}
      </div>
      <h2 className="mt-1 text-2xl font-bold text-stone-100">
        Kesempatan Rematch (1×)
      </h2>
      <p className="mt-2 text-sm text-stone-300">
        {reason ??
          'Battle berakhir draw. Anda mendapat 1 kesempatan rematch dari kondisi awal battle ini (army, mutation, dan scar dipulihkan).'}
      </p>
      <p className="mt-2 text-xs text-rose-300">
        Peringatan: jika rematch kembali berakhir draw, run langsung berakhir
        sebagai Failed Run.
      </p>

      <button
        type="button"
        onClick={onStartRematch}
        className="mt-5 w-full rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
      >
        Start Rematch (Battle {battleNumber})
      </button>
    </div>
  );
}
