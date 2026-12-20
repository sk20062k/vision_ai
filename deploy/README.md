# Frontend on Cloudflare, backend through a Cloudflare Tunnel

```
your browser ──→ vision.sankalp.stream   (Cloudflare Workers: the frontend files)
             └─→ api.sankalp.stream      (Cloudflare Tunnel) ──→ the backend on your GPU server
```

The backend is protected by an **API key**: the part of `API_KEYS` before `:demo` in
`video-intelligence-platform/.env`. Anyone who has it can see and delete your videos.
`DEFAULT_TENANT` must be empty there, otherwise no key is asked for.

## Backend: once

1. Cloudflare dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel** (Cloudflared). Put its token in
   `video-intelligence-platform/.env` as `CLOUDFLARE_TUNNEL_TOKEN=...`.
2. In the tunnel, add a public hostname: `api.sankalp.stream`, type **HTTP**, URL `api:8000`.

In `.env`, `CORS_ORIGINS` must contain `https://vision.sankalp.stream`, and `COMPOSE_PROFILES=tunnel` starts the
tunnel with the rest. Leave the public name out of `ALLOWED_HOSTS`.

## Backend: each time you want it

```bash
cd video-intelligence-platform
docker compose up -d         # the platform and the tunnel
docker compose down          # stops both, closing public access
```

To close public access but keep the platform running: `docker compose stop tunnel`. Because containers restart
by themselves, the tunnel is also back after a reboot unless you stopped it. Check from your own computer:
<https://api.sankalp.stream/health> should show `"auth":"api key"`.

## Frontend: GitHub → Cloudflare (recommended)

Repo: [github.com/sk20062k/vision_ai](https://github.com/sk20062k/vision_ai). Each push to `main` runs
[`.github/workflows/cloudflare.yml`](../.github/workflows/cloudflare.yml): `npm ci`, build with
`VITE_BACKEND_URL`, then `wrangler deploy` using [`wrangler.jsonc`](../wrangler.jsonc) (Workers static
assets with SPA routing).

### One-time setup

1. **Cloudflare API token** (dashboard → My Profile → API Tokens → Create Token → Custom):
   - Account → **Workers Scripts** → Edit
   - Account → **Workers Assets** → Edit (if shown)
2. **GitHub** → repository → **Settings → Secrets and variables → Actions → New repository secret**:
   | Name | Value |
   |---|---|
   | `CLOUDFLARE_API_TOKEN` | token from step 1 |
   | `CLOUDFLARE_ACCOUNT_ID` | dashboard → Overview → Account ID |
   | `VITE_BACKEND_URL` | `https://api.sankalp.stream` (or your tunnel hostname) |
3. Push `main`. **Actions** should show a green deploy. The worker name is `vision-ai` (`wrangler.jsonc`).
4. **Custom domain** (once): **Workers & Pages → vision-ai → Settings → Domains & Routes → Add custom
   domain** → `vision.sankalp.stream`.

Manual re-deploy: **Actions → Deploy to Cloudflare → Run workflow**.

### Alternative: Cloudflare Pages connected to GitHub

You can instead create a **Pages** project (Workers & Pages → Create → Pages → Connect to Git) on this
repository:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variable | `VITE_BACKEND_URL` = your API URL |
| Node version | 22+ (match `.nvmrc`) |

Add the same custom domain on the Pages project. You do not need the GitHub Action if Pages builds on
Cloudflare's side (those builds count toward the monthly Pages build limit). The Worker + Action path uses
**direct upload** and avoids that limit.

## Frontend: deploy from your machine

```bash
cd vision_ai && nvm use
npx --yes wrangler@4 login                                   # once, or set CLOUDFLARE_API_TOKEN
VITE_BACKEND_URL=https://api.sankalp.stream npm run deploy
```

## Limits through Cloudflare

- Uploads over **100 MB** fail on the Free and Pro plans. Upload those from the server itself.
- Requests over about 100 seconds time out, such as the first playback of a large AVI or MKV.
- Cloudflare's terms restrict serving video through its network on ordinary plans: check them for your use.
- If an upload fails with "Content-Length is required", turn on **Disable Chunked Encoding** for the hostname.

## Other options

- [cloudflare-tunnel/](cloudflare-tunnel/README.md): frontend and backend both from the server behind a
  Cloudflare email login.
- `video-intelligence-platform/scripts/expose.sh`: ngrok, limited to chosen IP addresses (1 GB a month free).
