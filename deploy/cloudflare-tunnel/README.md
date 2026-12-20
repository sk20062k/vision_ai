# Hosting on your domain with Cloudflare

Everything runs on your GPU server. Cloudflare gives it your domain, a login and HTTPS, without opening ports.

```
browser → vision.yourdomain.com → Cloudflare Access (login) → tunnel → web (Caddy) ┬ /      built frontend
                                                                                   └ /api   backend
```

> **The backend has no login of its own.** Without Cloudflare Access in front, anyone who finds the address
> can watch and delete all your videos. Create the Access application **before** adding the tunnel's hostname.

## Once, in Cloudflare

Menu names may differ a little from these.

1. Your domain must use Cloudflare's nameservers.
2. **Zero Trust → Access → Applications**: add a self-hosted application for `vision.yourdomain.com` that
   allows only your email addresses.
3. **Zero Trust → Networks → Tunnels**: create a tunnel and copy its token.
4. In that tunnel add a public hostname: `vision.yourdomain.com`, type HTTP, service `web:80`.

## Once, on the server

In `video-intelligence-platform/.env`, add your domain (the backend answers only host names it knows):

```
ALLOWED_HOSTS=localhost,127.0.0.1,::1,vision.yourdomain.com
```

Here, in `vision_ai/deploy/cloudflare-tunnel`:

```bash
cp .env.example .env      # then paste the tunnel token into it
```

## Start, and after each change to the frontend

```bash
cd ../video-intelligence-platform && docker compose up -d     # the backend
cd ../vision_ai && nvm use && npm run build                   # the frontend
cd deploy/cloudflare-tunnel && docker compose up -d
```

To check before going public: `docker compose up -d web` (with any value as `TUNNEL_TOKEN`), then open
<http://127.0.0.1:8899> and connect to `http://127.0.0.1:8899/api`.

On your domain, connect to `https://vision.yourdomain.com/api`.

Stop with `docker compose down`.

## Check after the first deploy

- Signing in is required: open the domain in a private window.
- Upload a small video. If it fails with "Content-Length is required", turn on **Disable Chunked Encoding**
  in the tunnel's settings for that hostname.
- Play a video and open a printed accident report.

## Limits

- Uploads over **100 MB** fail on Cloudflare's Free and Pro plans. Upload those over a local connection.
- Requests that take longer than about 100 seconds time out, such as the first playback of a large AVI or MKV.
- Cloudflare's terms restrict serving video through its network on ordinary plans: check them for your use.
- When your Cloudflare login expires the app says it cannot reach the server: reload the page.
