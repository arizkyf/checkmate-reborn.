import { useState } from 'react';
import { BANTER_AVATARS } from '../ai';
import type { ActiveVariantId } from '../core/constants';
import type { BoardMode } from '../state';
import { PIECE_UNICODE } from './pieceSymbols';

interface RunSetupScreenProps {
  onStartNormalRun: (boardMode: BoardMode) => void;
  onStartDebugRun: (variant: ActiveVariantId, boardMode: BoardMode) => void;
}

type PreviewThemeKey = keyof typeof BANTER_AVATARS;

const PREVIEW_BOARD: Array<{
  sq: string;
  symbol: string;
  side: 'white' | 'black';
  tone: 'light' | 'dark';
  badge?: string;
  badgeColor?: string;
  ring?: boolean;
}> = [
  { sq: 'a8', symbol: PIECE_UNICODE.black.rook, side: 'black', tone: 'light' },
  { sq: 'b8', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'c8', symbol: PIECE_UNICODE.black.queen, side: 'black', tone: 'light', ring: true },
  { sq: 'd8', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'e8', symbol: PIECE_UNICODE.black.king, side: 'black', tone: 'light' },
  { sq: 'f8', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'a7', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'b7', symbol: PIECE_UNICODE.white.rook, side: 'white', tone: 'light', badge: 'SR', badgeColor: 'bg-sky-600' },
  { sq: 'c7', symbol: PIECE_UNICODE.black.knight, side: 'black', tone: 'dark' },
  { sq: 'd7', symbol: '', side: 'black', tone: 'light' },
  { sq: 'e7', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'f7', symbol: PIECE_UNICODE.black.rook, side: 'black', tone: 'light', badge: 'MK', badgeColor: 'bg-purple-600' },
  { sq: 'a6', symbol: PIECE_UNICODE.white.pawn, side: 'white', tone: 'light' },
  { sq: 'b6', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'c6', symbol: '', side: 'black', tone: 'light' },
  { sq: 'd6', symbol: PIECE_UNICODE.white.knight, side: 'white', tone: 'dark', badge: 'PK', badgeColor: 'bg-indigo-600' },
  { sq: 'e6', symbol: '', side: 'black', tone: 'light' },
  { sq: 'f6', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'a5', symbol: '', side: 'black', tone: 'dark', badge: 'SK', badgeColor: 'bg-amber-600' },
  { sq: 'b5', symbol: PIECE_UNICODE.white.pawn, side: 'white', tone: 'light' },
  { sq: 'c5', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'd5', symbol: '', side: 'black', tone: 'light' },
  { sq: 'e5', symbol: '', side: 'black', tone: 'dark' },
  { sq: 'f5', symbol: PIECE_UNICODE.white.king, side: 'white', tone: 'light' },
];

const DEBUG_VARIANTS: Array<{
  id: ActiveVariantId;
  label: string;
  tag: string;
}> = [
  { id: 'phantom_knight', label: 'Phantom Knight', tag: 'PK' },
  { id: 'guardian_pawn', label: 'Guardian Pawn', tag: 'GP' },
  { id: 'siege_rook', label: 'Siege Rook', tag: 'SR' },
];

const PREVIEW_THEMES = Object.keys(BANTER_AVATARS) as PreviewThemeKey[];

const FALLBACK_BANTERS = [
  'Barisan depan sudah terkunci. Coba tembus kalau berani.',
  'Aku tidak main bertahan. Bidakmu bakal tumbang duluan.',
  'Setiap mutasi punya harga. Aku sudah menghitung langkahmu.',
  'Abu berputar... satu blunder lagi dan mahkotamu jatuh.',
];

