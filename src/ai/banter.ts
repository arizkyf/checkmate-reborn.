import type { GameStatus, Move } from '../core/types';
import type { BattleTheme } from '../state/types';
import { MATE_SCORE } from './evaluator';

export type BanterTone = 'roast' | 'impressed' | 'threat' | 'neutral';

export interface BanterMessage {
  tone: BanterTone;
  text: string;
}

export interface BanterContext {
  theme: BattleTheme;
  playerMove?: Move;
  aiMove?: Move;
  aiScore: number;
  prevAiScore: number | null;
  statusAfter: GameStatus;
  turnNumber: number;
}

export const BANTER_AVATARS: Record<
  BattleTheme,
  { name: string; emoji: string; accentClass: string }
> = {
  the_guard: {
    name: 'The Guard',
    emoji: '🛡️',
    accentClass: 'border-slate-500 bg-slate-800',
  },
  the_aggressor: {
    name: 'The Aggressor',
    emoji: '⚔️',
    accentClass: 'border-rose-500 bg-rose-950',
  },
  the_strategist: {
    name: 'The Strategist',
    emoji: '🧠',
    accentClass: 'border-sky-500 bg-sky-950',
  },
};

// Track last message per theme to avoid back-to-back repeats
const lastLineByTheme: Partial<Record<BattleTheme, string>> = {};

const SEVERE_ROAST_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Serius nih ninggalin bidak begitu? Pertahananmu lebih rapuh dari pion.',
    'Blunder manis! Bentengku nggak perlu kerja keras kalau kamu kasih gratis.',
    'Heh, lagi sedekah materi ya? Aku terima dengan senang hati.',
    'Tembokku belum goyah, tapi rencanamu baru aja ambruk sendiri.',
  ],
  the_aggressor: [
    'HAHAHAHA! Langkah apaan itu?! Langsung kusikat habis!',
    'Blunder tolol banget! Kamu yakin mau lawan aku dengan langkah begitu?',
    'Makasih hadiahnya! Tunggu sebentar lagi rajamu nyusul.',
    'Udah nggak usah dipikir lama-lama kalau hasilnya tetap nyumbang bidak!',
  ],
  the_strategist: [
    'Kalkulasi yang sangat... memprihatinkan. Kesalahan fatal.',
    'Kamu baru saja merusak posisimu sendiri dalam satu langkah.',
    'Menarik—aku nggak menyangka kamu bakal blunder sejelas itu.',
    'Kalau ini jebakan, jebakannya cuma berhasil menjebak dirimu sendiri.',
  ],
};

const MILD_ROAST_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Agak ceroboh nih. Aku mulai lihat celah di posisimu.',
    'Yakin mau geser itu? Kontrol petak tengahmu langsung melemah.',
    'Lumayan berisiko. Makasih udah mempermudah tugasku.',
  ],
  the_aggressor: [
    'Heh, goyang ya? Langkahmu mulai ragu-ragu tuh.',
    'Terlalu santai! Di papan ini, lengah dikit langsung kuhajar.',
    'Kurang tajam! Ayo dong, masa cuma gitu doang?',
  ],
  the_strategist: [
    'Inefisiensi kecil... tapi di level ini, itu sudah cukup fatal.',
    'Kamu baru saja kehilangan tempo yang berharga.',
    'Bukan blunder besar, tapi cukup buat menggeser kendali ke tanganku.',
  ],
};

const AI_PANIC_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Tch, barisan belakangku mulai retak... aku harus bertahan.',
    'Sial, manuvermu barusan menembus penjagaanku.',
  ],
  the_aggressor: [
    'Loh?! Kok jadi aku yang tertekan gini?! Kurang ajar!',
    'Oke, oke, itu sakit! Jangan senang dulu, belum selesai!',
  ],
  the_strategist: [
    'Menarik... variabel itu tadi luput dari perhitunganku.',
    'Evaluasiku turun tajam. Kamu punya insting taktis yang bagus.',
  ],
};

