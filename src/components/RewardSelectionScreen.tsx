import type { BanterMessage } from '../ai';
import { VARIANT_METADATA } from '../core/constants';
import type { BattleNumber, RewardOption, RewardSelection } from '../state';

interface RewardSelectionScreenProps {
  battleNumber: BattleNumber;
  scarNotice: string | null;
  rewards: RewardOption[];
  onSelectReward: (selection: RewardSelection) => void;
  aiBanter?: BanterMessage | null;
  aiName?: string;
  aiEmoji?: string;
  aiAccentClass?: string;
}

export function RewardSelectionScreen({
  battleNumber,
  scarNotice,
  rewards,
  onSelectReward,
  aiBanter,
  aiName,
  aiEmoji,
  aiAccentClass,
}: RewardSelectionScreenProps) {
  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-stone-800 bg-stone-900 p-6 shadow-2xl">
      <div className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
        Victory — Battle {battleNumber} Cleared
      </div>
      <h2 className="mt-1 text-2xl font-bold text-stone-100">
        Pilih 1 Reward untuk Battle {battleNumber + 1}
      </h2>

      {aiBanter && aiName && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-stone-700/80 bg-stone-950/80 px-3.5 py-2.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 text-xl shadow-md ${
              aiAccentClass ?? 'border-stone-700 bg-stone-900 text-stone-100'
            }`}
            title={aiName}
          >
            {aiEmoji ?? '♚'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              {aiName}
            </div>
            <p className="text-xs italic text-stone-200">“{aiBanter.text}”</p>
          </div>
        </div>
      )}

      {scarNotice && (
        <div className="mt-3 rounded-lg border border-amber-700/70 bg-amber-950/50 px-3 py-2 text-xs text-amber-200">
          <strong>Scar Diterapkan:</strong> {scarNotice}
        </div>
      )}

      {rewards.length === 0 ? (
        <p className="mt-4 text-sm text-stone-400">
          Tidak ada reward yang valid untuk kondisi army saat ini.
        </p>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {rewards.map((reward) => (
            <div
              key={reward.kind}
              className="flex flex-col justify-between rounded-xl border border-stone-700 bg-stone-950/80 p-4"
            >
              <div>
                <div className="text-sm font-bold text-stone-100">
                  {reward.title}
                </div>
                <p className="mt-1 text-xs text-stone-400">
                  {reward.description}
                </p>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Pilih Target:
                </div>
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {reward.kind === 'new_variant' &&
                    reward.targets.map((t) => (
                      <button
                        key={`${t.pieceId}-${t.variant}`}
                        type="button"
                        onClick={() =>
                          onSelectReward({
                            kind: 'new_variant',
                            pieceId: t.pieceId,
                            variant: t.variant,
                          })
                        }
                        className="w-full rounded-lg border border-violet-700/60 bg-violet-950/40 px-2.5 py-1.5 text-left text-xs text-violet-100 transition hover:bg-violet-800/60"
                      >
                        <span className="capitalize">{t.pieceType}</span> (
                        {t.startingPosition}) →{' '}
                        <strong>{VARIANT_METADATA[t.variant].name}</strong>
                      </button>
                    ))}

                  {reward.kind === 'mutation' &&
                    reward.targets.map((t) => (
                      <button
                        key={t.pieceId}
                        type="button"
                        onClick={() =>
                          onSelectReward({
                            kind: 'mutation',
                            pieceId: t.pieceId,
                          })
                        }
                        className="w-full rounded-lg border border-rose-700/60 bg-rose-950/40 px-2.5 py-1.5 text-left text-xs text-rose-100 transition hover:bg-rose-800/60"
                      >
                        <span className="capitalize">{t.pieceType}</span> (
                        {t.startingPosition}) + <strong>Bloodbound</strong>
                      </button>
                    ))}

                  {reward.kind === 'recovery' &&
                    reward.targets.map((t) => (
                      <button
                        key={t.pieceId}
                        type="button"
                        onClick={() =>
                          onSelectReward({
                            kind: 'recovery',
                            pieceId: t.pieceId,
                          })
                        }
                        className="w-full rounded-lg border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1.5 text-left text-xs text-emerald-100 transition hover:bg-emerald-800/60"
                      >
                        Pulihkan{' '}
                        <span className="capitalize">{t.pieceType}</span> (
                        {t.startingPosition})
                      </button>
                    ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}