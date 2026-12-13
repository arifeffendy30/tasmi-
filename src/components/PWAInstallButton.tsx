import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'card';
}

export function PWAInstallButton({ variant = 'topbar' }: PWAInstallButtonProps) {
  const { canNativeInstall, isInstalled, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (canNativeInstall) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const buttonClass =
    variant === 'topbar'
      ? 'inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-[#0D6E5B] bg-emerald-50 hover:bg-emerald-100 border border-[#0D6E5B]/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0D6E5B] hover:bg-[#095445] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={buttonClass}
        title="Pasang aplikasi di layar utama Android atau desktop"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{variant === 'topbar' ? 'Pasang Aplikasi' : 'Pasang ke HP Android'}</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-[#0D6E5B] flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-base font-bold text-slate-900"
                  >
                    Pasang Tasmi&apos; Al-Qur&apos;an di HP Android
                  </h3>
                  <p className="text-xs text-slate-500">
                    Buka langsung dari layar utama seperti aplikasi Android
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Tutup panduan pasang aplikasi"
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>
                <p className="font-semibold text-slate-800 mb-1">
                  1. Menggunakan Google Chrome di Android (Disarankan):
                </p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>Buka alamat aplikasi ini langsung di tab browser Chrome (bukan dalam pratinjau/iframe).</li>
                  <li>
                    Ketuk ikon menu <strong>titik tiga (⋮)</strong> di pojok kanan atas Chrome.
                  </li>
                  <li>
                    Pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.
                  </li>
                </ol>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <p className="font-semibold text-slate-800 mb-1">
                  2. Menggunakan Safari di iPhone / iPad:
                </p>
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    Ketuk tombol <strong>Bagikan (Share)</strong> di bagian bawah browser.
                  </li>
                  <li>
                    Pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
                  </li>
                </ol>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0D6E5B] hover:bg-[#095445] rounded-lg cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