const MATE_THREAT_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Pintu keluar rajamu sudah kututup rapat. Tinggal tunggu waktu.',
    'Pertahananku sempurna, dan sekarang rajamu terkepung.',
  ],
  the_aggressor: [
    'Siap-siap! Rajamu sebentar lagi tamat, nggak ada jalan kabur!',
    'Skakmat tinggal hitungan langkah. Menyerah aja kalau capek!',
  ],
  the_strategist: [
    'Matematika papan sudah selesai. Skakmat paksa di depan mata.',
    'Aku sudah melihat akhirnya dua langkah lebih cepat darimu.',
  ],
};

const IMPRESSED_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Oke, manuver yang rapi. Tapi tembokku belum goyah.',
    'Lumayan kreatif... mari lihat apakah cukup untuk menembus barisanku.',
    'Langkah solid. Aku harus lebih waspada sekarang.',
  ],
  the_aggressor: [
    'Cih, langkah licik! Boleh juga nyalimu.',
    'Oh, pamer ability ya? Sini adu pukul sekalian!',
    'Gila, lumayan tajam juga serangannya!',
  ],
  the_strategist: [
    'Langkah taktis yang tajam. Aku catat pergerakanmu.',
    'Bagus. Itu memaksaku menghitung ulang cabang kombinasiku.',
    'Elegan. Tidak banyak yang melihat jalur itu.',
  ],
};

const AI_PRESSURE_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Jangan coba-coba maju sembarangan, barisan ini dijaga ketat.',
    'Satu celah kecil di posisimu, langsung kuambil.',
  ],
  the_aggressor: [
    'Makan tuh tekanan! Rajamu bakal terus kuincar!',
    'Nggak usah ngumpet di belakang pion, sini maju!',
  ],
  the_strategist: [
    'Setiap pertukaran ini sudah masuk rencanaku.',
    'Posisimu makin sempit. Pilih langkahmu baik-baik.',
  ],
};

const AMBIENT_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Coba cari celah kalau bisa. Aku siap bertahan seharian.',
    'Langkah standar. Masih mudah dibaca.',
    'Ayo, tunjukkan apa yang bisa dilakukan pasukanmu.',
  ],
  the_aggressor: [
    'Bosen ah kalau cuma dorong-dorong aman. Ayo perang!',
    'Terlalu hati-hati! Mana seranganmu?',
    'Papan ini butuh lebih banyak ledakan!',
  ],
  the_strategist: [
    'Posisi yang tenang... sebelum badai taktis dimulai.',
    'Mari lihat siapa yang lebih dulu kehabisan tempo.',
    'Aku menunggu satu langkah yang akan mengubah segalanya.',
  ],
};

const RESIGN_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Sudah menyerah? Tembokku bahkan belum tergores.',
    'Keputusan bijak daripada membuang waktu menabrak benteng.',
    'Yah, mundur teratur. Setidaknya rajamu selamat dari skakmat.',
  ],
  the_aggressor: [
    'WKWKWK! Kabur ya?! Baru juga pemanasan padahal!',
    'Cemen! Menyerah sebelum rajamu sempat kucincang!',
    'Yah, bendera putih! Makin gampang aja nih kemenanganku!',
  ],
  the_strategist: [
    'Kau mengakui kekalahan sebelum kalkulasinya selesai? Realistis.',
    'Akhir yang efisien. Tidak ada gunanya melawan posisi yang sudah kalah.',
    'Setidaknya kau tahu kapan harus berhenti. Itu satu-satunya langkah tepatmu.',
  ],
};

const DEFEATED_LINES: Record<BattleTheme, readonly string[]> = {
  the_guard: [
    'Mustahil... tembokku akhirnya runtuh. Kau layak lolos.',
    'Pertahananku sudah maksimal, tapi seranganmu lebih tajam.',
    'Bagus. Setidaknya aku kalah dari lawan yang pantas.',
  ],
  the_aggressor: [
    'Sialan! Hoki banget lu kali ini! Jangan sombong dulu!',
    'Argh, kalah tipis! Awas ya kalau ketemu lagi di atas!',
    'Cih, nyebelin! Pergi sana sebelum aku berubah pikiran!',
  ],
  the_strategist: [
    'Kalkulasiku meleset... selamat. Manuver akhirmu bersih.',
    'Menarik. Aku harus mengakui kekalahan di papan ini.',
    'Posisi yang sangat brilian. Kau pantas memenangkan pertempuran ini.',
  ],
};

