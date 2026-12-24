export type BossMechanicId = 'iron_bastion' | 'sovereign_pulse';

export interface BossMechanicSpec {
  id: BossMechanicId;
  name: string;
  triggerEveryTurns: number;
  summary: string;
  pulseBanter: string;
}

export function getBossMechanicForNode(
  node: number,
  battleNumber: number
): BossMechanicSpec | null {
  if (node >= 5 || battleNumber >= 3) {
    return {
      id: 'sovereign_pulse',
      name: 'Ash Pulse',
      triggerEveryTurns: 5,
      summary:
        'Setiap 5 giliran Black, Sovereign of Ash mengirim gelombang tekanan (banter & status peringatan).',
      pulseBanter: 'Abu berputar... satu kesalahan lagi dan rajamu runtuh.',
    };
  }

  if (node === 3 || battleNumber === 2) {
    return {
      id: 'iron_bastion',
      name: 'Iron Bastion',
      triggerEveryTurns: 6,
      summary:
        'Setiap 6 giliran Black, barisan besi mengencang dan memberi peringatan tempo.',
      pulseBanter: 'Benteng besi terkunci. Coba tembus kalau bisa.',
    };
  }

  return null;
}