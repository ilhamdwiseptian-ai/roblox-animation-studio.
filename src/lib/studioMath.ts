import {
  MAX_PROJECT_DURATION,
  MAX_SCENE_DURATION,
  MIN_SCENE_DURATION,
  DEFAULT_CHARACTERS,
  getAssetMeta,
  getEnvironmentMeta,
} from './catalog';
import {
  AssetTypeId,
  CharacterProfile,
  EnvironmentPresetId,
  SceneActor,
  SceneItem,
  SceneProp,
  StoryGenerateResponse,
  StudioProject,
} from '../types/studio';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now()
    .toString(36)
    .slice(-4)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function getProjectDuration(scenes: SceneItem[]): number {
  const sum = scenes.reduce((acc, s) => acc + Math.max(0, s.duration), 0);
  return Math.round(sum * 10) / 10;
}

export interface TimelineSegment {
  scene: SceneItem;
  index: number;
  start: number;
  end: number;
}

export function buildTimelineSegments(scenes: SceneItem[]): TimelineSegment[] {
  let cursor = 0;
  return scenes.map((scene, index) => {
    const duration = clamp(scene.duration, MIN_SCENE_DURATION, MAX_SCENE_DURATION);
    const start = cursor;
    const end = cursor + duration;
    cursor = end;
    return { scene, index, start, end };
  });
}

export function getSceneAtTime(
  scenes: SceneItem[],
  time: number
): {
  segment: TimelineSegment | null;
  localTime: number;
  progress: number;
  totalDuration: number;
} {
  const segments = buildTimelineSegments(scenes);
  const totalDuration = segments.length > 0 ? segments[segments.length - 1].end : 0;
  if (segments.length === 0) {
    return { segment: null, localTime: 0, progress: 0, totalDuration: 0 };
  }
  const t = clamp(time, 0, totalDuration);
  let active = segments[segments.length - 1];
  for (const seg of segments) {
    if (t >= seg.start && t < seg.end) {
      active = seg;
      break;
    }
  }
  const localTime = clamp(t - active.start, 0, active.scene.duration);
  const progress =
    active.scene.duration > 0 ? clamp(localTime / active.scene.duration, 0, 1) : 0;
  return { segment: active, localTime, progress, totalDuration };
}

/**
 * Clamp scenes so the sum of durations never exceeds MAX_PROJECT_DURATION (60s).
 * Returns a new array without mutating the input.
 */
export function clampScenesToMaxDuration(
  scenes: SceneItem[],
  maxTotal = MAX_PROJECT_DURATION
): SceneItem[] {
  if (scenes.length === 0) return [];
  const normalized = scenes.map((scene) => ({
    ...scene,
    duration: Math.round(clamp(scene.duration, MIN_SCENE_DURATION, MAX_SCENE_DURATION) * 10) / 10,
  }));
  let total = normalized.reduce((acc, s) => acc + s.duration, 0);
  if (total <= maxTotal) return normalized;

  const scale = maxTotal / total;
  const scaled = normalized.map((s) => ({
    ...s,
    duration: Math.max(MIN_SCENE_DURATION, Math.floor(s.duration * scale * 2) / 2),
  }));

  total = scaled.reduce((acc, s) => acc + s.duration, 0);
  let idx = scaled.length - 1;
  while (total > maxTotal && idx >= 0) {
    const excess = total - maxTotal;
    const canTrim = Math.max(0, scaled[idx].duration - MIN_SCENE_DURATION);
    const trim = Math.min(excess, canTrim);
    scaled[idx].duration = Math.round((scaled[idx].duration - trim) * 10) / 10;
    total = scaled.reduce((acc, s) => acc + s.duration, 0);
    idx -= 1;
  }

  return scaled;
}

export function getRemainingDurationBudget(
  scenes: SceneItem[],
  excludeSceneId?: string,
  maxTotal = MAX_PROJECT_DURATION
): number {
  const used = scenes
    .filter((s) => s.id !== excludeSceneId)
    .reduce((acc, s) => acc + s.duration, 0);
  return Math.max(0, Math.round((maxTotal - used) * 10) / 10);
}

/**
 * Connected scene helper: create a new scene that smoothly carries over
 * actors, environment, and lighting from the previous scene.
 */
