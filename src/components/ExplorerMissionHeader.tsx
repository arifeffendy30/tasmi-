import { useMemo, useState } from 'react';
import { Check, Compass, Shield, Star, User } from 'lucide-react';
import type {
  ChildGender,
  ChildProfile,
  PracticeHistoryItem,
  SurahProgressRecord,
} from '../types/quran';

interface MissionSurah {
  number: number;
  nameIndonesian: string;
  nameArabic: string;
  totalVerses: number;
}

const MISSION_SURAHS: MissionSurah[] = [
  { number: 1, nameIndonesian: 'Al-Fatihah', nameArabic: 'الفاتحة', totalVerses: 7 },
  { number: 112, nameIndonesian: 'Al-Ikhlas', nameArabic: 'الإخلاص', totalVerses: 4 },
  { number: 113, nameIndonesian: 'Al-Falaq', nameArabic: 'الفلق', totalVerses: 5 },
  { number: 114, nameIndonesian: 'An-Nas', nameArabic: 'الناس', totalVerses: 6 },
  { number: 108, nameIndonesian: 'Al-Kautsar', nameArabic: 'الكوثر', totalVerses: 3 },
  { number: 103, nameIndonesian: 'Al-Asr', nameArabic: 'العصر', totalVerses: 3 },
  { number: 105, nameIndonesian: 'Al-Fil', nameArabic: 'الفيل', totalVerses: 5 },
  { number: 106, nameIndonesian: 'Quraisy', nameArabic: 'قريش', totalVerses: 4 },
  { number: 107, nameIndonesian: "Al-Ma'un", nameArabic: 'الماعون', totalVerses: 7 },
  { number: 109, nameIndonesian: 'Al-Kafirun', nameArabic: 'الكافرون', totalVerses: 6 },
  { number: 110, nameIndonesian: 'An-Nasr', nameArabic: 'النصر', totalVerses: 3 },
  { number: 93, nameIndonesian: 'Ad-Duha', nameArabic: 'الضحى', totalVerses: 11 },
  { number: 94, nameIndonesian: 'Asy-Syarh', nameArabic: 'الشرح', totalVerses: 8 },
  { number: 95, nameIndonesian: 'At-Tin', nameArabic: 'التين', totalVerses: 8 },
  { number: 97, nameIndonesian: 'Al-Qadr', nameArabic: 'القدر', totalVerses: 5 },
  { number: 99, nameIndonesian: 'Az-Zalzalah', nameArabic: 'الزلزلة', totalVerses: 8 },
  { number: 87, nameIndonesian: "Al-A'la", nameArabic: 'الأعلى', totalVerses: 19 },
];

export function computeStarsForSession(item: PracticeHistoryItem): number {
  if (item.mode === 'live') return 1;
  if (item.accuracy >= 90) return 3;
  if (item.accuracy >= 75) return 2;
  return 1;
}

interface ExplorerMissionHeaderProps {
  profile: ChildProfile;
  onUpdateProfile: (next: ChildProfile) => void;
  history: PracticeHistoryItem[];
  surahProgress: Record<string, SurahProgressRecord>;
  selectedSurahNumber: number;
  onSelectMissionSurah: (surahNumber: number) => void;
  onStartRecordingNow: () => void;
}

