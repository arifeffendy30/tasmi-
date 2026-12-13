import { useMemo, useState } from 'react';
import { Loader2, RotateCcw, Volume2 } from 'lucide-react';
import { DZIKIR_DOA_LIST } from '../data/dzikirDoaData';
import type { DzikirCategory } from '../types/quran';

interface DzikirDoaSectionProps {
  playingKey: string | null;
  onPlayDzikirAudio: (key: string, textToSpeak: string) => void;
}

export function DzikirDoaSection({
  playingKey,
  onPlayDzikirAudio,
}: DzikirDoaSectionProps) {
  const [category, setCategory] = useState<DzikirCategory>('setelah_sholat');
  const [tasbihCounts, setTasbihCounts] = useState<Record<string, number>>({});

  const items = useMemo(
    () => DZIKIR_DOA_LIST.filter((d) => d.category === category),
    [category]
  );

  const incrementCount = (id: string, target: number) => {
    setTasbihCounts((prev) => {
      const current = prev[id] ?? 0;
      return { ...prev, [id]: current >= target ? 0 : current + 1 };
    });
  };

  const resetCount = (id: string) => {
    setTasbihCounts((prev) => ({ ...prev, [id]: 0 }));
  };

  return (
    <section
      id="dzikir"
      aria-label="Dzikir Setelah Sholat dan Doa Harian Shahih"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col gap-6"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-[#0D6E5B]">
            Tuntunan Shahih · Lengkap dengan Suara Contoh
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
            Dzikir Setelah Sholat &amp; Doa-Doa Harian
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Tekan tombol <span className="font-semibold text-slate-900">Putar Suara</span>{' '}
            untuk mendengarkan contoh pelafalan yang benar lalu ikuti bacaannya.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Kategori dzikir dan doa"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto shrink-0"
        >
          {[
            { id: 'setelah_sholat', label: 'Setelah Sholat' },
            { id: 'doa_harian', label: 'Doa Harian Anak' },
            { id: 'dzikir_pagi_petang', label: 'Pagi & Petang' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={category === tab.id}
              onClick={() => setCategory(tab.id as DzikirCategory)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => {
          const ttsKey = `dzikir-${item.id}`;
          const isPlaying = playingKey === ttsKey;
          const currentCount = tasbihCounts[item.id] ?? 0;
          const hasRepeat = typeof item.repeatCount === 'number' && item.repeatCount > 1;
          const isDone = hasRepeat && currentCount >= (item.repeatCount ?? 1);

          return (
            <article
              key={item.id}
              className="p-5 bg-slate-50/70 border border-slate-200 rounded-xl flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{item.source}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPlayDzikirAudio(ttsKey, item.arabic)}
                    className="px-3 py-1.5 text-xs font-bold text-white bg-[#0D6E5B] hover:bg-[#095445] border-b-2 border-[#064236] rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isPlaying ? 'Hentikan Suara' : 'Putar Suara'}</span>
                  </button>
                </div>

                <p
                  dir="rtl"
                  className="font-quran text-2xl sm:text-[26px] text-slate-900 text-right leading-[2.3] bg-white border border-slate-200/80 rounded-lg p-3.5"
                >
                  {item.arabic}
                </p>

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#0D6E5B]">
                    {item.latin}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    &ldquo;{item.translation}&rdquo;
                  </p>
                  {item.kidNote && (
                    <p className="text-xs text-slate-500 pt-1">{item.kidNote}</p>
                  )}
                </div>
              </div>

              {hasRepeat && (
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      incrementCount(item.id, item.repeatCount ?? 1)
                    }
                    className={`flex-1 h-9 px-3 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                      isDone
                        ? 'bg-[#0D6E5B] text-white'
                        : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-mono-tabular">
                      {isDone
                        ? `Selesai (${item.repeatCount}/${item.repeatCount})`
                        : `Ketuk Hitung: ${currentCount} / ${item.repeatCount}`}
                    </span>
                  </button>

                  {currentCount > 0 && (
                    <button
                      type="button"
                      onClick={() => resetCount(item.id)}
                      aria-label="Ulangi hitungan"
                      className="h-9 px-2.5 text-slate-500 hover:text-slate-900 bg-white border border-slate-200 rounded-lg cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
