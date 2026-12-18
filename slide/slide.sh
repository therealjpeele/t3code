#!/usr/bin/env bash
# SLIDE helper for macOS and Linux.
#   slide/slide.sh start           Start SLIDE (installs what it needs the first time)
#   slide/slide.sh new <folder>    Make a new workspace from the starter
#   slide/slide.sh run <folder>    Run a workspace's stages, with a review after each one
# SLIDE keeps its data in ~/.slide (or $SLIDE_HOME), apart from any T3 Code install.
set -euo pipefail

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
slide_home="${SLIDE_HOME:-$HOME/.slide}"

use_toolchain() {
  if ! command -v vp >/dev/null 2>&1 && [ ! -f "$HOME/.config/vite-plus/env" ]; then
    echo "Installing Vite+, the tool that runs SLIDE's code..."
    curl -fsSL https://vite.plus | bash
  fi
  # shellcheck disable=SC1091
  [ -f "$HOME/.config/vite-plus/env" ] && . "$HOME/.config/vite-plus/env"
  eval "$(vp env print)"
}

server() {
  (cd "$repo/apps/server" && node src/bin.ts "$@" --base-dir "$slide_home")
}

install_engine() {
  mkdir -p "$slide_home/workflows" "$slide_home/userdata"
  cp "$repo/slide/workflows/slide-workspace.ts" "$slide_home/workflows/"
  for skills in "$HOME/.claude/skills" "$HOME/.agents/skills"; do
    mkdir -p "$skills/slide-workspace"
    cp "$repo/slide/skills/slide-workspace/SKILL.md" "$skills/slide-workspace/"
  done
  SETTINGS="$slide_home/userdata/settings.json" node -e '
    const fs = require("node:fs");
    const file = process.env.SETTINGS;
    const settings = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
    if (settings.workflowsEnabled !== true) {
      settings.workflowsEnabled = true;
      fs.writeFileSync(file, JSON.stringify(settings, null, 2) + "\n");
    }'
}

absolute() {
  local dir
  dir="$(cd "$(dirname "$1")" && pwd)"
  echo "$dir/$(basename "$1")"
}

case "${1:-}" in
  start)
    use_toolchain
    cd "$repo"
    vp i
    install_engine
    echo "Starting SLIDE. Open the pairing link it prints below in your browser."
    exec vp run dev --home-dir "$slide_home"
    ;;
  new)
    [ -n "${2:-}" ] || { echo "Usage: slide/slide.sh new <folder>"; exit 1; }
    [ ! -e "$2" ] || { echo "$2 already exists. Pick a new folder name."; exit 1; }
    cp -R "$repo/slide/starter-workspace" "$2"
    echo "Made a workspace at $(absolute "$2")."
    echo "Describe your idea in stages/01-plan/CONTEXT.md and pick the AIs in _config/models.md."
    ;;
  run)
    [ -d "${2:-}" ] || { echo "Usage: slide/slide.sh run <workspace folder>"; exit 1; }
    use_toolchain
    install_engine
    workspace="$(absolute "$2")"
    server project add "$workspace" >/dev/null 2>&1 || true
    server workflow start slide-workspace \
      --input "{\"workspace\":$(WS="$workspace" node -p 'JSON.stringify(process.env.WS)')}" \
      --key "$(basename "$workspace")-$(date +%Y%m%d-%H%M%S)"
    echo "Running. Review each stage in SLIDE: command palette, then Open workflows, then Needs you."
    ;;
  *)
    sed -n '2,6p' "$0"
    exit 1
    ;;
esac
