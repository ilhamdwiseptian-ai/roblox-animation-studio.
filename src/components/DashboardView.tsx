import { useRef, useState } from 'react';
import { Copy, Download, Film, Loader2, Play, Trash2, Upload, Clapperboard, Layers3, Timer, Sparkles, WandSparkles } from 'lucide-react';
import { AspectRatio, BackendStatusResponse, EnvironmentPresetId, StudioProject } from '../types/studio';
import { ENVIRONMENT_PRESETS, STORY_THEME_IDEAS, getEnvironmentMeta } from '../lib/catalog';
import { formatTimecode, getProjectDuration } from '../lib/studioMath';

interface DashboardViewProps {
  projects: StudioProject[];
  activeProjectId: string;
  backendStatus: BackendStatusResponse;
  isGenerating: boolean;
  generationError: string | null;
  onGenerateProject: (opts: { theme: string; targetDuration: number; aspectRatio: AspectRatio; style: EnvironmentPresetId; mode: 'gemini' | 'local' }) => Promise<void>;
  onOpenProject: (project: StudioProject) => void;
  onDuplicateProject: (project: StudioProject) => void;
  onDeleteProject: (id: string) => void;
  onImportProjectFile: (file: File) => void;
  onExportProjectJson: (project: StudioProject) => void;
}

