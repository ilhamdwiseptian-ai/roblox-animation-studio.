import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Video, X } from 'lucide-react';
import { CharacterProfile, StudioProject } from '../types/studio';
import { ProceduralBgm } from '../lib/audioEngine';
import { requestElevenLabsSpeech } from '../lib/apiClient';
import {
  formatTimecode,
  getProjectDuration,
  getSceneAtTime,
  getTransitionEffect,
} from '../lib/studioMath';
import { Viewport3DHandle } from './Viewport3D';

interface ExportModalProps {
  open: boolean;
  project: StudioProject;
  characters: CharacterProfile[];
  viewportRef: React.RefObject<Viewport3DHandle | null>;
  onSyncPlayheadForExport: (time: number) => void;
  onClose: () => void;
}

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export function ExportModal({
  open,
  project,
  characters,
  viewportRef,
  onSyncPlayheadForExport,
  onClose,
}: ExportModalProps) {
  const [includeSubtitles, setIncludeSubtitles] = useState(true);
  const [includeBgm, setIncludeBgm] = useState(project.bgmEnabled);
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadExt, setDownloadExt] = useState('webm');
  const [errorMsg, setErrorMsg] = useState('');

  const cancelRef = useRef(false);
  const bgmRef = useRef<ProceduralBgm | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const totalDuration = getProjectDuration(project.scenes);
  const mimeType = pickSupportedMimeType();
  const canRecord =
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    'captureStream' in HTMLCanvasElement.prototype;

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      recorderRef.current?.stop();
      bgmRef.current?.stop();
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  if (!open) return null;

  const stopExport = () => {
    cancelRef.current = true;
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    bgmRef.current?.stop();
    setExporting(false);
    setStatusMsg('Ekspor dibatalkan.');
  };

  const startExport = async () => {
    const glCanvas = viewportRef.current?.getWebGLCanvas();
    if (!glCanvas) {
      setErrorMsg('Viewport 3D belum siap. Pastikan Anda berada di halaman Studio.');
      return;
    }
    if (!canRecord) {
      setErrorMsg('Browser ini belum mendukung perekaman video MediaRecorder.');
      return;
    }

    setErrorMsg('');
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    cancelRef.current = false;
    setExporting(true);
    setProgress(0);
    setStatusMsg('Menyiapkan perekam video...');

    const width = project.aspectRatio === '9:16' ? 720 : 1280;
    const height = project.aspectRatio === '9:16' ? 1280 : 720;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const ctx = outCanvas.getContext('2d')!;

    const videoStream = outCanvas.captureStream(24);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    let voiceContext: AudioContext | null = null;
    if (includeVoiceover) {
      setStatusMsg('Membuat audio narasi untuk dimasukkan ke video...');
      try {
        voiceContext = new AudioContext();
        await voiceContext.resume();
        const voiceDestination = voiceContext.createMediaStreamDestination();
        tracks.push(...voiceDestination.stream.getAudioTracks());
        let sceneOffset = 0;
        const preparedVoiceClips: Array<{ buffer: AudioBuffer; offset: number }> = [];
        for (const scene of project.scenes) {
          if (scene.dialogue.trim()) {
            const speaker = characters.find((character) => character.id === scene.speakerId)
              || characters.find((character) => character.id === scene.actors[0]?.characterId);
            try {
              const audioBlob = await requestElevenLabsSpeech(scene.dialogue, speaker?.elevenLabsVoiceId || '');
              const decoded = await voiceContext.decodeAudioData(await audioBlob.arrayBuffer());
              preparedVoiceClips.push({ buffer: decoded, offset: sceneOffset });
            } catch {
              // A missing narrator voice or unavailable API should not block video export.
            }
          }
          sceneOffset += scene.duration;
        }
        if (project.scenes.some((scene) => scene.dialogue.trim()) && preparedVoiceClips.length === 0) {
          await voiceContext.close().catch(() => {});
          voiceContext = null;
          setExporting(false);
          setErrorMsg('Audio narasi tidak berhasil dibuat. Periksa konfigurasi ElevenLabs pada Cloudflare Worker, atau nonaktifkan opsi voice-over untuk mengekspor video tanpa narasi. Suara pratinjau perangkat tidak dapat direkam langsung oleh browser.');
          return;
        }
        for (const clip of preparedVoiceClips) {
          const source = voiceContext.createBufferSource();
          source.buffer = clip.buffer;
          source.connect(voiceDestination);
          source.connect(voiceContext.destination);
          source.start(voiceContext.currentTime + 0.35 + clip.offset);
        }
      } catch {
        voiceContext?.close().catch(() => {});
        voiceContext = null;
      }
    }

    if (includeBgm) {
      const bgm = new ProceduralBgm();
      bgmRef.current = bgm;
      const audioStream = bgm.start(project.bgmMood, true);
      if (audioStream) {
        tracks.push(...audioStream.getAudioTracks());
      }
    }

    const combined = new MediaStream(tracks);
    const options: MediaRecorderOptions = mimeType ? { mimeType } : {};
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combined, options);
    } catch {
      recorder = new MediaRecorder(combined);
    }
    recorderRef.current = recorder;

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start(200);
    const startWall = performance.now();
    const durationMs = Math.max(2000, totalDuration * 1000);

    const drawLoop = () => {
      if (cancelRef.current) return;
      const elapsedSec = Math.min(totalDuration, (performance.now() - startWall) / 1000);
      onSyncPlayheadForExport(elapsedSec);
      viewportRef.current?.renderImmediate();

      // Cover-fit WebGL frame onto export canvas
      ctx.fillStyle = '#0f1115';
      ctx.fillRect(0, 0, width, height);
      const srcW = glCanvas.width || width;
      const srcH = glCanvas.height || height;
      const srcRatio = srcW / srcH;
      const dstRatio = width / height;
      let dw = width;
      let dh = height;
      let dx = 0;
      let dy = 0;
      if (srcRatio > dstRatio) {
        dw = height * srcRatio;
        dx = (width - dw) / 2;
      } else {
        dh = width / srcRatio;
        dy = (height - dh) / 2;
      }
      ctx.drawImage(glCanvas, dx, dy, dw, dh);

      const { segment, localTime } = getSceneAtTime(project.scenes, elapsedSec);
      if (segment) {
        const activeScene = segment.scene;
        const trans = getTransitionEffect(activeScene.transition, localTime, activeScene.duration);

        // Top-left title stamp
        ctx.fillStyle = 'rgba(15, 17, 21, 0.72)';
        ctx.fillRect(24, 24, Math.min(width - 48, 320), 42);
        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(activeScene.title, 40, 45);

        // Subtitles burned into video
        if (includeSubtitles && activeScene.dialogue.trim()) {
          const speaker = characters.find((c) => c.id === activeScene.speakerId)?.name;
          const maxTextW = width - 100;
          const boxH = speaker ? 94 : 72;
          const boxY = height - boxH - 36;
          ctx.fillStyle = 'rgba(11, 13, 18, 0.86)';
          ctx.fillRect(48, boxY, width - 96, boxH);
          ctx.textAlign = 'center';
          if (speaker) {
            ctx.fillStyle = '#fb923c';
            ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
            ctx.fillText(speaker, width / 2, boxY + 26);
          }
          ctx.fillStyle = '#ffffff';
          ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
          const text = activeScene.dialogue.slice(0, 110);
          ctx.fillText(text, width / 2, boxY + (speaker ? 60 : 38), maxTextW);
          ctx.textAlign = 'left';
        }

        if (trans.fadeAlpha > 0.01) {
          ctx.fillStyle = `rgba(15,17,21,${Math.min(0.96, trans.fadeAlpha)})`;
          ctx.fillRect(0, 0, width, height);
        }
      }

      const pct = Math.min(100, Math.round((elapsedSec / totalDuration) * 100));
      setProgress(pct);
      setStatusMsg(`Merekam ${formatTimecode(elapsedSec)} / ${formatTimecode(totalDuration)}`);

      if (performance.now() - startWall < durationMs) {
        window.requestAnimationFrame(drawLoop);
      } else {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
    };

    window.requestAnimationFrame(drawLoop);
    await donePromise;
    bgmRef.current?.stop();
    voiceContext?.close().catch(() => {});

    if (cancelRef.current) return;

    const finalMime = recorder.mimeType || mimeType || 'video/webm';
    const blob = new Blob(chunks, { type: finalMime });
    const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
    setDownloadExt(ext);
    setDownloadUrl(URL.createObjectURL(blob));
    setExporting(false);
    setProgress(100);
    setStatusMsg(`Video selesai (${(blob.size / (1024 * 1024)).toFixed(2)} MB).`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ekspor Video Animasi"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#171a21] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">Ekspor Video</h2>
            <p className="text-xs text-slate-400">
              {project.title} · {formatTimecode(totalDuration)} · {project.aspectRatio}
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog ekspor"
            onClick={() => {
              if (exporting) stopExport();
              onClose();
            }}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-white/8 bg-[#0f1115] p-3.5 text-xs">
          <label className="flex items-center justify-between gap-2 text-slate-200">
            <span>Sertakan subtitle dialog di video</span>
            <input
              type="checkbox"
              disabled={exporting}
              checked={includeSubtitles}
              onChange={(e) => setIncludeSubtitles(e.target.checked)}
              className="h-4 w-4 accent-orange-500"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-slate-200">
            <span>Sertakan dialog / narasi ElevenLabs</span>
            <input
              type="checkbox"
              disabled={exporting}
              checked={includeVoiceover}
              onChange={(e) => setIncludeVoiceover(e.target.checked)}
              className="h-4 w-4 accent-orange-500"
            />
          </label>
          <label className="flex items-center justify-between gap-2 text-slate-200">
            <span>Sertakan musik latar prosedural (BGM)</span>
            <input
              type="checkbox"
              disabled={exporting}
              checked={includeBgm}
              onChange={(e) => setIncludeBgm(e.target.checked)}
              className="h-4 w-4 accent-orange-500"
            />
          </label>
          <p className="pt-1 text-[11px] text-slate-400">
            Format output: {mimeType ? mimeType.split(';')[0] : 'Tidak didukung browser ini'}.
            Video direkam real-time menggunakan Web API MediaRecorder langsung di perangkat.
          </p>
        </div>

        {(exporting || progress > 0) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">{statusMsg}</span>
              <span className="font-mono tabular-nums text-orange-400">{progress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f1115]">
              <div
                className="h-full bg-orange-500 transition-[width] duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {errorMsg}
          </p>
        )}

        {downloadUrl && (
          <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <video src={downloadUrl} controls className="w-full max-h-48 rounded-lg bg-black" />
            <a
              href={downloadUrl}
              download={`${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'roblox-animasi'}.${downloadExt}`}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Download className="h-4 w-4" />
              Unduh Video (.{downloadExt})
            </a>
          </div>
        )}

        <div className="flex gap-2 pt-1">
          {exporting ? (
            <button
              type="button"
              onClick={stopExport}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#1f242e] text-xs font-semibold text-white hover:bg-[#2a3140]"
            >
              <Loader2 className="h-4 w-4 animate-spin text-orange-400" />
              Batalkan Perekaman
            </button>
          ) : (
            <button
              type="button"
              disabled={!canRecord}
              onClick={startExport}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
            >
              <Video className="h-4 w-4" />
              {downloadUrl ? 'Rekam Ulang Video' : 'Mulai Rekam Video'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
