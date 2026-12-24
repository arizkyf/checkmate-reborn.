import { PROMOTION_PIECES } from '../core/constants';
import type { PromotionPieceType, Side } from '../core/types';
import { PIECE_UNICODE, PROMOTION_LABELS } from './pieceSymbols';

interface PromotionModalProps {
  side: Side;
  onSelect: (pieceType: PromotionPieceType) => void;
  onCancel: () => void;
}

export function PromotionModal({
  side,
  onSelect,
  onCancel,
}: PromotionModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose pawn promotion piece"
    >
      <div className="w-full max-w-sm rounded-xl border border-stone-700 bg-stone-900 p-5 shadow-2xl">
        <h2 className="text-base font-semibold text-stone-100">
          Pawn Promotion
        </h2>
        <p className="mt-1 text-xs text-stone-400">
          Select a piece to promote your {side} pawn:
        </p>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {PROMOTION_PIECES.map((promoType) => (
            <button
              key={promoType}
              type="button"
              onClick={() => onSelect(promoType)}
              className="flex flex-col items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2 py-3 text-stone-100 transition hover:border-amber-400 hover:bg-stone-700"
            >
              <span className="text-3xl leading-none">
                {PIECE_UNICODE[side][promoType]}
              </span>
              <span className="text-xs font-medium text-stone-300">
                {PROMOTION_LABELS[promoType]}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="mt-4 w-full rounded-lg border border-stone-700 py-1.5 text-xs font-medium text-stone-300 transition hover:bg-stone-800"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