export function DashboardView(props: DashboardViewProps) {
  const { projects, activeProjectId, backendStatus, isGenerating, generationError, onGenerateProject, onOpenProject, onDuplicateProject, onDeleteProject, onImportProjectFile, onExportProjectJson } = props;
  const [theme, setTheme] = useState('');
  const [targetDuration, setTargetDuration] = useState(30);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [style, setStyle] = useState<EnvironmentPresetId>('sunset_obby');
  const [mode, setMode] = useState<'gemini' | 'local'>('gemini');
  const [validationError, setValidationError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const totalScenes = projects.reduce((sum, project) => sum + project.scenes.length, 0);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (theme.trim().length < 3) {
      setValidationError('Tulis tema minimal 3 karakter.');
      return;
    }
    setValidationError('');
    await onGenerateProject({ theme: theme.trim(), targetDuration, aspectRatio, style, mode });
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-5 sm:px-6 sm:py-7">
      <header className="flex flex-col gap-3 border-b border-white/8 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-400">Roblox Animation Studio</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Dashboard</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-slate-400">Buat cerita, susun scene 3D, lalu edit animasi dalam satu tempat.</p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" /> Penyimpanan lokal aktif
        </div>
      </header>

      <section className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-xl border border-white/8 bg-[#171a21] p-3 sm:p-4">
          <Clapperboard className="mb-2 h-4 w-4 text-orange-400" />
          <p className="text-xl font-bold tabular-nums text-white">{projects.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">Proyek</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#171a21] p-3 sm:p-4">
          <Layers3 className="mb-2 h-4 w-4 text-sky-300" />
          <p className="text-xl font-bold tabular-nums text-white">{totalScenes}</p>
          <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">Total scene</p>
        </div>
        <div className="rounded-xl border border-white/8 bg-[#171a21] p-3 sm:p-4">
          <Timer className="mb-2 h-4 w-4 text-violet-300" />
          <p className="text-xl font-bold tabular-nums text-white">60 dtk</p>
          <p className="mt-0.5 text-[11px] text-slate-400 sm:text-xs">Maks. video</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-orange-500/20 bg-[#171a21]">
        <div className="border-b border-white/8 bg-gradient-to-r from-orange-500/10 via-transparent to-transparent px-4 py-5 sm:px-6">
          <div className="flex items-center gap-2 text-orange-300"><WandSparkles className="h-5 w-5" /><span className="text-xs font-semibold uppercase tracking-wider">AI Story Generator</span></div>
          <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">Apa cerita Roblox yang ingin kamu buat?</h2>
          <p className="mt-1 text-sm text-slate-400">Cukup tulis satu tema. AI akan menyusun alur dan scene yang saling terhubung.</p>
        </div>
        <form onSubmit={submit} className="space-y-5 p-4 sm:p-6">
          <div>
            <label htmlFor="story-theme-input" className="mb-2 block text-sm font-semibold text-slate-200">Tema cerita</label>
            <textarea id="story-theme-input" rows={3} maxLength={240} value={theme} onChange={e => { setTheme(e.target.value); setValidationError(''); }} placeholder="Contoh: Dua sahabat Roblox tersesat di Gunung Lawu dan mencari jalan pulang..." className="w-full resize-y rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500" />
            {validationError && <p className="mt-2 text-xs text-rose-400">{validationError}</p>}
            <div className="mt-3">
              <p className="mb-2 text-xs font-medium text-slate-400">Ide tema cepat</p>
              <div className="flex flex-wrap gap-2">
                {STORY_THEME_IDEAS.map(idea => <button key={idea} type="button" onClick={() => { setTheme(idea); setValidationError(''); }} className="rounded-lg border border-white/10 bg-[#202530] px-3 py-2 text-left text-xs text-slate-300 transition hover:border-orange-500/50 hover:text-white">{idea}</button>)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div><label htmlFor="story-duration-select" className="mb-1.5 block text-xs font-semibold text-slate-300">Durasi video</label><select id="story-duration-select" value={targetDuration} onChange={e => setTargetDuration(Number(e.target.value))} className="h-11 w-full rounded-lg border border-white/10 bg-[#0f1115] px-3 text-sm text-white">{[15,30,45,60].map(n => <option key={n} value={n}>{n} detik</option>)}</select></div>
            <div><label htmlFor="story-ratio-select" className="mb-1.5 block text-xs font-semibold text-slate-300">Rasio video</label><select id="story-ratio-select" value={aspectRatio} onChange={e => setAspectRatio(e.target.value as AspectRatio)} className="h-11 w-full rounded-lg border border-white/10 bg-[#0f1115] px-3 text-sm text-white"><option value="9:16">9:16 Vertikal</option><option value="16:9">16:9 Landscape</option></select></div>
            <div><label htmlFor="story-env-select" className="mb-1.5 block text-xs font-semibold text-slate-300">Tema dunia</label><select id="story-env-select" value={style} onChange={e => setStyle(e.target.value as EnvironmentPresetId)} className="h-11 w-full rounded-lg border border-white/10 bg-[#0f1115] px-3 text-sm text-white">{ENVIRONMENT_PRESETS.map(env => <option key={env.id} value={env.id}>{env.label}</option>)}</select></div>
          </div>

          <div className="rounded-xl border border-white/8 bg-[#101319] p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-200">Metode pembuatan cerita</span>
              <span className="text-[11px] text-slate-500">{backendStatus.geminiConfigured ? 'Koneksi backend tersedia' : 'Gemini memakai API Key perangkat'}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMode('gemini')} className={`min-h-11 rounded-lg px-3 text-xs font-semibold transition ${mode === 'gemini' ? 'bg-orange-500 text-white shadow-lg shadow-orange-950/30' : 'border border-white/10 bg-[#202530] text-slate-300'}`}> <Sparkles className="mr-1 inline h-4 w-4" /> Gemini AI</button>
              <button type="button" onClick={() => setMode('local')} className={`min-h-11 rounded-lg px-3 text-xs font-semibold transition ${mode === 'local' ? 'bg-slate-600 text-white' : 'border border-white/10 bg-[#202530] text-slate-300'}`}>Generator lokal</button>
            </div>
          </div>

          {generationError && <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-3 text-sm text-rose-200">{generationError}</div>}
          <button type="submit" disabled={isGenerating} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 text-sm font-bold text-white shadow-lg shadow-orange-950/20 transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60">
            {isGenerating ? <><Loader2 className="h-4 w-4 animate-spin" /> Sedang membuat cerita dan scene...</> : <><Film className="h-4 w-4" /> Buat Cerita & Animasi</>}
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-lg font-bold text-white">Proyek tersimpan</h2><p className="mt-1 text-xs text-slate-400">{projects.length} proyek tersimpan di perangkat ini.</p></div>
          <div>
            <input ref={fileInputRef} type="file" accept="application/json" className="hidden" onChange={e => { const file=e.target.files?.[0]; if(file) onImportProjectFile(file); e.target.value=''; }} />
            <button type="button" onClick={() => fileInputRef.current?.click()} className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#171a21] px-3 text-xs font-semibold text-slate-200 hover:bg-[#202530]"><Upload className="h-4 w-4" /> Impor proyek JSON</button>
          </div>
        </div>
        {projects.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 bg-[#171a21] p-8 text-center text-sm text-slate-400">Belum ada proyek. Buat cerita pertama kamu di atas.</div> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map(project => {
            const duration=getProjectDuration(project.scenes);
            const env=getEnvironmentMeta(project.scenes[0]?.environment || 'city_day');
            const active=project.id===activeProjectId;
            return <article key={project.id} className={`overflow-hidden rounded-xl border bg-[#171a21] ${active ? 'border-orange-500/50' : 'border-white/8'}`}>
              <div className="relative flex h-24 items-end justify-between p-3" style={{background:`linear-gradient(145deg, ${env.skyColor} 0%, ${env.groundColor} 100%)`}}>
                <span className="rounded-md bg-black/30 px-2 py-1 text-[11px] font-semibold text-white">{env.label}</span><span className="rounded-md bg-black/30 px-2 py-1 font-mono text-[11px] text-white">{formatTimecode(duration)}</span>
              </div>
              <div className="p-4">
                <h3 className="truncate text-sm font-bold text-white">{project.title}</h3>
                <p className="mt-1 text-xs text-slate-400">{project.scenes.length} scene · {project.aspectRatio} · {project.source === 'gemini' ? 'Gemini AI' : project.source === 'starter' ? 'Contoh' : 'Lokal'}</p>
                <div className="mt-4 flex items-center gap-2 border-t border-white/8 pt-3">
                  <button type="button" onClick={() => onOpenProject(project)} className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-2 text-xs font-bold text-white hover:bg-orange-400"><Play className="h-3.5 w-3.5" /> Buka Studio</button>
                  <button type="button" title="Duplikat" aria-label={`Duplikat ${project.title}`} onClick={() => onDuplicateProject(project)} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-[#202530] text-slate-300 hover:text-white"><Copy className="h-4 w-4" /></button>
                  <button type="button" title="Ekspor JSON" aria-label={`Ekspor ${project.title}`} onClick={() => onExportProjectJson(project)} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-[#202530] text-slate-300 hover:text-white"><Download className="h-4 w-4" /></button>
                  <button type="button" title="Hapus" aria-label={`Hapus ${project.title}`} onClick={() => onDeleteProject(project.id)} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-[#202530] text-slate-300 hover:border-rose-500/40 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </article>;
          })}
        </div>}
      </section>
    </div>
  );
}
