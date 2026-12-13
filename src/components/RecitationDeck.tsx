import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Download,
  Loader2,
  Mic,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Square,
  Upload,
} from 'lucide-react';
import type {
  ChildProfile,
  RecitationAnalysis,
  RecitationMethod,
  Surah,
  Verse,
} from '../types/quran';
import {
  base64Pcm16ToFloat32,
  blobToBase64,
  float32ToBase64Pcm16,
  formatDuration,
  getExtensionFromMime,
} from '../utils/audio';

const MAX_AUDIO_BYTES = 18 * 1024 * 1024;

interface RecitationDeckProps {
  selectedSurah: Surah;
  targetVerses: Verse[];
  activeJuzNumber: number | null;
  childProfile: ChildProfile;
  recitationMethod: RecitationMethod;
  onChangeRecitationMethod: (method: RecitationMethod) => void;
  isAnalyzing: boolean;
  analyzeError: string | null;
  isPlayingHint: boolean;
  onAnalyzeAudio: (audioBase64: string, mimeType: string) => Promise<void>;
  onRequestQuickHint: (verse: Verse) => Promise<void>;
  onPlayToneSample: (tone: 'datar' | 'naik' | 'turun') => Promise<void>;
  playingTone: 'datar' | 'naik' | 'turun' | null;
  onSaveLiveSession: (summary: string, transcriptCount: number) => void;
  onResetAnalysis: () => void;
  latestAnalysis: RecitationAnalysis | null;
}

type DeckMode = 'rekam' | 'live';

interface LiveMessageItem {
  id: string;
  sender: 'pengguna' | 'ustadz';
  text: string;
}

