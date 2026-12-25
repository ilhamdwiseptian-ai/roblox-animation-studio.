import { GoogleGenAI } from '@google/genai';
import type {
  AnimationActionId,
  AssetTypeId,
  CameraPresetId,
  EnvironmentPresetId,
  FacialExpressionId,
  LightingMood,
  StoryGenerateRequest,
  StoryGenerateResponse,
  TransitionType,
} from '../src/types/studio';

export const GEMINI_MODEL = 'gemini-helium';

const VALID_ENVIRONMENTS: EnvironmentPresetId[] = [
  'city_day',
  'sunset_obby',
  'night_mystery',
  'school_yard',
  'forest_camp',
  'stage_studio',
];

const VALID_LIGHTING: LightingMood[] = ['day', 'sunset', 'night', 'studio'];
const VALID_CAMERAS: CameraPresetId[] = [
  'wide',
  'closeup',
  'orbit',
  'low_angle',
  'side_track',
  'over_shoulder',
];
const VALID_TRANSITIONS: TransitionType[] = ['cut', 'fade', 'zoom', 'slide'];
const VALID_ANIMATIONS: AnimationActionId[] = [
  'idle',
  'walk',
  'run',
  'wave',
  'jump',
  'dance',
  'talk',
  'point',
  'celebrate',
];
const VALID_EXPRESSIONS: FacialExpressionId[] = [
  'happy',
  'surprised',
  'angry',
  'sad',
  'cool',
  'neutral',
];
const VALID_ASSETS: AssetTypeId[] = [
  'tree',
  'pine_tree',
  'rock',
  'bush',
  'house',
  'portal',
  'tower_block',
  'car',
  'skateboard',
  'chest',
  'trophy',
  'table',
  'street_lamp',
  'campfire',
  'fence',
  'flag',
  'star_orb',
  'grass_patch', 'flower', 'mushroom', 'tent', 'bench', 'signpost', 'bridge', 'mountain',
  'waterfall', 'boat', 'airplane', 'robot_npc', 'traffic_light', 'storefront', 'street_food',
];

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export function isGeminiConfigured(): boolean {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

export function validateStoryRequest(body: unknown): {
  data?: StoryGenerateRequest;
  error?: string;
} {
  if (!body || typeof body !== 'object') {
    return { error: 'Payload permintaan tidak valid.' };
  }
  const obj = body as Record<string, unknown>;
  const rawTheme = typeof obj.theme === 'string' ? obj.theme.trim() : '';
  if (rawTheme.length < 3) {
    return { error: 'Tema cerita minimal 3 karakter.' };
  }
  if (rawTheme.length > 240) {
    return { error: 'Tema cerita maksimal 240 karakter.' };
  }

  const rawDuration = Number(obj.targetDuration);
  const targetDuration = Number.isFinite(rawDuration)
    ? Math.min(60, Math.max(12, Math.round(rawDuration)))
    : 30;

  const rawStyle = String(obj.style || 'sunset_obby') as EnvironmentPresetId;
  const style: EnvironmentPresetId = VALID_ENVIRONMENTS.includes(rawStyle)
    ? rawStyle
    : 'sunset_obby';

  const rawChars = Array.isArray(obj.characters) ? obj.characters : [];
  const characters = rawChars
    .slice(0, 6)
    .filter(
      (c): c is { id: string; name: string; role: string } =>
        Boolean(c && typeof c === 'object' && typeof (c as { id?: unknown }).id === 'string')
    )
    .map((c) => ({
      id: String(c.id).slice(0, 64),
      name: String(c.name || 'Karakter').slice(0, 40),
      role: String(c.role || 'Pemeran').slice(0, 60),
    }));

  return {
    data: {
      theme: rawTheme,
      targetDuration,
      style,
      characters,
    },
  };
}

export async function generateStoryWithGemini(
  req: StoryGenerateRequest
): Promise<StoryGenerateResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error(
      'GEMINI_API_KEY belum dikonfigurasi di server. Gunakan mode Generator Lokal atau tambahkan kunci Gemini di environment backend.'
    ) as Error & { status?: number; code?: string };
    err.status = 503;
    err.code = 'GEMINI_NOT_CONFIGURED';
    throw err;
  }

  const sceneCount =
    req.targetDuration <= 18
      ? 3
      : req.targetDuration <= 36
        ? 4
        : req.targetDuration <= 48
          ? 5
          : 6;

  const castSummary =
    req.characters.length > 0
      ? req.characters
          .map((c) => `- id: "${c.id}", name: "${c.name}", role: "${c.role}"`)
          .join('\n')
      : '- id: "char_raka", name: "Raka", role: "Pahlawan Utama"\n- id: "char_nadia", name: "Nadia", role: "Penjelajah Cerdas"';

  const prompt = `Buat naskah storyboard animasi Roblox 3D berbahasa Indonesia yang saling terhubung dari tema berikut:
Tema: "${req.theme}"
Target durasi total: ${req.targetDuration} detik (WAJIB <= 60 detik)
Jumlah scene: tepat ${sceneCount} scene
Gaya lingkungan utama: ${req.style}

Daftar karakter yang tersedia (gunakan characterId yang sesuai):
${castSummary}

Ketentuan cerita:
1. Setiap scene harus saling berhubungan dari pembukaan, aksi/konflik, hingga penutup.
2. Dialog tiap scene singkat, natural untuk voice over (1–2 kalimat pendek Bahasa Indonesia).
3. Atur posisi aktor (x antara -4 dan 4, z antara -3 dan 2) agar tidak saling bertabrakan.
4. Sertakan targetX/targetZ jika aktor berjalan atau berlari.
5. Gunakan hanya nilai enum yang valid dari schema.`;

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: prompt,
    system_instruction:
      'Anda adalah sutradara animasi 3D bergaya blok Roblox untuk video pendek maksimal 60 detik. Output selalu JSON valid sesuai schema dan gunakan Bahasa Indonesia yang seru, aman untuk semua umur, dan mudah dipahami.',
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          bgmMood: {
            type: 'string',
            enum: ['upbeat', 'adventure', 'mystery', 'calm'],
          },
          scenes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                duration: { type: 'number' },
                environment: { type: 'string', enum: VALID_ENVIRONMENTS },
                lighting: { type: 'string', enum: VALID_LIGHTING },
                camera: { type: 'string', enum: VALID_CAMERAS },
                transition: { type: 'string', enum: VALID_TRANSITIONS },
                dialogue: { type: 'string' },
                speakerName: { type: 'string' },
                actors: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      characterId: { type: 'string' },
                      x: { type: 'number' },
                      z: { type: 'number' },
                      targetX: { type: 'number' },
                      targetZ: { type: 'number' },
                      rotationY: { type: 'number' },
                      animation: { type: 'string', enum: VALID_ANIMATIONS },
                      expression: { type: 'string', enum: VALID_EXPRESSIONS },
                    },
                    required: [
                      'characterId',
                      'x',
                      'z',
                      'rotationY',
                      'animation',
                      'expression',
                    ],
                  },
                },
                props: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      assetType: { type: 'string', enum: VALID_ASSETS },
                      x: { type: 'number' },
                      z: { type: 'number' },
                      rotationY: { type: 'number' },
                      scale: { type: 'number' },
                    },
                    required: ['assetType', 'x', 'z', 'rotationY', 'scale'],
                  },
                },
              },
              required: [
                'title',
                'duration',
                'environment',
                'lighting',
                'camera',
                'transition',
                'dialogue',
                'actors',
                'props',
              ],
            },
          },
        },
        required: ['title', 'bgmMood', 'scenes'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Respons dari model Gemini kosong.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('Gagal membaca format JSON dari Gemini API.');
  }

  const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
  if (rawScenes.length === 0) {
    throw new Error('Gemini tidak mengembalikan daftar scene.');
  }

  const bgmMood =
    parsed.bgmMood === 'upbeat' ||
    parsed.bgmMood === 'mystery' ||
    parsed.bgmMood === 'calm'
      ? parsed.bgmMood
      : 'adventure';

  return {
    title: typeof parsed.title === 'string' ? parsed.title : req.theme,
    bgmMood,
    source: 'gemini',
    scenes: rawScenes as StoryGenerateResponse['scenes'],
  };
}
