import { useMemo, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  BookOpenCheck,
  Check,
  Cloud,
  CloudOff,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { SURAH_CATALOG } from '../data/quranData';
import type {
  BackupPayloadV1,
  ChildProfile,
  CloudSyncStatus,
  PracticeHistoryItem,
  SurahProgressRecord,
} from '../types/quran';
import { PWAInstallButton } from './PWAInstallButton';

interface CloudAndroidStorageBarProps {
  user: FirebaseUser | null;
  authReady: boolean;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  profile: ChildProfile;
  surahProgress: Record<string, SurahProgressRecord>;
  history: PracticeHistoryItem[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onManualSync: () => Promise<void>;
  onImportBackup: (payload: BackupPayloadV1) => Promise<void>;
  onSelectSurahNumber: (surahNumber: number) => void;
}

export function CloudAndroidStorageBar({
  user,
  authReady,
  syncStatus,
  syncError,
  profile,
  surahProgress,
  history,
  onSignIn,
  onSignOut,
  onManualSync,
  onImportBackup,
  onSelectSurahNumber,
}: CloudAndroidStorageBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [showAllSurahsModal, setShowAllSurahsModal] = useState(false);
  const [surahFilter, setSurahFilter] = useState<'semua' | 'tuntas' | 'latihan'>('semua');

  const stats = useMemo(() => {
    const records = Object.values(surahProgress);
    const practicedCount = records.length;
    const conqueredCount = records.filter((r) => r.bestAccuracy >= 75).length;
    return { practicedCount, conqueredCount };
  }, [surahProgress]);

  const filteredCatalog = useMemo(() => {
    return SURAH_CATALOG.filter((s) => {
      const rec = surahProgress[String(s.number)];
      if (surahFilter === 'tuntas') {
        return Boolean(rec && rec.bestAccuracy >= 75);
      }
      if (surahFilter === 'latihan') {
        return Boolean(rec);
      }
      return true;
    });
  }, [surahFilter, surahProgress]);

  const handleExportJson = () => {
    try {
      const payload: BackupPayloadV1 = {
        version: 1,
        exportedAt: new Date().toISOString(),
        profile,
        surahProgress,
        history,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-tasmi-quran-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setBackupFeedback({
        type: 'success',
        message: `File backup (${Object.keys(surahProgress).length} surah & ${history.length} riwayat) berhasil diunduh ke folder Download perangkat.`,
      });
    } catch {
      setBackupFeedback({
        type: 'error',
        message: 'Gagal membuat file backup JSON di perangkat ini.',
      });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayloadV1>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.version !== 1 ||
        !parsed.surahProgress ||
        typeof parsed.surahProgress !== 'object'
      ) {
        throw new Error('Format file backup tidak dikenali. Pilih file .json dari aplikasi ini.');
      }

      const safePayload: BackupPayloadV1 = {
        version: 1,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        profile: parsed.profile ?? profile,
        surahProgress: parsed.surahProgress,
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };

      await onImportBackup(safePayload);
      setBackupFeedback({
        type: 'success',
        message: `Data backup berhasil dipulihkan dan digabungkan (${Object.keys(safePayload.surahProgress).length} data surah).`,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal membaca file backup. Pastikan file berupa .json yang valid.',
      });
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:px-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Status & Login Cloud */}
        <div className="flex flex-wrap items-center gap-2.5">
          {user ? (
            <>
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800">
                <Cloud className="w-4 h-4 text-[#0D6E5B] shrink-0" />
                <span className="truncate max-w-[200px]">
                  {user.displayName || user.email || 'Akun Google'}
                </span>
              </div>
              <span className="text-xs text-slate-500 whitespace-nowrap">
                {syncStatus === 'syncing'
                  ? '· Menyinkronkan...'
                  : syncStatus === 'error'
                  ? '· Sinkronisasi tertunda'
                  : '· Tersinkronisasi Cloud'}
              </span>
              <button
                type="button"
                onClick={() => void onManualSync()}
                disabled={syncStatus === 'syncing'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
                <span>Sinkronkan</span>
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-red-700 border border-slate-200 hover:border-red-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                <CloudOff className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Penyimpanan lokal aktif (114 Surah)</span>
              </span>
              <button
                type="button"
                disabled={!authReady}
                onClick={() => void onSignIn()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D6E5B] hover:bg-[#095445] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk Google (Sync Cloud)</span>
              </button>
            </div>
          )}
        </div>

        {/* Aksi Penyimpanan Android & Rekap 114 Surah */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAllSurahsModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0D6E5B] bg-emerald-50 hover:bg-emerald-100 border border-[#0D6E5B]/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpenCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              Rekap 114 Surah ({stats.conqueredCount} Tuntas · {stats.practicedCount} Dilatih)
            </span>
          </button>

          <PWAInstallButton variant="card" />

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Unduh file cadangan pencapaian semua 114 surah ke HP Android"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>Simpan Backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Muat ulang file backup .json dari perangkat"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>Pulihkan (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>
      </div>

      {syncError && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {syncError}
        </p>
      )}

      {backupFeedback && (
        <div
          className={`text-xs rounded-lg px-3 py-2 flex items-center justify-between gap-2 border ${
            backupFeedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-red-50 text-red-700 border-red-200'
          }`}
        >
          <span>{backupFeedback.message}</span>
          <button
            type="button"
            onClick={() => setBackupFeedback(null)}
            className="font-semibold hover:underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Modal Rekap Pencapaian Lengkap 114 Surah */}
      {showAllSurahsModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rekap-114-title"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[86vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3
                  id="rekap-114-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Pencapaian Lengkap 114 Surah Al-Qur&apos;an
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {stats.conqueredCount} dari 114 surah tuntas (ketepatan ≥ 75%) ·{' '}
                  {stats.practicedCount} surah pernah dilatih.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {[
                    { id: 'semua', label: 'Semua (114)' },
                    { id: 'tuntas', label: `Tuntas (${stats.conqueredCount})` },
                    { id: 'latihan', label: `Dilatih (${stats.practicedCount})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() =>
                        setSurahFilter(tab.id as 'semua' | 'tuntas' | 'latihan')
                      }
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                        surahFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowAllSurahsModal(false)}
                  aria-label="Tutup rekap 114 surah"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {filteredCatalog.length === 0 ? (
                <div className="col-span-full py-10 text-center text-sm text-slate-500">
                  Belum ada surah pada kategori ini. Yuk mulai setoran ayat pertama!
                </div>
              ) : (
                filteredCatalog.map((surah) => {
                  const rec = surahProgress[String(surah.number)];
                  const isConquered = Boolean(rec && rec.bestAccuracy >= 75);
                  return (
                    <button
                      key={surah.number}
                      type="button"
                      onClick={() => {
                        setShowAllSurahsModal(false);
                        onSelectSurahNumber(surah.number);
                        document
                          .getElementById('latihan')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`p-3 rounded-lg border text-left transition-colors flex flex-col justify-between gap-2 cursor-pointer ${
                        isConquered
                          ? 'bg-emerald-50/70 border-emerald-200 hover:border-[#0D6E5B]'
                          : rec
                          ? 'bg-amber-50/40 border-amber-200 hover:border-amber-400'
                          : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-mono-tabular font-semibold text-slate-500">
                          #{surah.number}
                        </span>
                        {isConquered ? (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#0D6E5B]">
                            <Check className="w-3 h-3" />
                            <span>{rec.bestAccuracy}%</span>
                          </span>
                        ) : rec ? (
                          <span className="text-[11px] font-mono-tabular font-semibold text-amber-700">
                            {rec.bestAccuracy}%
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Belum</span>
                        )}
                      </div>

                      <div>
                        <p className="font-display text-sm font-bold text-slate-900 truncate">
                          {surah.nameIndonesian}
                        </p>
                        <div className="flex items-center justify-between gap-1 mt-1">
                          <span className="text-[11px] text-slate-500">
                            {surah.totalVerses} Ayat
                          </span>
                          {rec && (
                            <span className="inline-flex items-center gap-0.5">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-3 h-3 ${
                                    n <= rec.bestStars
                                      ? 'fill-amber-500 text-amber-500'
                                      : 'text-slate-200'
                                  }`}
                                />
                              ))}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
