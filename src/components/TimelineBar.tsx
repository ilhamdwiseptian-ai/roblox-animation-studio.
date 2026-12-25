import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
  Volume2,
} from 'lucide-react';
import { SceneItem } from '../types/studio';
import { MAX_PROJECT_DURATION } from '../lib/catalog';
import { buildTimelineSegments, formatTimecode, getProjectDuration } from '../lib/studioMath';

interface TimelineBarProps {
  scenes: SceneItem[];
  activeSceneId: string;
  currentTime: number;
  onSeek: (time: number) => void;
  onSelectScene: (sceneId: string, startTime: number) => void;
  onAddScene: () => void;
  onDuplicateScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onMoveScene: (sceneId: string, dir: -1 | 1) => void;
}

export function TimelineBar({
  scenes,
  activeSceneId,
  currentTime,
  onSeek,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onMoveScene,
}: TimelineBarProps) {
  const segments = buildTimelineSegments(scenes);
  const totalDuration = getProjectDuration(scenes);
  const activeIdx = scenes.findIndex((s) => s.id === activeSceneId);
  const canAddMore = totalDuration <= MAX_PROJECT_DURATION - 2;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#171a21] p-3 sm:p-4 space-y-3">
      {/* Header row with actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-white">Timeline</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-300">
            {formatTimecode(totalDuration)} / {formatTimecode(MAX_PROJECT_DURATION)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Geser scene ke kiri"
            disabled={activeIdx <= 0}
            onClick={() => activeSceneId && onMoveScene(activeSceneId, -1)}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 bg-[#1f242e] text-slate-200 hover:bg-[#2a3140] disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Geser scene ke kanan"
            disabled={activeIdx < 0 || activeIdx >= scenes.length - 1}
            onClick={() => activeSceneId && onMoveScene(activeSceneId, 1)}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 bg-[#1f242e] text-slate-200 hover:bg-[#2a3140] disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Duplikat scene aktif"
            disabled={!activeSceneId || !canAddMore}
            onClick={() => activeSceneId && onDuplicateScene(activeSceneId)}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 bg-[#1f242e] text-slate-200 hover:bg-[#2a3140] disabled:opacity-35"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Hapus scene aktif"
            disabled={scenes.length <= 1}
            onClick={() => activeSceneId && onDeleteScene(activeSceneId)}
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 bg-[#1f242e] text-slate-300 hover:text-rose-400 disabled:opacity-35"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canAddMore}
            onClick={onAddScene}
            className="flex min-h-[38px] items-center gap-1 rounded-lg bg-orange-500 px-3 text-xs font-semibold text-white hover:bg-orange-400 disabled:opacity-40 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            Scene
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-medium uppercase tracking-wider text-slate-500">Pemakaian durasi proyek</span>
          <span className="font-mono tabular-nums text-slate-400">{Math.round((totalDuration / MAX_PROJECT_DURATION) * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#0f1115]" role="progressbar" aria-label="Pemakaian durasi proyek" aria-valuemin={0} aria-valuemax={MAX_PROJECT_DURATION} aria-valuenow={totalDuration}>
          <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-300 transition-all" style={{ width: `${Math.min(100, (totalDuration / MAX_PROJECT_DURATION) * 100)}%` }} />
        </div>
      </div>

      {/* Playhead scrubber */}
      <div className="space-y-1">
        <input
          type="range"
          aria-label="Posisi waktu timeline"
          min={0}
          max={Math.max(1, totalDuration)}
          step={0.1}
          value={Math.min(currentTime, totalDuration)}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="w-full"
        />
      </div>

      {/* Proportional connected scene track */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {segments.map(({ scene, index, start }) => {
          const isActive = scene.id === activeSceneId;
          const widthPct = totalDuration > 0 ? (scene.duration / totalDuration) * 100 : 25;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => onSelectScene(scene.id, start)}
              style={{ flexBasis: `${Math.max(14, widthPct)}%` }}
              className={`group flex min-w-[116px] flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors ${
                isActive
                  ? 'border-orange-500 bg-orange-500/12'
                  : 'border-white/10 bg-[#0f1115] hover:border-white/25'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="font-mono text-[11px] tabular-nums text-slate-400">
                  S{index + 1} · {scene.duration.toFixed(1)}d
                </span>
                {scene.narratorEnabled && scene.dialogue.trim() && (
                  <Volume2 className="h-3 w-3 text-orange-400 shrink-0" />
                )}
              </div>
              <p className="mt-1 w-full truncate text-xs font-semibold text-white">
                {scene.title}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                {scene.actors.length} aktor · {scene.transition}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
