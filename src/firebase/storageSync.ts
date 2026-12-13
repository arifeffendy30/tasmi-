import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { SURAH_CATALOG } from '../data/quranData';
import type {
  ChildProfile,
  PracticeHistoryItem,
  SurahProgressRecord,
} from '../types/quran';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}

export function computeStarsForAccuracy(
  accuracy: number,
  mode: 'rekam' | 'live'
): number {
  if (mode === 'live') return 1;
  if (accuracy >= 90) return 3;
  if (accuracy >= 75) return 2;
  return 1;
}

export function sanitizeChildProfile(raw: unknown): ChildProfile {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const gender = obj.gender === 'perempuan' ? 'perempuan' : 'laki';
  const gradeNum = Math.round(Number(obj.grade));
  const grade = Number.isInteger(gradeNum) && gradeNum >= 1 && gradeNum <= 6 ? gradeNum : 3;
  const name = typeof obj.name === 'string' ? obj.name.slice(0, 28) : '';
  return { name, gender, grade };
}

export function toValidSessionId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  if (cleaned.length > 0) return cleaned;
  return `ses_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createNewSessionId(): string {
  return `ses_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function getSurahIndonesianName(surahNumber: number, fallback?: string): string {
  const meta = SURAH_CATALOG.find((s) => s.number === surahNumber);
  return (meta?.nameIndonesian || fallback || `Surah ${surahNumber}`).slice(0, 64);
}

export function sanitizeSurahProgressRecord(
  raw: unknown
): SurahProgressRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const surahNumber = Math.round(Number(obj.surahNumber));
  if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    return null;
  }
  const lastMode: 'rekam' | 'live' = obj.lastMode === 'live' ? 'live' : 'rekam';
  const rawAcc = Math.round(Number(obj.bestAccuracy));
  const bestAccuracy = Number.isFinite(rawAcc)
    ? Math.max(0, Math.min(100, rawAcc))
    : lastMode === 'live'
    ? 85
    : 0;
  const rawStars = Math.round(Number(obj.bestStars));
  const bestStars =
    Number.isInteger(rawStars) && rawStars >= 1 && rawStars <= 3
      ? rawStars
      : computeStarsForAccuracy(bestAccuracy, lastMode);
  const rawAttempts = Math.round(Number(obj.attemptsCount));
  const attemptsCount = Number.isFinite(rawAttempts)
    ? Math.max(1, Math.min(100000, rawAttempts))
    : 1;
  const rawLastPracticed = Math.round(Number(obj.lastPracticedAt));
  const lastPracticedAt =
    Number.isFinite(rawLastPracticed) && rawLastPracticed > 0
      ? rawLastPracticed
      : Date.now();
  const surahName =
    typeof obj.surahName === 'string' && obj.surahName.trim().length > 0
      ? obj.surahName.trim().slice(0, 64)
      : getSurahIndonesianName(surahNumber);

  return {
    surahNumber,
    surahName,
    bestAccuracy,
    bestStars,
    attemptsCount,
    lastMode,
    lastPracticedAt,
  };
}

export function mergeSurahProgressMaps(
  base: Record<string, SurahProgressRecord>,
  incoming: Record<string, SurahProgressRecord>
): Record<string, SurahProgressRecord> {
  const merged: Record<string, SurahProgressRecord> = { ...base };

  for (const [key, rawRecord] of Object.entries(incoming)) {
    const rec = sanitizeSurahProgressRecord(rawRecord);
    if (!rec) continue;
    const docKey = String(rec.surahNumber);
    const existing = merged[docKey] ?? merged[key];
    if (!existing) {
      merged[docKey] = rec;
      continue;
    }

    const useIncomingTimestamp = rec.lastPracticedAt >= existing.lastPracticedAt;
    merged[docKey] = {
      surahNumber: rec.surahNumber,
      surahName: rec.surahName || existing.surahName,
      bestAccuracy: Math.max(existing.bestAccuracy, rec.bestAccuracy),
      bestStars: Math.max(existing.bestStars, rec.bestStars),
      attemptsCount: Math.max(existing.attemptsCount, rec.attemptsCount),
      lastMode: useIncomingTimestamp ? rec.lastMode : existing.lastMode,
      lastPracticedAt: Math.max(existing.lastPracticedAt, rec.lastPracticedAt),
    };
  }

  return merged;
}

