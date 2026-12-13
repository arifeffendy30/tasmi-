import { useState } from 'react';
import { BookOpen, Loader2, Volume2 } from 'lucide-react';
import { TAJWID_RULES } from '../data/tajwidGuide';

interface TajwidGuideSectionProps {
  playingKey: string | null;
  onPlayTajwidExample: (key: string, textToSpeak: string) => void;
}

export function TajwidGuideSection({
  playingKey,
  onPlayTajwidExample,
}: TajwidGuideSectionProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section
      id="tajwid"
      aria-label="Panduan Tajwid dan Adab Menyimak"
      className="flex flex-col gap-6"
    >
      {/* Editorial Banner Split */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[240px] bg-sky-50/50">
          {!imgFailed ? (
            <img
              src="/src/assets/images/hijaz_sound_compass_1797149411219.jpg"
              alt="Ilustrasi kompas irama Hijaz dengan gelombang nada naik dan turun untuk latihan Metode Wafa"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#0D6E5B]/10 via-slate-50 to-slate-100 text-[#0D6E5B]">
              <BookOpen className="w-10 h-10 mb-3" />
              <span className="font-display text-sm font-semibold text-slate-800">
                Panduan Tajwid &amp; Muraja&apos;ah
              </span>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-3">
          <p className="text-xs font-medium text-slate-500">
            Panduan Ringkas · Metode Wafa · Makhraj &amp; Ghorib
          </p>
          <h2 className="font-display text-2xl font-bold text-slate-900 text-balance">
            Kaidah Tajwid, Nada Hijaz Wafa &amp; Bacaan Ghorib
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
            Metode Wafa memadukan pendekatan otak kanan dengan alunan{' '}
            <span className="font-medium text-slate-900">Nada Hijaz (Datar · Naik · Turun)</span>{' '}
            tanpa mengorbankan ketepatan makhraj, hukum tajwid, maupun bacaan ghorib.
            Klik tombol <span className="font-medium text-slate-900">Dengar Contoh</span>{' '}
            pada setiap kartu untuk menyimak pelafalannya.
          </p>
        </div>
      </div>

      {/* Grid Kartu Kaidah Tajwid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {TAJWID_RULES.map((rule) => {
          const ttsKey = `tajwid-${rule.id}`;
          const isPlaying = playingKey === ttsKey;
          return (
            <article
              key={rule.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {rule.title}
                </h3>
                <p
                  dir="rtl"
                  className="font-quran text-2xl text-[#0D6E5B] text-right py-1"
                >
                  {rule.arabicExample}
                </p>
                <p className="text-xs font-medium text-slate-800">{rule.readAs}</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {rule.summary}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                  <span className="font-medium text-slate-700">Kekeliruan umum:</span>{' '}
                  {rule.commonMistake}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onPlayTajwidExample(
                    ttsKey,
                    `${rule.title}. Contoh bacaan: ${rule.arabicExample.replaceAll('·', ', ')}`
                  )
                }
                className="w-full h-9 px-3 text-xs font-medium text-[#0D6E5B] bg-[#0D6E5B]/8 hover:bg-[#0D6E5B]/15 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>{isPlaying ? 'Hentikan Suara' : 'Dengar Contoh'}</span>
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
