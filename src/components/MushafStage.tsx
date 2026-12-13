import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  Minimize2,
  Volume2,
} from 'lucide-react';
import type {
  JuzSummary,
  JuzVerse,
  LoadedJuz,
  RecitationAnalysis,
  Surah,
  Verse,
  WordCheckStatus,
  WordEvaluation,
} from '../types/quran';
import type { SurahCatalogEntry } from '../data/quranData';
import { toArabicIndicDigits } from '../utils/audio';

interface MushafStageProps {
  catalog: SurahCatalogEntry[];
  juzList: JuzSummary[];
  selectedSurah: Surah;
  activeJuz: LoadedJuz | null;
  isLoadingSurah: boolean;
  surahError: string | null;
  startVerse: number;
  endVerse: number;
  hideVersesMode: boolean;
  showTranslation: boolean;
  analysis: RecitationAnalysis | null;
  playingVerseKey: string | null;
  onSelectSurahNumber: (surahNumber: number) => void;
  onSelectJuzNumber: (juzNumber: number) => void;
  onChangeVerseRange: (start: number, end: number) => void;
  onToggleHideVerses: () => void;
  onToggleTranslation: () => void;
  onPlayVerseSample: (verse: Verse, surahNumOverride?: number) => void;
}

const STATUS_META: Record<
  WordCheckStatus,
  { label: string; className: string; icon: 'check' | 'alert' | 'bell' }
> = {
  benar: {
    label: 'Benar',
    className: 'text-[#0D6E5B] bg-[#0D6E5B]/8 border-b border-[#0D6E5B]/40',
    icon: 'check',
  },
  salah_baca: {
    label: 'Salah Baca',
    className: 'text-red-700 bg-red-50 border-b-2 border-red-500',
    icon: 'alert',
  },
  salah_tajwid: {
    label: 'Koreksi Tajwid',
    className: 'text-red-700 bg-red-50 border-b-2 border-red-400',
    icon: 'alert',
  },
  tertukar: {
    label: 'Kata Tertukar',
    className: 'text-red-700 bg-red-50 border-b-2 border-red-500',
    icon: 'alert',
  },
  terlupa: {
    label: 'Terlupa / Terlewat',
    className: 'text-amber-800 bg-amber-50 border-b-2 border-dashed border-amber-500',
    icon: 'bell',
  },
};

