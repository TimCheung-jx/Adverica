#!/bin/zsh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! node -e 'require("node:sqlite")'; then
  echo "需要 Node.js 22.13 或更高版本（含 node:sqlite）。"
  exit 1
fi
exec node server.mjs --open
