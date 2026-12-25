# Cloudflare Workers setup (no Render)

This Worker hosts the ElevenLabs API proxy. The ElevenLabs API key stays in Cloudflare Worker Secrets and is never shipped in the Android APK.

## Deploy from the Cloudflare dashboard

1. Create/sign in to a Cloudflare account and open Workers & Pages.
2. Create an application / Worker and connect this GitHub repository.
3. Select branch `cloudflare/workers-elevenlabs`.
4. Set the project root directory to the repository root.
5. Set the deploy command to `npx wrangler deploy`. No build command is required for this Worker.
6. Save and deploy. The Worker URL will look like `https://roblox-animation-studio-api.<your-subdomain>.workers.dev`.

## Add secrets

Open the Worker > Settings > Variables and Secrets > Add > Secret:

- `ELEVENLABS_API_KEY`: paste the key from ElevenLabs.
- `ELEVENLABS_NARRATOR_VOICE_ID`: optional default narrator voice ID.
- `GEMINI_API_KEY`: optional; Gemini story generation is not yet implemented in this Worker.

Never add secrets to GitHub source files, Wrangler vars, APK assets, or any `VITE_*` variable.

## Test

- `https://<worker-url>/api/status`
- `https://<worker-url>/api/elevenlabs/voices`

The speech endpoint is POST-only: `/api/elevenlabs/speech`.

## Connect the Android app

Set `VITE_API_BASE_URL` to the Worker URL when building the frontend, for example:

```env
VITE_API_BASE_URL=https://roblox-animation-studio-api.<your-subdomain>.workers.dev
```

Then build the web assets and run `npx cap sync android` before producing a new APK. The URL is public configuration; the ElevenLabs key remains a Worker Secret.

## Important limitations

- Cloudflare Workers Free currently lists 100,000 requests/day and a 10 ms CPU-time limit per request. The ElevenLabs audio generation itself runs on ElevenLabs' service; the Worker proxies the request. External API usage and ElevenLabs character quotas may still incur limits or charges.
- The current Worker branch implements status and ElevenLabs voices/speech. Gemini cloud story generation is deliberately reported as not configured; the app's local story generator remains the fallback until a separate Gemini Worker route is implemented.