export function createConnectedScene(
  previousScene: SceneItem | undefined,
  availableCharacters: CharacterProfile[],
  remainingBudget: number
): SceneItem {
  const duration = clamp(
    Math.min(6, remainingBudget >= MIN_SCENE_DURATION ? remainingBudget : MIN_SCENE_DURATION),
    MIN_SCENE_DURATION,
    MAX_SCENE_DURATION
  );

  if (!previousScene) {
    const firstChar = availableCharacters[0] || DEFAULT_CHARACTERS[0];
    return {
      id: makeId('scene'),
      title: 'Pembukaan',
      duration,
      environment: 'city_day',
      lighting: 'day',
      camera: 'wide',
      cameraDistance: 10,
      transition: 'fade',
      dialogue: 'Halo semuanya! Selamat datang di petualangan blok kita hari ini.',
      speakerId: firstChar.id,
      narratorEnabled: true,
      actors: [
        {
          id: makeId('actor'),
          characterId: firstChar.id,
          x: 0,
          z: 0,
          rotationY: 0,
          animation: 'wave',
          expression: firstChar.defaultExpression,
        },
      ],
      props: [
        {
          id: makeId('prop'),
          assetType: 'tree',
          label: 'Pohon Blok',
          x: -4.2,
          z: -3,
          rotationY: 20,
          scale: 1,
        },
        {
          id: makeId('prop'),
          assetType: 'street_lamp',
          label: 'Lampu Jalan',
          x: 3.5,
          z: -2,
          rotationY: 0,
          scale: 1,
        },
      ],
    };
  }

  const carriedActors: SceneActor[] = previousScene.actors.map((actor) => ({
    ...actor,
    id: makeId('actor'),
    x: typeof actor.targetX === 'number' ? actor.targetX : actor.x,
    z: typeof actor.targetZ === 'number' ? actor.targetZ : actor.z,
    targetX: undefined,
    targetZ: undefined,
    animation: actor.animation === 'run' ? 'walk' : 'talk',
  }));

  const carriedProps: SceneProp[] = previousScene.props.map((prop) => ({
    ...prop,
    id: makeId('prop'),
  }));

  return {
    id: makeId('scene'),
    title: 'Adegan Lanjutan',
    duration,
    environment: previousScene.environment,
    lighting: previousScene.lighting,
    camera: previousScene.camera === 'wide' ? 'closeup' : 'orbit',
    cameraDistance: previousScene.camera === 'wide' ? 6.5 : 9.5,
    transition: 'fade',
    dialogue: 'Cerita berlanjut! Kita harus segera melanjutkan langkah berikutnya.',
    speakerId: carriedActors[0]?.characterId,
    narratorEnabled: true,
    actors: carriedActors,
    props: carriedProps,
  };
}

/**
 * Compute smooth transition alpha & zoom/slide offsets based on local scene time.
 */
export function getTransitionEffect(
  transition: SceneItem['transition'],
  localTime: number,
  duration: number
): { fadeAlpha: number; zoomOffset: number; slideX: number } {
  const edge = Math.min(0.45, duration * 0.2);
  if (transition === 'cut' || edge <= 0.01) {
    return { fadeAlpha: 0, zoomOffset: 0, slideX: 0 };
  }

  let t = 0;
  if (localTime < edge) {
    t = 1 - localTime / edge;
  } else if (localTime > duration - edge) {
    t = (localTime - (duration - edge)) / edge;
  }
  const eased = t * t * (3 - 2 * t);

  if (transition === 'fade') {
    return { fadeAlpha: eased, zoomOffset: 0, slideX: 0 };
  }
  if (transition === 'zoom') {
    return { fadeAlpha: eased * 0.4, zoomOffset: eased * 2.2, slideX: 0 };
  }
  // slide
  const dir = localTime < edge ? -1 : 1;
  return { fadeAlpha: eased * 0.55, zoomOffset: 0, slideX: dir * eased * 100 };
}

/**
 * Deterministic local story generator so the app works completely offline
 * without requiring Google AI Studio or a Gemini API key.
 */
