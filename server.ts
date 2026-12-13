import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, Modality, ThinkingLevel, Type } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import type { LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface VersePayload {
  number: number;
  arabic: string;
  transliteration?: string;
}

interface ChildProfilePayload {
  name?: string;
  gender?: 'laki' | 'perempuan';
  grade?: number;
}

const BISMILLAH_PREFIX_RE =
  /^بِسْمِ\s+[ٱا]لل[\u064E\u0651]*هِ\s+[ٱا]لرَّحْمَٰ?نِ\s+[ٱا]لرَّحِيمِ\s+/u;

function stripLeadingBismillah(
  surahNumber: number,
  verseNumber: number,
  arabicText: string
): string {
  if (surahNumber === 1 || surahNumber === 9 || verseNumber !== 1) {
    return arabicText;
  }
  return arabicText.replace(BISMILLAH_PREFIX_RE, '').trim();
}

function formatChildAddressing(profile?: ChildProfilePayload): {
  childDesc: string;
  callName: string;
} {
  const isGirl = profile?.gender === 'perempuan';
  const cleanName = profile?.name?.trim();
  const childDesc = `${isGirl ? 'anak perempuan' : 'anak laki-laki'}${
    cleanName ? ` bernama ${cleanName}` : ''
  }`;
  const callName = cleanName || (isGirl ? 'Ananda shalihah' : 'Ananda shalih');
  return { childDesc, callName };
}

function isRetryableApiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

function toFriendlyIndonesianError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (raw.includes('503') || raw.includes('UNAVAILABLE') || raw.includes('high demand')) {
    return 'Layanan penyimak AI sedang sibuk sementara. Silakan tunggu beberapa detik lalu tekan Periksa lagi.';
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'Permintaan sedang sangat padat (batas kuota sementara tercapai). Silakan coba beberapa saat lagi.';
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('PERMISSION_DENIED')) {
    return 'Konfigurasi kunci API Gemini belum valid. Periksa pengaturan Secrets di AI Studio.';
  }
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } };
      if (parsed?.error?.message) {
        return `${fallback}: ${parsed.error.message}`;
      }
    } catch {
      // ignore json parse failure
    }
  }
  return raw || fallback;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isRetryableApiError(err) || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 900 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
});

