# Alisina — portfolio (Alisina OS)

Personal portfolio of **Alisina (Ali Sina)** — AI filmmaker, UGC creator, clipper and motion-graphics creator.

The landing page is a procedurally built 3D desk (three.js, no external models) with a retro CRT computer. Clicking the monitor, pressing Enter or scrolling flies the camera into the screen, where a retro-OS desktop holds the portfolio:

- **About Me** — who Ali is, in three lines, plus ambassador badges
- **Ambassador & Partners** — HeyGen, GMI Cloud, creator partner programs, brands
- **UGC Videos** / **Motion Graphics** — 15 videos each, click to play, link to the X post
- **Chat with Ali's Agent** — an AI chat about Ali, powered by GMI Cloud
- **Contact & Socials**

Phones, tablets, small windows, low-memory devices and `prefers-reduced-motion` get the plain 2D OS view (no WebGL). Visitors can also press **Skip to 2D view**. For testing, `?mode=3d` or `?mode=2d` forces a mode. English and Persian (FA) are available from the taskbar.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## Environment variables

| Variable | Required | Default | What it does |
| --- | --- | --- | --- |
| `GMI_API_KEY` | for the chat | — | GMI Cloud API key (console.gmicloud.ai). Used only on the server by `/api/chat`; never sent to the browser. If it is missing, the chat window shows a friendly "offline, email Ali" message. |
| `GMI_MODEL` | no | `deepseek-ai/DeepSeek-V4-Flash` | Any chat model ID from GMI Cloud's OpenAI-compatible API (`https://api.gmi-serving.com/v1`). |

Locally put them in `.env.local`:

```
GMI_API_KEY=your-key-here
GMI_MODEL=deepseek-ai/DeepSeek-V4-Flash
```

On Vercel, add them under **Project → Settings → Environment Variables** and redeploy.

### How the agent works

- `src/app/api/chat/route.ts` calls `POST https://api.gmi-serving.com/v1/chat/completions` with streaming on, `max_tokens` 400 and the last 10 messages (each capped at 800 characters).
- The system prompt is built from `src/config/agent-knowledge.md`. Edit that file to change what the agent knows; it is told never to invent facts and to point work inquiries to sinavardak@gmail.com.
- There is a light per-IP rate limit (8 messages per minute, 80 per day, kept in memory on each server instance).

## Content

- Profile, socials, partners and brands: `src/config/site.ts`
- Video list (brand, caption, date, X link): `src/config/videos.ts`
- Video files: `public/videos/ugc/<id>.mp4|jpg` and `public/videos/motion/<id>.mp4|jpg` (H.264, max 720p, about 1.5–4 MB each, with a poster frame)
- UI text in English/Persian: `src/i18n/en.json`, `src/i18n/fa.json`