export function RecitationDeck({
  selectedSurah,
  targetVerses,
  activeJuzNumber,
  childProfile,
  recitationMethod,
  onChangeRecitationMethod,
  isAnalyzing,
  analyzeError,
  isPlayingHint,
  onAnalyzeAudio,
  onRequestQuickHint,
  onPlayToneSample,
  playingTone,
  onSaveLiveSession,
  onResetAnalysis,
  latestAnalysis,
}: RecitationDeckProps) {
  const [mode, setMode] = useState<DeckMode>('rekam');

  // Recorded mode state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>('audio/webm');
  const [isPlayingBack, setIsPlayingBack] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [hintVerseIndex, setHintVerseIndex] = useState(0);

  // Live mode state
  const [liveStatus, setLiveStatus] = useState<
    'idle' | 'connecting' | 'active' | 'error'
  >('idle');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTranscripts, setLiveTranscripts] = useState<LiveMessageItem[]>([]);
  const [liveDuration, setLiveDuration] = useState(0);
  const [isLiveModelSpeaking, setIsLiveModelSpeaking] = useState(false);

  // Refs for recorder & waveform
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const waveformCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Refs for Live WebSocket & PCM audio
  const wsRef = useRef<WebSocket | null>(null);
  const liveInputCtxRef = useRef<AudioContext | null>(null);
  const liveOutputCtxRef = useRef<AudioContext | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const liveTimerRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeOutputSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const liveGainRef = useRef<GainNode | null>(null);
  const liveActiveFlagRef = useRef<boolean>(false);

  useEffect(() => {
    setHintVerseIndex(0);
    // Reset stale live session when switching target Surah or verse range
    if (liveActiveFlagRef.current) {
      cleanupLiveSession();
      setLiveStatus('idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSurah.number, targetVerses.length]);

  useEffect(() => {
    // Clear previous surah recording so old audio isn't evaluated against a new surah
    if (audioPlayerRef.current) {
      audioPlayerRef.current.onended = null;
      audioPlayerRef.current.ontimeupdate = null;
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordSeconds(0);
    setIsPlayingBack(false);
    setPlaybackProgress(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSurah.number]);

  useEffect(() => {
    return () => {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
      cleanupRecorder();
      cleanupLiveSession();
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const drawIdleWaveform = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, width, height);

    const bars = 42;
    const gap = width / bars;
    ctx.fillStyle = '#CBD5E1';
    for (let i = 0; i < bars; i++) {
      const barH = 4;
      const x = i * gap + gap * 0.25;
      const y = (height - barH) / 2;
      ctx.fillRect(x, y, Math.max(2, gap * 0.5), barH);
    }
  };

  useEffect(() => {
    if (!isRecording) {
      drawIdleWaveform();
    }
  }, [isRecording, mode]);

  const startWaveformLoop = () => {
    const canvas = canvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      analyser.getByteFrequencyData(dataArray);
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, width, height);

      const bars = 42;
      const step = Math.max(1, Math.floor(bufferLength / bars));
      const gap = width / bars;

      for (let i = 0; i < bars; i++) {
        const val = dataArray[i * step] ?? 0;
        const normalized = val / 255;
        const barH = Math.max(4, normalized * (height - 14));
        const x = i * gap + gap * 0.25;
        const y = (height - barH) / 2;
        ctx.fillStyle = normalized > 0.45 ? '#0D6E5B' : '#64748B';
        ctx.fillRect(x, y, Math.max(2, gap * 0.5), barH);
      }

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
  };

  const cleanupRecorder = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (waveformCtxRef.current) {
      waveformCtxRef.current.close().catch(() => {});
      waveformCtxRef.current = null;
    }
    analyserRef.current = null;
  };

  const resetPlaybackElement = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.onended = null;
      audioPlayerRef.current.ontimeupdate = null;
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    setIsPlayingBack(false);
    setPlaybackProgress(0);
  };

  const handleStartRecording = async () => {
    setMicError(null);
    onResetAnalysis();
    resetPlaybackElement();

    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }
    setRecordedBlob(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError(
        'Browser ini tidak mendukung perekaman mikrofon langsung. Silakan gunakan tombol Unggah.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      // Setup analyser for visual waveform
      const audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      waveformCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      analyserRef.current = analyser;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedType = preferredTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || supportedType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setRecordedMime(mimeType.split(';')[0]);
        setRecordedUrl(url);
        cleanupRecorder();
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      startWaveformLoop();

      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      cleanupRecorder();
      const message =
        err instanceof Error
          ? err.message
          : 'Izin mikrofon ditolak atau perangkat audio tidak ditemukan.';
      setMicError(
        `Tidak dapat mengakses mikrofon (${message}). Anda juga dapat menggunakan tombol Unggah Audio.`
      );
    }
  };

  const handleStopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleResetRecording = () => {
    resetPlaybackElement();
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordSeconds(0);
    onResetAnalysis();
  };

  const handleTogglePlayback = () => {
    if (!recordedUrl) return;
    if (!audioPlayerRef.current) {
      const audio = new Audio(recordedUrl);
      audioPlayerRef.current = audio;
      audio.ontimeupdate = () => {
        if (audio.duration && Number.isFinite(audio.duration)) {
          setPlaybackProgress((audio.currentTime / audio.duration) * 100);
        }
      };
      audio.onended = () => {
        setIsPlayingBack(false);
        setPlaybackProgress(0);
      };
    }

    const player = audioPlayerRef.current;
    if (isPlayingBack) {
      player.pause();
      setIsPlayingBack(false);
    } else {
      player
        .play()
        .then(() => setIsPlayingBack(true))
        .catch(() => setIsPlayingBack(false));
    }
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_AUDIO_BYTES) {
      setMicError(
        'Ukuran file audio maksimal 18 MB. Potong rekaman menjadi lebih singkat per beberapa ayat.'
      );
      return;
    }
    setMicError(null);
    onResetAnalysis();
    resetPlaybackElement();
    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
    }
    const url = URL.createObjectURL(file);
    setRecordedBlob(file);
    setRecordedMime(file.type ? file.type.split(';')[0] : 'audio/mpeg');
    setRecordedUrl(url);
    setRecordSeconds(0);
  };

  const handleAnalyzeClick = async () => {
    if (!recordedBlob) return;
    if (recordedBlob.size > MAX_AUDIO_BYTES) {
      setMicError(
        'Durasi rekaman terlalu panjang (>18 MB). Silakan rekam rentang ayat yang lebih singkat.'
      );
      return;
    }
    const base64 = await blobToBase64(recordedBlob);
    await onAnalyzeAudio(base64, recordedMime);
  };

  const handleNextHint = async () => {
    if (targetVerses.length === 0) return;
    const verse = targetVerses[hintVerseIndex % targetVerses.length];
    await onRequestQuickHint(verse);
    setHintVerseIndex((prev) => (prev + 1) % targetVerses.length);
  };

  // --- Live API Session Management ---
  const stopAllLivePlayback = () => {
    for (const src of activeOutputSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeOutputSourcesRef.current = [];
    nextStartTimeRef.current = 0;
    setIsLiveModelSpeaking(false);
  };

  const cleanupLiveSession = () => {
    liveActiveFlagRef.current = false;
    if (liveTimerRef.current) {
      window.clearInterval(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    if (liveProcessorRef.current) {
      liveProcessorRef.current.onaudioprocess = null;
      liveProcessorRef.current.disconnect();
      liveProcessorRef.current = null;
    }
    if (liveGainRef.current) {
      liveGainRef.current.disconnect();
      liveGainRef.current = null;
    }
    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach((t) => t.stop());
      liveStreamRef.current = null;
    }
    if (liveInputCtxRef.current) {
      liveInputCtxRef.current.close().catch(() => {});
      liveInputCtxRef.current = null;
    }
    stopAllLivePlayback();
    if (liveOutputCtxRef.current) {
      liveOutputCtxRef.current.close().catch(() => {});
      liveOutputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
  };

  const playPcm24kChunk = (base64Audio: string) => {
    const outCtx = liveOutputCtxRef.current;
    if (!outCtx) return;

    const float32 = base64Pcm16ToFloat32(base64Audio);
    const buffer = outCtx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = outCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(outCtx.destination);

    const startAt = Math.max(outCtx.currentTime, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    setIsLiveModelSpeaking(true);

    activeOutputSourcesRef.current.push(source);
    source.onended = () => {
      activeOutputSourcesRef.current = activeOutputSourcesRef.current.filter(
        (s) => s !== source
      );
      if (activeOutputSourcesRef.current.length === 0) {
        setIsLiveModelSpeaking(false);
      }
    };
  };

  const handleStartLive = async () => {
    setLiveError(null);
    setLiveTranscripts([]);
    setLiveDuration(0);
    setLiveStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      liveStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume();
      }
      if (outputCtx.state === 'suspended') {
        await outputCtx.resume();
      }
      liveInputCtxRef.current = inputCtx;
      liveOutputCtxRef.current = outputCtx;

      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${protocol}://${window.location.host}/api/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        const versesText = targetVerses
          .map((v) => `Ayat ${v.number}: ${v.arabic}`)
          .join('\n');

        ws.send(
          JSON.stringify({
            type: 'setup',
            surahName: selectedSurah.nameIndonesian,
            versesText,
            method: recitationMethod,
            childProfile,
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: {
          type: string;
          text?: string;
          audio?: string;
          message?: string;
        };
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'ready') {
          liveActiveFlagRef.current = true;
          setLiveStatus('active');

          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          const silentGain = inputCtx.createGain();
          silentGain.gain.value = 0;
          liveProcessorRef.current = processor;
          liveGainRef.current = silentGain;

          processor.onaudioprocess = (e) => {
            if (!liveActiveFlagRef.current || ws.readyState !== WebSocket.OPEN) {
              return;
            }
            const channelData = e.inputBuffer.getChannelData(0);
            const base64 = float32ToBase64Pcm16(channelData);
            ws.send(JSON.stringify({ type: 'audio', audio: base64 }));
          };

          source.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(inputCtx.destination);

          liveTimerRef.current = window.setInterval(() => {
            setLiveDuration((prev) => prev + 1);
          }, 1000);
          return;
        }

        if (msg.type === 'audio' && msg.audio) {
          playPcm24kChunk(msg.audio);
          return;
        }

        if (msg.type === 'interrupted') {
          stopAllLivePlayback();
          return;
        }

        if (msg.type === 'input_transcript' && msg.text) {
          setLiveTranscripts((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.sender === 'pengguna') {
              return [
                ...prev.slice(0, -1),
                { ...last, text: `${last.text} ${msg.text}`.trim() },
              ];
            }
            return [
              ...prev,
              { id: `${Date.now()}-u`, sender: 'pengguna', text: msg.text! },
            ];
          });
          return;
        }

        if (msg.type === 'output_transcript' && msg.text) {
          setLiveTranscripts((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.sender === 'ustadz') {
              return [
                ...prev.slice(0, -1),
                { ...last, text: `${last.text} ${msg.text}`.trim() },
              ];
            }
            return [
              ...prev,
              { id: `${Date.now()}-a`, sender: 'ustadz', text: msg.text! },
            ];
          });
          return;
        }

        if (msg.type === 'error') {
          setLiveError(msg.message || 'Terjadi kesalahan pada sesi simak langsung.');
          setLiveStatus('error');
          cleanupLiveSession();
        }
      };

      ws.onerror = () => {
        setLiveError('Koneksi WebSocket ke penyimak langsung gagal.');
        setLiveStatus('error');
        cleanupLiveSession();
      };

      ws.onclose = () => {
        if (liveActiveFlagRef.current) {
          cleanupLiveSession();
          setLiveStatus('idle');
        }
      };
    } catch (err) {
      cleanupLiveSession();
      const message =
        err instanceof Error
          ? err.message
          : 'Mikrofon tidak dapat diakses untuk sesi langsung.';
      setLiveError(message);
      setLiveStatus('error');
    }
  };

  const handleStopLive = () => {
    const count = liveTranscripts.length;
    if (count > 0) {
      const lastUstadz = [...liveTranscripts]
        .reverse()
        .find((m) => m.sender === 'ustadz');
      onSaveLiveSession(
        lastUstadz?.text ||
          `Sesi simak langsung Surah ${selectedSurah.nameIndonesian} selesai.`,
        count
      );
    }
    cleanupLiveSession();
    setLiveStatus('idle');
  };

  const handleSendLiveHintRequest = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'hint',
          hintContext: `Pengguna sedang lupa lanjutan bacaannya pada Surah ${selectedSurah.nameIndonesian}. Mohon langsung sebutkan 3 kata Arab penyambung berikutnya secara lembut dan jelas.`,
        })
      );
    }
  };

  const handleModeSwitch = (nextMode: DeckMode) => {
    if (nextMode === mode) return;
    if (isRecording) handleStopRecording();
    if (liveStatus === 'active' || liveStatus === 'connecting') {
      handleStopLive();
    }
    setMode(nextMode);
  };

  return (
    <aside
      id="panel-rekaman"
      aria-label="Kontrol Rekaman dan Penyimak Suara"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col gap-5 lg:sticky lg:top-22"
    >
      {/* Segmented Mode Switcher */}
      <div className="flex flex-col gap-3">
        <div
          role="tablist"
          aria-label="Mode penyimak bacaan"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'rekam'}
            onClick={() => handleModeSwitch('rekam')}
            className={`py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              mode === 'rekam'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rekam &amp; Koreksi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'live'}
            onClick={() => handleModeSwitch('live')}
            className={`py-2 px-3 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
              mode === 'live'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Simak Langsung
          </button>
        </div>

        {/* Pilihan Metode Pelafalan */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-600">
            Metode Pelafalan &amp; Koreksi
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeRecitationMethod('wafa')}
              className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                recitationMethod === 'wafa'
                  ? 'bg-[#0D6E5B] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Metode Wafa (Hijaz)
            </button>
            <button
              type="button"
              onClick={() => onChangeRecitationMethod('standar')}
              className={`py-1.5 px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                recitationMethod === 'standar'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tartil Standar
            </button>
          </div>
          {recitationMethod === 'wafa' && (
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="font-semibold text-slate-800">
                  Coba Nada Hijaz Wafa
                </span>
                <span>Ketuk untuk dengar</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'datar', label: '1. Datar →' },
                  { id: 'naik', label: '2. Naik ↗' },
                  { id: 'turun', label: '3. Turun ↘' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      onPlayToneSample(t.id as 'datar' | 'naik' | 'turun')
                    }
                    className={`py-1.5 px-2 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      playingTone === t.id
                        ? 'bg-[#0D6E5B] text-white border-[#0D6E5B]'
                        : 'text-[#0D6E5B] bg-white hover:bg-[#0D6E5B]/10 border-slate-200'
                    }`}
                  >
                    {playingTone === t.id ? 'Hentikan ■' : t.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Info Target Setoran Aktif */}
      <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center justify-between gap-2">
        <span className="truncate">
          Target:{' '}
          <strong className="text-slate-900">
            {selectedSurah.nameIndonesian}
          </strong>{' '}
          (Ayat {targetVerses[0]?.number ?? 1}–
          {targetVerses[targetVerses.length - 1]?.number ?? selectedSurah.totalVerses})
        </span>
        {activeJuzNumber && (
          <span className="text-[11px] font-medium text-[#0D6E5B] shrink-0">
            Mode Baca Juz {activeJuzNumber}
          </span>
        )}
      </div>

      {mode === 'rekam' ? (
        <div className="flex flex-col gap-5">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Rekam Setoran Bacaan
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Bacakan ayat yang dipilih dengan suara jelas. Rekaman akan disimak untuk
              mendeteksi salah baca, tajwid, dan ayat yang terlupa.
            </p>
          </div>

          {/* Waveform & Timer Stage */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span className="font-medium">
                {isRecording
                  ? 'Sedang merekam suara...'
                  : recordedBlob
                  ? 'Rekaman siap diputar & diperiksa'
                  : 'Siap merekam'}
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900 text-sm">
                {formatDuration(recordSeconds)}
              </span>
            </div>

            <canvas
              ref={canvasRef}
              width={360}
              height={64}
              className="w-full h-16 rounded-md border border-slate-200/70 bg-slate-50"
            />

            {/* Primary Record Controls */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={handleStartRecording}
                  disabled={isAnalyzing}
                  className="flex-1 h-11 px-4 text-sm font-bold text-white bg-[#0D6E5B] hover:bg-[#095445] border-b-4 border-[#064236] active:border-b-2 active:translate-y-0.5 rounded-lg transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Mic className="w-4 h-4 shrink-0" />
                  <span>{recordedBlob ? 'Rekam Ulang' : 'Mulai Rekam'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRecording}
                  className="flex-1 h-11 px-4 text-sm font-bold text-white bg-red-600 hover:bg-red-700 border-b-4 border-red-800 active:border-b-2 active:translate-y-0.5 rounded-lg transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current shrink-0" />
                  <span>Hentikan Rekaman</span>
                </button>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleUploadAudio}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isRecording || isAnalyzing}
                title="Unggah rekaman suara yang sudah ada"
                className="h-11 px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Unggah</span>
              </button>
            </div>
          </div>

          {micError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{micError}</span>
            </div>
          )}

          {/* Playback & Evaluate Block */}
          {recordedUrl && !isRecording && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-700">
                  Putar Rekaman Saya
                </span>
                <div className="flex items-center gap-2">
                  <a
                    href={recordedUrl}
                    download={`tasmi-${selectedSurah.nameIndonesian.toLowerCase()}.${getExtensionFromMime(
                      recordedMime
                    )}`}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Simpan</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleResetRecording}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleTogglePlayback}
                  aria-label={isPlayingBack ? 'Jeda rekaman' : 'Putar rekaman'}
                  className="w-10 h-10 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-800 shrink-0 cursor-pointer"
                >
                  {isPlayingBack ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" />
                  )}
                </button>
                <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0D6E5B] transition-all duration-150"
                    style={{ width: `${playbackProgress}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleAnalyzeClick}
                disabled={isAnalyzing}
                className="w-full h-11 px-4 text-sm font-bold text-white bg-[#0284C7] hover:bg-[#0369A1] border-b-4 border-[#075985] active:border-b-2 active:translate-y-0.5 rounded-lg transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Ustadz Sedang Menyimak...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Periksa &amp; Raih Bintang</span>
                  </>
                )}
              </button>
            </div>
          )}

          {analyzeError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{analyzeError}</span>
            </div>
          )}

          {/* Pengingat Suara jika Lupa */}
          <div className="pt-3 border-t border-slate-200 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">
                Butuh Pancingan Hafalan?
              </span>
              <span className="text-xs font-mono-tabular text-slate-500">
                Ayat {targetVerses[hintVerseIndex % Math.max(1, targetVerses.length)]?.number ?? 1}
              </span>
            </div>
            <button
              type="button"
              onClick={handleNextHint}
              disabled={targetVerses.length === 0}
              className="w-full h-10 px-4 text-sm font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {isPlayingHint ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <BellRing className="w-4 h-4 shrink-0" />
              )}
              <span>
                {isPlayingHint ? 'Hentikan Pengingat' : 'Ingatkan Awal Ayat (Suara)'}
              </span>
            </button>
          </div>

          {latestAnalysis && (
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>Evaluasi terbaru tersedia di bawah</span>
              <a
                href="#koreksi"
                className="font-semibold text-[#0D6E5B] hover:underline"
              >
                Lihat Detail Koreksi
              </a>
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: SIMAK LANGSUNG (LIVE API) */
        <div className="flex flex-col gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Simak Langsung (Tasmi&apos; Real-Time)
            </h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Mulai sesi suara dua arah. Ustadz penyimak akan mendengarkan bacaan Anda
              secara langsung dan menyela dengan lembut bila ada yang keliru atau terlupa.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 flex items-center gap-2">
                {liveStatus === 'active' && (
                  <Radio className="w-3.5 h-3.5 text-[#0D6E5B]" />
                )}
                <span>
                  {liveStatus === 'idle' && 'Sesi langsung belum aktif'}
                  {liveStatus === 'connecting' && 'Menghubungkan ke penyimak...'}
                  {liveStatus === 'active' &&
                    (isLiveModelSpeaking
                      ? 'Ustadz sedang memberi pengingat...'
                      : 'Sedang menyimak bacaan Anda')}
                  {liveStatus === 'error' && 'Koneksi terhenti'}
                </span>
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {formatDuration(liveDuration)}
              </span>
            </div>

            {liveStatus === 'idle' || liveStatus === 'error' ? (
              <button
                type="button"
                onClick={handleStartLive}
                className="w-full h-11 px-4 text-sm font-medium text-white bg-[#0D6E5B] hover:bg-[#095445] rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>Mulai Simak Langsung</span>
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleSendLiveHintRequest}
                  disabled={liveStatus !== 'active'}
                  className="w-full h-10 px-4 text-sm font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <BellRing className="w-4 h-4 shrink-0" />
                  <span>Saya Lupa, Beri Pengingat</span>
                </button>
                <button
                  type="button"
                  onClick={handleStopLive}
                  className="w-full h-10 px-4 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current shrink-0" />
                  <span>Akhiri Sesi Simak</span>
                </button>
              </div>
            )}
          </div>

          {liveError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{liveError}</span>
            </div>
          )}

          {/* Live Transcript Box */}
          <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70 max-h-64 overflow-y-auto flex flex-col gap-2.5">
            <span className="text-xs font-medium text-slate-500">
              Catatan Suara Langsung
            </span>
            {liveTranscripts.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Transkrip bacaan dan pengingat Ustadz akan muncul di sini saat sesi berjalan.
              </p>
            ) : (
              liveTranscripts.map((item) => (
                <div
                  key={item.id}
                  className={`p-2.5 rounded-lg text-xs leading-relaxed ${
                    item.sender === 'ustadz'
                      ? 'bg-white border border-slate-200 text-slate-900'
                      : 'bg-[#0D6E5B]/10 text-slate-900'
                  }`}
                >
                  <span className="font-semibold block mb-0.5 text-[11px] text-slate-500">
                    {item.sender === 'ustadz' ? 'Pembimbing Tasmi\'' : 'Bacaan Anda'}
                  </span>
                  <span dir="auto">{item.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
