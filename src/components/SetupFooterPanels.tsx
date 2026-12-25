import { useState } from 'react';

interface SetupFooterPanelsProps {
  feedbackFormUrl?: string;
}

const DEFAULT_FEEDBACK_FORM_URL = 'https://forms.gle/f54uLVRy9fhbPwGa9';

const CHANGELOG_ENTRIES = [
  {
    tag: 'Boss',
    title: 'Iron Bastion (Segel Besi)',
    detail:
      'Telegraph garis putus-putus, segel rantai 3 giliran White, serta log hazardEvent di move history.',
  },
  {
    tag: 'Core',
    title: 'Swap Fate & Time Freeze Legal',
    detail:
      'Transisi applySwapFate dan applyTimeFreeze menjaga legalitas skak dan status papan.',
  },
  {
    tag: 'Polish',
    title: 'Save Data Export & Reset',
    detail: 'Backup snapshot JSON dan reset save dua langkah di setup.',
  },
  {
    tag: 'Audio & UI',
    title: 'Web Audio SFX & Achievement Toast',
    detail:
      'Synthesizer aksi + antrean notifikasi achievement baru, plus .gitignore lebih bersih.',
  },
];

export function SetupFooterPanels({
  feedbackFormUrl = DEFAULT_FEEDBACK_FORM_URL,
}: SetupFooterPanelsProps) {
  const [activeTab, setActiveTab] = useState<'changelog' | 'feedback' | null>(
    null
  );

  const safeHref = feedbackFormUrl.trim() || DEFAULT_FEEDBACK_FORM_URL;

  return (
    <section className="mt-3 rounded-xl border border-stone-800 bg-stone-950/75 px-3.5 py-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-stone-400">
          Build <strong className="text-stone-200">v0.4.0</strong> · Full Board
          16v16
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setActiveTab((prev) =>
                prev === 'changelog' ? null : 'changelog'
              )
            }
            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
              activeTab === 'changelog'
                ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                : 'border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
            }`}
          >
            Changelog
          </button>
          <button
            type="button"
            onClick={() =>
              setActiveTab((prev) => (prev === 'feedback' ? null : 'feedback'))
            }
            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition ${
              activeTab === 'feedback'
                ? 'border-sky-500/70 bg-sky-500/20 text-sky-200'
                : 'border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800'
            }`}
          >
            Kirim Feedback
          </button>
        </div>
      </div>

      {activeTab === 'changelog' && (
        <ul className="mt-2.5 grid gap-1.5 border-t border-stone-800/80 pt-2.5 sm:grid-cols-2">
          {CHANGELOG_ENTRIES.map((item) => (
            <li
              key={item.title}
              className="rounded-lg border border-stone-800/90 bg-stone-900/70 px-2.5 py-1.5"
            >
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {item.tag}
                </span>
                <span className="font-semibold text-stone-100">
                  {item.title}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-stone-400">{item.detail}</p>
            </li>
          ))}
        </ul>
      )}

      {activeTab === 'feedback' && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-800/80 pt-2.5">
          <p className="text-[11px] text-stone-400">
            Punya bug, ide mutasi, atau rasa pacing yang kurang pas? Isi lewat
            Google Form.
          </p>
          <a
            href={safeHref}
            target="_blank"
            rel="noreferrer"
            className="rounded-md bg-sky-500 px-3 py-1.5 text-[11px] font-bold text-stone-950 transition hover:bg-sky-400"
          >
            Buka Google Form ↗
          </a>
        </div>
      )}
    </section>
  );
}