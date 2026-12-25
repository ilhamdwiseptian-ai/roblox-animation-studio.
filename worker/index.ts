interface Env {
  ELEVENLABS_API_KEY: string;
  ELEVENLABS_NARRATOR_VOICE_ID?: string;
  GEMINI_API_KEY?: string;
  FRONTEND_ORIGINS?: string;
  GEMINI_MODEL?: string;
}

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };

function corsHeaders(request: Request, env: Env): Headers {
  const origin = request.headers.get("Origin") || "";
  const allowed = new Set([
    "capacitor://localhost",
    "http://localhost",
    "https://localhost",
    "http://localhost:5173",
    ...(env.FRONTEND_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean),
  ]);
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  });
  if (allowed.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function json(data: unknown, status: number, cors: Headers): Response {
  const headers = new Headers(cors);
  headers.set("Content-Type", JSON_HEADERS["Content-Type"]);
  return new Response(JSON.stringify(data), { status, headers });
}


const ENVIRONMENTS = ["city_day", "sunset_obby", "night_mystery", "school_yard", "forest_camp", "stage_studio"];
const LIGHTING = ["day", "sunset", "night", "studio"];
const CAMERAS = ["wide", "closeup", "orbit", "low_angle", "side_track", "over_shoulder"];
const TRANSITIONS = ["cut", "fade", "zoom", "slide"];
const ANIMATIONS = ["idle", "walk", "run", "wave", "jump", "dance", "talk", "point", "celebrate"];
const EXPRESSIONS = ["happy", "surprised", "angry", "sad", "cool", "neutral"];
const ASSETS = ["tree","pine_tree","rock","bush","house","portal","tower_block","car","skateboard","chest","trophy","table","street_lamp","campfire","fence","flag","star_orb","grass_patch","flower","mushroom","tent","bench","signpost","bridge","mountain","waterfall","boat","airplane","robot_npc","traffic_light","storefront","street_food","dog","cat","deer","bird","wolf","cow","pig","chicken","sheep","horse","barn","tractor","hay_bale","silo","windmill","water_trough","milk_can","vegetable_crate"];
const MOODS = ["upbeat", "adventure", "mystery", "calm"];

function safeEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && allowed.includes(value as T) ? value as T : fallback;
}
function bounded(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}
function cleanText(value: unknown, max: number, fallback = ""): string {
  return typeof value === "string" ? value.trim().slice(0, max) : fallback;
}

