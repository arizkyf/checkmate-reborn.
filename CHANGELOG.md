# Changelog

All notable changes to **CHECKMATE: REBORN** are documented in this file.

## [Unreleased]

### Added
- **Iron Bastion (Segel Besi)** boss mechanic for Battle 2 (`src/core/engine/hazard.ts`, `src/state/bossMechanics.ts`), including 3-turn White cadence, telegraphing, sealing, release/guard checks, and `hazardEvent` tracking in `MoveRecord`.
- Visual board cues in `src/components/ChessBoard.tsx` for `telegraphedSquare` (dashed border) and `sealedSquare` (chain badge & ring).

### Changed
- Added `bossRule` to `GameState` (`src/core/types.ts`) and wired sealing/engine exports across `legalMoves.ts`, `gameState.ts`, and `src/core/engine/index.ts`.
- Refactored `Swap Fate` (`applySwapFate`) and `Time Freeze` (`applyTimeFreeze`) in `src/core/engine/gameState.ts` and connected them in `src/App.tsx`.
- Updated `.gitignore` and untracked `.env.local`, `dist/`, and `tsconfig.tsbuildinfo` from Git tracking.