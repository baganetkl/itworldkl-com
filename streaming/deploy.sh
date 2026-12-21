#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"
umask 077

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: Docker Engine and the Docker Compose plugin are required." >&2
  exit 1
fi
if ! command -v openssl >/dev/null 2>&1; then
  echo "ERROR: openssl is required to generate a publisher password." >&2
  exit 1
fi

# Reuse credentials across restarts. Both files are mode 600 and git-ignored.
if [[ -z "${LIVE_PUBLISH_PASSWORD:-}" ]]; then
  if [[ -s publisher.password ]]; then
    LIVE_PUBLISH_PASSWORD="$(< publisher.password)"
  else
    LIVE_PUBLISH_PASSWORD="$(openssl rand -hex 24)"
    printf '%s' "$LIVE_PUBLISH_PASSWORD" > publisher.password
    chmod 600 publisher.password
    echo "A new publisher password was generated and saved to streaming/publisher.password."
  fi
else
  printf '%s' "$LIVE_PUBLISH_PASSWORD" > publisher.password
  chmod 600 publisher.password
fi

if [[ ! "$LIVE_PUBLISH_PASSWORD" =~ ^[A-Za-z0-9_-]{32,}$ ]]; then
  echo "ERROR: LIVE_PUBLISH_PASSWORD must be 32+ characters using only A-Z, a-z, 0-9, _ or -." >&2
  exit 1
fi

if [[ -z "${TUNNEL_TOKEN:-}" ]]; then
  if [[ -s .cloudflared-token ]]; then
    TUNNEL_TOKEN="$(< .cloudflared-token)"
  else
    echo "Paste the Cloudflare Tunnel token for the existing itworldkl-live tunnel."
    read -rsp "Tunnel token: " TUNNEL_TOKEN
    echo
    if [[ -z "$TUNNEL_TOKEN" ]]; then
      echo "ERROR: Tunnel token is required." >&2
      exit 1
    fi
    printf '%s' "$TUNNEL_TOKEN" > .cloudflared-token
    chmod 600 .cloudflared-token
  fi
fi

sed "s/__LIVE_PUBLISH_PASSWORD__/$LIVE_PUBLISH_PASSWORD/g" mediamtx.yml > mediamtx.runtime.yml
chmod 600 mediamtx.runtime.yml
export LIVE_PUBLISH_PASSWORD TUNNEL_TOKEN

docker compose config --quiet
docker compose up -d

echo
echo "ITWORLDKL streaming services started."
echo "RTMP ingest: rtmp://YOUR_VPS_PUBLIC_IP:1935/live"
echo "Publisher username: publisher"
echo "Publisher password file: $(pwd)/publisher.password"
echo "Cloudflare Tunnel token is stored locally in $(pwd)/.cloudflared-token"
echo "HLS public URL: https://live.itworldkl.com/live/index.m3u8"
echo "Check status: docker compose ps"
echo "View logs:    docker compose logs -f"
echo "Do not upload publisher.password, .cloudflared-token or mediamtx.runtime.yml."
