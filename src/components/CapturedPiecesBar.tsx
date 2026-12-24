import type { MoveRecord, PieceType } from '../core/types';
import { PIECE_UNICODE } from './pieceSymbols';

interface CapturedPiecesBarProps {
  moveHistory: MoveRecord[];
}

export function CapturedPiecesBar({ moveHistory }: CapturedPiecesBarProps) {
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];

  for (const record of moveHistory) {
    if (!record.move.capturedPieceType) continue;
    if (record.move.side === 'white') {
      capturedByWhite.push(record.move.capturedPieceType);
    } else {
      capturedByBlack.push(record.move.capturedPieceType);
    }
  }

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-800 bg-stone-900/90 px-3.5 py-2 text-xs">
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-semibold text-stone-400">
          White Captured:
        </span>
        {capturedByWhite.length === 0 ? (
          <span className="text-stone-600">—</span>
        ) : (
          <span className="flex flex-wrap gap-0.5 text-base leading-none text-stone-200">
            {capturedByWhite.map((type, idx) => (
              <span key={`wcap-${idx}`}>{PIECE_UNICODE.black[type]}</span>
            ))}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-semibold text-stone-400">
          Black Captured:
        </span>
        {capturedByBlack.length === 0 ? (
          <span className="text-stone-600">—</span>
        ) : (
          <span className="flex flex-wrap gap-0.5 text-base leading-none text-stone-100">
            {capturedByBlack.map((type, idx) => (
              <span key={`bcap-${idx}`}>{PIECE_UNICODE.white[type]}</span>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
