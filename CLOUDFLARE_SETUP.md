# Cloudflare Workers setup (AI Story + Voice API)

This Worker proxies Gemini story generation and ElevenLabs voice generation. API keys stay server-side and are never bundled into the Android APK.

## Deploy the Worker

1. Open Cloudflare Dashboard > Workers & Pages.
2. Create a Worker connected to this GitHub repository.
3. Select branch `cloudflare/workers-elevenlabs` and repository root.
4. Set deploy command to `npx wrangler deploy`.
5. Deploy. The Worker URL looks like `https://roblox-animation-studio-api.<your-subdomain>.workers.dev`.

## Add Worker secrets

Open Worker > Settings > Variables and Secrets > Add > Secret:

- `GEMINI_API_KEY`: required for AI Story Generator.
- `ELEVENLABS_API_KEY`: optional, only needed for ElevenLabs voice generation.
- `ELEVENLABS_NARRATOR_VOICE_ID`: optional default narrator voice ID.

The app can use Android/browser built-in speech as a free preview fallback. Gemini AI generation requires a valid Google AI Studio API key and is subject to the model's rate limits. Never put API keys in GitHub source files, `VITE_*` variables, or APK assets.

## Connect Android app to Worker

The frontend build must know the public Worker URL:

```env
VITE_API_BASE_URL=https://roblox-animation-studio-api.<your-subdomain>.workers.dev
```

In GitHub open Settings > Secrets and variables > Actions > Variables > New repository variable. Set the name to `VITE_API_BASE_URL` and the value to your full Worker URL. The Android APK workflow now reads this variable automatically when it builds the frontend. Push any new commit or rerun the Android APK workflow after setting it. Do not set the secret API keys as frontend variables.

## Test endpoints

- Open `https://<worker-url>/api/status`. It should return JSON with `geminiConfigured: true` after the Gemini secret is saved.
- Generate a story in the app using the Gemini AI mode.
- `GET /api/elevenlabs/voices` tests the optional ElevenLabs integration.
- `POST /api/elevenlabs/speech` generates optional ElevenLabs speech.

## Troubleshooting

- `GEMINI_KEY_MISSING`: add `GEMINI_API_KEY` as a Worker Secret and redeploy.
- `GEMINI_RATE_LIMIT`: wait for the Gemini quota window to reset.
- `GEMINI_TIMEOUT` or temporary 5xx: retry after a short wait.
- If the app says backend unavailable, check `VITE_API_BASE_URL`, Worker deployment, and CORS origin configuration.
