import {
  FILES,
  MUTATION_METADATA,
  RANKS,
  SCAR_METADATA,
  VARIANT_METADATA,
} from '../core/constants';
import { findKingSquare, getPieceAt } from '../core/engine';
import type { GameState, Move, Square } from '../core/types';
import { PIECE_UNICODE } from './pieceSymbols';

interface ChessBoardProps {
  gameState: GameState;
  selectedSquare: Square | null;
  legalMoves: Move[];
  onSquareClick: (square: Square) => void;
}

const DISPLAY_RANKS = [...RANKS].reverse();

export function ChessBoard({
  gameState,
  selectedSquare,
  legalMoves,
  onSquareClick,
}: ChessBoardProps) {
  const checkedKingSquare = gameState.isInCheck
    ? findKingSquare(gameState.board, gameState.sideToMove)
    : null;

  const legalTargets = new Map<Square, Move[]>();
  for (const move of legalMoves) {
    const existing = legalTargets.get(move.to);
    if (existing) {
      existing.push(move);
    } else {
      legalTargets.set(move.to, [move]);
    }
  }

  const lastMove =
    gameState.moveHistory.length > 0
      ? gameState.moveHistory[gameState.moveHistory.length - 1].move
      : null;

  const bonusSquare =
    gameState.turnPhase === 'bonus_action'
      ? gameState.pendingBonusAction?.square ?? null
      : null;

  return (
    <div className="inline-block rounded-2xl border border-amber-500/20 bg-stone-900 p-3 shadow-2xl ring-1 ring-black/40">
      <div className="flex">
        {/* Left Rank Coordinates (8..1) */}
        <div className="mr-1.5 flex flex-col justify-around py-0.5 text-[11px] font-semibold text-stone-400 select-none">
          {DISPLAY_RANKS.map((rank) => (
            <span
              key={rank}
              className="flex h-11 w-3.5 items-center justify-center sm:h-16"
            >
              {rank}
            </span>
          ))}
        </div>

        <div>
          <div className="grid grid-cols-8 overflow-hidden rounded-lg border-2 border-stone-700 shadow-inner">
            {DISPLAY_RANKS.map((rank, rankIdx) =>
              FILES.map((file, fileIdx) => {
                const square = `${file}${rank}` as Square;
                const piece = getPieceAt(gameState.board, square);
                const isLight = (fileIdx + rankIdx) % 2 === 0;
                const isSelected = selectedSquare === square;
                const isBonusOrigin = bonusSquare === square;
                const targetMoves = legalTargets.get(square);
                const isLegalTarget = Boolean(
                  targetMoves && targetMoves.length > 0
                );
                const isCaptureTarget = Boolean(isLegalTarget && piece);
                const isSiegeTarget = Boolean(
                  targetMoves?.some((m) => m.specialAction === 'siege_breaker')
                );
                const isPhantomTarget = Boolean(
                  targetMoves?.some((m) => m.specialAction === 'phantom_step')
                );
                const isBloodboundTarget = Boolean(
                  targetMoves?.some(
                    (m) => m.specialAction === 'bloodbound_retreat'
                  )
                );
                const isWoundedStepTarget = Boolean(
                  targetMoves?.some((m) => m.specialAction === 'wounded_step')
                );
                const isCastlingTarget = Boolean(
                  targetMoves?.some(
                    (m) =>
                      m.specialAction === 'castling_kingside' ||
                      m.specialAction === 'castling_queenside'
                  )
                );
                const isCheckedKing = checkedKingSquare === square;
                const isLastMoveSquare =
                  lastMove?.from === square || lastMove?.to === square;

                let bgClass = isLight ? 'bg-amber-100/90' : 'bg-stone-600';
                if (isCheckedKing) {
                  bgClass = 'bg-rose-600';
                } else if (isBonusOrigin) {
                  bgClass =
                    gameState.pendingBonusAction?.kind === 'bloodbound_retreat'
                      ? 'bg-rose-400'
                      : 'bg-violet-400';
                } else if (isSelected) {
                  bgClass = 'bg-amber-300';
                } else if (isLastMoveSquare) {
                  bgClass = isLight ? 'bg-amber-200' : 'bg-amber-700/75';
                }

                const variantMeta =
                  piece?.variant ? VARIANT_METADATA[piece.variant] : null;
                const mutationMeta =
                  piece?.mutation ? MUTATION_METADATA[piece.mutation] : null;
                const scarMeta = piece?.scar ? SCAR_METADATA[piece.scar] : null;
                const isAbilitySpent = Boolean(
                  piece &&
                    variantMeta?.hasActiveUseLimit &&
                    piece.abilityState.abilityUsed
                );

                let dotColorClass = 'bg-emerald-600/80 ring-emerald-200/70';
                if (isPhantomTarget) {
                  dotColorClass = 'bg-violet-500/90 ring-violet-200/80';
                } else if (isBloodboundTarget) {
                  dotColorClass = 'bg-rose-500/90 ring-rose-200/80';
                } else if (isWoundedStepTarget) {
                  dotColorClass = 'bg-amber-500/90 ring-amber-200/80';
                } else if (isCastlingTarget) {
                  dotColorClass = 'bg-sky-500/90 ring-sky-200/80';
                }

                return (
                  <button
                    key={square}
                    type="button"
                    onClick={() => onSquareClick(square)}
                    aria-label={`Square ${square}${piece ? `, ${piece.side} ${piece.type}` : ''}${variantMeta ? ` (${variantMeta.name})` : ''}${mutationMeta ? ` [${mutationMeta.name}]` : ''}${scarMeta ? ` [${scarMeta.name}]` : ''}`}
                    className={`relative flex h-11 w-11 items-center justify-center sm:h-16 sm:w-16 ${bgClass} select-none transition-colors hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
                  >
                    {piece && (
                      <span
                        className={`text-3xl leading-none sm:text-4xl ${
                          piece.side === 'white'
                            ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                            : 'text-stone-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.28)]'
                        }`}
                      >
                        {PIECE_UNICODE[piece.side][piece.type]}
                      </span>
                    )}

                    {variantMeta && (
                      <span
                        title={`${variantMeta.name}${isAbilitySpent ? ' (Used)' : ' (Active)'}`}
                        className={`pointer-events-none absolute top-0.5 right-0.5 rounded px-1 text-[9px] leading-tight font-bold shadow ${
                          isAbilitySpent
                            ? 'bg-stone-800/85 text-stone-400 line-through'
                            : piece?.variant === 'guardian_pawn'
                              ? 'bg-sky-600 text-white'
                              : 'bg-violet-600 text-white'
                        }`}
                      >
                        {variantMeta.shortCode}
                      </span>
                    )}

                    {(mutationMeta || scarMeta) && (
                      <div className="pointer-events-none absolute bottom-0.5 left-0.5 flex gap-0.5">
                        {mutationMeta && (
                          <span
                            title={mutationMeta.name}
                            className="rounded bg-rose-600 px-1 text-[9px] leading-tight font-bold text-white shadow"
                          >
                            {mutationMeta.shortCode}
                          </span>
                        )}
                        {scarMeta && (
                          <span
                            title={scarMeta.name}
                            className="rounded bg-amber-600 px-1 text-[9px] leading-tight font-bold text-white shadow"
                          >
                            {scarMeta.shortCode}
                          </span>
                        )}
                      </div>
                    )}

                    {isLegalTarget && !isCaptureTarget && (
                      <span
                        className={`pointer-events-none absolute h-3.5 w-3.5 rounded-full ring-2 ${dotColorClass}`}
                      />
                    )}

                    {isCaptureTarget && (
                      <span
                        className={`pointer-events-none absolute inset-1 rounded-full border-4 ${
                          isSiegeTarget
                            ? 'border-dashed border-violet-500/95'
                            : 'border-rose-500/85'
                        }`}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Bottom File Coordinates (a..h) */}
          <div className="mt-1.5 grid grid-cols-8 px-0.5 text-center text-[11px] font-semibold text-stone-400 uppercase select-none">
            {FILES.map((file) => (
              <span key={file}>{file}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