export function RunSetupScreen({
  onStartNormalRun,
  onStartDebugRun,
}: RunSetupScreenProps) {
  const boardMode: BoardMode = 'full_16v16';
  const [showDebugVariants, setShowDebugVariants] = useState(false);
  const [selectedVariant, setSelectedVariant] =
    useState<ActiveVariantId>('phantom_knight');
  const [previewThemeIndex, setPreviewThemeIndex] = useState(0);

  const safeThemes = PREVIEW_THEMES.length > 0 ? PREVIEW_THEMES : (['default'] as unknown as PreviewThemeKey[]);
  const previewTheme = safeThemes[previewThemeIndex % safeThemes.length];
  const previewAvatar = BANTER_AVATARS[previewTheme] ?? {
    name: 'Rival AI',
    emoji: '♚',
    accentClass: 'border-stone-700 bg-stone-900 text-stone-100',
  };
  const previewBanterText =
    FALLBACK_BANTERS[previewThemeIndex % FALLBACK_BANTERS.length];

  function cyclePreviewTheme() {
    setPreviewThemeIndex((prev) => (prev + 1) % safeThemes.length);
  }

  return (
    <div className="mx-auto w-full max-w-4xl">
      <div className="overflow-hidden rounded-2xl border border-amber-500/25 bg-[#12100e]/95 shadow-[0_24px_70px_rgba(0,0,0,0.65)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                <span>♛</span>
                <span>Tactical Chess Roguelike · 16v16</span>
              </div>

              <h1 className="mt-3 text-3xl font-black tracking-tight text-amber-50 sm:text-4xl">
                CHECKMATE: <span className="text-amber-400">REBORN</span>
              </h1>

              <p className="mt-2 max-w-xl text-xs leading-relaxed text-stone-300 sm:text-sm">
                Catur roguelite penuh risiko di papan 16v16: rakit{' '}
                <strong className="text-stone-100">Variant</strong>,{' '}
                <strong className="text-stone-100">Mutation</strong>, dan{' '}
                <strong className="text-stone-100">Scar</strong>, tukar posisi
                dengan <strong className="text-stone-100">Swap Fate</strong>,
                serap <strong className="text-stone-100">Tombstone Echo</strong>,
                dan tahan <strong className="text-stone-100">Boss Pulse</strong>.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-stone-300">
                <span className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 font-semibold text-amber-200">
                  ♜ Full Board 16v16 · Rokade Aktif
                </span>
                <span className="rounded-lg border border-stone-700/80 bg-stone-900/70 px-2.5 py-1.5 text-stone-400">
                  Blood Altar · Boss Mechanics · Web Audio SFX
                </span>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => onStartNormalRun(boardMode)}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 px-5 py-3 text-sm font-extrabold text-stone-950 shadow-[0_10px_30px_rgba(245,158,11,0.3)] transition hover:brightness-105 active:scale-[0.99]"
              >
                <span>♟</span>
                <span>Mulai Run Baru (Random Starting Variant)</span>
              </button>

              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowDebugVariants((prev) => !prev)}
                  className="text-xs font-medium text-stone-400 underline-offset-4 transition hover:text-amber-300 hover:underline"
                >
                  {showDebugVariants
                    ? 'Sembunyikan Debug Variant'
                    : 'Debug: Mulai dengan Variant tertentu'}
                </button>
                <span className="text-[11px] text-stone-500">
                  3 ronde + event &amp; altar
                </span>
              </div>

              {showDebugVariants && (
                <div className="space-y-3 rounded-xl border border-stone-800 bg-stone-950/80 p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {DEBUG_VARIANTS.map((v) => {
                      const active = selectedVariant === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVariant(v.id)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-stone-800 bg-stone-900 text-stone-400 hover:border-stone-700 hover:text-stone-200'
                          }`}
                        >
                          {v.label}{' '}
                          <span className="ml-1 rounded bg-stone-800 px-1 py-0.5 font-mono text-[10px] text-amber-300">
                            {v.tag}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartDebugRun(selectedVariant, boardMode)}
                    className="w-full rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20"
                  >
                    Launch Debug Run ({selectedVariant})
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center border-t border-stone-800/80 bg-[#191512] p-5 lg:col-span-5 lg:border-l lg:border-t-0">
            <div className="grid w-full max-w-[248px] grid-cols-6 overflow-hidden rounded-xl border-2 border-amber-500/30 shadow-xl">
              {PREVIEW_BOARD.map((cell) => {
                const isLight = cell.tone === 'light';
                return (
                  <div
                    key={cell.sq}
                    className={`relative flex aspect-square items-center justify-center text-2xl ${
                      isLight
                        ? 'bg-[#e6d3b3] text-stone-900'
                        : 'bg-[#7c5836] text-stone-950'
                    }`}
                  >
                    {cell.ring && (
                      <span className="pointer-events-none absolute inset-1 rounded-full border-2 border-rose-500/80" />
                    )}
                    {cell.symbol && (
                      <span
                        className={
                          cell.side === 'white'
                            ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
                            : 'text-stone-950'
                        }
                      >
                        {cell.symbol}
                      </span>
                    )}
                    {cell.badge && (
                      <span
                        className={`absolute right-0.5 top-0.5 rounded px-1 text-[8px] font-black leading-tight text-white shadow ${cell.badgeColor}`}
                      >
                        {cell.badge}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={cyclePreviewTheme}
              title="Klik untuk ganti preview rival AI"
              className="mt-3 flex w-full max-w-[248px] items-center gap-2.5 rounded-xl border border-stone-800 bg-stone-950/75 px-3 py-2 text-left transition hover:border-amber-500/40"
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-base ${previewAvatar.accentClass}`}
              >
                {previewAvatar.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[11px] font-bold text-stone-200">
                    {previewAvatar.name}
                  </span>
                  <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wider text-amber-400/80">
                    Ganti Rival
                  </span>
                </div>
                <p className="truncate text-[10px] italic text-stone-400">
                  “{previewBanterText}”
                </p>
              </div>
            </button>

            <div className="mt-2 flex w-full max-w-[248px] items-center justify-between text-[11px] text-stone-400">
              <span>Preview Taktik Varian &amp; Capture</span>
              <span className="font-mono text-amber-300/90">16v16 Chess</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}