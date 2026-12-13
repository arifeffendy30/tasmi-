import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { TopBar } from './components/TopBar';
import { ExplorerMissionHeader } from './components/ExplorerMissionHeader';
import { CloudAndroidStorageBar } from './components/CloudAndroidStorageBar';
import { MushafStage } from './components/MushafStage';
import { RecitationDeck } from './components/RecitationDeck';
import { CorrectionReport } from './components/CorrectionReport';
import { DzikirDoaSection } from './components/DzikirDoaSection';
import { TajwidGuideSection } from './components/TajwidGuideSection';
import { HistorySection } from './components/HistorySection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BUILTIN_SURAHS, JUZ_LIST, SURAH_CATALOG } from './data/quranData';
import { auth } from './firebase';
import {
  clearCloudPracticeSessions,
  computeStarsForAccuracy,
  createNewSessionId,
  deletePracticeSessionFromCloud,
  deriveSurahProgressFromHistory,
  getSurahIndonesianName,
  loadCloudUserData,
  mergeHistoryLists,
  mergeSurahProgressMaps,
  pushMergedBackupToCloud,
  recordPracticeToCloud,
  sanitizeChildProfile,
  sanitizeSurahProgressRecord,
  signInWithGoogle,
  signOutUser,
  syncProfileToCloud,
} from './firebase/storageSync';
import type {
  BackupPayloadV1,
  ChildProfile,
  CloudSyncStatus,
  LoadedJuz,
  PracticeHistoryItem,
  RecitationAnalysis,
  RecitationMethod,
  Surah,
  SurahProgressRecord,
  Verse,
} from './types/quran';
import { fetchAndPlayTts, stopCurrentTts } from './utils/audio';

const HISTORY_STORAGE_KEY = 'tasmi_practice_history_v1';
const PROFILE_STORAGE_KEY = 'tasmi_child_profile_v1';
const SURAH_PROGRESS_STORAGE_KEY = 'tasmi_surah_progress_v1';

function loadInitialHistory(): PracticeHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PracticeHistoryItem[]).slice(0, 40) : [];
  } catch {
    return [];
  }
}

function loadInitialSurahProgress(
  initialHistory: PracticeHistoryItem[]
): Record<string, SurahProgressRecord> {
  const baseFromHistory = deriveSurahProgressFromHistory(initialHistory);
  try {
    const raw = localStorage.getItem(SURAH_PROGRESS_STORAGE_KEY);
    if (!raw) return baseFromHistory;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return baseFromHistory;
    const cleaned: Record<string, SurahProgressRecord> = {};
    for (const v of Object.values(parsed)) {
      const rec = sanitizeSurahProgressRecord(v);
      if (rec) {
        cleaned[String(rec.surahNumber)] = rec;
      }
    }
    return mergeSurahProgressMaps(baseFromHistory, cleaned);
  } catch {
    return baseFromHistory;
  }
}

function formatCloudErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
    return '';
  }
  if (raw.includes('popup-blocked')) {
    return 'Jendela login Google diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
  }
  if (raw.includes('permission-denied') || raw.includes('PERMISSION_DENIED')) {
    return 'Akses database ditolak. Pastikan akun Google memiliki email terverifikasi.';
  }
  if (raw.includes('network-request-failed') || raw.includes('offline')) {
    return 'Koneksi internet belum stabil. Data tetap aman tersimpan di perangkat Anda.';
  }
  return 'Sinkronisasi cloud tertunda sementara. Data lokal Anda tetap aman tersimpan.';
}

