export interface BloodAltarChoice {
  id: 'sacrifice_for_relic' | 'pay_for_mutation' | 'decline';
  title: string;
  description: string;
  coinDelta: number;
  grantsRelic?: boolean;
  grantsMartyrScar?: boolean;
  grantsMutation?: boolean;
}

interface BloodAltarViewProps {
  coins: number;
  onSelectChoice: (choice: BloodAltarChoice) => void;
}

const ALTAR_CHOICES: BloodAltarChoice[] = [
  {
    id: 'sacrifice_for_relic',
    title: 'Persembahan Darah',
    description:
      'Terima +1 Forbidden Relic (Time Freeze), tetapi 1 bidak acak akan terkena Martyr Scar.',
    coinDelta: 0,
    grantsRelic: true,
    grantsMartyrScar: true,
  },
  {
    id: 'pay_for_mutation',
    title: 'Pakta Mutasi',
    description:
      'Bayar 15 koin untuk memberikan Mutation acak kepada salah satu bidakmu.',
    coinDelta: -15,
    grantsMutation: true,
  },
  {
    id: 'decline',
    title: 'Tolak Ritual',
    description:
      'Tinggalkan Blood Altar tanpa pengorbanan dan lanjutkan perjalanan.',
    coinDelta: 0,
  },
];

export function BloodAltarView({
  coins,
  onSelectChoice,
}: BloodAltarViewProps) {
  return (
    <section className="mx-auto w-full max-w-2xl rounded-2xl border border-rose-900/70 bg-stone-900/95 p-6 text-stone-100 shadow-2xl">
      <div className="mb-4 flex items-center justify-between border-b border-stone-800 pb-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-rose-300">
            🩸 Blood Altar
          </h2>
          <p className="mt-0.5 text-xs text-stone-400">
            Kekuatan selalu menuntut harga. Pilih pengorbananmu.
          </p>
        </div>
        <span className="rounded bg-stone-800 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
          {coins}c
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ALTAR_CHOICES.map((choice) => {
          const cantAfford =
            choice.coinDelta < 0 && coins < Math.abs(choice.coinDelta);

          return (
            <button
              key={choice.id}
              type="button"
              disabled={cantAfford}
              onClick={() => onSelectChoice(choice)}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                cantAfford
                  ? 'cursor-not-allowed border-stone-800 bg-stone-950/40 opacity-50'
                  : choice.id === 'decline'
                    ? 'border-stone-700 bg-stone-950/70 hover:bg-stone-800/80'
                    : 'border-rose-800/70 bg-rose-950/25 hover:border-rose-500 hover:bg-rose-950/45'
              }`}
            >
              <div>
                <div className="text-sm font-bold text-stone-100">
                  {choice.title}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-400">
                  {choice.description}
                </p>
              </div>

              <div className="mt-4 text-[11px] font-mono font-bold text-rose-300">
                {cantAfford
                  ? `Butuh ${Math.abs(choice.coinDelta)}c`
                  : choice.id === 'decline'
                    ? 'Lanjut →'
                    : 'Pilih'}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}