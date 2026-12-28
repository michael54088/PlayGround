#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3000}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
export PORT OPENCODE_WEB_DIR

/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist" "$OPENCODE_WEB_DIR"
# This project has no package manifest or third-party dependencies. Its static build
# consists of copying the browser entry point and game code into the deploy directory.
/usr/bin/time -p cp "$PROJECT_DIR/index.html" "$PROJECT_DIR/dist/index.html"
/usr/bin/time -p cp "$PROJECT_DIR/game.js" "$PROJECT_DIR/dist/game.js"
/usr/bin/time -p node --input-type=module - "$PROJECT_DIR" "$PROJECT_DIR/dist" "$OPENCODE_WEB_DIR" <<'NODE'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
const project = resolve(process.argv[2])
const directory = resolve(process.argv[3])
const metadataDir = resolve(process.argv[4])
mkdirSync(metadataDir, { recursive: true })
const output = JSON.stringify({ project, directory })
writeFileSync(join(metadataDir, 'deployment-output.json'), output)
const requiredPath = '/home/runner/work/_temp/omgithub-web/deployment-output.json'
if (resolve(metadataDir) !== '/home/runner/work/_temp/omgithub-web') {
  mkdirSync('/home/runner/work/_temp/omgithub-web', { recursive: true })
  writeFileSync(requiredPath, output)
}
NODE
/usr/bin/time -p python3 -m http.server --bind 0.0.0.0 "$PORT" --directory "$PROJECT_DIR/dist"
