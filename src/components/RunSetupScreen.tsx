import { useState } from 'react';
import { type ActiveVariantId, VARIANT_METADATA } from '../core/constants';
import {
  type BoardMode,
  getBattleDefinition,
  STARTING_VARIANT_POOL,
} from '../state';
import { PIECE_UNICODE } from './pieceSymbols';

interface RunSetupScreenProps {
  onStartNormalRun: (boardMode: BoardMode) => void;
  onStartDebugRun: (variant: ActiveVariantId, boardMode: BoardMode) => void;
}

interface PreviewSquare {
  piece?: string;
  side?: 'white' | 'black';
  badge?: string;
  badgeColor?: string;
  highlight?: 'origin' | 'target' | 'capture';
}

// 5x5 tactical chess diorama showcasing Standard Chess + Variants (PK, GP, SR).
const PREVIEW_GRID: PreviewSquare[][] = [
  [
    { piece: '♜', side: 'black' },
    {},
    { piece: '♛', side: 'black', highlight: 'capture' },
    {},
    { piece: '♚', side: 'black' },
  ],
  [
    {},
    { piece: '♟', side: 'black', badge: 'GP', badgeColor: 'bg-sky-600' },
    { piece: '♞', side: 'black' },
    {},
    { piece: '♟', side: 'black' },
  ],
  [
    {},
    {},
    { highlight: 'target' },
    { piece: '♘', side: 'white', badge: 'PK', badgeColor: 'bg-violet-600', highlight: 'origin' },
    {},
  ],
  [
    { piece: '♙', side: 'white' },
    {},
    { piece: '♙', side: 'white', badge: 'GP', badgeColor: 'bg-sky-600' },
    {},
    { highlight: 'target' },
  ],
  [
    { piece: '♖', side: 'white', badge: 'SR', badgeColor: 'bg-violet-600' },
    {},
    { piece: '♕', side: 'white' },
    { piece: '♔', side: 'white' },
    {},
  ],
];

const VARIANT_ICONS: Record<ActiveVariantId, string> = {
  phantom_knight: PIECE_UNICODE.white.knight,
  guardian_pawn: PIECE_UNICODE.white.pawn,
  siege_rook: PIECE_UNICODE.white.rook,
};

const BATTLE_ICONS: Record<1 | 2 | 3, string> = {
  1: PIECE_UNICODE.black.pawn,
  2: PIECE_UNICODE.black.knight,
  3: PIECE_UNICODE.black.queen,
};

