const API_BASE = 'https://api.elevenlabs.io/v1';

function getApiKey(): string {
  const key = (process.env.ELEVENLABS_API_KEY || '').trim();
  if (!key || key === 'YOUR_ELEVENLABS_API_KEY') {
    const error = new Error('ELEVENLABS_API_KEY belum dikonfigurasi di backend.') as Error & { status?: number };
    error.status = 503;
    throw error;
  }
  return key;
}

async function elevenFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'xi-api-key': getApiKey(),
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const message = await response.text().catch(() => '');
    const error = new Error(`ElevenLabs API (${response.status}): ${message.slice(0, 500) || response.statusText}`) as Error & { status?: number };
    error.status = response.status === 401 ? 401 : response.status === 429 ? 429 : 502;
    throw error;
  }
  return response;
}

export function isElevenLabsConfigured(): boolean {
  const key = (process.env.ELEVENLABS_API_KEY || '').trim();
  return Boolean(key && key !== 'YOUR_ELEVENLABS_API_KEY');
}

export async function getElevenLabsVoices(): Promise<Array<{ voice_id: string; name: string; category?: string }>> {
  const response = await elevenFetch('/voices');
  const data = await response.json() as { voices?: Array<{ voice_id?: string; name?: string; category?: string }> };
  return (data.voices || [])
    .filter((voice) => typeof voice.voice_id === 'string' && typeof voice.name === 'string')
    .map((voice) => ({ voice_id: voice.voice_id!, name: voice.name!, category: voice.category }));
}

export async function generateElevenLabsSpeech(input: {
  text: string;
  voiceId: string;
  modelId?: string;
}): Promise<ArrayBuffer> {
  const response = await elevenFetch(`/text-to-speech/${encodeURIComponent(input.voiceId)}?output_format=mp3_44100_128`, {
    method: 'POST',
    body: JSON.stringify({
      text: input.text,
      model_id: input.modelId || 'eleven_multilingual_v2',
    }),
  });
  return response.arrayBuffer();
}
