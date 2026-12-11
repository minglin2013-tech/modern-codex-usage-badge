#!/bin/bash
# One entry point for installation, upgrade, status and removal. No sudo.
set -euo pipefail
cd "$(dirname "$0")"
[[ "$(uname -s)" == Darwin ]] || { echo 'This installer requires macOS.' >&2; exit 1; }
find_node() {
  local n
  for n in "$(command -v node || true)" /opt/homebrew/bin/node /usr/local/bin/node; do
    if [[ -n "$n" && -x "$n" ]] && "$n" -e 'process.exit(Number(process.versions.node.split(".")[0])>=22 && typeof WebSocket==="function"?0:1)' 2>/dev/null; then printf '%s\n' "$n"; return 0; fi
  done
  return 1
}
NODE="$(find_node)" || { echo 'Node.js 22+ with native WebSocket is required. Install from https://nodejs.org/ first.' >&2; exit 1; }
launch_app() {
  # Opt-in only: local debugging permits other local processes to inspect the window.
  if /usr/bin/pgrep -x ChatGPT >/dev/null || /usr/bin/pgrep -x Codex >/dev/null; then echo 'Quit ChatGPT/Codex completely first (Cmd+Q). No processes will be terminated.' >&2; return 1; fi
  echo 'Starting ChatGPT with loopback CDP. Only use on a trusted Mac.'
  local app
  if [[ -d /Applications/ChatGPT.app ]]; then app=ChatGPT; elif [[ -d /Applications/Codex.app ]]; then app=Codex; else echo 'ChatGPT/Codex not found in /Applications.' >&2; return 1; fi
  /usr/bin/open -a "$app" --args --remote-debugging-address=127.0.0.1 --remote-debugging-port=39222
}
case "${1:-install}" in
  install|upgrade)
    [[ $# -le 2 && ( $# -lt 2 || "${2:-}" == --launch ) ]] || { echo 'Usage: bash install.sh install [--launch]' >&2; exit 2; }
    "$NODE" setup.cjs install
    if [[ "${2:-}" == --launch ]]; then launch_app; fi
    ;;
  doctor|uninstall) "$NODE" setup.cjs "$1" ;;
  launch) launch_app ;;
  *) echo 'Usage: bash install.sh [install [--launch]|upgrade|doctor|uninstall|launch]' >&2; exit 2 ;;
esac
