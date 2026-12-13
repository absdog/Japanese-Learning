#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This build requires macOS."
  exit 1
fi
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo "Please install Node.js 22.18+ or 24 LTS, then run again."
  exit 1
fi
if ! command -v brew >/dev/null; then
  echo "Please install Homebrew from https://brew.sh and run again."
  exit 1
fi
brew install open-jtalk
npm ci
npm run dist:mac -- --publish never
echo "Build complete. DMG and ZIP files are in release/."
open release