app.get('/api/surah/:number', async (req, res) => {
  const num = Number(req.params.number);
  if (!Number.isInteger(num) || num < 1 || num > 114) {
    res.status(400).json({ error: 'Nomor surah harus antara 1 sampai 114.' });
    return;
  }

  try {
    const upstream = await fetch(
      `https://api.alquran.cloud/v1/surah/${num}/editions/quran-uthmani,id.indonesian`
    );
    if (!upstream.ok) {
      res.status(502).json({ error: 'Gagal mengambil data surah dari layanan mushaf.' });
      return;
    }
    const payload = await upstream.json();
    const arabicData = payload?.data?.[0];
    const idData = payload?.data?.[1];
    if (!arabicData || !idData || !Array.isArray(arabicData.ayahs)) {
      res.status(502).json({ error: 'Format data surah tidak sesuai.' });
      return;
    }

    const verses = arabicData.ayahs.map(
      (ayah: { numberInSurah: number; text: string }, idx: number) => ({
        number: ayah.numberInSurah,
        arabic: stripLeadingBismillah(num, ayah.numberInSurah, ayah.text),
        translation: idData.ayahs?.[idx]?.text ?? '',
      })
    );

    res.json({
      number: arabicData.number,
      nameArabic: arabicData.name,
      nameIndonesian: arabicData.englishName,
      meaningIndonesian: arabicData.englishNameTranslation,
      revelationType: arabicData.revelationType === 'Medinan' ? 'Madaniyah' : 'Makkiyah',
      totalVerses: arabicData.numberOfAyahs,
      verses,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan jaringan.';
    res.status(500).json({ error: `Tidak dapat memuat surah: ${message}` });
  }
});

app.get('/api/juz/:number', async (req, res) => {
  const juzNum = Number(req.params.number);
  if (!Number.isInteger(juzNum) || juzNum < 1 || juzNum > 30) {
    res.status(400).json({ error: 'Nomor Juz harus antara 1 sampai 30.' });
    return;
  }

  try {
    const [arabicRes, idRes] = await Promise.all([
      fetch(`https://api.alquran.cloud/v1/juz/${juzNum}/quran-uthmani`),
      fetch(`https://api.alquran.cloud/v1/juz/${juzNum}/id.indonesian`),
    ]);

    if (!arabicRes.ok || !idRes.ok) {
      res.status(502).json({ error: 'Gagal mengambil data Juz dari layanan mushaf.' });
      return;
    }

    const arabicPayload = await arabicRes.json();
    const idPayload = await idRes.json();
    const arabicAyahs = arabicPayload?.data?.ayahs;
    const idAyahs = idPayload?.data?.ayahs;

    if (!Array.isArray(arabicAyahs)) {
      res.status(502).json({ error: 'Format data Juz tidak sesuai.' });
      return;
    }

    const verses = arabicAyahs.map(
      (
        ayah: {
          numberInSurah: number;
          text: string;
          surah?: { number: number; name: string; englishName: string };
        },
        idx: number
      ) => {
        const surahNumber = ayah.surah?.number ?? 1;
        return {
          number: ayah.numberInSurah,
          arabic: stripLeadingBismillah(surahNumber, ayah.numberInSurah, ayah.text),
          translation: idAyahs?.[idx]?.text ?? '',
          surahNumber,
          surahNameArabic: ayah.surah?.name ?? '',
          surahNameIndonesian: ayah.surah?.englishName ?? '',
        };
      }
    );

    res.json({
      number: juzNum,
      verses,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan jaringan.';
    res.status(500).json({ error: `Tidak dapat memuat Juz ${juzNum}: ${message}` });
  }
});

app.post('/api/recitation/analyze', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY belum tersedia di konfigurasi server.' });
    return;
  }

  const { audioBase64, mimeType, surahName, surahNumber, verses, method, childProfile } =
    req.body as {
      audioBase64?: string;
      mimeType?: string;
      surahName?: string;
      surahNumber?: number;
      verses?: VersePayload[];
      method?: 'wafa' | 'standar';
      childProfile?: ChildProfilePayload;
    };

  if (!audioBase64 || !mimeType || !Array.isArray(verses) || verses.length === 0) {
    res.status(400).json({ error: 'Data audio dan ayat target wajib dikirimkan.' });
    return;
  }

  const isWafa = (method ?? 'wafa') === 'wafa';
  const { childDesc, callName } = formatChildAddressing(childProfile);
  const referenceBlock = verses
    .map((v) => `Ayat ${v.number}: ${v.arabic}`)
    .join('\n');

  const wafaGuidance = isWafa
    ? `\nPendekatan Khusus METODE WAFA (Pembelajaran Al-Qur'an Otak Kanan):
- Evaluasi ketepatan pelafalan menggunakan standar tilawah Metode Wafa:
  1. Irama / Nada Hijaz khas Wafa (pola alunan Datar – Naik – Turun yang syahdu, ritmis, dan terjaga ketukannya). Catat apakah pembaca sudah menjaga alunan nada dengan stabil tanpa terburu-buru.
  2. Ketepatan Makharijul Huruf dan Sifatul Huruf (jangan sampai mengejar nada Hijaz justru mengorbankan kejelasan huruf seperti ت/ط, س/ش/ص, ذ/ز/ظ, ع/ء, ح/هـ).
  3. Kaidah Tajwid & Ghorib (Ghunnah, Mad, Ikhfa, Idgham, Qalqalah, serta bacaan Ghorib seperti Saktah, Imalah, Isymam, Naql, Tashil bila terdapat pada ayat).
- Gunakan bahasa bimbingan yang hangat, menyemangati (pendekatan otak kanan), dan isi field "wafaFeedback" dengan catatan khusus tentang nada Hijaz serta makhraj/ghorib.`
    : '';

  const prompt = `Anda adalah seorang Ustadz pembimbing Tahfidz dan Tajwid Al-Qur'an${
    isWafa ? ' bersertifikat Metode Wafa (YAQIN)' : ''
  } yang sangat sabar, ceria, ramah anak, dan ahli membimbing ${childDesc}.

Sapa anak dengan panggilan hangat "${callName}".
Pengguna baru saja merekam bacaan Al-Qur'an untuk Surah ${surahName ?? ''} (Surah ke-${surahNumber ?? '-'}).
Berikut adalah teks mushaf rujukan yang seharusnya dibaca oleh pengguna:
${referenceBlock}
${wafaGuidance}

Tugas Anda:
1. Dengarkan audio rekaman bacaan pengguna secara cermat dari awal hingga akhir.
2. Transkripsikan apa yang benar-benar terdengar diucapkan oleh pengguna dalam huruf Arab (detectedTranscriptArabic). Jika audio hening, tidak terdengar bacaan Al-Qur'an, atau hanya noise, nyatakan dengan jujur dan beri skor 0.
3. Bandingkan bacaan audio tersebut kata demi kata terhadap setiap ayat rujukan di atas:
   - "benar": kata diucapkan tepat secara makhraj, harakat, dan tajwid dasar.
   - "salah_baca": huruf tertukar, harakat keliru (misal fathah dibaca kasrah), atau lafal salah.
   - "salah_tajwid": panjang-pendek (mad) keliru nyata, ghunnah/idgham/ikhfa/qalqalah/ghorib terlewat.
   - "terlupa": kata atau bagian ayat yang dilewati, berhenti mendadak karena lupa, atau tidak dibaca sama sekali.
   - "tertukar": kata yang dibaca berasal dari ayat lain / tertukar urutannya.
4. Untuk setiap ayat target, buat evaluasi per kata pada "words" sesuai urutan kata pada ayat rujukan (setiap "expectedArabic" harus persis kata dari teks rujukan).
5. Jika ada kata atau ayat yang terlupa/terlewat ("terlupa" atau "belum_dibaca"), isi daftar "forgottenReminders" dengan pengingat konkret berupa frasa Arab yang terlewat dan petunjuk kata awal untuk membantu anak mengingat kembali hafalannya.
6. Semua catatan koreksi ("summary", "correctionNote", "clueText", "explanation", "tajwidTips", dan "wafaFeedback") wajib menggunakan Bahasa Indonesia yang hangat, positif, menyemangati, dan sederhana agar mudah dipahami anak (selalu puji usaha yang sudah benar terlebih dahulu sebelum mengoreksi).`;

  try {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallAccuracy: {
                type: Type.INTEGER,
                description: 'Persentase ketepatan bacaan 0 sampai 100.',
              },
              summary: {
                type: Type.STRING,
                description: 'Ringkasan evaluasi bacaan dalam Bahasa Indonesia.',
              },
              detectedTranscriptArabic: {
                type: Type.STRING,
                description: 'Transkripsi huruf Arab dari bacaan yang terdengar pada audio.',
              },
              verseEvaluations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    verseNumber: { type: Type.INTEGER },
                    status: {
                      type: Type.STRING,
                      description: 'Salah satu dari: benar, perlu_perbaikan, terlupa, belum_dibaca',
                    },
                    words: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          expectedArabic: { type: Type.STRING },
                          heardArabic: { type: Type.STRING },
                          status: {
                            type: Type.STRING,
                            description: 'Salah satu dari: benar, salah_baca, salah_tajwid, terlupa, tertukar',
                          },
                          correctionNote: { type: Type.STRING },
                        },
                        required: ['expectedArabic', 'heardArabic', 'status', 'correctionNote'],
                      },
                    },
                  },
                  required: ['verseNumber', 'status', 'words'],
                },
              },
              forgottenReminders: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    verseNumber: { type: Type.INTEGER },
                    missedPhraseArabic: { type: Type.STRING },
                    clueText: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: ['verseNumber', 'missedPhraseArabic', 'clueText', 'explanation'],
                },
              },
              tajwidTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              wafaFeedback: {
                type: Type.OBJECT,
                properties: {
                  hijazRhythmNote: {
                    type: Type.STRING,
                    description:
                      'Evaluasi keselarasan irama/nada Hijaz (Datar, Naik, Turun) dan tempo ketukan ala Metode Wafa.',
                  },
                  makhrajAndGhoribNote: {
                    type: Type.STRING,
                    description:
                      'Catatan ketepatan makhraj huruf dan kaidah ghorib/tajwid khas Metode Wafa.',
                  },
                },
                required: ['hijazRhythmNote', 'makhrajAndGhoribNote'],
              },
            },
            required: [
              'overallAccuracy',
              'summary',
              'detectedTranscriptArabic',
              'verseEvaluations',
              'forgottenReminders',
              'tajwidTips',
              'wafaFeedback',
            ],
          },
        },
      })
    );

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as {
      overallAccuracy?: number;
      summary?: string;
      detectedTranscriptArabic?: string;
      verseEvaluations?: unknown[];
      forgottenReminders?: unknown[];
      tajwidTips?: unknown[];
      wafaFeedback?: { hijazRhythmNote?: string; makhrajAndGhoribNote?: string };
    };

    const accuracy = Math.max(0, Math.min(100, Math.round(Number(parsed.overallAccuracy ?? 0))));
    res.json({
      overallAccuracy: accuracy,
      summary: parsed.summary ?? 'Evaluasi bacaan selesai.',
      detectedTranscriptArabic: parsed.detectedTranscriptArabic ?? '',
      verseEvaluations: Array.isArray(parsed.verseEvaluations) ? parsed.verseEvaluations : [],
      forgottenReminders: Array.isArray(parsed.forgottenReminders) ? parsed.forgottenReminders : [],
      tajwidTips: Array.isArray(parsed.tajwidTips) ? parsed.tajwidTips : [],
      wafaFeedback: parsed.wafaFeedback,
    });
  } catch (err) {
    console.error('Error analyzing recitation:', err);
    const status = isRetryableApiError(err) ? 503 : 500;
    res.status(status).json({
      error: toFriendlyIndonesianError(err, 'Gagal menganalisis rekaman suara'),
    });
  }
});

