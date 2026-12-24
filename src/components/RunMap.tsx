import type { Node2Branch, NodeId, RunState } from '../core/run';
import { NODE_CONFIGS } from '../core/run';

interface RunMapProps {
  run: RunState;
  onSelectBranch: (branch: Node2Branch) => void;
  onEnterNode: () => void;
}

const NODE_ORDER: NodeId[] = [1, 2, 3, 4, 5];

function getNodeDisplay(run: RunState, nodeId: NodeId): {
  title: string;
  subtitle: string;
} {
  switch (nodeId) {
    case 1:
      return { title: NODE_CONFIGS.opening_duel.label, subtitle: '+40 Coins' };
    case 2:
      if (run.node2Branch === 'mystery') {
        return { title: NODE_CONFIGS.branch_mystery.label, subtitle: 'Event Acak' };
      }
      if (run.node2Branch === 'battle') {
        return { title: NODE_CONFIGS.branch_battle.label, subtitle: '+60 Coins' };
      }
      return { title: 'Pilih Jalur', subtitle: 'Battle / ?' };
    case 3:
      return { title: NODE_CONFIGS.shop.label, subtitle: 'Belanja & Cleanse' };
    case 4:
      return { title: NODE_CONFIGS.mini_fight.label, subtitle: '+50 Coins' };
    case 5:
      return { title: NODE_CONFIGS.boss.label, subtitle: 'Ujian Akhir' };
  }
}

export function RunMap({ run, onSelectBranch, onEnterNode }: RunMapProps) {
  const needsBranchChoice = run.currentNode === 2 && run.node2Branch === null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 rounded-xl border border-zinc-800 bg-zinc-950/90 p-6 text-zinc-100 shadow-2xl">
      {/* Header Run Info */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-zinc-500">
            Checkmate: Reborn — Run Map
          </p>
          <h2 className="text-xl font-bold text-amber-400">
            Node {run.currentNode} / 5
          </h2>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-zinc-500">Coins</p>
          <p className="font-mono text-lg font-bold text-amber-300">
            {run.coins}
          </p>
        </div>
      </div>

      {/* 5-Node Track */}
      <div className="flex flex-col gap-3">
        {NODE_ORDER.map((nodeId) => {
          const isCompleted = nodeId < run.currentNode;
          const isCurrent = nodeId === run.currentNode;
          const { title, subtitle } = getNodeDisplay(run, nodeId);

          return (
            <div
              key={nodeId}
              className={`flex items-center justify-between rounded-lg border px-4 py-3 transition-colors ${
                isCurrent
                  ? 'border-amber-500 bg-amber-500/10'
                  : isCompleted
                    ? 'border-emerald-900/60 bg-emerald-950/20 text-zinc-400'
                    : 'border-zinc-800/80 bg-zinc-900/40 text-zinc-500'
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-bold ${
                    isCurrent
                      ? 'bg-amber-500 text-zinc-950'
                      : isCompleted
                        ? 'bg-emerald-700 text-emerald-100'
                        : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {isCompleted ? '✓' : nodeId}
                </span>
                <div>
                  <p className={`text-sm font-semibold ${isCurrent ? 'text-zinc-100' : ''}`}>
                    {title}
                  </p>
                  <p className="text-xs text-zinc-500">{subtitle}</p>
                </div>
              </div>

              {isCurrent && !needsBranchChoice && (
                <button
                  type="button"
                  onClick={onEnterNode}
                  className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-amber-400"
                >
                  Masuk
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Node 2 Branch Selector */}
      {needsBranchChoice && (
        <div className="grid grid-cols-2 gap-3 border-t border-zinc-800 pt-4">
          <button
            type="button"
            onClick={() => onSelectBranch('battle')}
            className="flex flex-col items-start gap-1 rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-left transition hover:border-red-500"
          >
            <span className="text-sm font-bold text-red-400">⚔️ Skirmish</span>
            <span className="text-xs text-zinc-400">
              Lawan AI untuk +60 Coins, risiko kena Scar.
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectBranch('mystery')}
            className="flex flex-col items-start gap-1 rounded-lg border border-purple-900/60 bg-purple-950/30 p-3 text-left transition hover:border-purple-500"
          >
            <span className="text-sm font-bold text-purple-300">❓ Unknown</span>
            <span className="text-xs text-zinc-400">
              Event acak: Buff, Mutation, atau risiko Curse.
            </span>
          </button>
        </div>
      )}

      {/* Footer Seed */}
      <p className="text-right font-mono text-[11px] text-zinc-600">
        Seed: {run.seed}
      </p>
    </div>
  );
}