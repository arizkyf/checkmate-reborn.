import { getAllPieces } from '../core/engine';
import type { BoardMap, MoveRecord, PieceType, Side } from '../core/types';
import { PIECE_UNICODE } from './pieceSymbols';

const MATERIAL_POINTS: Record<PieceType, number> = {
  king: 0,
  queen: 9,
  rook: 5,
  bishop: 3,
  knight: 3,
  pawn: 1,
};

const PIECE_SORT_ORDER: Record<PieceType, number> = {
  queen: 0,
  rook: 1,
  bishop: 2,
  knight: 3,
  pawn: 4,
  king: 5,
};

export interface MaterialSummary {
  whiteCapturedBlack: PieceType[];
  blackCapturedWhite: PieceType[];
  whiteAdvantage: number;
  blackAdvantage: number;
}

export function computeMaterialSummary(
  board: BoardMap,
  moveHistory: readonly MoveRecord[]
): MaterialSummary {
  const whiteCapturedBlack: PieceType[] = [];
  const blackCapturedWhite: PieceType[] = [];

  for (const record of moveHistory) {
    const cap = record.move.capturedPieceType;
    if (!cap) continue;
    if (record.move.side === 'white') {
      whiteCapturedBlack.push(cap);
    } else {
      blackCapturedWhite.push(cap);
    }
  }

  whiteCapturedBlack.sort((a, b) => PIECE_SORT_ORDER[a] - PIECE_SORT_ORDER[b]);
  blackCapturedWhite.sort((a, b) => PIECE_SORT_ORDER[a] - PIECE_SORT_ORDER[b]);

  let whitePoints = 0;
  let blackPoints = 0;
  for (const piece of getAllPieces(board)) {
    if (piece.side === 'white') {
      whitePoints += MATERIAL_POINTS[piece.type];
    } else {
      blackPoints += MATERIAL_POINTS[piece.type];
    }
  }

  const diff = whitePoints - blackPoints;
  return {
    whiteCapturedBlack,
    blackCapturedWhite,
    whiteAdvantage: diff > 0 ? diff : 0,
    blackAdvantage: diff < 0 ? Math.abs(diff) : 0,
  };
}

interface BoardPlayerBarProps {
  side: Side;
  label: string;
  isActiveTurn: boolean;
  isThinking?: boolean;
  capturedPieces: PieceType[];
  materialLead: number;
  avatarEmoji?: string;
  avatarAccentClass?: string;
  banterText?: string;
  banterToneClass?: string;
}

export function BoardPlayerBar({
  side,
  label,
  isActiveTurn,
  isThinking = false,
  capturedPieces,
  materialLead,
  avatarEmoji,
  avatarAccentClass,
  banterText,
  banterToneClass,
}: BoardPlayerBarProps) {
  const capturedSide: Side = side === 'white' ? 'black' : 'white';

  return (
    <div
      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
        isActiveTurn
          ? 'border-amber-500/50 bg-stone-900 shadow'
          : 'border-stone-800 bg-stone-900/70'
      }`}
    >
      {/* Kiri: Avatar + Nama + Banter menyatu */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 text-xl leading-none shadow-sm ${
            avatarAccentClass
              ? avatarAccentClass
              : side === 'white'
                ? 'border-stone-600 bg-stone-200 text-stone-950'
                : 'border-stone-700 bg-stone-950 text-stone-100'
          }`}
        >
          {avatarEmoji ?? (side === 'white' ? '♔' : '♚')}
        </div>

        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <span className="truncate text-xs font-bold text-stone-100">
              {label}
            </span>
            {isThinking ? (
              <span className="animate-pulse rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                Berpikir...
              </span>
            ) : isActiveTurn ? (
              <span
                className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                title="Giliran aktif"
              />
            ) : null}
          </div>

          {banterText && (
            <p
              className={`truncate text-[11px] italic ${
                banterToneClass
                  ? banterToneClass
                      .split(' ')
                      .filter((c) => c.startsWith('text-'))
                      .join(' ') || 'text-stone-300'
                  : 'text-stone-300'
              }`}
              title={banterText}
            >
              “{banterText}”
            </p>
          )}
        </div>
      </div>

      {/* Kanan: Captured Pieces + Material Lead */}
      <div className="flex min-h-[22px] shrink-0 items-center gap-2">
        {capturedPieces.length > 0 && (
          <div className="flex flex-wrap items-center gap-0.5 text-base leading-none">
            {capturedPieces.map((type, idx) => (
              <span
                key={`${side}-cap-${idx}`}
                className={
                  capturedSide === 'white'
                    ? 'text-stone-200 drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)]'
                    : 'text-stone-300'
                }
              >
                {PIECE_UNICODE[capturedSide][type]}
              </span>
            ))}
          </div>
        )}
        {materialLead > 0 && (
          <span className="rounded bg-emerald-600/25 px-1.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/40">
            +{materialLead}
          </span>
        )}
      </div>
    </div>
  );
}