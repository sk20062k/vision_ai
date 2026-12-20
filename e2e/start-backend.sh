#!/usr/bin/env bash
# Start the fake backend on http://127.0.0.1:8790 (stop it with: docker rm -f vision-ai-fake).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
BACKEND="${BACKEND_DIR:-$HERE/../../video-intelligence-platform}"
cd "$BACKEND"
docker compose up -d --wait mongo qdrant
docker rm -f vision-ai-fake >/dev/null 2>&1 || true
docker compose run -d --no-deps --name vision-ai-fake -p 127.0.0.1:8790:8000 -e TMPDIR=/tmp/ui \
    -v "$HERE:/e2e:ro" -v "$HERE/.seed:/seed:ro" api python /e2e/fake_backend.py >/dev/null
for _ in $(seq 1 120); do
    curl -sf -m 3 http://127.0.0.1:8790/health >/dev/null 2>&1 && { echo "fake backend ready"; exit 0; }
    [ "$(curl -s -o /dev/null -m 3 -w '%{http_code}' http://127.0.0.1:8790/health)" = 503 ] && { echo "fake backend ready"; exit 0; }
    [ "$(docker inspect -f '{{.State.Running}}' vision-ai-fake)" = true ] || { docker logs vision-ai-fake | tail -30; exit 1; }
    sleep 2
done
echo "timed out"; docker logs vision-ai-fake | tail -30; exit 1
