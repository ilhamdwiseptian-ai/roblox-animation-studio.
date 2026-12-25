import {
  BackendStatusResponse,
  StoryGenerateRequest,
  StoryGenerateResponse,
} from '../types/studio';

const rawApiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const API_BASE =
  /^https?:\/\//i.test(rawApiBase) || rawApiBase.startsWith('/')
    ? rawApiBase
    : '';

function buildUrl(path: string): string {
  return API_BASE ? `${API_BASE}${path}` : path;
}

export async function fetchBackendStatus(): Promise<BackendStatusResponse> {
  try {
    const res = await fetch(buildUrl('/api/status'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { ok: false, geminiConfigured: false, model: 'gemini-helium' };
    }
    return (await res.json()) as BackendStatusResponse;
  } catch {
    return { ok: false, geminiConfigured: false, model: 'gemini-helium' };
  }
}

export class StoryApiError extends Error {
  code?: string;
  status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'StoryApiError';
    this.status = status;
    this.code = code;
  }
}

export async function requestAiStory(
  payload: StoryGenerateRequest
): Promise<StoryGenerateResponse> {
  const res = await fetch(buildUrl('/api/story/generate'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    throw new StoryApiError(
      typeof data.error === 'string'
        ? data.error
        : 'Gagal menghubungi server AI Story Generator.',
      res.status,
      typeof data.code === 'string' ? data.code : undefined
    );
  }

  return data as unknown as StoryGenerateResponse;
}


export interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  category?: string;
}

export async function fetchElevenLabsVoices(): Promise<ElevenLabsVoice[]> {
  const res = await fetch(buildUrl('/api/elevenlabs/voices'), {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json().catch(() => ({})) as { voices?: ElevenLabsVoice[]; error?: string };
  if (!res.ok) throw new Error(data.error || 'Gagal mengambil daftar suara ElevenLabs.');
  return data.voices || [];
}

export async function requestElevenLabsSpeech(text: string, voiceId: string): Promise<Blob> {
  const res = await fetch(buildUrl('/api/elevenlabs/speech'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voiceId, modelId: 'eleven_multilingual_v2' }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({})) as { error?: string };
    throw new Error(data.error || 'Gagal membuat audio ElevenLabs.');
  }
  return await res.blob();
}
