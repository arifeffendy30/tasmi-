export interface Verse {
  number: number;
  arabic: string;
  transliteration?: string;
  translation: string;
}

export interface Surah {
  number: number;
  nameArabic: string;
  nameIndonesian: string;
  meaningIndonesian: string;
  revelationType: 'Makkiyah' | 'Madaniyah';
  totalVerses: number;
  verses: Verse[];
}

export type WordCheckStatus =
  | 'benar'
  | 'salah_baca'
  | 'salah_tajwid'
  | 'terlupa'
  | 'tertukar';

export interface WordEvaluation {
  expectedArabic: string;
  heardArabic: string;
  status: WordCheckStatus;
  correctionNote: string;
}

export interface VerseEvaluation {
  verseNumber: number;
  status: 'benar' | 'perlu_perbaikan' | 'terlupa' | 'belum_dibaca';
  words: WordEvaluation[];
}

export interface ForgottenReminder {
  verseNumber: number;
  missedPhraseArabic: string;
  clueText: string;
  explanation: string;
}

export type RecitationMethod = 'wafa' | 'standar';

export interface WafaFeedback {
  hijazRhythmNote: string;
  makhrajAndGhoribNote: string;
}

export interface RecitationAnalysis {
  overallAccuracy: number;
  summary: string;
  detectedTranscriptArabic: string;
  verseEvaluations: VerseEvaluation[];
  forgottenReminders: ForgottenReminder[];
  tajwidTips: string[];
  wafaFeedback?: WafaFeedback;
}

export interface PracticeHistoryItem {
  id: string;
  timestamp: number;
  surahNumber: number;
  surahName: string;
  verseRange: string;
  mode: 'rekam' | 'live';
  method?: RecitationMethod;
  accuracy: number;
  mistakesCount: number;
  forgottenCount: number;
  summary: string;
  analysis?: RecitationAnalysis;
}

export type ChildGender = 'laki' | 'perempuan';

export interface ChildProfile {
  name: string;
  gender: ChildGender;
  grade: number;
}

export interface JuzSummary {
  number: number;
  label: string;
  startRef: string;
  endRef: string;
  firstSurahNumber: number;
}

export interface JuzVerse extends Verse {
  surahNumber: number;
  surahNameArabic: string;
  surahNameIndonesian: string;
}

export interface LoadedJuz {
  number: number;
  verses: JuzVerse[];
}

export type DzikirCategory = 'setelah_sholat' | 'doa_harian' | 'dzikir_pagi_petang';

export interface DzikirDoaItem {
  id: string;
  category: DzikirCategory;
  title: string;
  repeatCount?: number;
  arabic: string;
  latin: string;
  translation: string;
  source: string;
  kidNote?: string;
}

export interface SurahProgressRecord {
  surahNumber: number;
  surahName: string;
  bestAccuracy: number;
  bestStars: number;
  attemptsCount: number;
  lastMode: 'rekam' | 'live';
  lastPracticedAt: number;
}

export interface BackupPayloadV1 {
  version: 1;
  exportedAt: string;
  profile: ChildProfile;
  surahProgress: Record<string, SurahProgressRecord>;
  history: PracticeHistoryItem[];
}

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';
