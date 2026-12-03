#!/usr/bin/env bash
# Builds the hero still (and optional emerge clip) from source/hero/ into a versioned public/hero/<version>/ folder.
# Usage: npm run build:hero   (ffmpeg is only needed when source/hero/hero.mp4 exists)
set -euo pipefail
cd "$(dirname "$0")/.."
command -v node >/dev/null 2>&1 || { echo "error: node is required"; exit 1; }
if [ -f source/hero/hero.mp4 ]; then
  for bin in ffmpeg ffprobe; do
    command -v "$bin" >/dev/null 2>&1 || { echo "error: $bin is required for hero.mp4 (brew install ffmpeg / apt install ffmpeg)"; exit 1; }
  done
fi
exec node scripts/build-hero.mjs "$@"
