export interface ShopItem {
  id: 'cleanse_scar' | 'mutation_scroll' | 'forbidden_relic';
  name: string;
  description: string;
  price: number;
}

interface ShopViewProps {
  coins: number;
  purchasedIds: string[];
  onBuy: (item: ShopItem) => void;
  onLeave: () => void;
}

export const DEFAULT_SHOP_ITEMS: ShopItem[] = [
  {
    id: 'cleanse_scar',
    name: 'Cleanse Scar',
    description: 'Hapus 1 Scar dari bidak yang terkena luka.',
    price: 35,
  },
  {
    id: 'mutation_scroll',
    name: 'Mutation Scroll',
    description: 'Berikan 1 Mutation acak ke bidak pilihan.',
    price: 50,
  },
  {
    id: 'forbidden_relic',
    name: 'Forbidden Relic',
    description: 'Item curang sekali pakai untuk pertempuran berikutnya.',
    price: 65,
  },
];

export function ShopView({
  coins,
  purchasedIds,
  onBuy,
  onLeave,
}: ShopViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 rounded-xl border border-zinc-800 bg-zinc-950/90 p-6 text-zinc-100 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-zinc-500">
            Node 3 / 5 — Merchant
          </p>
          <h2 className="text-xl font-bold text-amber-400">In-Run Shop</h2>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-zinc-500">Coins</p>
          <p className="font-mono text-lg font-bold text-amber-300">{coins}</p>
        </div>
      </div>

      {/* Item List */}
      <div className="flex flex-col gap-3">
        {DEFAULT_SHOP_ITEMS.map((item) => {
          const isPurchased = purchasedIds.includes(item.id);
          const canAfford = coins >= item.price;

          return (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/50 px-4 py-3"
            >
              <div>
                <p className="text-sm font-semibold text-zinc-100">
                  {item.name}
                </p>
                <p className="text-xs text-zinc-400">{item.description}</p>
              </div>

              <button
                type="button"
                disabled={isPurchased || !canAfford}
                onClick={() => onBuy(item)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                  isPurchased
                    ? 'cursor-not-allowed bg-emerald-900/50 text-emerald-300'
                    : canAfford
                      ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                      : 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                }`}
              >
                {isPurchased ? 'Dibeli' : `${item.price} Coins`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Footer Action */}
      <div className="flex justify-end border-t border-zinc-800 pt-4">
        <button
          type="button"
          onClick={onLeave}
          className="rounded-md border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-100 transition hover:border-amber-500 hover:text-amber-300"
        >
          Lanjut ke Node 4 →
        </button>
      </div>
    </div>
  );
}