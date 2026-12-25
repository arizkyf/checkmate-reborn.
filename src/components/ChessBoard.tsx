import {
  MUTATION_METADATA,
  SCAR_METADATA,
  VARIANT_METADATA,
} from '../core/constants';
import { getPieceAt } from '../core/engine';
import type { GameState, Move, Square } from '../core/types';
import { PIECE_UNICODE } from './pieceSymbols';

interface ChessBoardProps {
  gameState: GameState;
  selectedSquare: Square | null;
  legalMoves: Move[];
  onSquareClick: (square: Square) => void;
  tombstoneSquare?: Square | null;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export function ChessBoard({
  gameState,
  selectedSquare,
  legalMoves,
  onSquareClick,
  tombstoneSquare = null,
}: ChessBoardProps) {
  const lastMove =
    gameState.moveHistory.length > 0
      ? gameState.moveHistory[gameState.moveHistory.length - 1].move
      : null;

  const telegraphedSquare = gameState.bossRule?.telegraphedSquare ?? null;
  const sealedSquare = gameState.bossRule?.sealedSquare ?? null;

  const legalTargetMap = new Map<Square, Move>();
  for (const move of legalMoves) {
    legalTargetMap.set(move.to, move);
  }

  return (
    <div className="inline-block overflow-hidden rounded-xl border-2 border-stone-700 bg-stone-900 p-1.5 shadow-2xl">
      <div className="grid grid-cols-8 gap-0 overflow-hidden rounded-lg">
        {RANKS.map((rank, rIdx) =>
          FILES.map((file, fIdx) => {
            const square = `${file}${rank}` as Square;
            const piece = getPieceAt(gameState.board, square);
            const isLight = (rIdx + fIdx) % 2 === 0;
            const isSelected = selectedSquare === square;
            const isLastMoveSq =
              lastMove !== null &&
              (lastMove.from === square || lastMove.to === square);
            const legalMove = legalTargetMap.get(square);
            const isLegalTarget = Boolean(legalMove);
            const isCapture = Boolean(legalMove && legalMove.capturedPieceType);
            const isTombstone = tombstoneSquare === square;
            const isTelegraphed = telegraphedSquare === square;
            const isSealed = sealedSquare === square;
            const isInCheckKing =
              gameState.status === 'check' &&
              piece?.type === 'king' &&
              piece.side === gameState.sideToMove;

            let bgClass = isLight ? 'bg-stone-300' : 'bg-stone-600';
            if (isLastMoveSq) {
              bgClass = isLight ? 'bg-amber-200' : 'bg-amber-600/80';
            }
            if (isSelected) {
              bgClass = 'bg-sky-400';
            }
            if (isInCheckKing) {
              bgClass = 'bg-rose-500';
            }

            return (
              <button
                key={square}
                type="button"
                onClick={() => onSquareClick(square)}
                aria-label={`${square}${piece ? ` ${piece.side} ${piece.type}` : ''}${isTombstone ? ' tombstone echo' : ''}${isTelegraphed ? ' iron bastion telegraph' : ''}${isSealed ? ' iron bastion sealed' : ''}`}
                className={`relative flex h-11 w-11 items-center justify-center transition-colors sm:h-14 sm:w-14 md:h-16 md:w-16 ${bgClass} ${
                  isTombstone ? 'ring-2 ring-inset ring-purple-400/80' : ''
                } ${
                  isSealed ? 'ring-2 ring-inset ring-rose-500/90' : ''
                } hover:brightness-105 focus:outline-none`}
              >
                {/* Telegraph Iron Bastion: garis putus-putus */}
                {isTelegraphed && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-1 z-10 animate-pulse rounded-sm border-2 border-dashed border-amber-400"
                    title={`Iron Bastion Telegraph (${square.toUpperCase()})`}
                  />
                )}

                {/* Sealed Iron Bastion: rantai & badge */}
                {isSealed && (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10 bg-rose-950/25"
                    />
                    <span
                      className="pointer-events-none absolute left-0.5 top-0.5 z-20 rounded bg-rose-950/90 px-1 text-[10px] leading-tight text-rose-200 ring-1 ring-rose-500/70"
                      title={`Tersegel Segel Besi (${square.toUpperCase()})`}
                    >
                      ⛓️
                    </span>
                  </>
                )}

                {/* Koordinat Rank (kolom paling kiri) */}
                {fIdx === 0 && (
                  <span
                    className={`pointer-events-none absolute left-1 top-0.5 text-[9px] font-bold ${
                      isLight ? 'text-stone-600' : 'text-stone-300'
                    }`}
                  >
                    {rank}
                  </span>
                )}

                {/* Koordinat File (baris paling bawah) */}
                {rIdx === 7 && (
                  <span
                    className={`pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-bold ${
                      isLight ? 'text-stone-600' : 'text-stone-300'
                    }`}
                  >
                    {file}
                  </span>
                )}

                {/* Ikon Tombstone Echo */}
                {isTombstone && (
                  <span
                    className="pointer-events-none absolute right-0.5 top-0.5 z-10 text-xs drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
                    title={`Tombstone Echo (${square.toUpperCase()})`}
                  >
                    🪦
                  </span>
                )}

                {/* Indicator langkah legal (titik atau ring capture) */}
                {isLegalTarget && !isCapture && (
                  <span className="pointer-events-none absolute h-3.5 w-3.5 rounded-full bg-stone-900/35" />
                )}
                {isLegalTarget && isCapture && (
                  <span className="pointer-events-none absolute inset-1 rounded-full border-4 border-rose-500/70" />
                )}

                {/* Simbol Bidak */}
                {piece && (
                  <span
                    className={`pointer-events-none select-none text-3xl leading-none sm:text-4xl md:text-[2.6rem] ${
                      piece.side === 'white'
                        ? 'text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]'
                        : 'text-stone-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.35)]'
                    }`}
                  >
                    {PIECE_UNICODE[piece.side][piece.type]}
                  </span>
                )}

                {/* Badge kecil jika bidak punya Variant / Mutation / Scar */}
                {piece && (piece.variant || piece.mutation || piece.scar) && (
                  <div className="pointer-events-none absolute bottom-0.5 left-0.5 flex gap-0.5">
                    {piece.variant && (
                      <span className="rounded bg-violet-700 px-0.5 text-[7px] font-bold leading-tight text-white">
                        {VARIANT_METADATA[piece.variant].shortCode}
                      </span>
                    )}
                    {piece.mutation && (
                      <span className="rounded bg-rose-700 px-0.5 text-[7px] font-bold leading-tight text-white">
                        {MUTATION_METADATA[piece.mutation].shortCode}
                      </span>
                    )}
                    {piece.scar && (
                      <span className="rounded bg-amber-700 px-0.5 text-[7px] font-bold leading-tight text-white">
                        {SCAR_METADATA[piece.scar].shortCode}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}