export function RunSetupScreen({
  onStartNormalRun,
  onStartDebugRun,
}: RunSetupScreenProps) {
  const [boardMode, setBoardMode] = useState<BoardMode>('full_16v16');
  const [debugVariant, setDebugVariant] =
    useState<ActiveVariantId>('phantom_knight');
  const [showDebug, setShowDebug] = useState(false);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Hero Banner: Chessboard Showcase + Main Action */}
      <section className="overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-br from-stone-900 via-stone-900 to-stone-950 p-6 shadow-2xl sm:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          {/* Left Column: Title, Chess Identity & Play Controls */}
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold tracking-wider text-amber-300 uppercase">
              <span className="text-base leading-none">♔</span>
              Tactical Chess Roguelike
            </div>

            <div>
              <h1 className="text-4xl font-extrabold tracking-tight text-stone-100 sm:text-5xl">
                CHECKMATE:{' '}
                <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 bg-clip-text text-transparent">
                  REBORN
                </span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-stone-300">
                Catur klasik yang berevolusi. Pimpin pasukan catur Anda menembus
                3 ronde duel taktis melawan AI—setiap piece dapat memperoleh{' '}
                <span className="font-semibold text-violet-300">Variant</span>,{' '}
                <span className="font-semibold text-rose-300">Mutation</span>,
                dan menghadapi{' '}
                <span className="font-semibold text-amber-300">Scar</span>.
              </p>
            </div>

            {/* Board Mode Selector */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold tracking-wider text-stone-400 uppercase">
                Pilih Format Papan
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setBoardMode('full_16v16')}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                    boardMode === 'full_16v16'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-50 shadow-inner'
                      : 'border-stone-800 bg-stone-950/70 text-stone-300 hover:border-stone-700'
                  }`}
                >
                  <span className="mt-0.5 text-2xl leading-none text-amber-300">
                    ♔
                  </span>
                  <div>
                    <div className="text-xs font-bold">
                      Full Board (16 vs 16)
                    </div>
                    <div className="mt-0.5 text-[11px] text-stone-400">
                      32 bidak catur lengkap + rokade aktif.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setBoardMode('prototype_8v8')}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                    boardMode === 'prototype_8v8'
                      ? 'border-amber-400 bg-amber-500/15 text-amber-50 shadow-inner'
                      : 'border-stone-800 bg-stone-950/70 text-stone-300 hover:border-stone-700'
                  }`}
                >
                  <span className="mt-0.5 text-2xl leading-none text-stone-300">
                    ♘
                  </span>
                  <div>
                    <div className="text-xs font-bold">
                      Prototype (8 vs 8)
                    </div>
                    <div className="mt-0.5 text-[11px] text-stone-400">
                      Format cepat 8 bidak sesuai Spec v0.2.
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Primary CTA */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onStartNormalRun(boardMode)}
                className="group flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-5 py-3.5 text-sm font-extrabold text-stone-950 shadow-lg shadow-amber-500/20 transition hover:from-amber-300 hover:to-amber-400"
              >
                <span className="text-xl leading-none transition-transform group-hover:scale-110">
                  ♚
                </span>
                Mulai Run Baru (Random Starting Variant)
              </button>
            </div>
          </div>

          {/* Right Column: Tactical Chessboard Diorama */}
          <div className="flex flex-col items-center lg:col-span-5">
            <div className="rounded-xl border-4 border-stone-800 bg-stone-950 p-2.5 shadow-2xl ring-1 ring-amber-500/20">
              <div className="grid grid-cols-5 overflow-hidden rounded border border-stone-700">
                {PREVIEW_GRID.map((row, rIdx) =>
                  row.map((cell, cIdx) => {
                    const isLight = (rIdx + cIdx) % 2 === 0;
                    let bg = isLight ? 'bg-amber-100/90' : 'bg-stone-600';
                    if (cell.highlight === 'origin') {
                      bg = 'bg-amber-300';
                    }

                    return (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        className={`relative flex h-12 w-12 items-center justify-center sm:h-14 sm:w-14 ${bg}`}
                      >
                        {cell.piece && (
                          <span
                            className={`text-3xl leading-none ${
                              cell.side === 'white'
                                ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                                : 'text-stone-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.3)]'
                            }`}
                          >
                            {cell.piece}
                          </span>
                        )}
                        {cell.badge && (
                          <span
                            className={`absolute top-0.5 right-0.5 rounded px-1 text-[8px] font-bold text-white shadow ${cell.badgeColor}`}
                          >
                            {cell.badge}
                          </span>
                        )}
                        {cell.highlight === 'target' && (
                          <span className="h-3 w-3 rounded-full bg-violet-500/85 ring-2 ring-violet-200/70" />
                        )}
                        {cell.highlight === 'capture' && (
                          <span className="absolute inset-1 rounded-full border-[3px] border-rose-500/90" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-stone-400">
                <span>Preview Taktis: Varian &amp; Capture</span>
                <span className="font-mono text-amber-300">8×8 Chess</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Grid: 3 Starting Variants + 3-Battle Ladder */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Variants Showcase */}
        <section className="rounded-2xl border border-stone-800 bg-stone-900/90 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold tracking-wider text-stone-300 uppercase">
              3 Starting Variants
            </h2>
            <span className="text-[11px] text-stone-500">
              1 dipilih acak tiap run
            </span>
          </div>
          <div className="mt-3 space-y-2.5">
            {STARTING_VARIANT_POOL.map((v) => {
              const meta = VARIANT_METADATA[v];
              return (
                <div
                  key={v}
                  className="flex items-start gap-3 rounded-xl border border-stone-800 bg-stone-950/70 p-3"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-2xl text-white">
                    {VARIANT_ICONS[v]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-stone-100">
                        {meta.name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${
                          v === 'guardian_pawn'
                            ? 'bg-sky-600'
                            : 'bg-violet-600'
                        }`}
                      >
                        {meta.shortCode}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-stone-400">
                      {meta.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3-Battle Ladder + Collapsible Debug Mode */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-800 bg-stone-900/90 p-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold tracking-wider text-stone-300 uppercase">
                Tangga 3 Battle (vs AI)
              </h2>
              <span className="text-[11px] text-stone-500">
                1× Draw Rematch
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {([1, 2, 3] as const).map((num) => {
                const def = getBattleDefinition(num, boardMode);
                return (
                  <div
                    key={num}
                    className="flex items-start gap-3 rounded-xl border border-stone-800 bg-stone-950/70 p-3"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-200 text-2xl text-stone-950">
                      {BATTLE_ICONS[num]}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-amber-300">
                        {def.title}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-stone-400">
                        {def.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Collapsible Debug Mode (Errata E12) */}
          <div className="rounded-xl border border-stone-800 bg-stone-950/70 p-3">
            <button
              type="button"
              onClick={() => setShowDebug((prev) => !prev)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-stone-400 transition hover:text-stone-200"
            >
              <span>Playtest / Debug Mode (Pilih Variant Manual)</span>
              <span className="font-mono text-[11px]">
                {showDebug ? '▲' : '▼'}
              </span>
            </button>

            {showDebug && (
              <div className="mt-3 flex flex-col gap-2 border-t border-stone-800 pt-3 sm:flex-row">
                <select
                  aria-label="Debug Starting Variant"
                  value={debugVariant}
                  onChange={(e) =>
                    setDebugVariant(e.target.value as ActiveVariantId)
                  }
                  className="flex-1 rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs text-stone-100"
                >
                  {STARTING_VARIANT_POOL.map((v) => (
                    <option key={v} value={v}>
                      {VARIANT_METADATA[v].name} —{' '}
                      {VARIANT_METADATA[v].description}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onStartDebugRun(debugVariant, boardMode)}
                  className="rounded-lg border border-violet-600 bg-violet-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-600"
                >
                  Start Debug Run
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
