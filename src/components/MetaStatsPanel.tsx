import type { MetaProgression } from '../state/metaProgression';

interface MetaStatsPanelProps {
  meta: MetaProgression;
}

export function MetaStatsPanel({ meta }: MetaStatsPanelProps) {
  const winRate =
    meta.totalRuns > 0
      ? Math.round((meta.victories / meta.totalRuns) * 100)
      : 0;

  return (
    <section className="mx-auto mb-6 w-full max-w-2xl rounded-xl border border-stone-800 bg-stone-900/80 p-4 text-stone-100 shadow-lg">
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-stone-800 pb-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-amber-300">
          Statistik Run (Lokal)
        </h2>
        <span className="rounded bg-purple-950/70 px-2 py-0.5 font-mono text-[11px] font-bold text-purple-200 ring-1 ring-purple-700/50">
          Echo: {meta.echoes}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-stone-800 bg-stone-950/70 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-wider text-stone-400">
            Total Run
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-stone-100">
            {meta.totalRuns}
          </div>
        </div>

        <div className="rounded-lg border border-stone-800 bg-stone-950/70 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-wider text-stone-400">
            Menang / Kalah
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-emerald-300">
            {meta.victories}
            <span className="mx-1 text-stone-600">/</span>
            <span className="text-rose-400">{meta.defeats}</span>
          </div>
        </div>

        <div className="rounded-lg border border-stone-800 bg-stone-950/70 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-wider text-stone-400">
            Win Rate
          </div>
          <div className="mt-0.5 font-mono text-lg font-bold text-amber-300">
            {winRate}%
          </div>
        </div>

        <div className="rounded-lg border border-stone-800 bg-stone-950/70 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-wider text-stone-400">
            Rekor B1 / B2 / B3
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-sky-300">
            {meta.battleWins.battle1} · {meta.battleWins.battle2} ·{' '}
            {meta.battleWins.battle3}
          </div>
        </div>
      </div>
    </section>
  );
}