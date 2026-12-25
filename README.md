# AI Roblox Animation Studio

Aplikasi web **mobile-first** (kompatibel Android via **Capacitor**) untuk membuat video animasi Roblox 3D maksimal **60 detik** dari satu tema menggunakan **React**, **TypeScript**, **Vite**, **Three.js**, **Web Speech API**, **MediaRecorder**, dan **IndexedDB**.

## Fitur Utama

- **Dashboard Modern**: Buat proyek baru dari satu tema dengan pilihan durasi (15/30/45/60 detik), rasio layar (`16:9` / `9:16`), dan dunia utama. Dilengkapi manajemen proyek tersimpan (Buka, Duplikat, Hapus, Ekspor/Impor JSON).
- **AI Story Generator (Opsional & Aman di Backend)**:
  - **AI Gemini (Backend)**: Menggunakan `@google/genai` (`gemini-helium`) di server Express (`server.ts`) sehingga `GEMINI_API_KEY` tidak pernah terekspos ke browser.
  - **Generator Lokal**: Berjalan 100% offline tanpa API key dan tanpa ketergantungan Google AI Studio.
- **Three.js 3D Viewport**: Karakter blok bergaya Roblox dengan sendi lengan/kaki bergerak, ekspresi wajah prosedural (`CanvasTexture`), topi/aksesori, 6 lingkungan dunia, dan 17 properti 3D prosedural.
- **Timeline & Scene Saling Terhubung**: Maksimal total 60 detik, mendukung tambah scene lanjutan (mewarisi karakter & dunia dari scene sebelumnya), duplikat, hapus, geser urutan, dan scrubber playhead.
- **Scene Editor Lengkap**: Edit judul, durasi, lingkungan, pencahayaan, gerakan kamera, transisi (`Fade`/`Cut`/`Zoom`/`Slide`), dialog/subtitle, aktor (posisi X/Z, arah, animasi, ekspresi), serta properti 3D.
- **Character Manager & Asset Library**: Kustomisasi warna, topi/rambut, aksesori, ekspresi default, pitch/kecepatan suara karakter, serta cari dan tambahkan aset 3D ke scene aktif.
- **Voice Over & Musik Latar**: Menggunakan Web Speech API bawaan browser untuk narasi per scene dan synthesizer Web Audio API untuk musik latar.
- **Ekspor Video Nyata**: Menggunakan `MediaRecorder` + `canvas.captureStream()` untuk merekam animasi 3D, subtitle, transisi, dan musik latar ke file `.webm` / `.mp4`.
- **IndexedDB**: Semua proyek dan karakter tersimpan lokal di perangkat.

## Struktur Proyek

- `src/` — Frontend React + TypeScript + Three.js + IndexedDB + Audio/Video Export
- `server.ts` & `server/storyService.ts` — Backend Express opsional dengan endpoint `/api/status` dan `/api/story/generate`
- `capacitor.config.ts` — Konfigurasi siap pakai untuk build Android Capacitor
- `src/lib/studioMath.test.ts` — Unit test logika timeline, batas 60 detik, transisi, dan generator lokal

## Cara Menjalankan Secara Lokal (Tanpa Google AI Studio)

1. Install dependensi:
   ```bash
   npm install
   ```
2. Salin file environment:
   ```bash
   cp .env.example .env
   ```
3. (Opsional) Jika ingin mengaktifkan fitur **AI Gemini (Backend)**, isi `GEMINI_API_KEY` di `.env`. Jika dikosongkan, aplikasi tetap berjalan penuh dengan **Generator Lokal**.
4. Jalankan server pengembangan (frontend + backend):
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.

## Pengujian & Build Produksi

```bash
# Unit test logika inti
npm test

# Type check
npm run lint

# Build frontend statis ke folder dist/
npm run build
```

## Panduan Build Android dengan Capacitor

1. Install Capacitor CLI dan platform Android:
   ```bash
   npm install @capacitor/core @capacitor/android
   npm install -D @capacitor/cli
   ```
2. (Opsional) Jika backend API dihosting terpisah, set `VITE_API_BASE_URL=https://api.domain-anda.com` sebelum build.
3. Build web app dan sinkronkan ke Android:
   ```bash
   npm run build
   npx cap add android
   npx cap sync android
   npx cap open android
   ```


## ElevenLabs voice integration

The backend can use ElevenLabs for character dialogue and narration. Keep the API key on the server only.

Set these environment variables on the backend host:

- `ELEVENLABS_API_KEY`: your ElevenLabs API key.
- `ELEVENLABS_NARRATOR_VOICE_ID` (optional): default voice ID for narrator lines when a scene has no assigned character voice.
- `FRONTEND_ORIGINS` (optional): comma-separated list of hosted frontend origins allowed by CORS, for example `https://your-app.example`.

In Character Manager, enter an ElevenLabs Voice ID for each character and use **Tes Suara ElevenLabs** to preview it. During scene playback, the assigned character voice is used when configured; otherwise the existing browser speech voice is used as fallback. Video export can prepare and mix configured ElevenLabs dialogue clips with the scene audio. ElevenLabs usage is subject to the account's plan, quota, and billing.

## Expanded procedural scene assets

The asset library now includes additional Three.js Roblox-style assets such as grass, flowers, mushrooms, tents, benches, signposts, bridges, mountains, waterfalls, boats, aircraft, robot NPCs, traffic lights, storefronts, and food carts. Story generation is prompted to select a richer set of scene props while keeping them relevant to the story and avoiding actor obstruction.

## Validation

GitHub Actions runs TypeScript checks, unit tests, and a production Vite build for pushes and pull requests. Android APK packaging remains a separate Capacitor build step.

Cloudflare deployment update
