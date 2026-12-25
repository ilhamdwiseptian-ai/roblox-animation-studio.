import { useState } from 'react';
import { Plus, Trash2, Volume2 } from 'lucide-react';
import {
  AnimationActionId,
  AssetTypeId,
  CameraPresetId,
  CharacterProfile,
  EnvironmentPresetId,
  FacialExpressionId,
  LightingMood,
  SceneActor,
  SceneItem,
  SceneProp,
  TransitionType,
} from '../types/studio';
import {
  ANIMATION_OPTIONS,
  ASSET_LIBRARY,
  CAMERA_PRESETS,
  ENVIRONMENT_PRESETS,
  EXPRESSION_OPTIONS,
  LIGHTING_LABELS,
  MAX_SCENE_DURATION,
  MIN_SCENE_DURATION,
  TRANSITION_OPTIONS,
  getAssetMeta,
} from '../lib/catalog';
import { makeId } from '../lib/studioMath';
import { getVoiceKey, speakDialogue, VoiceStyleId } from '../lib/audioEngine';

interface SceneInspectorProps {
  scene: SceneItem;
  remainingBudget: number;
  characters: CharacterProfile[];
  selectedVoiceURI: string;
  availableVoices: SpeechSynthesisVoice[];
  onChangeVoiceURI: (uri: string) => void;
  onUpdateScene: (updated: SceneItem) => void;
}

type InspectorTab = 'scene' | 'actors' | 'props';