export function deriveSurahProgressFromHistory(
  history: PracticeHistoryItem[]
): Record<string, SurahProgressRecord> {
  const map: Record<string, SurahProgressRecord> = {};
  for (const item of history) {
    if (!Number.isInteger(item.surahNumber) || item.surahNumber < 1 || item.surahNumber > 114) {
      continue;
    }
    const key = String(item.surahNumber);
    const accuracy = item.mode === 'live' ? 85 : Math.max(0, Math.min(100, Math.round(item.accuracy)));
    const stars = computeStarsForAccuracy(accuracy, item.mode);
    const existing = map[key];
    if (!existing) {
      map[key] = {
        surahNumber: item.surahNumber,
        surahName: getSurahIndonesianName(item.surahNumber, item.surahName),
        bestAccuracy: accuracy,
        bestStars: stars,
        attemptsCount: 1,
        lastMode: item.mode,
        lastPracticedAt: item.timestamp || Date.now(),
      };
    } else {
      const isNewer = (item.timestamp || 0) >= existing.lastPracticedAt;
      map[key] = {
        surahNumber: item.surahNumber,
        surahName: existing.surahName,
        bestAccuracy: Math.max(existing.bestAccuracy, accuracy),
        bestStars: Math.max(existing.bestStars, stars),
        attemptsCount: existing.attemptsCount + 1,
        lastMode: isNewer ? item.mode : existing.lastMode,
        lastPracticedAt: Math.max(existing.lastPracticedAt, item.timestamp || 0),
      };
    }
  }
  return map;
}

export function mergeHistoryLists(
  base: PracticeHistoryItem[],
  incoming: PracticeHistoryItem[]
): PracticeHistoryItem[] {
  const byId = new Map<string, PracticeHistoryItem>();
  for (const item of [...incoming, ...base]) {
    if (!item || typeof item !== 'object') continue;
    const safeId = toValidSessionId(String(item.id || `${item.timestamp}_${item.surahNumber}`));
    const existing = byId.get(safeId);
    if (!existing) {
      byId.set(safeId, { ...item, id: safeId });
    } else if (!existing.analysis && item.analysis) {
      byId.set(safeId, { ...existing, analysis: item.analysis });
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 40);
}

export interface CloudLoadedData {
  profile: ChildProfile | null;
  surahProgress: Record<string, SurahProgressRecord>;
  history: PracticeHistoryItem[];
}

export async function loadCloudUserData(uid: string): Promise<CloudLoadedData> {
  const userPath = `users/${uid}`;
  let cloudProfile: ChildProfile | null = null;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      cloudProfile = sanitizeChildProfile(userSnap.data());
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const progressPath = `users/${uid}/surahProgress`;
  const surahProgress: Record<string, SurahProgressRecord> = {};
  try {
    const progressSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'surahProgress'),
        where('ownerId', '==', uid),
        limit(114)
      )
    );
    progressSnap.forEach((docSnap) => {
      const sanitized = sanitizeSurahProgressRecord(docSnap.data());
      if (sanitized) {
        surahProgress[String(sanitized.surahNumber)] = sanitized;
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, progressPath);
  }

  const sessionsPath = `users/${uid}/practiceSessions`;
  const history: PracticeHistoryItem[] = [];
  try {
    const sessionsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'practiceSessions'),
        where('ownerId', '==', uid),
        limit(80)
      )
    );
    sessionsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      history.push({
        id: String(d.sessionId || docSnap.id),
        timestamp: Number(d.timestamp) || Date.now(),
        surahNumber: Number(d.surahNumber) || 1,
        surahName: String(d.surahName || ''),
        verseRange: String(d.verseRange || '1–1'),
        mode: d.mode === 'live' ? 'live' : 'rekam',
        method: d.method === 'standar' ? 'standar' : 'wafa',
        accuracy: Number(d.accuracy) || 0,
        mistakesCount: Number(d.mistakesCount) || 0,
        forgottenCount: Number(d.forgottenCount) || 0,
        summary: String(d.summary || ''),
      });
    });
    history.sort((a, b) => b.timestamp - a.timestamp);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, sessionsPath);
  }

  return {
    profile: cloudProfile,
    surahProgress,
    history: history.slice(0, 40),
  };
}