app.post('/api/tts', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'GEMINI_API_KEY belum tersedia di konfigurasi server.' });
    return;
  }

  const { text, style, voiceName, method } = req.body as {
    text?: string;
    style?: string;
    voiceName?: string;
    method?: 'wafa' | 'standar';
  };

  if (!text || !text.trim()) {
    res.status(400).json({ error: 'Teks untuk audio pengingat wajib diisi.' });
    return;
  }

  const defaultStyle =
    (method ?? 'wafa') === 'wafa'
      ? 'Warm, rhythmic Quran teacher reciting Arabic in gentle Hijaz cadence (Datar-Naik-Turun melody of Metode Wafa), crystal clear makhraj and tartil harakat, calm Indonesian guidance when present'
      : 'Calm, clear, measured Quran teacher reciting Arabic tartil and gentle Indonesian guidance';

  try {
    const response = await withRetry(() =>
      ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: style ?? defaultStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voiceName ?? 'Charon',
              },
            },
          },
        },
      })
    );

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64Audio) {
      res.status(502).json({ error: 'Audio pengingat tidak dihasilkan oleh model.' });
      return;
    }

    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
    });
  } catch (err) {
    console.error('Error generating TTS:', err);
    const status = isRetryableApiError(err) ? 503 : 500;
    res.status(status).json({
      error: toFriendlyIndonesianError(err, 'Gagal membuat audio pengingat'),
    });
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const urlPath = request.url?.split('?')[0];
  if (urlPath === '/api/live') {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  }
});