export function generateLocalStory(
  theme: string,
  targetDuration: number,
  style: EnvironmentPresetId,
  characters: CharacterProfile[]
): StudioProject {
  const cleanTheme = theme.trim() || 'Petualangan Obby di Pulau Langit';
  const clampedTarget = clamp(targetDuration || 30, 12, MAX_PROJECT_DURATION);
  const sceneCount = clampedTarget <= 18 ? 3 : clampedTarget <= 36 ? 4 : clampedTarget <= 48 ? 5 : 6;
  const perScene = Math.round((clampedTarget / sceneCount) * 2) / 2;

  const cast = characters.length >= 2 ? characters : DEFAULT_CHARACTERS;
  const hero = cast[0];
  const partner = cast[1] || cast[0];
  const rival = cast[2] || cast[0];
  const envMeta = getEnvironmentMeta(style);

  const lower = cleanTheme.toLowerCase();
  let bgmMood: StudioProject['bgmMood'] = 'adventure';
  let propA: AssetTypeId = 'flag';
  let propB: AssetTypeId = 'chest';
  let propC: AssetTypeId = 'trophy';

  if (lower.includes('misteri') || lower.includes('malam') || lower.includes('hantu') || lower.includes('portal')) {
    bgmMood = 'mystery';
    propA = 'street_lamp';
    propB = 'portal';
    propC = 'star_orb';
  } else if (lower.includes('mobil') || lower.includes('balap') || lower.includes('kota')) {
    bgmMood = 'upbeat';
    propA = 'car';
    propB = 'tower_block';
    propC = 'trophy';
  } else if (lower.includes('hutan') || lower.includes('kemah') || lower.includes('api')) {
    bgmMood = 'calm';
    propA = 'pine_tree';
    propB = 'campfire';
    propC = 'chest';
  } else if (lower.includes('peternak') || lower.includes('farm') || lower.includes('sapi') || lower.includes('ayam') || lower.includes('kuda')) {
    bgmMood = 'calm';
    propA = 'barn';
    propB = 'hay_bale';
    propC = 'tractor';
  }

  const templates: Array<Omit<SceneItem, 'id' | 'duration'>> = [
    {
      title: 'Pembukaan Misi',
      environment: style,
      lighting: envMeta.lighting,
      camera: 'wide',
      cameraDistance: 10.5,
      transition: 'fade',
      dialogue: `Hari ini dimulai kisah ${cleanTheme}. ${hero.name} dan ${partner.name} bersiap menghadapi tantangan!`,
      speakerId: hero.id,
      narratorEnabled: true,
      actors: [
        {
          id: makeId('actor'),
          characterId: hero.id,
          x: -1.4,
          z: 0.4,
          targetX: -0.8,
          targetZ: 0.2,
          rotationY: 18,
          animation: 'wave',
          expression: 'happy',
        },
        {
          id: makeId('actor'),
          characterId: partner.id,
          x: 1.5,
          z: -0.2,
          rotationY: -22,
          animation: 'talk',
          expression: 'cool',
        },
      ],
      props: [
        { id: makeId('prop'), assetType: propA, label: getAssetMeta(propA).label, x: -4.2, z: -2.6, rotationY: 18, scale: 1 },
        { id: makeId('prop'), assetType: 'tree', label: 'Pohon Blok', x: 4.5, z: -3.2, rotationY: -15, scale: 1 },
      ],
    },
    {
      title: 'Langkah Pertama',
      environment: style,
      lighting: envMeta.lighting,
      camera: 'side_track',
      cameraDistance: 9.2,
      transition: 'slide',
      dialogue: `${partner.name} melihat petunjuk pertama di depan. Ayo kita ikuti jalurnya dengan hati-hati!`,
      speakerId: partner.id,
      narratorEnabled: true,
      actors: [
        {
          id: makeId('actor'),
          characterId: hero.id,
          x: -2.4,
          z: 0,
          targetX: 0.4,
          targetZ: 0,
          rotationY: 75,
          animation: 'walk',
          expression: 'happy',
        },
        {
          id: makeId('actor'),
          characterId: partner.id,
          x: -0.2,
          z: -1.1,
          targetX: 2.2,
          targetZ: -0.4,
          rotationY: 85,
          animation: 'run',
          expression: 'surprised',
        },
      ],
      props: [
        { id: makeId('prop'), assetType: propA, label: getAssetMeta(propA).label, x: 3.4, z: -2.2, rotationY: -10, scale: 1.05 },
        { id: makeId('prop'), assetType: 'rock', label: 'Batu Besar', x: -3.6, z: -2.8, rotationY: 45, scale: 0.9 },
      ],
    },
    {
      title: 'Rintangan Muncul',
      environment: style,
      lighting: envMeta.lighting === 'day' ? 'sunset' : envMeta.lighting,
      camera: 'low_angle',
      cameraDistance: 8.2,
      transition: 'zoom',
      dialogue: `Tiba-tiba ${rival.name} muncul menghalangi jalan! Jangan panik, kita harus tetap kompak.`,
      speakerId: rival.id,
      narratorEnabled: true,
      actors: [
        {
          id: makeId('actor'),
          characterId: hero.id,
          x: -1.8,
          z: 0.8,
          rotationY: 50,
          animation: 'point',
          expression: 'angry',
        },
        {
          id: makeId('actor'),
          characterId: rival.id,
          x: 1.9,
          z: -0.5,
          rotationY: -65,
          animation: 'jump',
          expression: 'surprised',
        },
      ],
      props: [
        { id: makeId('prop'), assetType: propB, label: getAssetMeta(propB).label, x: 0, z: -2.6, rotationY: 0, scale: 1.1 },
        { id: makeId('prop'), assetType: 'fence', label: 'Pagar Kayu', x: -3.8, z: -1.8, rotationY: 12, scale: 1 },
      ],
    },
    {
      title: 'Puncak Aksi',
      environment: style,
      lighting: envMeta.lighting,
      camera: 'orbit',
      cameraDistance: 9.0,
      transition: 'fade',
      dialogue: `Dengan kerja sama yang luar biasa, rintangan berhasil dilewati dan tujuan utama sudah terlihat!`,
      speakerId: hero.id,
      narratorEnabled: true,
      actors: [
        {
          id: makeId('actor'),
          characterId: hero.id,
          x: -1.0,
          z: 0.2,
          targetX: -0.5,
          targetZ: -0.6,
          rotationY: 10,
          animation: 'jump',
          expression: 'happy',
        },
        {
          id: makeId('actor'),
          characterId: partner.id,
          x: 1.2,
          z: 0.2,
          rotationY: -15,
          animation: 'point',
          expression: 'cool',
        },
      ],
      props: [
        { id: makeId('prop'), assetType: propB, label: getAssetMeta(propB).label, x: 0.1, z: -2.1, rotationY: 180, scale: 1.15 },
        { id: makeId('prop'), assetType: 'star_orb', label: 'Bintang Melayang', x: 0.1, z: -2.1, rotationY: 0, scale: 1 },
      ],
    },
    {
      title: 'Penemuan Besar',
      environment: style,
      lighting: 'sunset',
      camera: 'closeup',
      cameraDistance: 6.8,
      transition: 'zoom',
      dialogue: `Lihat ini! Semua usaha kita terbayar lunas. Petualangan ${cleanTheme} benar-benar tak terlupakan.`,
      speakerId: partner.id,
      narratorEnabled: true,
      actors: [
        {
          id: makeId('actor'),
          characterId: hero.id,
          x: -1.1,
          z: 0,
          rotationY: 20,
          animation: 'talk',
          expression: 'happy',
        },
        {
          id: makeId('actor'),
          characterId: partner.id,
          x: 1.1,
          z: 0,
          rotationY: -20,
          animation: 'celebrate',
          expression: 'happy',
        },
      ],
      props: [
        { id: makeId('prop'), assetType: propC, label: getAssetMeta(propC).label, x: 0, z: -1.6, rotationY: 0, scale: 1.15 },
        { id: makeId('prop'), assetType: 'street_lamp', label: 'Lampu Jalan', x: -3.4, z: -2.4, rotationY: 0, scale: 1 },
      ],
    },
    {
      title: 'Selebrasi Akhir',
      environment: style,
      lighting: envMeta.lighting === 'night' ? 'night' : 'day',
      camera: 'wide',
      cameraDistance: 9.8,
      transition: 'fade',
      dialogue: `Terima kasih sudah menonton! Jangan lupa siapkan cerita seru berikutnya di studio kita.`,
      speakerId: hero.id,
      narratorEnabled: true,
      actors: [
        {
          id: makeId('actor'),
          characterId: hero.id,
          x: -1.6,
          z: 0.2,
          rotationY: 12,
          animation: 'dance',
          expression: 'happy',
        },
        {
          id: makeId('actor'),
          characterId: partner.id,
          x: 0,
          z: 0.6,
          rotationY: 0,
          animation: 'celebrate',
          expression: 'cool',
        },
        {
          id: makeId('actor'),
          characterId: rival.id,
          x: 1.7,
          z: 0.1,
          rotationY: -12,
          animation: 'wave',
          expression: 'happy',
        },
      ],
      props: [
        { id: makeId('prop'), assetType: propC, label: getAssetMeta(propC).label, x: 0, z: -2.4, rotationY: 0, scale: 1.2 },
        { id: makeId('prop'), assetType: 'flag', label: 'Bendera Cekpoint', x: -3.8, z: -2.0, rotationY: 15, scale: 1 },
        { id: makeId('prop'), assetType: 'flag', label: 'Bendera Cekpoint', x: 3.8, z: -2.0, rotationY: -15, scale: 1 },
      ],
    },
  ];

  const pickedIndices =
    sceneCount === 3
      ? [0, 2, 5]
      : sceneCount === 4
        ? [0, 1, 3, 5]
        : sceneCount === 5
          ? [0, 1, 2, 4, 5]
          : [0, 1, 2, 3, 4, 5];

  const isFarmTheme = /peternak|farm|sapi|ayam|kuda|domba|kebun/i.test(cleanTheme);
  const farmAnimals: Array<'cow' | 'pig' | 'chicken' | 'sheep' | 'horse'> = ['cow', 'chicken', 'pig', 'sheep', 'horse'];
  const farmProps: AssetTypeId[] = ['barn', 'tractor', 'hay_bale', 'silo', 'windmill', 'water_trough', 'milk_can', 'vegetable_crate', 'fence', 'tree'];
  const rawScenes: SceneItem[] = pickedIndices.map((idx, sceneIndex) => {
    const base = templates[idx];
    if (!isFarmTheme) return { ...base, id: makeId('scene'), duration: perScene };
    const livestock: SceneActor[] = farmAnimals.slice(sceneIndex % 3, sceneIndex % 3 + 2).map((animalType, animalIndex) => ({
      id: makeId('actor'),
      kind: 'animal',
      animalType,
      characterId: '',
      x: animalIndex === 0 ? -2.8 : 2.7,
      z: 0.7 + animalIndex * 0.35,
      rotationY: animalIndex === 0 ? 20 : -20,
      targetX: animalIndex === 0 ? -1.2 : 1.2,
      targetZ: 0.4,
      animation: sceneIndex % 2 === 0 ? 'walk' : 'idle',
      expression: 'happy',
    }));
    const props = farmProps.slice((sceneIndex * 2) % farmProps.length).concat(farmProps).slice(0, 8).map((assetType, propIndex) => ({
      id: makeId('prop'),
      assetType,
      label: getAssetMeta(assetType).label,
      x: [-6, -4.3, -2.6, -0.9, 0.9, 2.6, 4.3, 6][propIndex],
      z: propIndex % 2 === 0 ? -2.8 : -3.8,
      rotationY: propIndex * 13,
      scale: assetType === 'barn' || assetType === 'tractor' ? 1.15 : 0.8 + (propIndex % 3) * 0.15,
    }));
    return {
      ...base,
      id: makeId('scene'),
      duration: perScene,
      title: ['Pagi di Peternakan', 'Memberi Makan Ternak', 'Traktor di Ladang', 'Mencari Anak Sapi', 'Panen Hasil Kebun', 'Senja di Lumbung'][sceneIndex] || base.title,
      dialogue: sceneIndex === 0 ? 'Selamat datang di peternakan! Hari ini kita akan merawat hewan dan mengelola ladang.' : sceneIndex === 1 ? 'Ayo beri makan sapi, domba, dan ayam. Pastikan semua ternak mendapat air dan pakan.' : sceneIndex === 2 ? 'Traktor mulai bekerja di ladang. Kita harus mengumpulkan hasil panen sebelum sore.' : sceneIndex === 3 ? 'Seekor anak sapi tersesat di dekat pagar. Kita harus menemukannya bersama-sama!' : sceneIndex === 4 ? 'Keranjang sayuran sudah penuh. Peternakan kita semakin berkembang!' : 'Matahari mulai terbenam. Semua hewan kembali ke kandang dengan aman.',
      actors: [...base.actors.slice(0, 2), ...livestock],
      props,
      environment: 'forest_camp',
      lighting: sceneIndex >= 5 ? 'sunset' : 'day',
    };
  });

  const scenes = clampScenesToMaxDuration(rawScenes, MAX_PROJECT_DURATION);
  const now = new Date().toISOString();

  return {
    id: makeId('proj'),
    title: cleanTheme.slice(0, 60),
    theme: cleanTheme,
    aspectRatio: '16:9',
    targetDuration: getProjectDuration(scenes),
    source: 'local',
    bgmEnabled: true,
    bgmMood,
    scenes,
    createdAt: now,
    updatedAt: now,
  };
}

