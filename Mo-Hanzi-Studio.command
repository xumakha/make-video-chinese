#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  source "$HOME/.nvm/nvm.sh"
fi
if ! curl -fsS http://127.0.0.1:3765/ >/dev/null 2>&1; then
 (sleep 1; open http://127.0.0.1:3765/) &
 node server.cjs
else
 open http://127.0.0.1:3765/
fi