wss.on('connection', (clientWs: WebSocket) => {
  let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
  let isClosing = false;

  const safeSend = (payload: Record<string, unknown>) => {
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(JSON.stringify(payload));
    }
  };

  clientWs.on('message', async (rawData) => {
    try {
      const msg = JSON.parse(rawData.toString()) as {
        type: string;
        surahName?: string;
        versesText?: string;
        method?: 'wafa' | 'standar';
        childProfile?: ChildProfilePayload;
        audio?: string;
        hintContext?: string;
      };

      if (msg.type === 'setup') {
        if (!process.env.GEMINI_API_KEY) {
          safeSend({ type: 'error', message: 'GEMINI_API_KEY belum diatur di server.' });
          return;
        }

        if (liveSession) {
          try {
            liveSession.close();
          } catch {
            // ignore close error
          }
          liveSession = null;
        }

        const isWafa = (msg.method ?? 'wafa') === 'wafa';
        const { childDesc, callName } = formatChildAddressing(msg.childProfile);
        const wafaLiveRule = isWafa
          ? `\nPendekatan Metode Wafa:
- Bimbing dengan pendekatan otak kanan yang positif, hangat, dan menggembirakan.
- Gunakan irama Hijaz yang syahdu (pola nada Datar – Naik – Turun) saat memberi contoh perbaikan atau memancing hafalan, sambil tetap menjaga ketepatan makhraj, harakat, tajwid, dan ghorib.`
          : '';

        const systemInstruction = `Anda adalah Ustadz pembimbing Tasmi' & Tahfidz Al-Qur'an${
          isWafa ? ' dengan Metode Wafa' : ''
        } yang sabar, ceria, dan sangat akrab membimbing ${childDesc}.
Sapa anak dengan ramah menggunakan panggilan "${callName}".
Pengguna sedang menyetorkan bacaan/hafalan Surah ${msg.surahName ?? 'Al-Qur\'an'} dengan teks rujukan berikut:
${msg.versesText ?? ''}
${wafaLiveRule}

Aturan membimbing:
1. Dengarkan bacaan Al-Qur'an anak dengan seksama. Jika bacaan benar dan mengalir, biarkan anak melanjutkan bacaannya tanpa memotong.
2. Jika anak SALAH membaca kata, harakat, atau panjang-pendek (tajwid) secara nyata, sela dengan lembut dan penuh semangat lalu sebutkan lafal yang benar dalam bahasa Arab beserta koreksi singkat yang mudah dipahami.
3. Jika anak TERLUPA, ragu-ragu, atau terdiam cukup lama, segera bantu mengingatkan dengan membacakan 2 sampai 4 kata lanjutan berikutnya dalam bahasa Arab yang jelas agar anak dapat menyambung hafalannya.
4. Selalu beri semangat positif agar anak senang dan percaya diri membaca Al-Qur'an.`;

        liveSession = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Charon' },
              },
            },
            systemInstruction,
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              if (isClosing) return;
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeSend({
                  type: 'input_transcript',
                  text: content.inputTranscription.text,
                });
              }
              if (content?.outputTranscription?.text) {
                safeSend({
                  type: 'output_transcript',
                  text: content.outputTranscription.text,
                });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeSend({
                    type: 'audio',
                    audio: part.inlineData.data,
                  });
                }
              }
              if (content?.interrupted) {
                safeSend({ type: 'interrupted' });
              }
              if (content?.turnComplete) {
                safeSend({ type: 'turn_complete' });
              }
            },
            onerror: (err: unknown) => {
              safeSend({
                type: 'error',
                message: toFriendlyIndonesianError(err, 'Koneksi Live API terputus'),
              });
            },
            onclose: () => {
              if (!isClosing) {
                safeSend({ type: 'session_closed' });
              }
            },
          },
        });

        safeSend({ type: 'ready' });
        return;
      }

      if (msg.type === 'audio' && msg.audio && liveSession) {
        liveSession.sendRealtimeInput({
          audio: {
            data: msg.audio,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
        return;
      }

      if (msg.type === 'hint' && liveSession) {
        liveSession.sendRealtimeInput({
          text:
            msg.hintContext ||
            'Pengguna sedang lupa lanjutan ayatnya. Mohon segera bacakan 3 kata penyambung berikutnya dari posisi bacaan terakhir sebagai pengingat.',
        });
        return;
      }
    } catch (err) {
      safeSend({
        type: 'error',
        message: toFriendlyIndonesianError(err, 'Kesalahan pada sesi simak langsung'),
      });
    }
  });

  clientWs.on('close', () => {
    isClosing = true;
    if (liveSession) {
      try {
        liveSession.close();
      } catch {
        // ignore
      }
      liveSession = null;
    }
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