export default function App() {
  const [selectedSurah, setSelectedSurah] = useState<Surah>(
    () => BUILTIN_SURAHS.find((s) => s.number === 112) ?? BUILTIN_SURAHS[0]
  );
  const [startVerse, setStartVerse] = useState<number>(1);
  const [endVerse, setEndVerse] = useState<number>(() => {
    const initial = BUILTIN_SURAHS.find((s) => s.number === 112) ?? BUILTIN_SURAHS[0];
    return initial.totalVerses;
  });
  const [activeJuz, setActiveJuz] = useState<LoadedJuz | null>(null);
  const [isLoadingSurah, setIsLoadingSurah] = useState(false);
  const [surahError, setSurahError] = useState<string | null>(null);

  const [hideVersesMode, setHideVersesMode] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [recitationMethod, setRecitationMethod] = useState<RecitationMethod>('wafa');

  const [profile, setProfile] = useState<ChildProfile>(() => {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) {
        return sanitizeChildProfile(JSON.parse(raw));
      }
    } catch {
      // ignore
    }
    return { name: '', gender: 'laki', grade: 3 };
  });

  const [history, setHistory] = useState<PracticeHistoryItem[]>(() => loadInitialHistory());
  const [surahProgress, setSurahProgress] = useState<Record<string, SurahProgressRecord>>(() =>
    loadInitialSurahProgress(loadInitialHistory())
  );

  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<RecitationAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [playingVerseKey, setPlayingVerseKey] = useState<string | null>(null);
  const [playingCorrectionKey, setPlayingCorrectionKey] = useState<string | null>(null);
  const [playingTone, setPlayingTone] = useState<'datar' | 'naik' | 'turun' | null>(null);
  const [isPlayingHint, setIsPlayingHint] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const surahCacheRef = useRef<Map<number, Surah>>(
    new Map(BUILTIN_SURAHS.map((s) => [s.number, s]))
  );
  const juzCacheRef = useRef<Map<number, LoadedJuz>>(new Map());

  // Latest state refs for async auth/cloud merge without stale closures
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const surahProgressRef = useRef(surahProgress);
  surahProgressRef.current = surahProgress;
  const historyRef = useRef(history);
  historyRef.current = history;
  const profileDirtyRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(SURAH_PROGRESS_STORAGE_KEY, JSON.stringify(surahProgress));
    } catch {
      // ignore storage quota errors
    }
  }, [surahProgress]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  const performBidirectionalSync = useCallback(async (uid: string) => {
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const cloud = await loadCloudUserData(uid);
      const localProfile = profileRef.current;
      const resolvedProfile =
        cloud.profile && !localProfile.name.trim()
          ? cloud.profile
          : cloud.profile && localProfile.name === ''
          ? cloud.profile
          : localProfile;

      const mergedProgress = mergeSurahProgressMaps(
        surahProgressRef.current,
        cloud.surahProgress
      );
      const mergedHistory = mergeHistoryLists(historyRef.current, cloud.history);

      setProfile(resolvedProfile);
      setSurahProgress(mergedProgress);
      setHistory(mergedHistory);

      const hasLocalOnlyProgress =
        Object.keys(mergedProgress).length > Object.keys(cloud.surahProgress).length ||
        mergedHistory.length > cloud.history.length ||
        !cloud.profile;

      if (hasLocalOnlyProgress) {
        await pushMergedBackupToCloud(
          uid,
          resolvedProfile,
          mergedProgress,
          mergedHistory
        );
      }

      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      const msg = formatCloudErrorMessage(err);
      if (msg) setSyncError(msg);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      setAuthReady(true);
      if (user) {
        void performBidirectionalSync(user.uid);
      } else {
        setSyncStatus('idle');
        setSyncError(null);
      }
    });
    return () => unsubscribe();
  }, [performBidirectionalSync]);

  // Debounced cloud profile sync when user edits name/gender/grade
  useEffect(() => {
    if (!cloudUser || !profileDirtyRef.current) return;
    const timer = window.setTimeout(() => {
      profileDirtyRef.current = false;
      setSyncStatus('syncing');
      void syncProfileToCloud(cloudUser.uid, profile)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setSyncStatus('error');
          const msg = formatCloudErrorMessage(err);
          if (msg) setSyncError(msg);
        });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [cloudUser, profile]);

  useEffect(() => {
    return () => {
      stopCurrentTts(ttsAudioRef);
    };
  }, []);

  const handleUpdateProfile = (next: ChildProfile) => {
    profileDirtyRef.current = true;
    setProfile(sanitizeChildProfile(next));
  };

  const handleSignIn = async () => {
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = formatCloudErrorMessage(err);
      if (msg) setSyncError(msg);
    }
  };

  const handleSignOut = async () => {
    setSyncError(null);
    try {
      await signOutUser();
    } catch (err) {
      const msg = formatCloudErrorMessage(err);
      if (msg) setSyncError(msg);
    }
  };

  const handleManualSync = async () => {
    if (!cloudUser) return;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const cloud = await loadCloudUserData(cloudUser.uid);
      const mergedProgress = mergeSurahProgressMaps(
        surahProgressRef.current,
        cloud.surahProgress
      );
      const mergedHistory = mergeHistoryLists(historyRef.current, cloud.history);
      setSurahProgress(mergedProgress);
      setHistory(mergedHistory);
      await pushMergedBackupToCloud(
        cloudUser.uid,
        profileRef.current,
        mergedProgress,
        mergedHistory
      );
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      const msg = formatCloudErrorMessage(err);
      if (msg) setSyncError(msg);
    }
  };

  const handleImportBackup = async (payload: BackupPayloadV1) => {
    const mergedProgress = mergeSurahProgressMaps(
      surahProgressRef.current,
      payload.surahProgress
    );
    const mergedHistory = mergeHistoryLists(historyRef.current, payload.history);
    const nextProfile =
      !profileRef.current.name.trim() && payload.profile?.name?.trim()
        ? sanitizeChildProfile(payload.profile)
        : profileRef.current;

    setProfile(nextProfile);
    setSurahProgress(mergedProgress);
    setHistory(mergedHistory);

    if (cloudUser) {
      setSyncStatus('syncing');
      try {
        await pushMergedBackupToCloud(
          cloudUser.uid,
          nextProfile,
          mergedProgress,
          mergedHistory
        );
        setSyncStatus('synced');
        setSyncError(null);
      } catch (err) {
        setSyncStatus('error');
        const msg = formatCloudErrorMessage(err);
        if (msg) setSyncError(msg);
      }
    }
  };

  const recordPracticeResult = (newRecord: PracticeHistoryItem) => {
    setHistory((prev) => [newRecord, ...prev].slice(0, 40));

    const key = String(newRecord.surahNumber);
    const score =
      newRecord.mode === 'live'
        ? 85
        : Math.max(0, Math.min(100, Math.round(newRecord.accuracy)));
    const stars = computeStarsForAccuracy(score, newRecord.mode);
    const prevRec = surahProgressRef.current[key];

    const updatedRecord: SurahProgressRecord = {
      surahNumber: newRecord.surahNumber,
      surahName: getSurahIndonesianName(newRecord.surahNumber, newRecord.surahName),
      bestAccuracy: Math.max(prevRec?.bestAccuracy ?? 0, score),
      bestStars: Math.max(prevRec?.bestStars ?? 1, stars),
      attemptsCount: Math.min(100000, (prevRec?.attemptsCount ?? 0) + 1),
      lastMode: newRecord.mode,
      lastPracticedAt: newRecord.timestamp,
    };

    setSurahProgress((prev) => ({
      ...prev,
      [key]: updatedRecord,
    }));

    if (cloudUser) {
      setSyncStatus('syncing');
      void recordPracticeToCloud(
        cloudUser.uid,
        profileRef.current,
        updatedRecord,
        newRecord
      )
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setSyncStatus('error');
          const msg = formatCloudErrorMessage(err);
          if (msg) setSyncError(msg);
        });
    }
  };

  const clearAllPlayingStates = () => {
    setPlayingVerseKey(null);
    setPlayingCorrectionKey(null);
    setPlayingTone(null);
    setIsPlayingHint(false);
  };

  const stopActiveTts = () => {
    stopCurrentTts(ttsAudioRef);
    clearAllPlayingStates();
  };

  const targetVerses = useMemo(
    () =>
      selectedSurah.verses.filter(
        (v) => v.number >= startVerse && v.number <= endVerse
      ),
    [selectedSurah, startVerse, endVerse]
  );

  const handleSelectSurahNumber = async (surahNumber: number): Promise<Surah | null> => {
    setSurahError(null);
    setActiveJuz(null);
    setAnalysis(null);
    setAnalyzeError(null);

    const cached = surahCacheRef.current.get(surahNumber);
    if (cached) {
      setSelectedSurah(cached);
      setStartVerse(1);
      setEndVerse(Math.min(cached.totalVerses, 12));
      return cached;
    }

    setIsLoadingSurah(true);
    try {
      const response = await fetch(`/api/surah/${surahNumber}`);
      const data = (await response.json()) as Surah & { error?: string };
      if (!response.ok || !Array.isArray(data.verses)) {
        throw new Error(data.error || 'Gagal memuat surah dari server.');
      }

      const catalogMeta = SURAH_CATALOG.find((s) => s.number === surahNumber);
      const normalizedSurah: Surah = {
        ...data,
        nameIndonesian: catalogMeta?.nameIndonesian ?? data.nameIndonesian,
        meaningIndonesian: catalogMeta?.meaningIndonesian ?? data.meaningIndonesian,
        nameArabic: catalogMeta?.nameArabic ?? data.nameArabic,
      };

      surahCacheRef.current.set(surahNumber, normalizedSurah);
      setSelectedSurah(normalizedSurah);
      setStartVerse(1);
      setEndVerse(Math.min(normalizedSurah.totalVerses, 12));
      return normalizedSurah;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Surah tidak dapat dimuat saat ini.';
      setSurahError(message);
      return null;
    } finally {
      setIsLoadingSurah(false);
    }
  };

  const handleSelectJuzNumber = async (juzNumber: number) => {
    setSurahError(null);
    setAnalysis(null);
    setAnalyzeError(null);

    const cached = juzCacheRef.current.get(juzNumber);
    if (cached) {
      setActiveJuz(cached);
      return;
    }

    setIsLoadingSurah(true);
    try {
      const response = await fetch(`/api/juz/${juzNumber}`);
      const data = (await response.json()) as LoadedJuz & { error?: string };
      if (!response.ok || !Array.isArray(data.verses)) {
        throw new Error(data.error || `Gagal memuat Juz ${juzNumber}.`);
      }
      juzCacheRef.current.set(juzNumber, data);
      setActiveJuz(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : `Juz ${juzNumber} tidak dapat dimuat.`;
      setSurahError(message);
    } finally {
      setIsLoadingSurah(false);
    }
  };

  const handleChangeVerseRange = (start: number, end: number) => {
    setStartVerse(start);
    setEndVerse(end);
    setAnalysis(null);
  };

  const handleAnalyzeAudio = async (audioBase64: string, mimeType: string) => {
    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const response = await fetch('/api/recitation/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          surahName: selectedSurah.nameIndonesian,
          surahNumber: selectedSurah.number,
          method: recitationMethod,
          childProfile: profile,
          verses: targetVerses.map((v) => ({
            number: v.number,
            arabic: v.arabic,
          })),
        }),
      });

      const data = (await response.json()) as RecitationAnalysis & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || 'Gagal menganalisis bacaan.');
      }

      setAnalysis(data);

      const mistakesCount = data.verseEvaluations.reduce(
        (acc, ve) =>
          acc +
          ve.words.filter(
            (w) =>
              w.status === 'salah_baca' ||
              w.status === 'salah_tajwid' ||
              w.status === 'tertukar'
          ).length,
        0
      );
      const forgottenCount = Math.max(
        data.forgottenReminders.length,
        data.verseEvaluations.reduce(
          (acc, ve) => acc + ve.words.filter((w) => w.status === 'terlupa').length,
          0
        )
      );

      const newRecord: PracticeHistoryItem = {
        id: createNewSessionId(),
        timestamp: Date.now(),
        surahNumber: selectedSurah.number,
        surahName: selectedSurah.nameIndonesian,
        verseRange: `${startVerse}–${endVerse}`,
        mode: 'rekam',
        method: recitationMethod,
        accuracy: data.overallAccuracy,
        mistakesCount,
        forgottenCount,
        summary: data.summary,
        analysis: data,
      };

      recordPracticeResult(newRecord);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memeriksa bacaan.';
      setAnalyzeError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePlayVerseSample = async (verse: Verse, surahNumOverride?: number) => {
    const key = `${surahNumOverride ?? selectedSurah.number}-${verse.number}`;
    if (playingVerseKey === key) {
      stopActiveTts();
      return;
    }

    setTtsError(null);
    stopCurrentTts(ttsAudioRef);
    clearAllPlayingStates();
    setPlayingVerseKey(key);
    try {
      const style =
        recitationMethod === 'wafa'
          ? 'Warm Quran teacher reciting Arabic in rhythmic Hijaz cadence (Datar-Naik-Turun melody of Metode Wafa), crystal clear makhraj and measured tartil.'
          : 'Recite the Arabic Quranic verse slowly, clearly, with measured tartil and proper harakat.';
      const audio = await fetchAndPlayTts(
        verse.arabic,
        style,
        ttsAudioRef,
        recitationMethod
      );
      audio.onended = () => setPlayingVerseKey(null);
      audio.onerror = () => setPlayingVerseKey(null);
    } catch (err) {
      setPlayingVerseKey(null);
      setTtsError(
        err instanceof Error ? err.message : 'Gagal memutar contoh bacaan.'
      );
    }
  };

  const handleRequestQuickHint = async (verse: Verse) => {
    if (isPlayingHint) {
      stopActiveTts();
      return;
    }

    setTtsError(null);
    stopCurrentTts(ttsAudioRef);
    clearAllPlayingStates();
    setIsPlayingHint(true);
    try {
      const firstWords = verse.arabic.split(/\s+/).slice(0, 3).join(' ');
      const prompt = `Pengingat awal ayat ${verse.number}: ${firstWords}`;
      const audio = await fetchAndPlayTts(
        prompt,
        recitationMethod === 'wafa'
          ? 'Gentle Indonesian teacher cue followed by clear Arabic Hijaz recitation of the opening words.'
          : 'Gentle Indonesian teacher cue followed by clear Arabic recitation of the opening words.',
        ttsAudioRef,
        recitationMethod
      );
      audio.onended = () => setIsPlayingHint(false);
      audio.onerror = () => setIsPlayingHint(false);
    } catch (err) {
      setIsPlayingHint(false);
      setTtsError(
        err instanceof Error ? err.message : 'Gagal memutar pengingat suara.'
      );
    }
  };

  const handlePlayCorrectionAudio = async (key: string, textToSpeak: string) => {
    if (playingCorrectionKey === key) {
      stopActiveTts();
      return;
    }

    setTtsError(null);
    stopCurrentTts(ttsAudioRef);
    clearAllPlayingStates();
    setPlayingCorrectionKey(key);
    try {
      const audio = await fetchAndPlayTts(
        textToSpeak,
        recitationMethod === 'wafa'
          ? 'Clear Arabic pronunciation with Hijaz cadence and calm Indonesian guidance.'
          : 'Clear, measured Arabic pronunciation with brief calm Indonesian guidance.',
        ttsAudioRef,
        recitationMethod
      );
      audio.onended = () => setPlayingCorrectionKey(null);
      audio.onerror = () => setPlayingCorrectionKey(null);
    } catch (err) {
      setPlayingCorrectionKey(null);
      setTtsError(
        err instanceof Error ? err.message : 'Gagal memutar audio koreksi.'
      );
    }
  };

  const handlePlayToneSample = async (tone: 'datar' | 'naik' | 'turun') => {
    if (playingTone === tone) {
      stopActiveTts();
      return;
    }

    setTtsError(null);
    stopCurrentTts(ttsAudioRef);
    clearAllPlayingStates();
    setPlayingTone(tone);
    const tonePrompts: Record<'datar' | 'naik' | 'turun', { text: string; style: string }> = {
      datar: {
        text: 'Nada Datar Metode Wafa: بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
        style: 'Steady, level, flat Hijaz pitch contour (Nada Datar) on Arabic recitation, clear and cheerful for elementary school children.',
      },
      naik: {
        text: 'Nada Naik Metode Wafa: الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
        style: 'Smooth ascending Hijaz pitch contour (Nada Naik) rising gently on Arabic recitation, clear and encouraging for elementary school children.',
      },
      turun: {
        text: 'Nada Turun Metode Wafa: مَالِكِ يَوْمِ الدِّينِ',
        style: 'Calm descending Hijaz pitch contour (Nada Turun) resolving peacefully at the end of the verse, clear for elementary school children.',
      },
    };
    try {
      const selected = tonePrompts[tone];
      const audio = await fetchAndPlayTts(
        selected.text,
        selected.style,
        ttsAudioRef,
        'wafa'
      );
      audio.onended = () => setPlayingTone(null);
      audio.onerror = () => setPlayingTone(null);
    } catch (err) {
      setPlayingTone(null);
      setTtsError(
        err instanceof Error ? err.message : 'Gagal memutar contoh nada Hijaz.'
      );
    }
  };

  const handleSaveLiveSession = (summary: string, transcriptCount: number) => {
    const newRecord: PracticeHistoryItem = {
      id: createNewSessionId(),
      timestamp: Date.now(),
      surahNumber: selectedSurah.number,
      surahName: selectedSurah.nameIndonesian,
      verseRange: `${startVerse}–${endVerse}`,
      mode: 'live',
      method: recitationMethod,
      accuracy: 85,
      mistakesCount: 0,
      forgottenCount: 0,
      summary: `${summary} (${transcriptCount} giliran percakapan)`,
    };
    recordPracticeResult(newRecord);
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => prev.filter((entry) => entry.id !== id));
    if (cloudUser) {
      void deletePracticeSessionFromCloud(cloudUser.uid, id).catch(() => {
        // local state updated; ignore silent delete failures
      });
    }
  };

  const handleClearHistory = () => {
    setHistory([]);
    if (cloudUser) {
      void clearCloudPracticeSessions(cloudUser.uid).catch(() => {
        // keep permanent 114-surah progress intact
      });
    }
  };

  const handleLoadHistoryItem = async (item: PracticeHistoryItem) => {
    const loadedSurah = await handleSelectSurahNumber(item.surahNumber);
    if (!loadedSurah) return;

    const [s, e] = item.verseRange.split('–').map(Number);
    if (
      Number.isInteger(s) &&
      Number.isInteger(e) &&
      s >= 1 &&
      e <= loadedSurah.totalVerses &&
      s <= e
    ) {
      setStartVerse(s);
      setEndVerse(e);
    }
    if (item.analysis) {
      setAnalysis(item.analysis);
    }
    document.getElementById('koreksi')?.scrollIntoView({ behavior: 'smooth' });
  };

  const scrollToRecorder = () => {
    document.getElementById('panel-rekaman')?.scrollIntoView({ behavior: 'smooth' });
  };

  const pageBgClass =
    profile.gender === 'perempuan' ? 'bg-[#F9F4F6]' : 'bg-[#F2F6F9]';

  return (
    <div className={`min-h-screen flex flex-col ${pageBgClass} text-[#0F172A]`}>
      <TopBar onStartAction={scrollToRecorder} />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-5 sm:px-8 py-8 flex flex-col gap-10">
        {/* Hero Petualangan, Pilihan Akun Putra/Putri & Peta Misi Surah */}
        <ExplorerMissionHeader
          profile={profile}
          onUpdateProfile={handleUpdateProfile}
          history={history}
          surahProgress={surahProgress}
          selectedSurahNumber={selectedSurah.number}
          onSelectMissionSurah={(num) => {
            void handleSelectSurahNumber(num);
            document.getElementById('latihan')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onStartRecordingNow={scrollToRecorder}
        />

        {/* Sinkronisasi Cloud Google, Rekap 114 Surah, Install Android PWA & Backup JSON */}
        <CloudAndroidStorageBar
          user={cloudUser}
          authReady={authReady}
          syncStatus={syncStatus}
          syncError={syncError}
          profile={profile}
          surahProgress={surahProgress}
          history={history}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onManualSync={handleManualSync}
          onImportBackup={handleImportBackup}
          onSelectSurahNumber={(num) => {
            void handleSelectSurahNumber(num);
          }}
        />

        {ttsError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center justify-between gap-3">
            <span>{ttsError}</span>
            <button
              type="button"
              onClick={() => setTtsError(null)}
              className="font-semibold hover:underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Two-Zone Workspace: Mushaf Stage (Left) + Recitation Control Deck (Right) */}
        <div
          id="latihan"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-8">
            <MushafStage
              catalog={SURAH_CATALOG}
              juzList={JUZ_LIST}
              selectedSurah={selectedSurah}
              activeJuz={activeJuz}
              isLoadingSurah={isLoadingSurah}
              surahError={surahError}
              startVerse={startVerse}
              endVerse={endVerse}
              hideVersesMode={hideVersesMode}
              showTranslation={showTranslation}
              analysis={analysis}
              playingVerseKey={playingVerseKey}
              onSelectSurahNumber={(num) => {
                void handleSelectSurahNumber(num);
              }}
              onSelectJuzNumber={(num) => {
                void handleSelectJuzNumber(num);
              }}
              onChangeVerseRange={handleChangeVerseRange}
              onToggleHideVerses={() => setHideVersesMode((prev) => !prev)}
              onToggleTranslation={() => setShowTranslation((prev) => !prev)}
              onPlayVerseSample={handlePlayVerseSample}
            />
          </div>

          <div className="lg:col-span-4">
            <RecitationDeck
              selectedSurah={selectedSurah}
              targetVerses={targetVerses}
              activeJuzNumber={activeJuz?.number ?? null}
              childProfile={profile}
              recitationMethod={recitationMethod}
              onChangeRecitationMethod={setRecitationMethod}
              isAnalyzing={isAnalyzing}
              analyzeError={analyzeError}
              isPlayingHint={isPlayingHint}
              onAnalyzeAudio={handleAnalyzeAudio}
              onRequestQuickHint={handleRequestQuickHint}
              onPlayToneSample={handlePlayToneSample}
              playingTone={playingTone}
              onSaveLiveSession={handleSaveLiveSession}
              onResetAnalysis={() => setAnalysis(null)}
              latestAnalysis={analysis}
            />
          </div>
        </div>

        {/* Laporan Koreksi & Pengingat Terlupa */}
        <CorrectionReport
          analysis={analysis}
          surahName={selectedSurah.nameIndonesian}
          playingKey={playingCorrectionKey}
          onPlayCorrectionAudio={handlePlayCorrectionAudio}
        />

        {/* Dzikir Setelah Sholat & Doa-Doa Shahih dengan Putar Suara */}
        <DzikirDoaSection
          playingKey={playingCorrectionKey}
          onPlayDzikirAudio={handlePlayCorrectionAudio}
        />

        {/* Panduan Tajwid & Metode Wafa */}
        <TajwidGuideSection
          playingKey={playingCorrectionKey}
          onPlayTajwidExample={handlePlayCorrectionAudio}
        />

        {/* Riwayat Latihan */}
        <HistorySection
          history={history}
          onLoadHistoryItem={handleLoadHistoryItem}
          onDeleteItem={handleDeleteHistoryItem}
          onClearHistory={handleClearHistory}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Tasmi&apos; Al-Qur&apos;an · Pendamping Muraja&apos;ah &amp; Koreksi Bacaan</span>
          <div className="flex flex-wrap items-center gap-5">
            <a href="#latihan" className="hover:text-slate-900">
              Mushaf 30 Juz
            </a>
            <a href="#dzikir" className="hover:text-slate-900">
              Dzikir &amp; Doa
            </a>
            <a href="#tajwid" className="hover:text-slate-900">
              Panduan Wafa
            </a>
            <a href="#riwayat" className="hover:text-slate-900">
              Riwayat Simakan
            </a>
          </div>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
}