export function ExplorerMissionHeader({
  profile,
  onUpdateProfile,
  history,
  surahProgress,
  selectedSurahNumber,
  onSelectMissionSurah,
  onStartRecordingNow,
}: ExplorerMissionHeaderProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [shieldImgFailed, setShieldImgFailed] = useState(false);

  const isGirl = profile.gender === 'perempuan';

  const stats = useMemo(() => {
    const bestBySurah = new Map<number, number>();
    let totalStarsFromSurahs = 0;

    for (const rec of Object.values(surahProgress)) {
      bestBySurah.set(rec.surahNumber, rec.bestAccuracy);
      totalStarsFromSurahs += rec.bestStars;
    }

    let totalStarsFromHistory = 0;
    for (const item of history) {
      totalStarsFromHistory += computeStarsForSession(item);
      const prev = bestBySurah.get(item.surahNumber) ?? 0;
      const score = item.mode === 'live' ? 85 : item.accuracy;
      if (score > prev) {
        bestBySurah.set(item.surahNumber, score);
      }
    }

    const totalStars = Math.max(totalStarsFromSurahs, totalStarsFromHistory);
    const conqueredMissionCount = MISSION_SURAHS.filter((m) => {
      const acc = bestBySurah.get(m.number);
      return typeof acc === 'number' && acc >= 75;
    }).length;
    const conqueredAll114 = Array.from(bestBySurah.values()).filter((acc) => acc >= 75).length;

    let rankName = isGirl ? 'Santri Putri Pemula' : 'Santri Putra Pemula';
    if (totalStars >= 40) {
      rankName = isGirl ? 'Hafidzah Cilik' : 'Pejuang Hafidz';
    } else if (totalStars >= 20) {
      rankName = isGirl ? 'Mutiara Tajwid' : 'Ksatria Tajwid';
    } else if (totalStars >= 10) {
      rankName = 'Penjelajah Juz 30';
    }

    return { totalStars, conqueredMissionCount, conqueredAll114, rankName, bestBySurah };
  }, [history, surahProgress, isGirl]);

  const handleGenderChange = (gender: ChildGender) => {
    setHeroImgFailed(false);
    setShieldImgFailed(false);
    onUpdateProfile({ ...profile, gender });
  };

  const heroImageSrc = isGirl
    ? '/src/assets/images/wafa_girl_explorer_hero_1797149810969.jpg'
    : '/src/assets/images/wafa_young_explorer_hero_1797149411405.jpg';

  const emblemImageSrc = isGirl
    ? '/src/assets/images/hafidz_girl_emblem_1797149811378.jpg'
    : '/src/assets/images/hafidz_quest_shield_1797149410855.jpg';

  const accentTextClass = isGirl ? 'text-[#BE185D]' : 'text-[#0284C7]';
  const cardActiveAccent = isGirl
    ? 'hover:border-[#BE185D]'
    : 'hover:border-[#0284C7]';

  return (
    <section id="misi" aria-label="Profil dan Petualangan Mengaji Anak" className="flex flex-col gap-6">
      {/* Bar Pilihan Akun Anak (Putra / Putri + Nama) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <User className="w-4 h-4 text-[#0D6E5B]" />
            <span>Akun Anak:</span>
          </span>

          <div
            role="group"
            aria-label="Pilih akun anak laki-laki atau perempuan"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => handleGenderChange('laki')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                !isGirl
                  ? 'bg-[#0284C7] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Anak Laki-laki
            </button>
            <button
              type="button"
              onClick={() => handleGenderChange('perempuan')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                isGirl
                  ? 'bg-[#BE185D] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Anak Perempuan
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="child-name-input" className="text-xs text-slate-500">
              Nama:
            </label>
            <input
              id="child-name-input"
              type="text"
              maxLength={28}
              value={profile.name}
              onChange={(e) =>
                onUpdateProfile({ ...profile, name: e.target.value })
              }
              placeholder={isGirl ? 'Contoh: Aisyah' : 'Contoh: Ahmad'}
              className="w-44 h-9 px-2.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:border-[#0D6E5B] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Hero Petualangan 2 Kolom Seimbang */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2.5">
            <p className={`text-xs font-semibold ${accentTextClass}`}>
              Petualangan Mengaji Metode Wafa · {isGirl ? 'Santri Putri' : 'Santri Putra'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight text-balance">
              {profile.name.trim()
                ? `Semangat Mengaji, ${profile.name.trim()}!`
                : isGirl
                ? 'Ayo Jadi Putri Qur\'ani dengan Nada Hijaz!'
                : 'Ayo Jadi Pejuang Al-Qur\'an dengan Nada Hijaz!'}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Baca Al-Qur&apos;an lengkap 30 Juz dalam tampilan lembaran mushaf, rekam
              suaramu untuk dikoreksi Ustadz dengan Metode Wafa, serta dengarkan dzikir
              dan doa harian shahih.
            </p>
          </div>

          {/* Kartu Pangkat & Bintang Nyata dari Riwayat */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center p-4 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="sm:col-span-2 flex items-center justify-center">
              {!shieldImgFailed ? (
                <img
                  src={emblemImageSrc}
                  alt={isGirl ? 'Lencana Putri Qurani' : 'Lencana Pejuang Al-Quran'}
                  referrerPolicy="no-referrer"
                  onError={() => setShieldImgFailed(true)}
                  className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                />
              ) : (
                <div className="w-16 h-16 rounded-lg bg-[#0D6E5B]/10 border border-[#0D6E5B]/20 flex items-center justify-center text-[#0D6E5B]">
                  <Shield className="w-8 h-8" />
                </div>
              )}
            </div>

            <div className="sm:col-span-10 grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-slate-500">Pangkatmu</p>
                <p className="font-display text-sm sm:text-base font-bold text-slate-900 mt-0.5 truncate">
                  {stats.rankName}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Bintang Terkumpul</p>
                <p className="font-mono-tabular text-base sm:text-lg font-bold text-amber-700 mt-0.5 inline-flex items-center gap-1">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" />
                  <span>{stats.totalStars}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Misi Surah Tuntas</p>
                <p className="font-mono-tabular text-base sm:text-lg font-bold text-[#0D6E5B] mt-0.5">
                  {stats.conqueredMissionCount} / {MISSION_SURAHS.length}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Total {stats.conqueredAll114} / 114 Surah
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartRecordingNow}
              className="px-5 py-2.5 text-sm font-bold text-white bg-[#0D6E5B] hover:bg-[#095445] border-b-4 border-[#064236] active:border-b-2 active:translate-y-0.5 rounded-lg transition-all whitespace-nowrap cursor-pointer"
            >
              Rekam Bacaan Sekarang
            </button>
            <a
              href="#dzikir"
              className={`px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                isGirl
                  ? 'text-[#BE185D] bg-pink-50 hover:bg-pink-100'
                  : 'text-[#0284C7] bg-sky-50 hover:bg-sky-100'
              }`}
            >
              Dzikir &amp; Doa Shahih
            </a>
          </div>
        </div>

        <div className={`lg:col-span-5 relative min-h-[240px] ${isGirl ? 'bg-pink-50/50' : 'bg-sky-50'}`}>
          {!heroImgFailed ? (
            <img
              src={heroImageSrc}
              alt={
                isGirl
                  ? "Anak perempuan SD berhijab lembut sedang membaca Al-Qur'an dengan ceria"
                  : "Anak laki-laki SD berpeci hijau sedang membaca Al-Qur'an dengan gembira"
              }
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-sky-50 to-emerald-50 text-[#0D6E5B]">
              <Compass className="w-12 h-12 mb-3" />
              <span className="font-display text-base font-bold text-slate-800">
                {isGirl ? 'Putri Qurani Metode Wafa' : 'Pejuang Hafidz Metode Wafa'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Peta Misi Surah Pilihan */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Peta Misi Surah Pilihan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih misi surah pilihan dan raih minimal 75% ketepatan untuk menuntaskannya.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {MISSION_SURAHS.map((mission) => {
            const isSelected = selectedSurahNumber === mission.number;
            const bestAcc = stats.bestBySurah.get(mission.number);
            const isConquered = typeof bestAcc === 'number' && bestAcc >= 75;

            return (
              <button
                key={mission.number}
                type="button"
                onClick={() => onSelectMissionSurah(mission.number)}
                className={`p-3 rounded-lg border text-left transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-[#0D6E5B] text-white border-[#0D6E5B] border-b-4 border-b-[#064236]'
                    : `bg-slate-50 hover:bg-white text-slate-900 border-slate-200 ${cardActiveAccent}`
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] font-mono-tabular font-semibold ${
                      isSelected ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    Surah #{mission.number}
                  </span>
                  {isConquered && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                        isSelected ? 'text-amber-200' : 'text-[#0D6E5B]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Tuntas</span>
                    </span>
                  )}
                </div>

                <div>
                  <p className="font-display text-sm font-bold truncate">
                    {mission.nameIndonesian}
                  </p>
                  <p
                    className={`text-[11px] tabular-nums mt-0.5 ${
                      isSelected ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    {mission.totalVerses} Ayat
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