async function generateGeminiStory(body: unknown, env: Env): Promise<Record<string, unknown>> {
  if (!env.GEMINI_API_KEY?.trim()) {
    throw Object.assign(new Error("GEMINI_API_KEY belum dipasang di Cloudflare Worker Secrets."), { status: 503, code: "GEMINI_KEY_MISSING" });
  }
  if (!body || typeof body !== "object") {
    throw Object.assign(new Error("Data permintaan tidak valid."), { status: 400, code: "INVALID_REQUEST" });
  }
  const input = body as Record<string, unknown>;
  const theme = cleanText(input.theme, 240);
  if (theme.length < 3) throw Object.assign(new Error("Tema minimal 3 karakter."), { status: 400, code: "INVALID_THEME" });
  const duration = bounded(input.targetDuration, 15, 60, 30);
  const style = safeEnum(input.style, ENVIRONMENTS, "sunset_obby");
  const rawCharacters = Array.isArray(input.characters) ? input.characters.slice(0, 20) : [];
  const characters = rawCharacters.map((item) => {
    const c = item && typeof item === "object" ? item as Record<string, unknown> : {};
    return { id: cleanText(c.id, 80), name: cleanText(c.name, 50), role: cleanText(c.role, 50) };
  }).filter((c) => c.id && c.name);
  if (!characters.length) throw Object.assign(new Error("Tambahkan minimal satu karakter sebelum membuat cerita AI."), { status: 400, code: "NO_CHARACTERS" });

  const prompt = `Kamu adalah AI Director profesional untuk video animasi Roblox 3D pendek berbahasa Indonesia.
Buat satu cerita yang kuat, mudah dipahami, emosional, punya hook 2 detik pertama, konflik, eskalasi, klimaks, dan ending memuaskan. Semua scene harus saling menyambung secara sebab-akibat dan kontinuitas lokasi/karakter.
Tema: ${theme}
Durasi total target maksimal ${duration} detik.
Lingkungan awal pilihan pengguna: ${style}
Karakter yang tersedia (gunakan hanya ID ini): ${JSON.stringify(characters)}
Aset prop yang tersedia (gunakan hanya ID ini): ${ASSETS.join(", ")}
Pilih karakter pendukung berdasarkan kebutuhan cerita. Jangan membuat ID karakter baru. Hewan boleh menjadi PEMERAN AKTIF: gunakan actor dengan kind='animal', animalType salah satu dog, cat, deer, bird, wolf, cow, pig, chicken, sheep, horse, animalColor opsional, characterId kosong, dan tetap isi x,z,rotationY,targetX,targetZ,animation,expression. Hewan yang hanya menjadi latar boleh tetap dimasukkan sebagai props.
Keluarkan HANYA JSON valid tanpa markdown dengan struktur:
{
"title":"judul pendek menarik",
"storySummary":"ringkasan cerita",
"hook":"kalimat hook pembuka",
"description":"deskripsi video",
"caption":"caption media sosial",
"hashtags":["#Roblox","#Animasi"],
"bgmMood":"adventure",
"scenes":[
{"title":"judul scene","duration":6,"environment":"sunset_obby","lighting":"sunset","camera":"wide","transition":"fade","dialogue":"narasi/dialog singkat bahasa Indonesia","speakerName":"nama karakter",
"actors":[{"kind":"character","characterId":"ID_DARI_DAFTAR","x":-1,"z":0,"rotationY":0,"targetX":1,"targetZ":0,"animation":"run","expression":"happy"},{"kind":"animal","animalType":"dog","animalColor":"#c08457","characterId":"","x":2,"z":0,"rotationY":0,"targetX":3,"targetZ":1,"animation":"run","expression":"happy"}],
"props":[{"assetType":"tree","x":2,"z":-2,"rotationY":0,"scale":1}]
}]
Buat 3 sampai 8 scene. Durasi scene 2-15 detik dan total tepat mendekati target tanpa melewati ${duration}. Maksimal 4 aktor dan 10 props per scene. Jika tema berhubungan dengan peternakan/farm, utamakan aset barn, tractor, hay_bale, silo, windmill, water_trough, milk_can, vegetable_crate, fence, tree serta hewan cow, pig, chicken, sheep, horse. Buat variasi lokasi seperti halaman lumbung, kandang sapi, kandang ayam, padang rumput, ladang sayur, area traktor dan tempat minum ternak. Jangan hanya mengulang properti yang sama; setiap scene harus punya detail latar yang berbeda dan relevan. Posisi X antara -5 dan 5, Z antara -4 dan 4. Variasikan kamera, gerakan, ekspresi, props dan transisi sesuai aksi. Setiap scene memiliki dialog/narasi yang singkat dan dapat diucapkan dalam durasinya. Pastikan semua nilai enum sesuai daftar. Judul, hook, description dan caption harus menarik tetapi jangan menjanjikan viral.`;

  const model = cleanText(env.GEMINI_MODEL, 80, "gemini-3.8-flash");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  let upstream: Response;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.8, topP: 0.9, maxOutputTokens: 7000, responseMimeType: "application/json" },
      }),
      signal: AbortSignal.timeout(55000),
    });
  } catch {
    throw Object.assign(new Error("Koneksi ke Gemini terputus atau melewati batas waktu. Coba lagi."), { status: 504, code: "GEMINI_TIMEOUT" });
  }
  if (!upstream.ok) {
    const raw = await upstream.json().catch(() => ({})) as { error?: { message?: string; status?: string } };
    const code = upstream.status === 429 ? "GEMINI_RATE_LIMIT" : upstream.status >= 500 ? "GEMINI_TEMPORARY_UNAVAILABLE" : "GEMINI_REQUEST_FAILED";
    const message = upstream.status === 429
      ? "Batas penggunaan Gemini sedang tercapai. Tunggu sebentar lalu coba lagi."
      : upstream.status >= 500
        ? "Layanan Gemini sedang sibuk. Coba lagi beberapa saat."
        : cleanText(raw.error?.message, 300, "Gemini menolak permintaan. Periksa konfigurasi model dan API key.");
    throw Object.assign(new Error(message), { status: upstream.status === 429 ? 429 : upstream.status >= 500 ? 503 : 502, code });
  }
  const envelope = await upstream.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const rawText = (envelope.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
  let parsed: Record<string, unknown>;
  try {
    const normalized = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    parsed = JSON.parse(normalized) as Record<string, unknown>;
  } catch {
    throw Object.assign(new Error("AI menghasilkan format cerita yang tidak terbaca. Silakan coba lagi."), { status: 502, code: "INVALID_AI_JSON" });
  }
  const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, 8) : [];
  if (rawScenes.length < 2) throw Object.assign(new Error("AI belum menghasilkan scene yang cukup. Coba buat ulang."), { status: 502, code: "INCOMPLETE_STORY" });
  const validIds = new Set(characters.map((c) => c.id));
  const scenes = rawScenes.map((raw, index) => {
    const s = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
    const actors = (Array.isArray(s.actors) ? s.actors : []).slice(0, 4).map((rawActor) => {
      const a = rawActor && typeof rawActor === "object" ? rawActor as Record<string, unknown> : {};
      const kind = a.kind === "animal" ? "animal" : "character";
      const characterId = cleanText(a.characterId, 80);
      const animalType = safeEnum(a.animalType, ["dog", "cat", "deer", "bird", "wolf", "cow", "pig", "chicken", "sheep", "horse"], "cow");
      if (kind === "character" && !validIds.has(characterId)) return null;
      return {
        kind,
        ...(kind === "animal" ? { animalType, animalColor: cleanText(a.animalColor, 20) } : {}),
        characterId: kind === "animal" ? "" : characterId,
        x: bounded(a.x, -5, 5, 0), z: bounded(a.z, -4, 4, 0),
        rotationY: bounded(a.rotationY, -180, 180, 0),
        targetX: bounded(a.targetX, -5, 5, bounded(a.x, -5, 5, 0)),
        targetZ: bounded(a.targetZ, -4, 4, bounded(a.z, -4, 4, 0)),
        animation: safeEnum(a.animation, ANIMATIONS, "talk"),
        expression: safeEnum(a.expression, EXPRESSIONS, "neutral"),
      };
    }).filter(Boolean);
    const props = (Array.isArray(s.props) ? s.props : []).slice(0, 10).map((rawProp) => {
      const p = rawProp && typeof rawProp === "object" ? rawProp as Record<string, unknown> : {};
      return {
        assetType: safeEnum(p.assetType, ASSETS, "chest"),
        x: bounded(p.x, -7, 7, 0), z: bounded(p.z, -7, 4, -2),
        rotationY: bounded(p.rotationY, -180, 180, 0), scale: bounded(p.scale, 0.5, 2.2, 1),
      };
    });
    return {
      title: cleanText(s.title, 50, `Adegan ${index + 1}`),
      duration: bounded(s.duration, 2, 15, 5),
      environment: safeEnum(s.environment, ENVIRONMENTS, style),
      lighting: safeEnum(s.lighting, LIGHTING, "day"),
      camera: safeEnum(s.camera, CAMERAS, "wide"),
      transition: safeEnum(s.transition, TRANSITIONS, "fade"),
      dialogue: cleanText(s.dialogue, 260),
      speakerName: cleanText(s.speakerName, 50),
      actors, props,
    };
  });
  const requestedTotal = Math.min(duration, scenes.reduce((sum, s) => sum + s.duration, 0));
  let remaining = requestedTotal;
  const normalizedScenes = scenes.map((s, index) => {
    const countLeft = scenes.length - index - 1;
    const sceneDuration = Math.max(2, Math.min(15, s.duration, remaining - countLeft * 2));
    remaining -= sceneDuration;
    return { ...s, duration: sceneDuration };
  }).filter((s) => s.duration >= 2);
  return {
    title: cleanText(parsed.title, 60, theme),
    storySummary: cleanText(parsed.storySummary, 700),
    hook: cleanText(parsed.hook, 180),
    description: cleanText(parsed.description, 1000),
    caption: cleanText(parsed.caption, 500),
    hashtags: (Array.isArray(parsed.hashtags) ? parsed.hashtags : []).slice(0, 12).map((tag) => cleanText(tag, 40)).filter(Boolean),
    bgmMood: safeEnum(parsed.bgmMood, MOODS, "adventure"),
    source: "gemini",
    scenes: normalizedScenes,
  };
}

