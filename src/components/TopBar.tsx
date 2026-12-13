import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  onStartAction: () => void;
}

export function TopBar({ onStartAction }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-[#F6F8F7]/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#latihan"
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Tasmi&apos; Al-Qur&apos;an
        </a>

        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#misi"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Misi Surah
          </a>
          <a
            href="#latihan"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Mushaf 30 Juz
          </a>
          <a
            href="#dzikir"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Dzikir &amp; Doa
          </a>
          <a
            href="#tajwid"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Panduan Wafa
          </a>
          <a
            href="#riwayat"
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Riwayat Bintang
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="topbar" />
          <button
            type="button"
            onClick={onStartAction}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0D6E5B] hover:bg-[#095445] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Mulai Setoran
          </button>
        </div>
      </div>
    </header>
  );
}
