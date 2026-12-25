export type AspectRatio = '16:9' | '9:16';

export type EnvironmentPresetId =
  | 'city_day'
  | 'sunset_obby'
  | 'night_mystery'
  | 'school_yard'
  | 'forest_camp'
  | 'stage_studio';

export type LightingMood = 'day' | 'sunset' | 'night' | 'studio';

export type CameraPresetId =
  | 'wide'
  | 'closeup'
  | 'orbit'
  | 'low_angle'
  | 'side_track'
  | 'over_shoulder';

export type TransitionType = 'cut' | 'fade' | 'zoom' | 'slide';

export type AnimationActionId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'wave'
  | 'jump'
  | 'dance'
  | 'talk'
  | 'point'
  | 'celebrate';

export type FacialExpressionId =
  | 'happy'
  | 'surprised'
  | 'angry'
  | 'sad'
  | 'cool'
  | 'neutral';

export type HatStyleId =
  | 'none'
  | 'spiky'
  | 'cap'
  | 'crown'
  | 'beanie'
  | 'headphones'
  | 'helmet';

export type AccessoryStyleId =
  | 'none'
  | 'backpack'
  | 'sword'
  | 'glasses'
  | 'cape';

export type AssetCategoryId =
  | 'alam'
  | 'bangunan'
  | 'kendaraan'
  | 'properti'
  | 'dekorasi'
  | 'efek'
  | 'peternakan';

export type AssetTypeId =
  | 'tree'
  | 'pine_tree'
  | 'rock'
  | 'bush'
  | 'house'
  | 'portal'
  | 'tower_block'
  | 'car'
  | 'skateboard'
  | 'chest'
  | 'trophy'
  | 'table'
  | 'street_lamp'
  | 'campfire'
  | 'fence'
  | 'flag'
  | 'star_orb'
  | 'grass_patch'
  | 'flower'
  | 'mushroom'
  | 'tent'
  | 'bench'
  | 'signpost'
  | 'bridge'
  | 'mountain'
  | 'waterfall'
  | 'boat'
  | 'airplane'
  | 'robot_npc'
  | 'traffic_light'
  | 'storefront'
  | 'street_food'
  | 'dog'
  | 'cat'
  | 'deer'
  | 'bird'
  | 'wolf'
  | 'cow'
  | 'pig'
  | 'chicken'
  | 'sheep'
  | 'horse'
  | 'barn'
  | 'tractor'
  | 'hay_bale'
  | 'silo'
  | 'windmill'
  | 'water_trough'
  | 'milk_can'
  | 'vegetable_crate';

export interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  hatStyle: HatStyleId;
  hatColor: string;
  accessory: AccessoryStyleId;
  defaultExpression: FacialExpressionId;
  voicePitch: number;
  voiceRate: number;
  elevenLabsVoiceId?: string;
  createdAt: string;
}

export interface SceneActor {
  id: string;
  characterId: string;
  kind?: 'character' | 'animal';
  animalType?: 'dog' | 'cat' | 'deer' | 'bird' | 'wolf' | 'cow' | 'pig' | 'chicken' | 'sheep' | 'horse';
  animalColor?: string;
  x: number;
  z: number;
  rotationY: number; // degrees
  animation: AnimationActionId;
  expression: FacialExpressionId;
  targetX?: number; // optional end position for movement inside scene
  targetZ?: number;
}

export interface SceneProp {
  id: string;
  assetType: AssetTypeId;
  label: string;
  x: number;
  z: number;
  rotationY: number; // degrees
  scale: number;
  color?: string;
}

export interface SceneItem {
  id: string;
  title: string;
  duration: number; // seconds, total across project <= 60
  environment: EnvironmentPresetId;
  lighting: LightingMood;
  camera: CameraPresetId;
  cameraDistance: number;
  transition: TransitionType;
  dialogue: string;
  voiceStyle?: 'natural' | 'mystery' | 'energetic' | 'educational';
  speakerId?: string;
  narratorEnabled: boolean;
  actors: SceneActor[];
  props: SceneProp[];
}

export interface StudioProject {
  id: string;
  title: string;
  theme: string;
  aspectRatio: AspectRatio;
  targetDuration: number; // <= 60
  source: 'gemini' | 'local' | 'starter' | 'manual';
  bgmEnabled: boolean;
  bgmMood: 'upbeat' | 'adventure' | 'mystery' | 'calm';
  scenes: SceneItem[];
  storySummary?: string;
  hook?: string;
  description?: string;
  caption?: string;
  hashtags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AssetCatalogItem {
  type: AssetTypeId;
  label: string;
  category: AssetCategoryId;
  defaultColor: string;
  defaultScale: number;
  description: string;
}

export interface BackendStatusResponse {
  ok: boolean;
  geminiConfigured: boolean;
  model: string;
  elevenLabsConfigured?: boolean;
  elevenLabsNarratorConfigured?: boolean;
}

export interface StoryGenerateRequest {
  theme: string;
  targetDuration: number;
  style: EnvironmentPresetId;
  characters: Array<{ id: string; name: string; role: string }>;
}

export interface GeneratedSceneDraft {
  title: string;
  duration: number;
  environment: EnvironmentPresetId;
  lighting: LightingMood;
  camera: CameraPresetId;
  transition: TransitionType;
  dialogue: string;
  speakerName?: string;
  actors: Array<{
    kind?: 'character' | 'animal';
    animalType?: 'dog' | 'cat' | 'deer' | 'bird' | 'wolf' | 'cow' | 'pig' | 'chicken' | 'sheep' | 'horse';
    animalColor?: string;
    characterId: string;
    x: number;
    z: number;
    rotationY: number;
    targetX?: number;
    targetZ?: number;
    animation: AnimationActionId;
    expression: FacialExpressionId;
  }>;
  props: Array<{
    assetType: AssetTypeId;
    x: number;
    z: number;
    rotationY: number;
    scale: number;
  }>;
}

export interface StoryGenerateResponse {
  title: string;
  storySummary?: string;
  hook?: string;
  description?: string;
  caption?: string;
  hashtags?: string[];
  bgmMood: 'upbeat' | 'adventure' | 'mystery' | 'calm';
  source: 'gemini';
  scenes: GeneratedSceneDraft[];
}