export function buildProjectFromAiResponse(
  theme: string,
  aspectRatio: StudioProject['aspectRatio'],
  ai: StoryGenerateResponse,
  characters: CharacterProfile[]
): StudioProject {
  const validCharIds = new Set(characters.map((c) => c.id));
  const fallbackChar = characters[0] || DEFAULT_CHARACTERS[0];

  const scenes: SceneItem[] = ai.scenes.map((draft, i) => {
    const actors: SceneActor[] = (draft.actors || []).slice(0, 4).map((a, idx) => {
      const isAnimal = a.kind === 'animal' && Boolean(a.animalType);
      const charId = isAnimal ? '' : validCharIds.has(a.characterId)
        ? a.characterId
        : characters[idx % characters.length]?.id || fallbackChar.id;
      return {
        id: makeId('actor'),
        characterId: charId,
        kind: isAnimal ? 'animal' : 'character',
        animalType: isAnimal ? a.animalType : undefined,
        animalColor: isAnimal ? a.animalColor : undefined,
        x: clamp(Number(a.x) || (idx - 0.5) * 2.2, -5, 5),
        z: clamp(Number(a.z) || 0, -4, 4),
        rotationY: clamp(Number(a.rotationY) || 0, -180, 180),
        targetX: typeof a.targetX === 'number' ? clamp(a.targetX, -5, 5) : undefined,
        targetZ: typeof a.targetZ === 'number' ? clamp(a.targetZ, -4, 4) : undefined,
        animation: a.animation || 'talk',
        expression: a.expression || 'happy',
      };
    });

    if (actors.length === 0) {
      actors.push({
        id: makeId('actor'),
        characterId: fallbackChar.id,
        kind: 'character',
        x: 0,
        z: 0,
        rotationY: 0,
        animation: 'talk',
        expression: 'happy',
      });
    }

    const props: SceneProp[] = (draft.props || []).slice(0, 6).map((p) => {
      const meta = getAssetMeta(p.assetType);
      return {
        id: makeId('prop'),
        assetType: meta.type,
        label: meta.label,
        x: clamp(Number(p.x) || 0, -7, 7),
        z: clamp(Number(p.z) || -2.5, -7, 4),
        rotationY: clamp(Number(p.rotationY) || 0, -180, 180),
        scale: clamp(Number(p.scale) || meta.defaultScale, 0.5, 2.2),
      };
    });

    // Keep the cast visually separated and move scenery away from the performance area.
    actors.forEach((actor, index) => {
      for (let prior = 0; prior < index; prior += 1) {
        const other = actors[prior];
        if (Math.hypot(actor.x - other.x, actor.z - other.z) < 1.65) {
          const shift = (index % 2 === 0 ? 1 : -1) * 1.35;
          actor.x = clamp(actor.x + shift, -5, 5);
          actor.z = clamp(actor.z + 0.45, -4, 4);
          if (typeof actor.targetX === 'number') actor.targetX = clamp(actor.targetX + shift, -5, 5);
        }
      }
    });
    props.forEach((prop) => {
      if (actors.some((actor) => Math.hypot(prop.x - actor.x, prop.z - actor.z) < 1.8)) {
        prop.z = clamp(prop.z - 2.4, -7, 4);
      }
    });

    return {
      id: makeId('scene'),
      title: (draft.title || `Adegan ${i + 1}`).slice(0, 50),
      duration: clamp(Number(draft.duration) || 6, MIN_SCENE_DURATION, MAX_SCENE_DURATION),
      environment: draft.environment || 'city_day',
      lighting: draft.lighting || 'day',
      camera: draft.camera || 'wide',
      cameraDistance: draft.camera === 'closeup' ? 6.5 : 9.6,
      transition: draft.transition || 'fade',
      dialogue: (draft.dialogue || '').slice(0, 260),
      speakerId: actors.find((actor) => actor.kind !== 'animal')?.characterId,
      narratorEnabled: true,
      actors,
      props,
    };
  });

  // Carry each recurring cast member from the previous scene's final position.
  const lastPositions = new Map<string, { x: number; z: number }>();
  for (const scene of scenes) {
    for (const actor of scene.actors) {
      const castKey = actor.kind === 'animal'
        ? `animal:${actor.animalType}`
        : `character:${actor.characterId}`;
      const previous = lastPositions.get(castKey);
      if (previous) {
        actor.x = previous.x;
        actor.z = previous.z;
      }
      lastPositions.set(castKey, {
        x: typeof actor.targetX === 'number' ? actor.targetX : actor.x,
        z: typeof actor.targetZ === 'number' ? actor.targetZ : actor.z,
      });
    }
  }

  const clamped = clampScenesToMaxDuration(scenes, MAX_PROJECT_DURATION);
  const now = new Date().toISOString();
  return {
    id: makeId('proj'),
    title: (ai.title || theme).slice(0, 60),
    theme,
    aspectRatio,
    targetDuration: getProjectDuration(clamped),
    source: 'gemini',
    bgmEnabled: true,
    bgmMood: ai.bgmMood || 'adventure',
    storySummary: ai.storySummary,
    hook: ai.hook,
    description: ai.description,
    caption: ai.caption,
    hashtags: ai.hashtags,
    scenes: clamped,
    createdAt: now,
    updatedAt: now,
  };
}

