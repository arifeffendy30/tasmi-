import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Loader2,
  Star,
  Volume2,
} from 'lucide-react';
import type { RecitationAnalysis } from '../types/quran';

interface CorrectionReportProps {
  analysis: RecitationAnalysis | null;
  surahName: string;
  playingKey: string | null;
  onPlayCorrectionAudio: (key: string, textToSpeak: string) => void;
}

export function CorrectionReport({
  analysis,
  surahName,
  playingKey,
  onPlayCorrectionAudio,
}: CorrectionReportProps) {
  if (!analysis) {
    return (
      <section
        id="koreksi"
        aria-label="Hasil Koreksi dan Pengingat"
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Hasil Koreksi &amp; Pengingat Hafalan
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Rekam bacaan Anda pada panel sebelah kanan lalu klik{' '}
              <span className="font-medium text-slate-900">
                Periksa &amp; Raih Bintang
              </span>{' '}
              untuk melihat evaluasi kata demi kata, kesalahan tajwid, serta pengingat
              otomatis jika ada ayat atau kata yang terlupa.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const allWords = analysis.verseEvaluations.flatMap((v) =>
    v.words.map((w) => ({ ...w, verseNumber: v.verseNumber }))
  );

  const mistakeWords = allWords.filter(
    (w) =>
      w.status === 'salah_baca' ||
      w.status === 'salah_tajwid' ||
      w.status === 'tertukar'
  );
  const forgottenWords = allWords.filter((w) => w.status === 'terlupa');

  const earnedStars =
    analysis.overallAccuracy >= 90
      ? 3
      : analysis.overallAccuracy >= 75
      ? 2
      : 1;

  const starLabel =
    earnedStars === 3
      ? '3 Bintang · Masya Allah, Hebat!'
      : earnedStars === 2
      ? '2 Bintang · Bagus, Sedikit Lagi!'
      : '1 Bintang · Ayo Berlatih Lagi!';

  return (
    <section
      id="koreksi"
      aria-label="Hasil Koreksi dan Pengingat"
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col gap-7"
    >
      {/* Header & Ringkasan Metrik */}
      <div className="flex flex-col gap-5 pb-6 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Laporan Evaluasi · Surah {surahName}
            </p>
            <h2 className="font-display text-2xl font-bold text-slate-900 mt-1">
              Hasil Koreksi Bacaan &amp; Pengingat
            </h2>
            <p className="text-sm text-slate-700 mt-2 leading-relaxed max-w-3xl">
              {analysis.summary}
            </p>
          </div>

          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl shrink-0 flex flex-col items-start sm:items-end gap-1.5">
            <div className="flex items-center gap-1" aria-label={starLabel}>
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`w-6 h-6 ${
                    n <= earnedStars
                      ? 'fill-amber-500 text-amber-500'
                      : 'text-amber-200'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs font-bold text-amber-900 whitespace-nowrap">
              {starLabel}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-xs font-medium text-slate-500">Ketepatan Bacaan</p>
            <p className="font-mono-tabular text-2xl font-semibold text-[#0D6E5B] mt-1">
              {analysis.overallAccuracy}%
            </p>
          </div>
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-xs font-medium text-slate-500">
              Ayo Perbaiki (Salah / Tajwid)
            </p>
            <p className="font-mono-tabular text-2xl font-semibold text-red-700 mt-1">
              {mistakeWords.length} kata
            </p>
          </div>
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <p className="text-xs font-medium text-slate-500">
              Bagian Terlupa / Terlewat
            </p>
            <p className="font-mono-tabular text-2xl font-semibold text-amber-800 mt-1">
              {Math.max(forgottenWords.length, analysis.forgottenReminders.length)} bagian
            </p>
          </div>
        </div>
      </div>

      {/* Pengingat Ayat & Kata yang Terlupa */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <BellRing className="w-5 h-5 text-amber-700 shrink-0" />
          <h3 className="font-display text-lg font-semibold text-slate-900">
            Pengingat Bagian yang Terlupa
          </h3>
        </div>

        {analysis.forgottenReminders.length === 0 ? (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-[#0D6E5B] flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Alhamdulillah, tidak ada kata atau ayat yang terlupa pada bacaan ini.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analysis.forgottenReminders.map((rem, idx) => {
              const ttsKey = `rem-${idx}`;
              const isPlaying = playingKey === ttsKey;
              return (
                <div
                  key={ttsKey}
                  className="p-4 bg-amber-50/60 border border-amber-200 rounded-lg flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-amber-900 font-medium">
                      <span>Ayat {rem.verseNumber} · Bagian Terlupa</span>
                      <button
                        type="button"
                        onClick={() =>
                          onPlayCorrectionAudio(
                            ttsKey,
                            `Pengingat ayat ${rem.verseNumber}: ${rem.missedPhraseArabic}`
                          )
                        }
                        disabled={isPlaying}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900 hover:underline cursor-pointer disabled:opacity-60"
                      >
                        {isPlaying ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                        <span>{isPlaying ? 'Memutar...' : 'Dengar Pengingat'}</span>
                      </button>
                    </div>
                    <p
                      dir="rtl"
                      className="font-quran text-2xl text-slate-900 text-right leading-loose"
                    >
                      {rem.missedPhraseArabic}
                    </p>
                    <p className="text-xs text-slate-700">
                      <span className="font-semibold">Petunjuk sambungan:</span>{' '}
                      {rem.clueText}
                    </p>
                    <p className="text-xs text-slate-600">{rem.explanation}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daftar Koreksi Bacaan Salah & Tajwid */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
          <h3 className="font-display text-lg font-semibold text-slate-900">
            Koreksi Bacaan Salah, Harakat &amp; Tajwid
          </h3>
        </div>

        {mistakeWords.length === 0 ? (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-[#0D6E5B] flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Tidak ditemukan kesalahan pelafalan atau harakat yang mencolok pada ayat
              yang terbaca.
            </span>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
            {mistakeWords.map((item, idx) => {
              const ttsKey = `err-${idx}`;
              const isPlaying = playingKey === ttsKey;
              return (
                <div
                  key={ttsKey}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-semibold text-slate-700">
                        Ayat {item.verseNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-red-700 font-medium">
                        {item.status === 'salah_tajwid'
                          ? 'Koreksi Tajwid'
                          : item.status === 'tertukar'
                          ? 'Kata Tertukar'
                          : 'Salah Baca / Harakat'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span>
                        Seharusnya:{' '}
                        <strong
                          dir="rtl"
                          className="font-quran text-2xl text-[#0D6E5B] font-normal mx-1"
                        >
                          {item.expectedArabic}
                        </strong>
                      </span>
                      {item.heardArabic && (
                        <span className="text-slate-600">
                          Terdengar:{' '}
                          <span
                            dir="rtl"
                            className="font-quran text-xl text-red-700 mx-1"
                          >
                            {item.heardArabic}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700">{item.correctionNote}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onPlayCorrectionAudio(ttsKey, item.expectedArabic)
                    }
                    disabled={isPlaying}
                    className="px-3.5 py-2 text-xs font-medium text-[#0D6E5B] bg-[#0D6E5B]/10 hover:bg-[#0D6E5B]/15 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-center shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {isPlaying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{isPlaying ? 'Memutar...' : 'Dengar Contoh Benar'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Catatan Khusus Metode Wafa (Nada Hijaz & Makhraj/Ghorib) */}
      {analysis.wafaFeedback && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
            <h4 className="font-display text-sm font-semibold text-slate-900">
              Evaluasi Irama Hijaz Wafa (Datar · Naik · Turun)
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.wafaFeedback.hijazRhythmNote}
            </p>
          </div>
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
            <h4 className="font-display text-sm font-semibold text-slate-900">
              Ketepatan Makhraj, Tajwid &amp; Ghorib
            </h4>
            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.wafaFeedback.makhrajAndGhoribNote}
            </p>
          </div>
        </div>
      )}

      {/* Transkrip & Saran Tajwid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-200">
        <div>
          <h4 className="font-display text-sm font-semibold text-slate-900 mb-2">
            Bacaan yang Terdengar dari Rekaman
          </h4>
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg min-h-[96px]">
            <p
              dir="rtl"
              className="font-quran text-xl text-slate-800 text-right leading-loose"
            >
              {analysis.detectedTranscriptArabic || 'Tidak ada bacaan yang terdeteksi.'}
            </p>
          </div>
        </div>

        <div>
          <h4 className="font-display text-sm font-semibold text-slate-900 mb-2">
            Saran Utama Tajwid &amp; Kelancaran
          </h4>
          {analysis.tajwidTips.length === 0 ? (
            <p className="text-sm text-slate-500">
              Pertahankan tempo tartil dan konsistensi harakat Anda.
            </p>
          ) : (
            <ul className="space-y-2 text-sm text-slate-700">
              {analysis.tajwidTips.map((tip, i) => (
                <li
                  key={i}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg leading-relaxed"
                >
                  {tip}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