export async function syncProfileToCloud(
  uid: string,
  profile: ChildProfile
): Promise<void> {
  const clean = sanitizeChildProfile(profile);
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        ownerId: uid,
        name: clean.name,
        gender: clean.gender,
        grade: clean.grade,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        name: clean.name,
        gender: clean.gender,
        grade: clean.grade,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function recordPracticeToCloud(
  uid: string,
  profile: ChildProfile,
  progressRecord: SurahProgressRecord,
  sessionItem: PracticeHistoryItem
): Promise<void> {
  const cleanProfile = sanitizeChildProfile(profile);
  const cleanProgress = sanitizeSurahProgressRecord(progressRecord);
  if (!cleanProgress) return;

  const userRef = doc(db, 'users', uid);
  const progressDocId = `surah_${cleanProgress.surahNumber}`;
  const progressRef = doc(db, 'users', uid, 'surahProgress', progressDocId);
  const sessionId = toValidSessionId(sessionItem.id);
  const sessionRef = doc(db, 'users', uid, 'practiceSessions', sessionId);

  try {
    const [userSnap, progressSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(progressRef),
    ]);

    const batch = writeBatch(db);

    if (!userSnap.exists()) {
      batch.set(userRef, {
        ownerId: uid,
        name: cleanProfile.name,
        gender: cleanProfile.gender,
        grade: cleanProfile.grade,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (!progressSnap.exists()) {
      batch.set(progressRef, {
        ownerId: uid,
        surahNumber: cleanProgress.surahNumber,
        surahName: cleanProgress.surahName,
        bestAccuracy: cleanProgress.bestAccuracy,
        bestStars: cleanProgress.bestStars,
        attemptsCount: cleanProgress.attemptsCount,
        lastMode: cleanProgress.lastMode,
        lastPracticedAt: cleanProgress.lastPracticedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = sanitizeSurahProgressRecord(progressSnap.data());
      batch.update(progressRef, {
        surahName: cleanProgress.surahName,
        bestAccuracy: Math.max(
          existing?.bestAccuracy ?? 0,
          cleanProgress.bestAccuracy
        ),
        bestStars: Math.max(existing?.bestStars ?? 1, cleanProgress.bestStars),
        attemptsCount: Math.max(
          (existing?.attemptsCount ?? 0) + 1,
          cleanProgress.attemptsCount
        ),
        lastMode: cleanProgress.lastMode,
        lastPracticedAt: Math.max(
          existing?.lastPracticedAt ?? 0,
          cleanProgress.lastPracticedAt
        ),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(sessionRef, {
      ownerId: uid,
      sessionId,
      timestamp: Math.max(1, Math.round(sessionItem.timestamp || Date.now())),
      surahNumber: cleanProgress.surahNumber,
      surahName: getSurahIndonesianName(
        cleanProgress.surahNumber,
        sessionItem.surahName
      ),
      verseRange: (sessionItem.verseRange || '1–1').slice(0, 32),
      mode: sessionItem.mode === 'live' ? 'live' : 'rekam',
      method: sessionItem.method === 'standar' ? 'standar' : 'wafa',
      accuracy: Math.max(0, Math.min(100, Math.round(sessionItem.accuracy || 0))),
      mistakesCount: Math.max(
        0,
        Math.min(5000, Math.round(sessionItem.mistakesCount || 0))
      ),
      forgottenCount: Math.max(
        0,
        Math.min(5000, Math.round(sessionItem.forgottenCount || 0))
      ),
      summary: (sessionItem.summary || 'Evaluasi bacaan selesai.').slice(0, 2000),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/surahProgress/${progressDocId}`);
  }
}

export async function pushMergedBackupToCloud(
  uid: string,
  profile: ChildProfile,
  progressMap: Record<string, SurahProgressRecord>,
  history: PracticeHistoryItem[]
): Promise<void> {
  const cleanProfile = sanitizeChildProfile(profile);
  const userRef = doc(db, 'users', uid);

  try {
    const [userSnap, existingProgressSnap, existingSessionsSnap] = await Promise.all([
      getDoc(userRef),
      getDocs(
        query(
          collection(db, 'users', uid, 'surahProgress'),
          where('ownerId', '==', uid),
          limit(114)
        )
      ),
      getDocs(
        query(
          collection(db, 'users', uid, 'practiceSessions'),
          where('ownerId', '==', uid),
          limit(40)
        )
      ),
    ]);

    const existingProgressIds = new Set<string>();
    existingProgressSnap.forEach((d) => existingProgressIds.add(d.id));

    const existingSessionIds = new Set<string>();
    existingSessionsSnap.forEach((d) => existingSessionIds.add(d.id));

    const batch = writeBatch(db);
    let opCount = 0;

    if (!userSnap.exists()) {
      batch.set(userRef, {
        ownerId: uid,
        name: cleanProfile.name,
        gender: cleanProfile.gender,
        grade: cleanProfile.grade,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      opCount++;
    } else {
      batch.update(userRef, {
        name: cleanProfile.name,
        gender: cleanProfile.gender,
        grade: cleanProfile.grade,
        updatedAt: serverTimestamp(),
      });
      opCount++;
    }

    for (const rawRec of Object.values(progressMap)) {
      const rec = sanitizeSurahProgressRecord(rawRec);
      if (!rec) continue;
      const docId = `surah_${rec.surahNumber}`;
      const ref = doc(db, 'users', uid, 'surahProgress', docId);
      if (existingProgressIds.has(docId)) {
        batch.update(ref, {
          surahName: rec.surahName,
          bestAccuracy: rec.bestAccuracy,
          bestStars: rec.bestStars,
          attemptsCount: rec.attemptsCount,
          lastMode: rec.lastMode,
          lastPracticedAt: rec.lastPracticedAt,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          ownerId: uid,
          surahNumber: rec.surahNumber,
          surahName: rec.surahName,
          bestAccuracy: rec.bestAccuracy,
          bestStars: rec.bestStars,
          attemptsCount: rec.attemptsCount,
          lastMode: rec.lastMode,
          lastPracticedAt: rec.lastPracticedAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      opCount++;
      if (opCount >= 400) break;
    }

    for (const item of history.slice(0, 30)) {
      if (opCount >= 450) break;
      const sessionId = toValidSessionId(item.id);
      if (existingSessionIds.has(sessionId)) continue;
      const surahNumber =
        Number.isInteger(item.surahNumber) && item.surahNumber >= 1 && item.surahNumber <= 114
          ? item.surahNumber
          : 1;
      const ref = doc(db, 'users', uid, 'practiceSessions', sessionId);
      batch.set(ref, {
        ownerId: uid,
        sessionId,
        timestamp: Math.max(1, Math.round(item.timestamp || Date.now())),
        surahNumber,
        surahName: getSurahIndonesianName(surahNumber, item.surahName),
        verseRange: (item.verseRange || '1–1').slice(0, 32),
        mode: item.mode === 'live' ? 'live' : 'rekam',
        method: item.method === 'standar' ? 'standar' : 'wafa',
        accuracy: Math.max(0, Math.min(100, Math.round(item.accuracy || 0))),
        mistakesCount: Math.max(0, Math.min(5000, Math.round(item.mistakesCount || 0))),
        forgottenCount: Math.max(0, Math.min(5000, Math.round(item.forgottenCount || 0))),
        summary: (item.summary || 'Evaluasi bacaan selesai.').slice(0, 2000),
        createdAt: serverTimestamp(),
      });
      opCount++;
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function deletePracticeSessionFromCloud(
  uid: string,
  sessionId: string
): Promise<void> {
  const safeId = toValidSessionId(sessionId);
  const path = `users/${uid}/practiceSessions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'practiceSessions', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function clearCloudPracticeSessions(uid: string): Promise<void> {
  const path = `users/${uid}/practiceSessions`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'practiceSessions'),
        where('ownerId', '==', uid),
        limit(40)
      )
    );
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
