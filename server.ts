import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { getElevenLabsVoices, generateElevenLabsSpeech, isElevenLabsConfigured } from './server/elevenLabsService.ts';
import {
  GEMINI_MODEL,
  generateStoryWithGemini,
  isGeminiConfigured,
  validateStoryRequest,
} from './server/storyService.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Trust reverse proxy headers inside Cloud Run / AI Studio
app.set('trust proxy', 1);
app.use(express.json({ limit: '128kb' }));

// Scoped CORS for Capacitor Android/iOS WebViews and local dev
const ALLOWED_ORIGINS = new Set([
  'capacitor://localhost',
  'http://localhost',
  'https://localhost',
  'http://localhost:3000',
  'http://localhost:5173',
  ...(process.env.FRONTEND_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean),
]);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Simple in-memory rate limiter for AI story generation
const rateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 12;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_MAX_REQUESTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

app.get('/api/status', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: isGeminiConfigured(),
    model: GEMINI_MODEL,
    elevenLabsConfigured: isElevenLabsConfigured(),
    elevenLabsNarratorConfigured: Boolean((process.env.ELEVENLABS_NARRATOR_VOICE_ID || '').trim()),
  });
});

app.get('/api/elevenlabs/voices', async (_req: Request, res: Response) => {
  try {
    const voices = await getElevenLabsVoices();
    res.json({ voices });
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status || 502).json({ error: e.message || 'Gagal mengambil daftar suara ElevenLabs.' });
  }
});

app.post('/api/elevenlabs/speech', async (req: Request, res: Response) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const requestedVoiceId = typeof req.body?.voiceId === 'string' ? req.body.voiceId.trim() : '';
  const voiceId = requestedVoiceId || (process.env.ELEVENLABS_NARRATOR_VOICE_ID || '').trim();
  const modelId = typeof req.body?.modelId === 'string' ? req.body.modelId.trim() : 'eleven_multilingual_v2';
  if (!text || text.length > 5000 || !voiceId || voiceId.length > 128) {
    res.status(400).json({ error: 'Teks wajib diisi (maksimal 5.000 karakter) dan Voice ID harus valid.' });
    return;
  }
  try {
    const audio = await generateElevenLabsSpeech({ text, voiceId, modelId });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(audio));
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    res.status(e.status || 502).json({ error: e.message || 'Gagal membuat suara ElevenLabs.' });
  }
});

app.post('/api/story/generate', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Terlalu banyak permintaan cerita dalam 1 menit. Silakan coba sebentar lagi.',
      code: 'RATE_LIMITED',
    });
    return;
  }

  const { data, error } = validateStoryRequest(req.body);
  if (error || !data) {
    res.status(400).json({ error: error || 'Permintaan tidak valid.', code: 'BAD_REQUEST' });
    return;
  }

  try {
    const story = await generateStoryWithGemini(data);
    res.json(story);
  } catch (err: unknown) {
    const e = err as { status?: number; code?: string; message?: string };
    const status = typeof e.status === 'number' ? e.status : 500;
    const message =
      typeof e.message === 'string' && e.message.length > 0
        ? e.message
        : 'Terjadi kesalahan saat membuat cerita dengan Gemini API.';
    res.status(status).json({
      error: message,
      code: e.code || 'STORY_ERROR',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `AI Roblox Animation Studio server running on http://localhost:${PORT} (Gemini configured: ${isGeminiConfigured()})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
