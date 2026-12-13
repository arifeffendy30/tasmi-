import { Star, Trash2 } from 'lucide-react';
import type { PracticeHistoryItem } from '../types/quran';
import { computeStarsForSession } from './ExplorerMissionHeader';

interface HistorySectionProps {
  history: PracticeHistoryItem[];
  onLoadHistoryItem: (item: PracticeHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearHistory: () => void;
}

export function HistorySection({
  history,
  onLoadHistoryItem,
  onDeleteItem,
  onClearHistory,
}: HistorySectionProps) {
  const formatDate = (timestamp: number) => {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
  };

  return (
    <section
      id="riwayat"
      aria-label="Riwayat Simakan dan Setoran"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Riwayat Simakan &amp; Muraja&apos;ah
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Catatan sesi latihan terbaru yang tersimpan di perangkat (dan akun cloud bila masuk).
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-200 hover:border-red-200 rounded-lg transition-colors cursor-pointer"
          >
            Bersihkan Riwayat
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
          <p className="text-sm text-slate-500">
            Belum ada riwayat setoran. Mulai rekam atau simak langsung untuk mencatat
            kemajuan hafalan Anda.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3 pr-4">Waktu</th>
                <th className="py-3 pr-4">Surah &amp; Ayat</th>
                <th className="py-3 pr-4">Mode</th>
                <th className="py-3 pr-4">Ketepatan</th>
                <th className="py-3 pr-4">Bintang</th>
                <th className="py-3 pr-4">Catatan</th>
                <th className="py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {history.map((item) => {
                const stars = computeStarsForSession(item);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4 text-xs font-mono-tabular text-slate-500 whitespace-nowrap">
                      {formatDate(item.timestamp)}
                    </td>
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <span className="font-semibold text-slate-900">
                        {item.surahName}
                      </span>
                      <span className="text-slate-400 mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-mono-tabular text-slate-600">
                        Ayat {item.verseRange}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-slate-600 whitespace-nowrap">
                      {item.mode === 'live' ? 'Simak Langsung' : 'Rekam & Koreksi'}
                    </td>
                    <td className="py-3.5 pr-4 font-mono-tabular font-semibold text-[#0D6E5B] whitespace-nowrap">
                      {item.mode === 'live' ? 'Sesi Live' : `${item.accuracy}%`}
                    </td>
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5" title={`${stars} Bintang`}>
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-3.5 h-3.5 ${
                              n <= stars
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-slate-200'
                            }`}
                          />
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-slate-600 max-w-xs truncate">
                      {item.mode === 'rekam'
                        ? `${item.mistakesCount} koreksi · ${item.forgottenCount} terlupa`
                        : item.summary}
                    </td>
                  <td className="py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {item.analysis && (
                        <button
                          type="button"
                          onClick={() => onLoadHistoryItem(item)}
                          className="text-xs font-medium text-[#0D6E5B] hover:underline cursor-pointer"
                        >
                          Buka Laporan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label="Hapus riwayat ini"
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
