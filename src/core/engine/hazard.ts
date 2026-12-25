import type {
  BossRuleState,
  GameState,
  HazardEvent,
  Move,
  Piece,
  PieceType,
  Square,
} from '../types';

const PIECE_VALUE: Record<PieceType, number> = {
  king: 10000,
  queen: 90,
  rook: 50,
  bishop: 33,
  knight: 32,
  pawn: 10,
};

export function createIronBastionRule(): BossRuleState {
  return {
    id: 'iron_bastion',
    name: 'Segel Besi',
    everyTurns: 3,
    telegraphedSquare: null,
    sealedSquare: null,
    sealedPieceId: null,
    sealedTurnsRemaining: 0,
  };
}

export function cloneBossRule(
  rule: BossRuleState | null | undefined
): BossRuleState | null {
  if (!rule) return null;
  return { ...rule };
}

export function isPieceSealedByBoss(
  state: Pick<GameState, 'bossRule'>,
  pieceId: string
): boolean {
  const rule = state.bossRule;
  if (!rule || rule.id !== 'iron_bastion') return false;
  return Boolean(rule.sealedPieceId && rule.sealedPieceId === pieceId && rule.sealedTurnsRemaining > 0);
}

function findHighestValueWhiteTarget(state: GameState): Piece | null {
  const candidates = Object.entries(state.board)
    .map(([sq, piece]) => ({ sq: sq as Square, piece }))
    .filter(
      (entry): entry is { sq: Square; piece: Piece } =>
        Boolean(entry.piece) &&
        entry.piece.side === 'white' &&
        entry.piece.type !== 'king'
    )
    .sort((a, b) => {
      const diff = PIECE_VALUE[b.piece.type] - PIECE_VALUE[a.piece.type];
      if (diff !== 0) return diff;
      if (a.sq < b.sq) return -1;
      if (a.sq > b.sq) return 1;
      return a.piece.id.localeCompare(b.piece.id);
    });

  return candidates[0]?.piece ?? null;
}

export function telegraphIronBastion(state: GameState): {
  bossRule: BossRuleState | null;
  event: HazardEvent | null;
} {
  const rule = cloneBossRule(state.bossRule);
  if (!rule || rule.id !== 'iron_bastion') {
    return { bossRule: rule, event: null };
  }

  if (
    state.sideToMove !== 'white' ||
    state.turnNumber <= 0 ||
    state.turnNumber % rule.everyTurns !== 0
  ) {
    return { bossRule: rule, event: null };
  }

  const target = findHighestValueWhiteTarget(state);
  if (!target) {
    rule.telegraphedSquare = null;
    return { bossRule: rule, event: null };
  }

  rule.telegraphedSquare = target.position;
  return {
    bossRule: rule,
    event: {
      kind: 'telegraphed',
      square: target.position,
      pieceId: target.id,
    },
  };
}

export function applyIronBastionSeal(state: GameState): {
  bossRule: BossRuleState | null;
  event: HazardEvent | null;
} {
  const rule = cloneBossRule(state.bossRule);
  if (!rule || rule.id !== 'iron_bastion' || !rule.telegraphedSquare) {
    return { bossRule: rule, event: null };
  }

  const telegraphedSq = rule.telegraphedSquare;
  const pieceAtSq = state.board[telegraphedSq];
  rule.telegraphedSquare = null;

  if (state.isInCheck || !pieceAtSq || pieceAtSq.side !== 'white' || pieceAtSq.type === 'king') {
    return {
      bossRule: rule,
      event: {
        kind: 'broken',
        square: telegraphedSq,
        pieceId: pieceAtSq?.id,
      },
    };
  }

  rule.sealedSquare = pieceAtSq.position;
  rule.sealedPieceId = pieceAtSq.id;
  rule.sealedTurnsRemaining = 1;

  return {
    bossRule: rule,
    event: {
      kind: 'sealed',
      square: pieceAtSq.position,
      pieceId: pieceAtSq.id,
    },
  };
}

export function releaseOrGuardIronBastion(
  state: GameState,
  whiteLegalMoves: readonly Move[]
): {
  bossRule: BossRuleState | null;
  event: HazardEvent | null;
} {
  const rule = cloneBossRule(state.bossRule);
  if (!rule || rule.id !== 'iron_bastion') {
    return { bossRule: rule, event: null };
  }

  if (!rule.sealedPieceId || rule.sealedTurnsRemaining <= 0) {
    rule.sealedSquare = null;
    rule.sealedPieceId = null;
    rule.sealedTurnsRemaining = 0;
    return { bossRule: rule, event: null };
  }

  const currentEntry = Object.entries(state.board).find(
    ([, p]) => p?.id === rule.sealedPieceId
  );

  // Cegah stalemate/skakmat palsu akibat segel, atau lepas jika bidak sudah tidak ada
  if (!currentEntry || (!state.isInCheck && whiteLegalMoves.length === 0)) {
    const prevSq = (currentEntry?.[0] as Square | undefined) ?? rule.sealedSquare;
    const prevPieceId = rule.sealedPieceId;
    rule.sealedSquare = null;
    rule.sealedPieceId = null;
    rule.sealedTurnsRemaining = 0;
    return {
      bossRule: rule,
      event: prevSq
        ? { kind: 'released', square: prevSq, pieceId: prevPieceId }
        : null,
    };
  }

  const [currentSq] = currentEntry;
  rule.sealedSquare = currentSq as Square;
  rule.sealedTurnsRemaining -= 1;

  if (rule.sealedTurnsRemaining <= 0) {
    rule.sealedPieceId = null;
    rule.sealedSquare = null;
    rule.sealedTurnsRemaining = 0;
    return {
      bossRule: rule,
      event: {
        kind: 'released',
        square: currentSq as Square,
        pieceId: currentEntry[1]!.id,
      },
    };
  }

  return { bossRule: rule, event: null };
}