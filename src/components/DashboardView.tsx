import { useRef, useState } from 'react';
import {
  Copy,
  Download,
  Film,
  Loader2,
  Play,
  Trash2,
  Upload,
  Clapperboard,
  Layers3,
  Timer,
} from 'lucide-react';
import {
  AspectRatio,
  BackendStatusResponse,
  EnvironmentPresetId,
  StudioProject,
} from '../types/studio';
import {
  ENVIRONMENT_PRESETS,
  STORY_THEME_IDEAS,
  getEnvironmentMeta,
} from '../lib/catalog';
import { formatTimecode, getProjectDuration } from '../lib/studioMath';

interface DashboardViewProps {
  projects: StudioProject[];
  activeProjectId: string;
  backendStatus: BackendStatusResponse;
  isGenerating: boolean;
  generationError: string | null;
  onGenerateProject: (opts: {
    theme: string;
    targetDuration: number;
    aspectRatio: AspectRatio;
    style: EnvironmentPresetId;
    mode: 'gemini' | 'local';
  }) => Promise<void>;
  onOpenProject: (project: StudioProject) => void;
  onDuplicateProject: (project: StudioProject) => void;
  onDeleteProject: (id: string) => void;
  onImportProjectFile: (file: File) => void;
  onExportProjectJson: (project: StudioProject) => void;
}

