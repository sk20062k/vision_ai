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

## Frontend: after each change

```bash
cd vision_ai && nvm use
npx --yes wrangler@4 login                                   # once, or set CLOUDFLARE_API_TOKEN
VITE_BACKEND_URL=https://api.sankalp.stream npm run deploy
```

Once: dashboard → **Workers & Pages → vision-ai → Settings → Domains & Routes → Add → Custom domain** →
`vision.sankalp.stream`.

## Limits through Cloudflare

- Uploads over **100 MB** fail on the Free and Pro plans. Upload those from the server itself.
- Requests over about 100 seconds time out, such as the first playback of a large AVI or MKV.
- Cloudflare's terms restrict serving video through its network on ordinary plans: check them for your use.
- If an upload fails with "Content-Length is required", turn on **Disable Chunked Encoding** for the hostname.

## Other options

- [cloudflare-tunnel/](cloudflare-tunnel/README.md): frontend and backend both from the server behind a
  Cloudflare email login.
- `video-intelligence-platform/scripts/expose.sh`: ngrok, limited to chosen IP addresses (1 GB a month free).