export function SceneInspector({
  scene,
  remainingBudget,
  characters,
  selectedVoiceURI,
  availableVoices,
  onChangeVoiceURI,
  onUpdateScene,
}: SceneInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('scene');
  const [newActorCharId, setNewActorCharId] = useState<string>(characters[0]?.id || '');
  const [newPropType, setNewPropType] = useState<AssetTypeId>('tree');
  const [newAnimalType, setNewAnimalType] = useState<'dog' | 'cat' | 'deer' | 'bird' | 'wolf' | 'cow' | 'pig' | 'chicken' | 'sheep' | 'horse'>('dog');


  const maxAllowedForScene = Math.max(
    MIN_SCENE_DURATION,
    Math.min(MAX_SCENE_DURATION, scene.duration + remainingBudget)
  );

  const patch = (partial: Partial<SceneItem>) => {
    onUpdateScene({ ...scene, ...partial });
  };

  const addActor = () => {
    const charId = newActorCharId || characters[0]?.id;
    const ch = characters.find((c) => c.id === charId);
    if (!ch) return;
    const offset = (scene.actors.length - 1) * 1.4;
    const actor: SceneActor = {
      id: makeId('actor'),
      characterId: ch.id,
      x: Math.max(-4, Math.min(4, offset)),
      z: 0,
      rotationY: 0,
      animation: 'talk',
      expression: ch.defaultExpression,
    };
    patch({ actors: [...scene.actors, actor] });
  };

  const addAnimalActor = () => {
    const meta = getAssetMeta(newAnimalType);
    const offset = (scene.actors.length - 1) * 1.25;
    const actor: SceneActor = {
      id: makeId('animal'), characterId: '', kind: 'animal', animalType: newAnimalType,
      animalColor: meta.defaultColor, x: Math.max(-4, Math.min(4, offset)), z: 0,
      rotationY: 0, animation: 'walk', expression: 'happy',
    };
    patch({ actors: [...scene.actors, actor] });
  };

  const updateActor = (actorId: string, partial: Partial<SceneActor>) => {
    patch({
      actors: scene.actors.map((a) => (a.id === actorId ? { ...a, ...partial } : a)),
    });
  };

  const removeActor = (actorId: string) => {
    patch({ actors: scene.actors.filter((a) => a.id !== actorId) });
  };

  const addProp = () => {
    const meta = getAssetMeta(newPropType);
    const prop: SceneProp = {
      id: makeId('prop'),
      assetType: meta.type,
      label: meta.label,
      x: Math.round(((scene.props.length % 5) - 2) * 2.1 * 10) / 10,
      z: -2.4,
      rotationY: 0,
      scale: meta.defaultScale,
      color: meta.defaultColor,
    };
    patch({ props: [...scene.props, prop] });
  };

  const updateProp = (propId: string, partial: Partial<SceneProp>) => {
    patch({
      props: scene.props.map((p) => (p.id === propId ? { ...p, ...partial } : p)),
    });
  };

  const removeProp = (propId: string) => {
    patch({ props: scene.props.filter((p) => p.id !== propId) });
  };

  const speakerChar =
    characters.find((c) => c.id === scene.speakerId) ||
    characters.find((c) => c.id === scene.actors.find((actor) => actor.kind !== 'animal')?.characterId);

  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-[#171a21]">
      {/* Tab switcher */}
      <div className="grid grid-cols-3 gap-1 border-b border-white/8 p-1.5">
        {(
          [
            { id: 'scene', label: 'Scene' },
            { id: 'actors', label: `Aktor (${scene.actors.length})` },
            { id: 'props', label: `Properti (${scene.props.length})` },
          ] as Array<{ id: InspectorTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#252b38] text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 p-4">
        {tab === 'scene' && (
          <>
            <div>
              <label htmlFor="scene-title" className="mb-1 block text-xs font-medium text-slate-300">
                Judul Scene
              </label>
              <input
                id="scene-title"
                type="text"
                value={scene.title}
                onChange={(e) => patch({ title: e.target.value })}
                className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 text-sm text-white focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="scene-duration" className="font-medium text-slate-300">
                  Durasi Scene
                </label>
                <span className="font-mono tabular-nums text-orange-400">
                  {scene.duration.toFixed(1)}d / maks {maxAllowedForScene.toFixed(1)}d
                </span>
              </div>
              <input
                id="scene-duration"
                type="range"
                min={MIN_SCENE_DURATION}
                max={maxAllowedForScene}
                step={0.5}
                value={Math.min(scene.duration, maxAllowedForScene)}
                onChange={(e) => patch({ duration: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="scene-env" className="mb-1 block text-xs font-medium text-slate-300">
                  Lingkungan
                </label>
                <select
                  id="scene-env"
                  value={scene.environment}
                  onChange={(e) => patch({ environment: e.target.value as EnvironmentPresetId })}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                >
                  {ENVIRONMENT_PRESETS.map((env) => (
                    <option key={env.id} value={env.id}>
                      {env.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="scene-lighting" className="mb-1 block text-xs font-medium text-slate-300">
                  Pencahayaan
                </label>
                <select
                  id="scene-lighting"
                  value={scene.lighting}
                  onChange={(e) => patch({ lighting: e.target.value as LightingMood })}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                >
                  {(Object.keys(LIGHTING_LABELS) as LightingMood[]).map((key) => (
                    <option key={key} value={key}>
                      {LIGHTING_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="scene-camera" className="mb-1 block text-xs font-medium text-slate-300">
                  Gerakan Kamera
                </label>
                <select
                  id="scene-camera"
                  value={scene.camera}
                  onChange={(e) => patch({ camera: e.target.value as CameraPresetId })}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                >
                  {CAMERA_PRESETS.map((cam) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="scene-transition" className="mb-1 block text-xs font-medium text-slate-300">
                  Transisi
                </label>
                <select
                  id="scene-transition"
                  value={scene.transition}
                  onChange={(e) => patch({ transition: e.target.value as TransitionType })}
                  className="h-11 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                >
                  {TRANSITION_OPTIONS.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="scene-cam-dist" className="font-medium text-slate-300">
                  Jarak Kamera
                </label>
                <span className="font-mono tabular-nums text-slate-400">
                  {scene.cameraDistance.toFixed(1)}m
                </span>
              </div>
              <input
                id="scene-cam-dist"
                type="range"
                min={5}
                max={16}
                step={0.5}
                value={scene.cameraDistance}
                onChange={(e) => patch({ cameraDistance: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div className="space-y-2 border-t border-white/8 pt-3">
              <div className="flex items-center justify-between">
                <label htmlFor="scene-dialogue" className="text-xs font-semibold text-slate-200">
                  Narasi / Subtitle & Voice Over
                </label>
                <label className="flex items-center gap-1.5 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={scene.narratorEnabled}
                    onChange={(e) => patch({ narratorEnabled: e.target.checked })}
                    className="h-4 w-4 accent-orange-500"
                  />
                  Aktif
                </label>
              </div>
              <textarea
                id="scene-dialogue"
                rows={3}
                value={scene.dialogue}
                onChange={(e) => patch({ dialogue: e.target.value })}
                placeholder="Tulis dialog atau narasi yang akan dibacakan..."
                className="w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 py-2.5 text-xs leading-relaxed text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none"
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label htmlFor="scene-speaker" className="mb-1 block text-[11px] text-slate-400">
                    Pembicara
                  </label>
                  <select
                    id="scene-speaker"
                    value={scene.speakerId || ''}
                    onChange={(e) => patch({ speakerId: e.target.value || undefined })}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                  >
                    <option value="">Narator Umum</option>
                    {characters.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="voice-select" className="mb-1 block text-[11px] text-slate-400">
                    Suara Browser (Web Speech)
                  </label>
                  <select
                    id="voice-select"
                    value={selectedVoiceURI}
                    onChange={(e) => onChangeVoiceURI(e.target.value)}
                    className="h-10 w-full rounded-xl border border-white/12 bg-[#0f1115] px-2.5 text-xs text-white focus:border-orange-500 focus:outline-none"
                  >
                    <option value="">Otomatis (ID / EN)</option>
                    {availableVoices.map((v, idx) => {
                      const voiceKey = getVoiceKey(v);
                      return (
                        <option key={`${voiceKey}_${idx}`} value={voiceKey}>
                          {v.name} ({v.lang})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="voice-style-select" className="mb-1 block text-[11px] font-medium text-slate-400">Gaya Narasi Gratis</label>
                <select id="voice-style-select" value={scene.voiceStyle || 'natural'} onChange={(e) => patch({ voiceStyle: e.target.value as VoiceStyleId })} className="h-10 w-full rounded-xl border border-white/12 bg-[#0f1115] px-3 text-xs text-white focus:border-orange-500 focus:outline-none">
                  <option value="natural">Natural — percakapan santai</option>
                  <option value="mystery">Misteri — rendah, pelan, tegang</option>
                  <option value="energetic">Energik — cepat, antusias, ceria</option>
                  <option value="educational">Edukasi — jelas, tenang, informatif</option>
                </select>
                <p className="mt-1 text-[10px] leading-relaxed text-slate-500">Menggunakan suara TTS bawaan perangkat secara gratis. Kualitas dan pilihan suara mengikuti voice engine Android/browser yang terpasang.</p>
              </div>
              <button
                type="button"
                onClick={() => speakDialogue(scene.dialogue, speakerChar, selectedVoiceURI, scene.voiceStyle || 'natural')}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#1f242e] px-3 text-xs font-medium text-slate-100 transition-colors hover:bg-[#2a3140]"
              >
                <Volume2 className="h-4 w-4 text-orange-400" />
                Tes Voice Over Scene Ini
              </button>
            </div>
          </>
        )}

        {tab === 'actors' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <select
                aria-label="Pilih karakter untuk ditambahkan"
                value={newActorCharId || characters[0]?.id || ''}
                onChange={(e) => setNewActorCharId(e.target.value)}
                className="h-11 flex-1 rounded-xl border border-white/12 bg-[#0f1115] px-3 text-xs text-white focus:border-orange-500 focus:outline-none"
              >
                {characters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name} — {ch.role}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addActor}
                className="flex min-h-[44px] items-center gap-1 rounded-xl bg-orange-500 px-3.5 text-xs font-semibold text-white hover:bg-orange-400 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tambah
              </button>
            </div>

            <div className="flex gap-2">
              <select
                aria-label="Pilih hewan untuk ditambahkan"
                value={newAnimalType}
                onChange={(e) => setNewAnimalType(e.target.value as typeof newAnimalType)}
                className="h-11 flex-1 rounded-xl border border-white/12 bg-[#0f1115] px-3 text-xs text-white"
              >
                <option value="dog">Anjing</option>
                <option value="cat">Kucing</option>
                <option value="deer">Rusa</option>
                <option value="bird">Burung</option>
                <option value="wolf">Serigala</option>
                <option value="cow">Sapi</option>
                <option value="pig">Babi</option>
                <option value="chicken">Ayam</option>
                <option value="sheep">Domba</option>
                <option value="horse">Kuda</option>
              </select>
              <button type="button" onClick={addAnimalActor} className="flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-300">
                <Plus className="h-4 w-4" /> Tambah Hewan
              </button>
            </div>

            {scene.actors.length === 0 ? (
              <p className="rounded-xl border border-white/8 bg-[#0f1115] p-4 text-center text-xs text-slate-400">
                Belum ada aktor di scene ini. Tambahkan karakter di atas.
              </p>
            ) : (
              <div className="space-y-3">
                {scene.actors.map((actor) => {
                  const ch = characters.find((c) => c.id === actor.characterId);
                  return (
                    <div
                      key={actor.id}
                      className="space-y-3 rounded-xl border border-white/10 bg-[#0f1115] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {actor.kind === 'animal' ? (({ dog: 'Anjing', cat: 'Kucing', deer: 'Rusa', bird: 'Burung', wolf: 'Serigala', cow: 'Sapi', pig: 'Babi', chicken: 'Ayam', sheep: 'Domba', horse: 'Kuda' } as Record<string, string>)[actor.animalType || 'dog']) : (ch?.name || 'Karakter')}
                          </p>
                          <p className="text-[11px] text-slate-400">{actor.kind === 'animal' ? 'Hewan pemeran' : (ch?.role || 'Pemeran')}</p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Hapus aktor ${actor.kind === 'animal' ? actor.animalType : (ch?.name || 'karakter')}`}
                          onClick={() => removeActor(actor.id)}
                          className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">Aksi</label>
                          <select
                            value={actor.animation}
                            onChange={(e) =>
                              updateActor(actor.id, {
                                animation: e.target.value as AnimationActionId,
                              })
                            }
                            className="h-9 w-full rounded-lg border border-white/12 bg-[#171a21] px-2 text-xs text-white"
                          >
                            {ANIMATION_OPTIONS.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-slate-400">Ekspresi</label>
                          <select
                            value={actor.expression}
                            onChange={(e) =>
                              updateActor(actor.id, {
                                expression: e.target.value as FacialExpressionId,
                              })
                            }
                            className="h-9 w-full rounded-lg border border-white/12 bg-[#171a21] px-2 text-xs text-white"
                          >
                            {EXPRESSION_OPTIONS.map((ex) => (
                              <option key={ex.id} value={ex.id}>
                                {ex.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="space-y-2 rounded-lg border border-white/8 bg-[#171a21] p-2.5">
                        <label className="flex min-h-8 items-center gap-2 text-xs font-medium text-slate-300">
                          <input
                            type="checkbox"
                            checked={typeof actor.targetX === 'number' || typeof actor.targetZ === 'number'}
                            onChange={(e) => updateActor(actor.id, e.target.checked
                              ? { targetX: Math.max(-5, Math.min(5, actor.x + (actor.x <= 2 ? 2 : -2))), targetZ: actor.z }
                              : { targetX: undefined, targetZ: undefined })}
                            className="h-4 w-4 accent-orange-500"
                          />
                          Aktifkan perpindahan selama scene
                        </label>
                        {(typeof actor.targetX === 'number' || typeof actor.targetZ === 'number') && (
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="mb-1 flex justify-between text-[11px] text-slate-400">
                                <span>Tujuan X</span>
                                <span className="font-mono tabular-nums">{(actor.targetX ?? actor.x).toFixed(1)}</span>
                              </label>
                              <input type="range" min={-5} max={5} step={0.2}
                                value={actor.targetX ?? actor.x}
                                onChange={(e) => updateActor(actor.id, { targetX: Number(e.target.value) })}
                                className="w-full" />
                            </div>
                            <div>
                              <label className="mb-1 flex justify-between text-[11px] text-slate-400">
                                <span>Tujuan Z</span>
                                <span className="font-mono tabular-nums">{(actor.targetZ ?? actor.z).toFixed(1)}</span>
                              </label>
                              <input type="range" min={-4} max={4} step={0.2}
                                value={actor.targetZ ?? actor.z}
                                onChange={(e) => updateActor(actor.id, { targetZ: Number(e.target.value) })}
                                className="w-full" />
                            </div>
                          </div>
                        )}
                        <p className="text-[10px] leading-relaxed text-slate-500">Karakter bergerak dari posisi awal menuju koordinat tujuan secara bertahap sepanjang durasi scene.</p>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="mb-0.5 flex justify-between text-[11px] text-slate-400">
                            <span>Pos X</span>
                            <span className="font-mono tabular-nums">{actor.x.toFixed(1)}</span>
                          </label>
                          <input
                            type="range"
                            min={-5}
                            max={5}
                            step={0.2}
                            value={actor.x}
                            onChange={(e) => updateActor(actor.id, { x: Number(e.target.value) })}
                            className="w-full"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 flex justify-between text-[11px] text-slate-400">
                            <span>Pos Z</span>
                            <span className="font-mono tabular-nums">{actor.z.toFixed(1)}</span>
                          </label>
                          <input
                            type="range"
                            min={-4}
                            max={4}
                            step={0.2}
                            value={actor.z}
                            onChange={(e) => updateActor(actor.id, { z: Number(e.target.value) })}
                            className="w-full"
                          />
                        </div>
                        <div>
                          <label className="mb-0.5 flex justify-between text-[11px] text-slate-400">
                            <span>Arah</span>
                            <span className="font-mono tabular-nums">{actor.rotationY}°</span>
                          </label>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={15}
                            value={actor.rotationY}
                            onChange={(e) =>
                              updateActor(actor.id, { rotationY: Number(e.target.value) })
                            }
                            className="w-full"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'props' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <select
                aria-label="Pilih properti 3D"
                value={newPropType}
                onChange={(e) => setNewPropType(e.target.value as AssetTypeId)}
                className="h-11 flex-1 rounded-xl border border-white/12 bg-[#0f1115] px-3 text-xs text-white focus:border-orange-500 focus:outline-none"
              >
                {ASSET_LIBRARY.map((item) => (
                  <option key={item.type} value={item.type}>
                    {item.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addProp}
                className="flex min-h-[44px] items-center gap-1 rounded-xl bg-orange-500 px-3.5 text-xs font-semibold text-white hover:bg-orange-400 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tambah
              </button>
            </div>

            {scene.props.length === 0 ? (
              <p className="rounded-xl border border-white/8 bg-[#0f1115] p-4 text-center text-xs text-slate-400">
                Belum ada properti di scene ini. Tambahkan dari daftar di atas atau Asset Library.
              </p>
            ) : (
              <div className="space-y-3">
                {scene.props.map((prop) => (
                  <div
                    key={prop.id}
                    className="space-y-2.5 rounded-xl border border-white/10 bg-[#0f1115] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-white">{prop.label}</p>
                      <button
                        type="button"
                        aria-label={`Hapus properti ${prop.label}`}
                        onClick={() => removeProp(prop.id)}
                        className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-0.5 flex justify-between text-[11px] text-slate-400">
                          <span>X</span>
                          <span className="font-mono tabular-nums">{prop.x.toFixed(1)}</span>
                        </label>
                        <input
                          type="range"
                          min={-7}
                          max={7}
                          step={0.3}
                          value={prop.x}
                          onChange={(e) => updateProp(prop.id, { x: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 flex justify-between text-[11px] text-slate-400">
                          <span>Z</span>
                          <span className="font-mono tabular-nums">{prop.z.toFixed(1)}</span>
                        </label>
                        <input
                          type="range"
                          min={-7}
                          max={4}
                          step={0.3}
                          value={prop.z}
                          onChange={(e) => updateProp(prop.id, { z: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 flex justify-between text-[11px] text-slate-400">
                          <span>Skala</span>
                          <span className="font-mono tabular-nums">{prop.scale.toFixed(1)}x</span>
                        </label>
                        <input
                          type="range"
                          min={0.5}
                          max={2}
                          step={0.1}
                          value={prop.scale}
                          onChange={(e) => updateProp(prop.id, { scale: Number(e.target.value) })}
                          className="w-full"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
