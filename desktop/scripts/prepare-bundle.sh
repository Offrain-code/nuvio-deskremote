#!/usr/bin/env bash
# Stages the portable Node.js Companion server inside desktop/src-tauri/resources/server before Tauri v2 Linux builds.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
SERVER_DIR="$REPO_ROOT/server"
RES_SERVER="$REPO_ROOT/desktop/src-tauri/resources/server"

NODE_BIN="${1:-$(command -v node || true)}"
if [ -z "$NODE_BIN" ] || [ ! -x "$NODE_BIN" ]; then
  echo "node binary not found in PATH." >&2
  exit 1
fi

echo "[1/4] Building Companion TypeScript server..."
(
  cd "$SERVER_DIR"
  if [ ! -d "node_modules" ]; then
    npm ci
  fi
  npm run build
)

echo "[2/4] Cleaning resources/server..."
rm -rf "$RES_SERVER"
mkdir -p "$RES_SERVER/bin"

echo "[3/4] Copying dist, package.json, package-lock.json, and portable node binary..."
cp -R "$SERVER_DIR/dist" "$RES_SERVER/dist"
cp "$SERVER_DIR/package.json" "$RES_SERVER/package.json"
cp "$SERVER_DIR/package-lock.json" "$RES_SERVER/package-lock.json"
cp "$NODE_BIN" "$RES_SERVER/node"
chmod +x "$RES_SERVER/node"

echo "[4/4] Installing production dependencies into resources/server..."
(
  cd "$RES_SERVER"
  npm ci --omit=dev
)

echo "[OK] Linux bundle ready at $RES_SERVER"
