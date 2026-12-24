import type { BanterMessage } from '../ai';
import {
  MUTATION_METADATA,
  SCAR_METADATA,
  VARIANT_METADATA,
} from '../core/constants';
import {
  downloadPlaytestLogJson,
  type PlaytestRunLog,
  type RosterPiece,
} from '../state';
import { PIECE_UNICODE } from './pieceSymbols';

interface RunOutcomeScreenProps {
  victory: boolean;
  reason: string | null;
  army: RosterPiece[];
  playtestLog: PlaytestRunLog | null;
  onStartNewRun: () => void;
  aiBanter?: BanterMessage | null;
  aiName?: string;
  aiEmoji?: string;
  aiAccentClass?: string;
}

export function RunOutcomeScreen({
  victory,
  reason,
  army,
  playtestLog,
  onStartNewRun,
  aiBanter,
  aiName,
  aiEmoji,
  aiAccentClass,
}: RunOutcomeScreenProps) {
  return (
    <div
      className={`mx-auto max-w-2xl rounded-2xl border bg-stone-900 p-6 shadow-2xl ${
        victory ? 'border-emerald-700/70' : 'border-rose-700/70'
      }`}
    >
      <div
        className={`text-xs font-semibold uppercase tracking-widest ${
          victory ? 'text-emerald-400' : 'text-rose-400'
        }`}
      >
        {victory ? 'Run Complete — Victory!' : 'Run Ended — Failed Run'}
      </div>
      <h2 className="mt-1 text-3xl font-bold text-stone-100">
        {victory ? 'Anda Memenangkan Run!' : 'Run Gagal'}
      </h2>
      {reason && <p className="mt-2 text-sm text-stone-300">{reason}</p>}

      {aiBanter && aiName && (
        <div
          className={`mt-4 flex items-center gap-3 rounded-xl border px-3.5 py-2.5 ${
            victory
              ? 'border-emerald-800/60 bg-emerald-950/30'
              : 'border-rose-800/60 bg-rose-950/30'
          }`}
        >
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

      <div className="mt-5">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">
          Kondisi Army Akhir (Akan Direset di Run Baru)
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {army.map((p) => (
            <div
              key={p.id}
              className="rounded-lg border border-stone-800 bg-stone-950/70 p-2 text-xs"
            >
              <div className="flex items-center gap-1.5 font-semibold text-stone-200">
                <span>{PIECE_UNICODE.white[p.type]}</span>
                <span className="capitalize">
                  {p.type} ({p.startingPosition})
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-1 text-[10px]">
                {p.variant && (
                  <span className="rounded bg-violet-700 px-1 text-white">
                    {VARIANT_METADATA[p.variant].shortCode}
                  </span>
                )}
                {p.mutation && (
                  <span className="rounded bg-rose-700 px-1 text-white">
                    {MUTATION_METADATA[p.mutation].shortCode}
                  </span>
                )}
                {p.scar && (
                  <span className="rounded bg-amber-700 px-1 text-white">
                    {SCAR_METADATA[p.scar].shortCode}
                  </span>
                )}
                {!p.variant && !p.mutation && !p.scar && (
                  <span className="text-stone-500">Standard</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
        {playtestLog && (
          <button
            type="button"
            onClick={() => downloadPlaytestLogJson(playtestLog)}
            className="flex-1 rounded-xl border border-sky-600 bg-sky-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-sky-600"
          >
            Export Playtest Log JSON
          </button>
        )}
        <button
          type="button"
          onClick={onStartNewRun}
          className="flex-1 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-stone-950 transition hover:bg-amber-400"
        >
          Start New Run (Reset Variant / Mutation / Scar)
        </button>
      </div>
    </div>
  );
}