export function DashboardView({
  projects,
  activeProjectId,
  backendStatus,
  isGenerating,
  generationError,
  onGenerateProject,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectFile,
  onExportProjectJson,
}: DashboardViewProps) {
  const [theme, setTheme] = useState('');
  const [targetDuration, setTargetDuration] = useState(30);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [style, setStyle] = useState<EnvironmentPresetId>('sunset_obby');
  const [mode, setMode] = useState<'gemini' | 'local'>(
    backendStatus.geminiConfigured ? 'gemini' : 'local'
  );
  const [validationError, setValidationError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = theme.trim();
    if (trimmed.length < 3) {
      setValidationError('Tulis tema cerita minimal 3 karakter sebelum membuat proyek.');
      return;
    }
    setValidationError('');
    await onGenerateProject({
      theme: trimmed,
      targetDuration,
      aspectRatio,
      style,
      mode,
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Professional dashboard overview */}
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-orange-400">Creative workspace</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Studio Overview</h1>
          <p className="mt-1 text-sm text-slate-400">Kelola proyek, bangun dunia 3D, dan susun animasi Roblox dalam satu ruang kerja.</p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 sm:self-auto">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span className="text-xs font-medium text-emerald-300">Workspace lokal aktif</span>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#171a21] p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/12 text-orange-400"><Clapperboard className="h-5 w-5" /></div>
          <div><p className="text-xl font-bold tabular-nums text-white">{projects.length}</p><p className="text-xs text-slate-400">Total proyek</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#171a21] p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/12 text-sky-300"><Layers3 className="h-5 w-5" /></div>
          <div><p className="text-xl font-bold tabular-nums text-white">{projects.reduce((sum, project) => sum + project.scenes.length, 0)}</p><p className="text-xs text-slate-400">Total scene tersimpan</p></div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#171a21] p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/12 text-violet-300"><Timer className="h-5 w-5" /></div>
          <div><p className="text-xl font-bold tabular-nums text-white">60 detik</p><p className="text-xs text-slate-400">Batas durasi per video</p></div>
        </div>
      </section>

      {/* Main creation section */}
      <section className="rounded-2xl border border-white/10 bg-[#171a21] p-5 sm:p-7">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-orange-500/20 bg-orange-500/8 px-3 py-1 text-[11px] font-semibold text-orange-300"><Film className="h-3.5 w-3.5" /> AI STORY TO 3D ANIMATION</div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
              Ubah satu tema menjadi animasi Roblox 3D
            </h2>
            <p className="text-sm sm:text-[15px] leading-relaxed text-slate-300">
              Susun cerita hingga 60 detik lengkap dengan adegan saling terhubung, karakter blok 3D,
              kamera sinematik, voice over browser, dan ekspor video langsung ke perangkat.
            </p>
            <div className="pt-2 space-y-2">
              <p className="text-xs font-medium text-slate-400">Inspirasi tema cepat</p>
              <div className="flex flex-wrap gap-2">
                {STORY_THEME_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => {
                      setTheme(idea);
                      setValidationError('');
                    }}
                    className="min-h-[38px] rounded-lg border border-white/10 bg-[#1f242e] px-3 py-1.5 text-left text-xs text-slate-200 transition-colors hover:border-orange-500/50 hover:text-white"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-4">
            <div>
              <label
                htmlFor="story-theme-input"
                className="mb-1.5 block text-xs font-semibold text-slate-200"
              >
                Tema Video Animasi
              </label>
              <textarea
                id="story-theme-input"
                rows={3}
                value={theme}
                onChange={(e) => {
                  setTheme(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="Contoh: Petualangan Raka dan Nadia mencari piala emas di pulau obby langit"
                className="w-full rounded-xl border border-white/12 bg-[#0f1115] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
                maxLength={240}
              />
              {validationError && (
                <p className="mt-1.5 text-xs font-medium text-rose-400">{validationError}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="story-duration-select"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Target Durasi
                </label>
                <select
                  id="story-duration-select"
                  value={targetDuration}
                  onChange={(e) => setTargetDuration(Number(e.target.value))}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value={15}>15 detik (3 scene)</option>
                  <option value={30}>30 detik (4 scene)</option>
                  <option value={45}>45 detik (5 scene)</option>
                  <option value={60}>60 detik (6 scene)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="story-ratio-select"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Format Layar
                </label>
                <select
                  id="story-ratio-select"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  <option value="16:9">16:9 Landscape</option>
                  <option value="9:16">9:16 Vertikal / Shorts</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="story-env-select"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Dunia Utama
                </label>
                <select
                  id="story-env-select"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as EnvironmentPresetId)}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 text-sm text-white focus:border-orange-500 focus:outline-none"
                >
                  {ENVIRONMENT_PRESETS.map((env) => (
                    <option key={env.id} value={env.id}>
                      {env.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">Sumber Generator Cerita</span>
                <span className="text-xs text-slate-400">
                  {backendStatus.geminiConfigured
                    ? 'Backend Gemini siap digunakan'
                    : 'Mode offline aktif (kunci Gemini backend belum diatur)'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#0f1115] p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setMode('local')}
                  className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === 'local'
                      ? 'bg-[#1f242e] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Generator Lokal
                </button>
                <button
                  type="button"
                  onClick={() => setMode('gemini')}
                  className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === 'gemini'
                      ? 'bg-orange-500 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  AI Gemini (Backend)
                </button>
              </div>
            </div>

            {generationError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {generationError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="submit"
                disabled={isGenerating}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-400 disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyusun cerita & scene...
                  </>
                ) : (
                  <>
                    <Film className="h-4 w-4" />
                    Buat Cerita & Animasi
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Saved projects section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Proyek Tersimpan</h2>
            <p className="text-xs text-slate-400">
              {projects.length} proyek disimpan secara lokal di IndexedDB browser Anda
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onImportProjectFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-[#171a21] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1f242e] whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              Impor JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((proj) => {
            const totalDur = getProjectDuration(proj.scenes);
            const firstEnv = getEnvironmentMeta(proj.scenes[0]?.environment || 'city_day');
            const isActive = proj.id === activeProjectId;
            return (
              <article
                key={proj.id}
                className={`flex flex-col overflow-hidden rounded-2xl border transition-colors ${
                  isActive
                    ? 'border-orange-500/60 bg-[#1b1f29]'
                    : 'border-white/10 bg-[#171a21] hover:border-white/20'
                }`}
              >
                {/* Visual cover band styled from scene environment colors */}
                <div
                  className="relative flex h-28 items-end p-4"
                  style={{
                    background: `linear-gradient(155deg, ${firstEnv.skyColor}55 0%, ${firstEnv.groundColor}aa 58%, #0f1115 100%)`,
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-2 text-xs font-medium text-slate-100">
                    <span>{firstEnv.label}</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {formatTimecode(totalDur)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <h3 className="text-base font-semibold text-white line-clamp-1">
                    {proj.title}
                  </h3>
                  <p className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                    <span className="tabular-nums">{proj.scenes.length} scene</span>
                    <span aria-hidden="true">·</span>
                    <span>{proj.aspectRatio}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {proj.source === 'gemini'
                        ? 'Gemini AI'
                        : proj.source === 'starter'
                          ? 'Contoh'
                          : 'Lokal'}
                    </span>
                  </p>

                  <div className="mt-4 flex items-center gap-2 pt-3 border-t border-white/8">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj)}
                      className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-orange-500/90 px-3 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Buka Studio
                    </button>
                    <button
                      type="button"
                      aria-label={`Duplikat proyek ${proj.title}`}
                      onClick={() => onDuplicateProject(proj)}
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-white/10 bg-[#1f242e] text-slate-300 transition-colors hover:text-white"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Ekspor JSON ${proj.title}`}
                      onClick={() => onExportProjectJson(proj)}
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-white/10 bg-[#1f242e] text-slate-300 transition-colors hover:text-white"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus proyek ${proj.title}`}
                      onClick={() => onDeleteProject(proj.id)}
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-white/10 bg-[#1f242e] text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
