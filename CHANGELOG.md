# Changelog

All notable changes to **CHECKMATE: REBORN** are documented in this file.

## [0.4.0] - 2026-12-25

### Added
- **Iron Bastion (Segel Besi)** boss mechanic for Battle 2 with 3-turn White cadence, telegraphing, sealing, release/guard checks, and `hazardEvent` move history logs.
- Visual board cues on `ChessBoard` for telegraphed squares (dashed border) and sealed pieces (chain indicator & ring).

### Changed
- Added `bossRule` state persistence and enforced sealing rules inside the chess engine (`src/core/types.ts`, `src/core/engine/hazard.ts`, `legalMoves.ts`, `gameState.ts`, `index.ts`).
- Refactored **Swap Fate** (`applySwapFate`) and **Time Freeze** (`applyTimeFreeze`) into legal state transitions wired to `src/App.tsx`.
- Updated `.gitignore` and untracked `.env.local`, `dist/`, and `tsconfig.tsbuildinfo` from Git tracking.