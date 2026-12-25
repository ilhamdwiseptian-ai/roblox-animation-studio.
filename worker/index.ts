interface Env {
  ELEVENLABS_API_KEY: string;
  ELEVENLABS_NARRATOR_VOICE_ID?: string;
  GEMINI_API_KEY?: string;
  FRONTEND_ORIGINS?: string;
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
          model: "gemini-helium",
          elevenLabsConfigured: Boolean(env.ELEVENLABS_API_KEY?.trim()),
          elevenLabsNarratorConfigured: Boolean(env.ELEVENLABS_NARRATOR_VOICE_ID?.trim()),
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
        return json({
          error: "AI Story Generator via Gemini belum dipasang pada Cloudflare Worker ini. Gunakan Generator Lokal sementara.",
          code: "GEMINI_WORKER_NOT_CONFIGURED",
        }, 501, cors);
      }

      return json({ error: "Endpoint tidak ditemukan." }, 404, cors);
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Kesalahan backend." }, 500, cors);
    }
  },
};
