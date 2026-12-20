# VISION AI (frontend)

Web interface for the [video intelligence backend](../video-intelligence-platform): group videos into Knowledge,
read what happened, chat with the footage, and review incidents and accidents.

## Run

Needs Node 22 or newer (`nvm use`; the system Node on this machine is too old).

```bash
# 1. the backend
cd ../video-intelligence-platform && docker compose up -d

# 2. this app
cd ../vision_ai
nvm use
npm install
npm run dev                  # http://localhost:5180
```

Open <http://localhost:5180> and press **Connect to server** (default `http://127.0.0.1:8770`). No key or login.

The backend must allow this page's address: `CORS_ORIGINS` in its `.env` needs `http://localhost:5180`
(already set on this machine). It also needs `DEFAULT_TENANT` set, because this app sends no API key.

Port 5180 is used because 5173 was taken by another project here.

## Screens

| Route | What it is |
|---|---|
| `/` | Overview: counts, recent videos, processing, possible incidents, service health |
| `/knowledge`, `/knowledge/:id` | Collections; multi-file upload with progress, processing states, removal |
| `/videos/:id?t=` | Player with timeline, summary, clips, segments, tracked objects, events |
| `/chat/:id` | Questions about attached Knowledge; streamed answers with clickable sources |
| `/search` | Nearest matching moments, without a written answer |
| `/events`, `/events/:id` | Review possible crimes and incidents; an assistant panel |
| `/accidents`, `/accidents/:id` | Ask or filter; report with video, evidence, corrections, printing |
| `/reports`, `/processing`, `/settings` | Report list, pipeline status and reruns, server address and health |

Built from `../video-intelligence-platform/docs/FRONTEND_PROMPT.md`. Its demo mode is not included: that was for
hosted builders that cannot reach a backend.

## Layout

```
src/api         one client; streaming (fetch) and uploads (XHR)
src/types       API types, copied from the contract
src/hooks       queries, mutations, polling
src/store       server address (session storage) and the upload queue
src/components  layout, shared controls, video, knowledge, chat
src/pages       one file per screen
e2e             browser tests and the stand-in backend they use
```

## Tests

```bash
npm test                     # parsing, status and formatting logic
npm run build                # type check and production build
```

Browser tests run the real backend code with stand-in AI models, a separate database and no GPU. They need the
backend's image built, and sample videos in `e2e/.seed/`: `traffic.mp4`, `accident.mp4`, `shop.mp4` (at least
25 seconds long) and `upload-me.mp4` (any short clip, different from the others).

```bash
./e2e/start-backend.sh       # fake backend on 127.0.0.1:8790
npm run e2e                  # set CHROME_PATH, or run: npx playwright install chromium
docker rm -f vision-ai-fake
```

## Serving it elsewhere

`npm run build` puts static files in `dist/`. Serve them with any web server that sends unknown paths to
`index.html`, and add that address to the backend's `CORS_ORIGINS`. The backend has no login and listens on its
own machine only; put authentication in front of both before using them on a network.
