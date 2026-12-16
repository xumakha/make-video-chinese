#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  source "$HOME/.nvm/nvm.sh"
fi
if [[ ! -x node_modules/.bin/electron ]]; then npm ci; fi
exec node_modules/.bin/electron desktop.cjs