export function MushafStage({
  catalog,
  juzList,
  selectedSurah,
  activeJuz,
  isLoadingSurah,
  surahError,
  startVerse,
  endVerse,
  hideVersesMode,
  showTranslation,
  analysis,
  playingVerseKey,
  onSelectSurahNumber,
  onSelectJuzNumber,
  onChangeVerseRange,
  onToggleHideVerses,
  onToggleTranslation,
  onPlayVerseSample,
}: MushafStageProps) {
  const [viewMode, setViewMode] = useState<'lembaran' | 'per_ayat'>('lembaran');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fontScale, setFontScale] = useState<'normal' | 'besar'>('normal');
  const [revealedVerses, setRevealedVerses] = useState<Record<number, boolean>>({});
  const [activeWordNote, setActiveWordNote] = useState<{
    verseNumber: number;
    word: WordEvaluation;
  } | null>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isFullscreen]);

  // For Lembaran Mushaf full reading, show all verses of the surah (or active Juz).
  // For Per Ayat or Setoran range, respect startVerse..endVerse (unless user wants full).
  const targetVerses = selectedSurah.verses.filter(
    (v) => v.number >= startVerse && v.number <= endVerse
  );

  const toggleRevealSingleVerse = (verseNumber: number) => {
    setRevealedVerses((prev) => ({ ...prev, [verseNumber]: !prev[verseNumber] }));
  };

  const getVerseEvaluation = (verseNum: number) =>
    analysis?.verseEvaluations.find((ve) => ve.verseNumber === verseNum);

  const arabicTextSizeClass =
    fontScale === 'besar'
      ? 'text-[32px] sm:text-[38px]'
      : 'text-[26px] sm:text-[31px]';

  const renderBismillah = (surahNum: number) => {
    if (surahNum === 1 || surahNum === 9) return null;
    return (
      <div
        dir="rtl"
        className="font-quran text-center text-2xl sm:text-3xl text-[#0D6E5B] py-3 mb-4 border-b border-[#0D6E5B]/15 select-none"
      >
        بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
      </div>
    );
  };

  const renderLembaranMushafContent = () => {
    if (activeJuz) {
      // Group Juz verses by surah transitions cleanly in continuous Mushaf sheet
      const groups: Array<{
        surahNumber: number;
        surahNameArabic: string;
        surahNameIndonesian: string;
        verses: JuzVerse[];
      }> = [];

      for (const v of activeJuz.verses) {
        const last = groups[groups.length - 1];
        if (!last || last.surahNumber !== v.surahNumber) {
          groups.push({
            surahNumber: v.surahNumber,
            surahNameArabic: v.surahNameArabic,
            surahNameIndonesian: v.surahNameIndonesian,
            verses: [v],
          });
        } else {
          last.verses.push(v);
        }
      }

      return (
        <div className="bg-[#FAF8F2] border-2 border-[#0D6E5B]/25 rounded-xl p-5 sm:p-8 shadow-inner">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-[#0D6E5B]/20">
            <span className="font-display text-sm font-bold text-[#0D6E5B]">
              Lembaran Mushaf · Juz {activeJuz.number}
            </span>
            <span className="text-xs text-slate-500">
              Ketuk nomor ayat ﴿١﴾ untuk mendengar bacaan ayat tersebut
            </span>
          </div>

          <div className="space-y-8">
            {groups.map((group) => (
              <div key={group.surahNumber} className="space-y-3">
                <div className="py-2.5 px-4 bg-[#0D6E5B]/8 border border-[#0D6E5B]/20 rounded-lg flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-display text-sm font-bold text-slate-900">
                      Surah {group.surahNameIndonesian} ({group.surahNumber})
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectSurahNumber(group.surahNumber)}
                      className="px-2.5 py-1 text-xs font-semibold text-[#0D6E5B] bg-white hover:bg-[#0D6E5B] hover:text-white border border-[#0D6E5B]/30 rounded-md transition-colors cursor-pointer"
                    >
                      Setor Surah Ini
                    </button>
                  </div>
                  <span dir="rtl" className="font-quran text-2xl text-[#0D6E5B]">
                    {group.surahNameArabic}
                  </span>
                </div>

                {group.verses[0]?.number === 1 && renderBismillah(group.surahNumber)}

                <div
                  dir="rtl"
                  className={`font-quran text-justify text-slate-900 leading-[2.6] ${arabicTextSizeClass}`}
                >
                  {group.verses.map((verse) => {
                    const verseKey = `${group.surahNumber}-${verse.number}`;
                    const isPlayingVerse = playingVerseKey === verseKey;
                    return (
                      <span key={verseKey} className="inline">
                        <span>{verse.arabic}</span>{' '}
                        <button
                          type="button"
                          onClick={() => onPlayVerseSample(verse, group.surahNumber)}
                          title={
                            isPlayingVerse
                              ? `Hentikan Ayat ${verse.number}`
                              : `Dengar Surah ${group.surahNameIndonesian} Ayat ${verse.number}`
                          }
                          className={`inline-block text-[22px] mx-1 px-0.5 rounded transition-colors cursor-pointer ${
                            isPlayingVerse
                              ? 'text-[#0284C7] font-bold underline'
                              : 'text-[#0D6E5B] hover:text-[#0284C7]'
                          }`}
                        >
                          ﴿{toArabicIndicDigits(verse.number)}﴾
                        </button>{' '}
                      </span>
                    );
                  })}
                </div>

                {showTranslation && (
                  <div className="mt-3 pt-3 border-t border-[#0D6E5B]/15 space-y-1.5 text-sm text-slate-700 leading-relaxed">
                    {group.verses.map((v) => (
                      <p key={`tr-${group.surahNumber}-${v.number}`}>
                        <span className="font-mono-tabular font-semibold text-[#0D6E5B] mr-2">
                          {v.number}.
                        </span>
                        <span>{v.translation}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    // Continuous Mushaf Sheet for the entire selected Surah (full verses!)
    const sheetVerses = selectedSurah.verses;
    return (
      <div className="bg-[#FAF8F2] border-2 border-[#0D6E5B]/25 rounded-xl p-5 sm:p-8 shadow-inner">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#0D6E5B]/20">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <BookOpen className="w-4 h-4 text-[#0D6E5B] shrink-0" />
            <span className="font-semibold text-slate-800">
              Tampilan Penuh Lembaran Mushaf ({selectedSurah.totalVerses} Ayat)
            </span>
          </div>
          <span className="text-xs text-slate-500">
            Ketuk ﴿angka﴾ untuk mendengar contoh bacaan ayat
          </span>
        </div>

        {renderBismillah(selectedSurah.number)}

        <div
          dir="rtl"
          className={`font-quran text-justify text-slate-900 leading-[2.65] transition-all duration-200 ${arabicTextSizeClass} ${
            hideVersesMode && !analysis ? 'blur-md select-none opacity-45' : ''
          }`}
        >
          {sheetVerses.map((verse) => {
            const verseEval = getVerseEvaluation(verse.number);
            const inSetoranRange =
              verse.number >= startVerse && verse.number <= endVerse;

            return (
              <span
                key={verse.number}
                className={`inline ${
                  !inSetoranRange && analysis ? 'opacity-45' : ''
                }`}
              >
                {verseEval && verseEval.words.length > 0 ? (
                  verseEval.words.map((word, idx) => {
                    const meta = STATUS_META[word.status] ?? STATUS_META.benar;
                    return (
                      <button
                        key={`${verse.number}-${idx}`}
                        type="button"
                        onClick={() =>
                          setActiveWordNote({ verseNumber: verse.number, word })
                        }
                        title={`${meta.label}: ${word.correctionNote}`}
                        className={`inline px-1 mx-0.5 rounded transition-colors cursor-pointer ${meta.className}`}
                      >
                        {word.expectedArabic}
                      </button>
                    );
                  })
                ) : (
                  <span>{verse.arabic}</span>
                )}{' '}
                <button
                  type="button"
                  onClick={() => onPlayVerseSample(verse, selectedSurah.number)}
                  title={
                    playingVerseKey === `${selectedSurah.number}-${verse.number}`
                      ? `Hentikan Ayat ${verse.number}`
                      : `Dengar Ayat ${verse.number}`
                  }
                  className={`inline-block text-[22px] mx-1 px-0.5 rounded transition-colors cursor-pointer ${
                    playingVerseKey === `${selectedSurah.number}-${verse.number}`
                      ? 'text-[#0284C7] font-bold underline'
                      : 'text-[#0D6E5B] hover:text-[#0284C7]'
                  }`}
                >
                  ﴿{toArabicIndicDigits(verse.number)}﴾
                </button>{' '}
              </span>
            );
          })}
        </div>

        {showTranslation && (
          <div className="mt-6 pt-5 border-t border-[#0D6E5B]/20 space-y-2.5">
            <h3 className="font-display text-xs font-bold text-slate-600">
              Terjemahan Surah {selectedSurah.nameIndonesian}
            </h3>
            <div className="space-y-2 text-sm text-slate-700 leading-relaxed">
              {sheetVerses.map((v) => (
                <p key={v.number}>
                  <span className="font-mono-tabular font-semibold text-[#0D6E5B] mr-2">
                    {v.number}.
                  </span>
                  <span>{v.translation}</span>
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const containerClasses = isFullscreen
    ? 'fixed inset-0 z-50 bg-[#F2F6F9] overflow-y-auto p-4 sm:p-8'
    : 'bg-white border border-slate-200 rounded-xl p-5 sm:p-7';

  return (
    <section
      aria-label="Mushaf Al-Qur'an Lengkap 30 Juz"
      className={containerClasses}
    >
      <div className={isFullscreen ? 'max-w-5xl mx-auto bg-white border border-slate-200 rounded-xl p-5 sm:p-8' : ''}>
        {/* Toolbar Seleksi Juz (1–30), Surah (1–114), Rentang Setoran & Mode Lembaran */}
        <div className="flex flex-col gap-4 pb-6 border-b border-slate-200">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3 flex-1 min-w-0">
              {/* Pilih Juz 1-30 */}
              <div className="flex flex-col gap-1.5 min-w-[165px]">
                <label
                  htmlFor="juz-select"
                  className="text-xs font-medium text-slate-600"
                >
                  Pilih Juz (1–30)
                </label>
                <select
                  id="juz-select"
                  value={activeJuz ? activeJuz.number : ''}
                  onChange={(e) => {
                    if (!e.target.value) {
                      onSelectSurahNumber(selectedSurah.number);
                      return;
                    }
                    const val = Number(e.target.value);
                    if (val >= 1 && val <= 30) {
                      setViewMode('lembaran');
                      onSelectJuzNumber(val);
                    }
                  }}
                  className="h-10 px-3 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:border-[#0D6E5B] focus:outline-none"
                >
                  <option value="">Buka per Surah...</option>
                  {juzList.map((j) => (
                    <option key={j.number} value={j.number}>
                      {j.label} ({j.startRef})
                    </option>
                  ))}
                </select>
              </div>

              {/* Pilih Surah 1-114 */}
              <div className="flex flex-col gap-1.5 min-w-[220px] flex-1 sm:flex-initial">
                <label
                  htmlFor="surah-select"
                  className="text-xs font-medium text-slate-600"
                >
                  Pilih Surah (1–114 Lengkap)
                </label>
                <select
                  id="surah-select"
                  value={selectedSurah.number}
                  onChange={(e) => {
                    onSelectSurahNumber(Number(e.target.value));
                    setRevealedVerses({});
                    setActiveWordNote(null);
                  }}
                  className="h-10 px-3 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:border-[#0D6E5B] focus:outline-none"
                >
                  {catalog.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.nameIndonesian} ({s.totalVerses} Ayat)
                    </option>
                  ))}
                </select>
              </div>

              {/* Rentang Setoran Rekaman */}
              {!activeJuz && (
                <div className="flex items-end gap-2">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="start-verse"
                      className="text-xs font-medium text-slate-600"
                    >
                      Setor Ayat
                    </label>
                    <input
                      id="start-verse"
                      type="number"
                      min={1}
                      max={selectedSurah.totalVerses}
                      value={startVerse}
                      onChange={(e) => {
                        const nextStart = Math.max(
                          1,
                          Math.min(
                            selectedSurah.totalVerses,
                            Number(e.target.value) || 1
                          )
                        );
                        onChangeVerseRange(
                          nextStart,
                          Math.max(nextStart, endVerse)
                        );
                      }}
                      className="w-18 h-10 px-2.5 text-sm font-mono-tabular text-slate-900 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="end-verse"
                      className="text-xs font-medium text-slate-600"
                    >
                      Sampai
                    </label>
                    <input
                      id="end-verse"
                      type="number"
                      min={startVerse}
                      max={selectedSurah.totalVerses}
                      value={endVerse}
                      onChange={(e) => {
                        const nextEnd = Math.max(
                          startVerse,
                          Math.min(
                            selectedSurah.totalVerses,
                            Number(e.target.value) || startVerse
                          )
                        );
                        onChangeVerseRange(startVerse, nextEnd);
                      }}
                      className="w-18 h-10 px-2.5 text-sm font-mono-tabular text-slate-900 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Kontrol Tampilan: Lembaran Mushaf / Per Ayat / Fullscreen / Hafalan / Terjemahan */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                role="tablist"
                aria-label="Mode tampilan mushaf"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'lembaran'}
                  onClick={() => setViewMode('lembaran')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'lembaran'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Lembaran Mushaf
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'per_ayat'}
                  onClick={() => setViewMode('per_ayat')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'per_ayat'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Ayat
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setFontScale((prev) => (prev === 'normal' ? 'besar' : 'normal'))
                }
                className="h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {fontScale === 'besar' ? 'Huruf Normal' : 'Huruf Besar'}
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen((prev) => !prev)}
                className="h-10 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Tutup Layar Penuh</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Layar Penuh</span>
                  </>
                )}
              </button>

              {!activeJuz && (
                <button
                  type="button"
                  onClick={onToggleHideVerses}
                  className={`h-10 px-3 text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    hideVersesMode
                      ? 'bg-[#0D6E5B] text-white border-[#0D6E5B]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {hideVersesMode ? (
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{hideVersesMode ? 'Hafalan Aktif' : 'Tutup Ayat'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleTranslation}
                className={`h-10 px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showTranslation
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Terjemahan
              </button>
            </div>
          </div>

          {/* Info Surah atau Juz */}
          <div className="flex flex-wrap items-baseline justify-between gap-3 pt-1">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {activeJuz
                  ? `Juz ${activeJuz.number}`
                  : `Surah ${selectedSurah.nameIndonesian}`}
              </h2>
              <p className="text-sm text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                {activeJuz ? (
                  <>
                    <span>{activeJuz.verses.length} Ayat dalam Juz {activeJuz.number}</span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onSelectSurahNumber(selectedSurah.number)}
                      className="text-[#0D6E5B] font-semibold hover:underline cursor-pointer"
                    >
                      Kembali ke Mode Surah untuk Setoran Suara
                    </button>
                  </>
                ) : (
                  <>
                    <span>Surah ke-{selectedSurah.number}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedSurah.meaningIndonesian}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedSurah.revelationType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Total {selectedSurah.totalVerses} Ayat (Setoran: {startVerse}–{endVerse})
                    </span>
                  </>
                )}
              </p>
            </div>
            {!activeJuz && (
              <div
                dir="rtl"
                className="font-quran text-3xl text-[#0D6E5B] select-none leading-none"
              >
                {selectedSurah.nameArabic}
              </div>
            )}
          </div>
        </div>

        {/* Loading & Error */}
        {isLoadingSurah && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0D6E5B]" />
            <p className="text-sm">Memuat lembaran mushaf Al-Qur&apos;an...</p>
          </div>
        )}

        {surahError && (
          <div className="my-5 p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{surahError}</span>
          </div>
        )}

        {/* Legenda Penanda Koreksi */}
        {analysis && !isLoadingSurah && (
          <div className="mt-5 p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-medium text-slate-600">
              Penanda Koreksi Per Kata (klik kata berwarna untuk melihat catatan Ustadz):
            </span>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5 text-[#0D6E5B]">
                <Check className="w-3.5 h-3.5" />
                <span>Benar</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-red-700">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Salah Baca / Tajwid</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <BellRing className="w-3.5 h-3.5" />
                <span>Terlupa / Terlewat</span>
              </span>
            </div>
          </div>
        )}

        {/* Detail Kata Dipilih */}
        {activeWordNote && (
          <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span>Ayat {activeWordNote.verseNumber}</span>
                <span aria-hidden="true">·</span>
                <span>{STATUS_META[activeWordNote.word.status].label}</span>
              </div>
              <p className="text-sm text-slate-900">
                <span className="font-semibold">Seharusnya:</span>{' '}
                <span dir="rtl" className="font-quran text-xl mx-1 text-[#0D6E5B]">
                  {activeWordNote.word.expectedArabic}
                </span>
                {activeWordNote.word.heardArabic && (
                  <>
                    <span aria-hidden="true" className="mx-2 text-slate-400">
                      |
                    </span>
                    <span className="font-semibold">Terdengar:</span>{' '}
                    <span dir="rtl" className="font-quran text-xl mx-1 text-red-700">
                      {activeWordNote.word.heardArabic}
                    </span>
                  </>
                )}
              </p>
              <p className="text-sm text-slate-700">
                {activeWordNote.word.correctionNote}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveWordNote(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 self-start sm:self-center shrink-0 cursor-pointer"
            >
              Tutup Catatan
            </button>
          </div>
        )}

        {/* Konten Mushaf */}
        {!isLoadingSurah && (
          <div className="mt-5">
            {viewMode === 'lembaran' ? (
              renderLembaranMushafContent()
            ) : activeJuz ? (
              <div className="divide-y divide-slate-100">
                {activeJuz.verses.map((verse) => {
                  const verseKey = `${verse.surahNumber}-${verse.number}`;
                  const isPlayingThis = playingVerseKey === verseKey;
                  return (
                    <article key={verseKey} className="py-6 first:pt-2 last:pb-2">
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-slate-800">
                            {verse.surahNameIndonesian}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular font-semibold text-slate-700">
                            Ayat {verse.number}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onPlayVerseSample(verse, verse.surahNumber)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#0D6E5B] hover:bg-[#0D6E5B]/10 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isPlayingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {isPlayingThis ? 'Hentikan Suara' : 'Dengar Contoh'}
                          </span>
                        </button>
                      </div>
                      <div
                        dir="rtl"
                        className={`font-quran text-right text-slate-900 ${arabicTextSizeClass}`}
                      >
                        {verse.arabic}{' '}
                        <span className="inline-block text-[#0D6E5B] text-[24px] mx-1.5 select-none">
                          ﴿{toArabicIndicDigits(verse.number)}﴾
                        </span>
                      </div>
                      {showTranslation && (
                        <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-3xl">
                          {verse.translation}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {targetVerses.map((verse) => {
                  const verseEval = getVerseEvaluation(verse.number);
                  const isMasked =
                    hideVersesMode && !revealedVerses[verse.number] && !verseEval;
                  const isPlayingThis =
                    playingVerseKey === `${selectedSurah.number}-${verse.number}`;

                  return (
                    <article
                      key={verse.number}
                      className="py-6 first:pt-2 last:pb-2 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-2.5 text-xs text-slate-500">
                          <span className="font-mono-tabular font-semibold text-slate-700">
                            Ayat {verse.number}
                          </span>
                          {verseEval && (
                            <>
                              <span aria-hidden="true">·</span>
                              {verseEval.status === 'benar' && (
                                <span className="inline-flex items-center gap-1 font-medium text-[#0D6E5B]">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Tepat</span>
                                </span>
                              )}
                              {verseEval.status === 'perlu_perbaikan' && (
                                <span className="inline-flex items-center gap-1 font-medium text-red-700">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  <span>Perlu Perbaikan</span>
                                </span>
                              )}
                              {(verseEval.status === 'terlupa' ||
                                verseEval.status === 'belum_dibaca') && (
                                <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                                  <BellRing className="w-3.5 h-3.5" />
                                  <span>
                                    {verseEval.status === 'terlupa'
                                      ? 'Ada Bagian Terlupa'
                                      : 'Belum Terbaca'}
                                  </span>
                                </span>
                              )}
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {hideVersesMode && !verseEval && (
                            <button
                              type="button"
                              onClick={() => toggleRevealSingleVerse(verse.number)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {revealedVerses[verse.number]
                                ? 'Sembunyikan'
                                : 'Intip Ayat'}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onPlayVerseSample(verse, selectedSurah.number)}
                            className="px-2.5 py-1.5 text-xs font-medium text-[#0D6E5B] hover:bg-[#0D6E5B]/10 rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {isPlayingThis ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isPlayingThis ? 'Hentikan Suara' : 'Dengar Contoh'}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div
                        dir="rtl"
                        className={`font-quran text-right text-slate-900 transition-all duration-200 ${arabicTextSizeClass} ${
                          isMasked ? 'blur-md select-none opacity-45' : ''
                        }`}
                      >
                        {verseEval && verseEval.words.length > 0 ? (
                          <span className="inline leading-[2.6]">
                            {verseEval.words.map((word, idx) => {
                              const meta =
                                STATUS_META[word.status] ?? STATUS_META.benar;
                              return (
                                <button
                                  key={`${verse.number}-${idx}`}
                                  type="button"
                                  onClick={() =>
                                    setActiveWordNote({
                                      verseNumber: verse.number,
                                      word,
                                    })
                                  }
                                  title={`${meta.label}: ${word.correctionNote}`}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-1 rounded transition-colors cursor-pointer ${meta.className}`}
                                >
                                  <span>{word.expectedArabic}</span>
                                </button>
                              );
                            })}
                            <span className="inline-block text-[#0D6E5B] text-[24px] mx-2 select-none">
                              ﴿{toArabicIndicDigits(verse.number)}﴾
                            </span>
                          </span>
                        ) : (
                          <span>
                            {verse.arabic}{' '}
                            <span className="inline-block text-[#0D6E5B] text-[24px] mx-1.5 select-none">
                              ﴿{toArabicIndicDigits(verse.number)}﴾
                            </span>
                          </span>
                        )}
                      </div>

                      {showTranslation && (
                        <p
                          className={`mt-3 text-sm text-slate-600 leading-relaxed max-w-3xl ${
                            isMasked ? 'blur-sm select-none opacity-40' : ''
                          }`}
                        >
                          {verse.translation}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
