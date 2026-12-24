import { BOARD_SIZE, FILES } from '../constants';
import type { BoardCoord, Side, Square } from '../types';

/** Converts an algebraic square ('a1'..'h8') into 0-indexed file and rank coordinates. */
export function squareToCoord(square: Square): BoardCoord {
  const fileChar = square[0];
  const rankNumber = Number(square[1]);
  return {
    file: FILES.indexOf(fileChar as (typeof FILES)[number]),
    rank: rankNumber - 1,
  };
}

/** Returns true if 0-indexed file and rank lie within the 8x8 board. */
export function isValidCoord(file: number, rank: number): boolean {
  return file >= 0 && file < BOARD_SIZE && rank >= 0 && rank < BOARD_SIZE;
}

/** Converts 0-indexed coordinates back to an algebraic square, or null if out of bounds. */
export function coordToSquare(coord: BoardCoord): Square | null {
  if (!isValidCoord(coord.file, coord.rank)) {
    return null;
  }
  const fileChar = FILES[coord.file];
  const rankNumber = coord.rank + 1;
  return `${fileChar}${rankNumber}` as Square;
}

/** Offsets a square by (dFile, dRank), returning null if the target falls off the board. */
export function offsetSquare(
  square: Square,
  dFile: number,
  dRank: number
): Square | null {
  const { file, rank } = squareToCoord(square);
  return coordToSquare({ file: file + dFile, rank: rank + dRank });
}

/** Returns the opposing side. */
export function getOpponentSide(side: Side): Side {
  return side === 'white' ? 'black' : 'white';
}
