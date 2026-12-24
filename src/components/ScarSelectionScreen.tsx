import { MUTATION_METADATA, VARIANT_METADATA } from '../core/constants';
import type { RosterPiece } from '../state';
import { PIECE_UNICODE } from './pieceSymbols';

interface ScarSelectionScreenProps {
  knights: RosterPiece[];
  reason: string | null;
  onSelectKnight: (knightId: string) => void;
}

export function ScarSelectionScreen({
  knights,
  reason,
  onSelectKnight,
}: ScarSelectionScreenProps) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-amber-700/70 bg-stone-900 p-6 shadow-2xl">
      <div className="text-xs font-semibold uppercase tracking-widest text-amber-400">
        Scar Trigger
      </div>
      <h2 className="mt-1 text-2xl font-bold text-stone-100">
        Pilih Knight yang Menerima Wounded Knight
      </h2>
      <p className="mt-2 text-sm text-stone-300">
        {reason ??
          'Kedua Knight tertangkap selama battle. Pilih satu Knight yang menerima scar Wounded Knight sebelum memilih reward.'}
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {knights.map((knight) => (
          <button
            key={knight.id}
            type="button"
            onClick={() => onSelectKnight(knight.id)}
            className="flex flex-col items-start gap-2 rounded-xl border border-stone-700 bg-stone-950/80 p-4 text-left transition hover:border-amber-400 hover:bg-stone-800"
          >
            <div className="flex items-center gap-2">
              <span className="text-2xl">{PIECE_UNICODE.white.knight}</span>
              <div>
                <div className="text-sm font-semibold text-stone-100">
                  Knight ({knight.startingPosition})
                </div>
                <div className="text-xs text-stone-400">ID: {knight.id}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {knight.variant && (
                <span className="rounded bg-violet-700 px-1.5 py-0.5 font-semibold text-white">
                  {VARIANT_METADATA[knight.variant].name}
                </span>
              )}
              {knight.mutation && (
                <span className="rounded bg-rose-700 px-1.5 py-0.5 font-semibold text-white">
                  {MUTATION_METADATA[knight.mutation].name}
                </span>
              )}
              {knight.scar && (
                <span className="rounded bg-amber-700 px-1.5 py-0.5 font-semibold text-white">
                  Sudah punya Wounded Knight
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
