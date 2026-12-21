#!/usr/bin/env bash
set -Eeuo pipefail

cd "$(dirname "$0")"

if [[ -z "${LIVE_PUBLISH_PASSWORD:-}" ]]; then
  echo "ERROR: Set LIVE_PUBLISH_PASSWORD before deploying." >&2
  echo "Use a unique random value with at least 32 letters, digits, _ or -." >&2
  exit 1
fi

if [[ ! "$LIVE_PUBLISH_PASSWORD" =~ ^[A-Za-z0-9_-]{32,}$ ]]; then
  echo "ERROR: LIVE_PUBLISH_PASSWORD must be 32+ characters using only A-Z, a-z, 0-9, _ or -." >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: Docker Engine and the Docker Compose plugin are required." >&2
  exit 1
fi

umask 077
sed "s/__LIVE_PUBLISH_PASSWORD__/$LIVE_PUBLISH_PASSWORD/g" mediamtx.yml > mediamtx.runtime.yml
chmod 600 mediamtx.runtime.yml

docker compose config --quiet
docker compose up -d

echo
echo "MediaMTX deployment started."
echo "RTMP ingest: rtmp://YOUR_VPS_PUBLIC_IP:1935/live"
echo "HLS origin (localhost only): http://127.0.0.1:8888/live/index.m3u8"
echo "Check status: docker compose ps"
echo "View logs:    docker compose logs -f mediamtx"
echo "Keep LIVE_PUBLISH_PASSWORD private."