async function elevenLabs(path: string, env: Env, init: RequestInit = {}): Promise<Response> {
  if (!env.ELEVENLABS_API_KEY?.trim()) {
    throw new Error("ELEVENLABS_API_KEY belum dikonfigurasi sebagai Secret di Cloudflare.");
  }
  return fetch(`https://api.elevenlabs.io/v1${path}`, {
    ...init,
    headers: {
      "xi-api-key": env.ELEVENLABS_API_KEY,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/status" && request.method === "GET") {
        return json({
          ok: true,
          geminiConfigured: Boolean(env.GEMINI_API_KEY?.trim()),
          // Safe diagnostics: expose binding names/presence only, never secret values.
          geminiSecretBindingPresent: Object.prototype.hasOwnProperty.call(env, "GEMINI_API_KEY"),
          geminiSecretLength: env.GEMINI_API_KEY?.trim().length || 0,
          elevenLabsConfigured: Boolean(env.ELEVENLABS_API_KEY?.trim()),
          elevenLabsSecretBindingPresent: Object.prototype.hasOwnProperty.call(env, "ELEVENLABS_API_KEY"),
          elevenLabsSecretLength: env.ELEVENLABS_API_KEY?.trim().length || 0,
          elevenLabsNarratorConfigured: Boolean(env.ELEVENLABS_NARRATOR_VOICE_ID?.trim()),
          availableConfigBindings: Object.keys(env).filter((key) => /GEMINI|ELEVENLABS|FRONTEND_ORIGINS/i.test(key)),
          model: env.GEMINI_MODEL || "gemini-3.8-flash",
          hosting: "cloudflare-workers",
        }, 200, cors);
      }

      if (url.pathname === "/api/elevenlabs/voices" && request.method === "GET") {
        const upstream = await elevenLabs("/voices", env);
        if (!upstream.ok) {
          const detail = (await upstream.text()).slice(0, 400);
          return json({ error: `ElevenLabs API (${upstream.status}): ${detail}` }, upstream.status === 429 ? 429 : 502, cors);
        }
        const data = await upstream.json() as { voices?: Array<{ voice_id?: string; name?: string; category?: string }> };
        const voices = (data.voices || [])
          .filter((voice) => voice.voice_id && voice.name)
          .map((voice) => ({ voice_id: voice.voice_id, name: voice.name, category: voice.category }));
        return json({ voices }, 200, cors);
      }

      if (url.pathname === "/api/elevenlabs/speech" && request.method === "POST") {
        const body = await request.json() as { text?: unknown; voiceId?: unknown; modelId?: unknown };
        const text = typeof body.text === "string" ? body.text.trim() : "";
        const voiceId = typeof body.voiceId === "string" && body.voiceId.trim()
          ? body.voiceId.trim()
          : (env.ELEVENLABS_NARRATOR_VOICE_ID || "").trim();
        const modelId = typeof body.modelId === "string" ? body.modelId.trim() : "eleven_multilingual_v2";
        if (!text || text.length > 5000 || !voiceId || voiceId.length > 128) {
          return json({ error: "Teks wajib diisi (maksimal 5.000 karakter) dan Voice ID harus valid." }, 400, cors);
        }
        const upstream = await elevenLabs(`/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, env, {
          method: "POST",
          body: JSON.stringify({ text, model_id: modelId || "eleven_multilingual_v2" }),
        });
        if (!upstream.ok) {
          const detail = (await upstream.text()).slice(0, 400);
          return json({ error: `ElevenLabs API (${upstream.status}): ${detail}` }, upstream.status === 429 ? 429 : 502, cors);
        }
        const headers = new Headers(cors);
        headers.set("Content-Type", "audio/mpeg");
        headers.set("Cache-Control", "no-store");
        return new Response(upstream.body, { status: 200, headers });
      }

      if (url.pathname === "/api/story/generate" && request.method === "POST") {
        const body = await request.json().catch(() => null);
        const story = await generateGeminiStory(body, env);
        return json(story, 200, cors);
      }

      return json({ error: "Endpoint tidak ditemukan." }, 404, cors);
    } catch (error) {
      const typed = error as Error & { status?: number; code?: string };
      const status = typeof typed.status === "number" ? typed.status : 500;
      return json({
        error: typed.message || "Kesalahan backend.",
        ...(typed.code ? { code: typed.code } : {}),
      }, status, cors);
    }
  },
};
