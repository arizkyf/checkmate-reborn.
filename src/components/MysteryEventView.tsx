import { useMemo } from 'react';
import { createSeededRng } from '../core/rng';

export interface MysteryChoice {
  id:
    | 'take_coins'
    | 'take_big_risk'
    | 'take_relic'
    | 'cleanse_and_coins'
    | 'martyr_pact';
  label: string;
  description: string;
  coinDelta: number;
  grantsRelic?: boolean;
  cleansesScar?: boolean;
  grantsMartyrScar?: boolean;
}

interface MysteryEventData {
  id: string;
  title: string;
  flavor: string;
  choices: MysteryChoice[];
}

const MYSTERY_EVENTS: MysteryEventData[] = [
  {
    id: 'wandering_merchant',
    title: 'Pedagang Gelap',
    flavor:
      'Sesosok berjubah hitam menawarkan kantong koin dan relik terlarang di pinggir jalan.',
    choices: [
      {
        id: 'take_coins',
        label: 'Ambil Kantong Koin',
        description: 'Langsung dapat +45 Coins dengan aman.',
        coinDelta: 45,
      },
      {
        id: 'take_relic',
        label: 'Tukar dengan Relik',
        description:
          'Dapat +15 Coins & 1 Forbidden Relic untuk pertempuran nanti.',
        coinDelta: 15,
        grantsRelic: true,
      },
    ],
  },
  {
    id: 'forgotten_shrine',
    title: 'Kuil Terlupakan',
    flavor:
      'Patung bidak kuno masih memancarkan cahaya hangat di tengah reruntuhan.',
    choices: [
      {
        id: 'cleanse_and_coins',
        label: 'Berdoa di Kuil',
        description: 'Hapus 1 Scar dari pasukan (jika ada) & dapat +20 Coins.',
        coinDelta: 20,
        cleansesScar: true,
      },
      {
        id: 'take_big_risk',
        label: 'Ambil Persembahan',
        description: 'Dapat +60 Coins langsung.',
        coinDelta: 60,
      },
    ],
  },
  {
    id: 'altar_of_sacrifice',
    title: 'Altar Pengorbanan',
    flavor:
      'Bilah belati berkarat tertancap di atas batu altar yang dipenuhi abu perang.',
    choices: [
      {
        id: 'martyr_pact',
        label: 'Terima Kutukan Martyr',
        description:
          'Dapat +50 Coins, tetapi 1 bidak non-King acak menerima Martyr Scar (meledak bersama penyerang saat ditangkap).',
        coinDelta: 50,
        grantsMartyrScar: true,
      },
      {
        id: 'take_coins',
        label: 'Tinggalkan Altar',
        description: 'Pilih jalan aman dan dapat +25 Coins.',
        coinDelta: 25,
      },
    ],
  },
];

interface MysteryEventViewProps {
  seed: number;
  onSelectChoice: (choice: MysteryChoice) => void;
}

export function MysteryEventView({
  seed,
  onSelectChoice,
}: MysteryEventViewProps) {
  const event = useMemo(() => {
    const rng = createSeededRng(seed + 202);
    return rng.pick(MYSTERY_EVENTS);
  }, [seed]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 rounded-xl border border-purple-900/60 bg-zinc-950/90 p-6 text-zinc-100 shadow-2xl">
      <div className="border-b border-zinc-800 pb-4">
        <p className="text-xs uppercase tracking-widest text-purple-400">
          Node 2 / 5 — Unknown Event
        </p>
        <h2 className="mt-1 text-xl font-bold text-purple-200">
          {event.title}
        </h2>
        <p className="mt-2 text-sm text-zinc-400">{event.flavor}</p>
      </div>

      <div className="flex flex-col gap-3">
        {event.choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            onClick={() => onSelectChoice(choice)}
            className="flex flex-col items-start gap-1 rounded-lg border border-zinc-800 bg-zinc-900/60 p-4 text-left transition hover:border-purple-500 hover:bg-purple-950/30"
          >
            <span className="text-sm font-bold text-zinc-100">
              {choice.label}
            </span>
            <span className="text-xs text-zinc-400">{choice.description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}