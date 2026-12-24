import {
  MUTATION_METADATA,
  SCAR_METADATA,
  VARIANT_METADATA,
} from '../core/constants';
import type { Piece } from '../core/types';
import { PIECE_UNICODE } from './pieceSymbols';

interface SelectedPieceInfoProps {
  piece: Piece | null;
}

export function SelectedPieceInfo({ piece }: SelectedPieceInfoProps) {
  if (!piece) {
    return (
      <div className="rounded-lg border border-stone-800 bg-stone-950/70 p-3 text-xs text-stone-400">
        Klik piece di papan untuk melihat efek Variant, Mutation, atau Scar-nya.
      </div>
    );
  }

  const variantMeta = piece.variant ? VARIANT_METADATA[piece.variant] : null;
  const mutationMeta = piece.mutation ? MUTATION_METADATA[piece.mutation] : null;
  const scarMeta = piece.scar ? SCAR_METADATA[piece.scar] : null;
  const isSpent = Boolean(
    variantMeta?.hasActiveUseLimit && piece.abilityState.abilityUsed
  );

  return (
    <div className="rounded-lg border border-stone-700 bg-stone-950/80 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xl leading-none">
            {PIECE_UNICODE[piece.side][piece.type]}
          </span>
          <div>
            <div className="text-xs font-semibold capitalize text-stone-100">
              {piece.side} {piece.type}{' '}
              <span className="font-mono text-stone-400">
                ({piece.position})
              </span>
            </div>
          </div>
        </div>
      </div>

      {!variantMeta && !mutationMeta && !scarMeta ? (
        <p className="mt-2 text-xs text-stone-400">
          Piece standar — tidak memiliki Variant, Mutation, atau Scar.
        </p>
      ) : (
        <div className="mt-2.5 space-y-2 text-xs">
          {variantMeta && (
            <div className="rounded border border-violet-800/60 bg-violet-950/40 p-2">
              <div className="flex items-center justify-between font-semibold text-violet-200">
                <span>
                  Variant: {variantMeta.name} ({variantMeta.shortCode})
                </span>
                {variantMeta.hasActiveUseLimit && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] ${
                      isSpent
                        ? 'bg-stone-800 text-stone-400'
                        : 'bg-violet-700 text-white'
                    }`}
                  >
                    {isSpent ? 'Sudah Dipakai' : 'Siap Dipakai'}
                  </span>
                )}
              </div>
              <p className="mt-1 text-stone-300">{variantMeta.description}</p>
            </div>
          )}

          {mutationMeta && (
            <div className="rounded border border-rose-800/60 bg-rose-950/40 p-2">
              <div className="font-semibold text-rose-200">
                Mutation: {mutationMeta.name} ({mutationMeta.shortCode})
              </div>
              <p className="mt-1 text-stone-300">{mutationMeta.description}</p>
            </div>
          )}

          {scarMeta && (
            <div className="rounded border border-amber-800/60 bg-amber-950/40 p-2">
              <div className="font-semibold text-amber-200">
                Scar: {scarMeta.name} ({scarMeta.shortCode})
              </div>
              <p className="mt-1 text-stone-300">{scarMeta.description}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
