import { useState } from 'react';
import {
  ACHIEVEMENTS,
  type AchievementCategory,
} from '../state/achievements';
import type { MetaProgression } from '../state/metaProgression';
import { META_UPGRADES, type MetaUpgradeId } from '../state/metaUpgrades';

interface MetaStatsPanelProps {
  meta: MetaProgression;
  onPurchaseUpgrade: (upgradeId: MetaUpgradeId) => void;
}

const CATEGORY_META: Record<
  AchievementCategory,
  { label: string; badgeClass: string }
> = {
  epic: {
    label: 'Epik',
    badgeClass: 'bg-amber-500/20 text-amber-300 ring-amber-500/40',
  },
  tactical: {
    label: 'Taktis',
    badgeClass: 'bg-sky-500/20 text-sky-300 ring-sky-500/40',
  },
  goofy: {
    label: 'Konyol',
    badgeClass: 'bg-rose-500/20 text-rose-300 ring-rose-500/40',
  },
};

export function MetaStatsPanel({
  meta,
  onPurchaseUpgrade,
}: MetaStatsPanelProps) {
  const [activeTab, setActiveTab] = useState<'none' | 'achievements' | 'altar'>(
    'none'
  );

  const winRate =
    meta.totalRuns > 0
      ? Math.round((meta.victories / meta.totalRuns) * 100)
      : 0;

  const unlockedSet = new Set(meta.unlockedAchievements);
  const unlockedCount = meta.unlockedAchievements.length;
  const upgradeSet = new Set(meta.unlockedUpgrades);

  function toggleTab(tab: 'achievements' | 'altar') {
    setActiveTab((prev) => (prev === tab ? 'none' : tab));
  }

  return (
    <section className="mx-auto mb-6 w-full max-w-2xl rounded-xl border border-stone-800 bg-stone-900/80 p-4 text-stone-100 shadow-lg">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-amber-300">
          Statistik Run (Lokal)
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-purple-950/70 px-2 py-0.5 font-mono text-[11px] font-bold text-purple-200 ring-1 ring-purple-700/50">
            Echo: {meta.echoes}
          </span>
          <button
            type="button"
            onClick={() => toggleTab('altar')}
            className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
              activeTab === 'altar'
                ? 'border-purple-500 bg-purple-900/60 text-purple-100'
                : 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
            }`}
          >
            Altar ({meta.unlockedUpgrades.length}/{META_UPGRADES.length}){' '}
            {activeTab === 'altar' ? '▲' : '▼'}
          </button>
          <button
            type="button"
            onClick={() => toggleTab('achievements')}
            className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
              activeTab === 'achievements'
                ? 'border-amber-500 bg-amber-900/50 text-amber-100'
                : 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
            }`}
          >
            Achievement ({unlockedCount}/{ACHIEVEMENTS.length}){' '}
            {activeTab === 'achievements' ? '▲' : '▼'}
          </button>
        </div>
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

      {activeTab === 'altar' && (
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-stone-800 pt-3 sm:grid-cols-3">
          {META_UPGRADES.map((upg) => {
            const owned = upgradeSet.has(upg.id);
            const canAfford = meta.echoes >= upg.cost;
            return (
              <div
                key={upg.id}
                className={`flex flex-col justify-between rounded-lg border p-3 transition ${
                  owned
                    ? 'border-purple-500/60 bg-purple-950/30'
                    : 'border-stone-800 bg-stone-950/60'
                }`}
              >
                <div>
                  <div className="text-xs font-bold text-stone-100">
                    {owned ? '✨ ' : '🕯️ '}
                    {upg.title}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-stone-400">
                    {upg.description}
                  </p>
                </div>

                <div className="mt-3">
                  {owned ? (
                    <div className="rounded bg-purple-900/50 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-purple-200">
                      Aktif Permanen
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onPurchaseUpgrade(upg.id)}
                      className={`w-full rounded px-2 py-1.5 font-mono text-[11px] font-bold transition ${
                        canAfford
                          ? 'bg-purple-600 text-white hover:bg-purple-500'
                          : 'cursor-not-allowed bg-stone-800 text-stone-500'
                      }`}
                    >
                      Beli ({upg.cost} Echo)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'achievements' && (
        <div className="mt-3 grid grid-cols-1 gap-2 border-t border-stone-800 pt-3 sm:grid-cols-2">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = unlockedSet.has(ach.id);
            const cat = CATEGORY_META[ach.category];
            return (
              <div
                key={ach.id}
                className={`flex flex-col justify-between rounded-lg border p-2.5 transition ${
                  unlocked
                    ? 'border-emerald-700/60 bg-emerald-950/25'
                    : 'border-stone-800 bg-stone-950/50 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-xs font-bold text-stone-100">
                    {unlocked ? '✅ ' : '🔒 '}
                    {ach.title}
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ring-1 ${cat.badgeClass}`}
                  >
                    {cat.label}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-stone-400">
                  {ach.description}
                </p>
                <div className="mt-1.5 text-[10px] font-mono text-purple-300">
                  +{ach.echoReward} Echo
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}