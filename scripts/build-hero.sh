#!/usr/bin/env bash
# Builds the hero frame sequences, idle loop, autoplay video and background colour from source/hero/.
# Usage: npm run build:hero   (env: HERO_FRAMES_DESKTOP, HERO_FRAMES_MOBILE, HERO_IDLE_FPS, HERO_AVIF=1)
set -euo pipefail
cd "$(dirname "$0")/.."
for bin in ffmpeg ffprobe node; do
  command -v "$bin" >/dev/null 2>&1 || { echo "error: $bin is required (brew install ffmpeg / apt install ffmpeg)"; exit 1; }
done
exec node scripts/build-hero.mjs "$@"