function pickLine(
  theme: BattleTheme,
  lines: readonly string[],
  seed: number
): string {
  if (lines.length === 1) return lines[0];
  const last = lastLineByTheme[theme];
  let idx = Math.abs(seed) % lines.length;
  if (lines[idx] === last) {
    idx = (idx + 1) % lines.length;
  }
  const chosen = lines[idx];
  lastLineByTheme[theme] = chosen;
  return chosen;
}

export function generateResignBanter(theme: BattleTheme): BanterMessage {
  return {
    tone: 'roast',
    text: pickLine(theme, RESIGN_LINES[theme], Date.now()),
  };
}

export function generateDefeatedBanter(theme: BattleTheme): BanterMessage {
  return {
    tone: 'impressed',
    text: pickLine(theme, DEFEATED_LINES[theme], Date.now()),
  };
}

/**
 * Generates contextual AI dialogue / roasting based on evaluation swing,
 * mate threats, special abilities, captures, and battle theme.
 */
export function generateAIBanter(ctx: BanterContext): BanterMessage {
  const {
    theme,
    playerMove,
    aiMove,
    aiScore,
    prevAiScore,
    statusAfter,
    turnNumber,
  } = ctx;

  const seed =
    turnNumber * 7 +
    (playerMove ? playerMove.to.charCodeAt(0) + playerMove.to.charCodeAt(1) : 0) +
    (aiMove ? aiMove.to.charCodeAt(0) : 0);

  if (statusAfter === 'checkmate') {
    return {
      tone: 'threat',
      text:
        theme === 'the_aggressor'
          ? 'SKAKMAT! Gampang banget, coba lagi dari awal sana!'
          : theme === 'the_strategist'
            ? 'Skakmat. Papan tidak pernah berbohong.'
            : 'Pertahananmu runtuh total. Skakmat.',
    };
  }

  if (aiScore >= MATE_SCORE - 50) {
    return {
      tone: 'threat',
      text: pickLine(theme, MATE_THREAT_LINES[theme], seed),
    };
  }

  const delta = prevAiScore !== null ? aiScore - prevAiScore : 0;

  // Severe blunder by player (>= 2.8 pawns dropped)
  if (prevAiScore !== null && delta >= 280) {
    return {
      tone: 'roast',
      text: pickLine(theme, SEVERE_ROAST_LINES[theme], seed),
    };
  }

  // Player made a huge play that swung evaluation against AI (<= -2.0 pawns)
  if (prevAiScore !== null && delta <= -200) {
    return {
      tone: 'impressed',
      text: pickLine(theme, AI_PANIC_LINES[theme], seed),
    };
  }

  // Mild mistake / inaccuracy by player (1.2 to 2.79 pawns dropped)
  if (prevAiScore !== null && delta >= 120) {
    return {
      tone: 'roast',
      text: pickLine(theme, MILD_ROAST_LINES[theme], seed),
    };
  }

  if (
    playerMove &&
    (playerMove.specialAction === 'siege_breaker' ||
      playerMove.specialAction === 'phantom_step' ||
      playerMove.specialAction === 'bloodbound_retreat' ||
      playerMove.specialAction === 'castling_kingside' ||
      playerMove.specialAction === 'castling_queenside' ||
      playerMove.promotion ||
      playerMove.capturedPieceType === 'queen' ||
      playerMove.capturedPieceType === 'rook')
  ) {
    return {
      tone: 'impressed',
      text: pickLine(theme, IMPRESSED_LINES[theme], seed),
    };
  }

  if (
    statusAfter === 'check' ||
    (aiMove &&
      (aiMove.capturedPieceType === 'queen' ||
        aiMove.capturedPieceType === 'rook' ||
        aiMove.specialAction === 'siege_breaker'))
  ) {
    return {
      tone: 'threat',
      text: pickLine(theme, AI_PRESSURE_LINES[theme], seed),
    };
  }

  return {
    tone: 'neutral',
    text: pickLine(theme, AMBIENT_LINES[theme], seed),
  };
}