export function createStarterProject(): StudioProject {
  const proj = generateLocalStory(
    'Petualangan Obby di Pulau Langit',
    28,
    'sunset_obby',
    DEFAULT_CHARACTERS
  );
  return {
    ...proj,
    id: 'proj_starter_obby',
    title: 'Petualangan Obby di Pulau Langit',
    source: 'starter',
  };
}

export function validateImportedProject(raw: unknown): StudioProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.title !== 'string' || !Array.isArray(obj.scenes) || obj.scenes.length === 0) {
    return null;
  }
  const now = new Date().toISOString();
  const scenes = clampScenesToMaxDuration(
    obj.scenes
      .filter((s): s is SceneItem => Boolean(s && typeof s === 'object' && typeof (s as SceneItem).title === 'string'))
      .map((s) => ({
        ...s,
        id: s.id || makeId('scene'),
        duration: clamp(Number(s.duration) || 5, MIN_SCENE_DURATION, MAX_SCENE_DURATION),
        actors: Array.isArray(s.actors) ? s.actors : [],
        props: Array.isArray(s.props) ? s.props : [],
      })),
    MAX_PROJECT_DURATION
  );
  if (scenes.length === 0) return null;
  return {
    id: makeId('proj'),
    title: obj.title.slice(0, 80),
    theme: typeof obj.theme === 'string' ? obj.theme : obj.title,
    aspectRatio: obj.aspectRatio === '9:16' ? '9:16' : '16:9',
    targetDuration: getProjectDuration(scenes),
    source: 'manual',
    bgmEnabled: typeof obj.bgmEnabled === 'boolean' ? obj.bgmEnabled : true,
    bgmMood:
      obj.bgmMood === 'upbeat' || obj.bgmMood === 'mystery' || obj.bgmMood === 'calm'
        ? obj.bgmMood
        : 'adventure',
    storySummary: typeof obj.storySummary === 'string' ? obj.storySummary : undefined,
    hook: typeof obj.hook === 'string' ? obj.hook : undefined,
    description: typeof obj.description === 'string' ? obj.description : undefined,
    caption: typeof obj.caption === 'string' ? obj.caption : undefined,
    hashtags: Array.isArray(obj.hashtags) ? obj.hashtags.filter((tag): tag is string => typeof tag === 'string').slice(0, 12) : undefined,
    scenes,
    createdAt: now,
    updatedAt: now,
  };
}
