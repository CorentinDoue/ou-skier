#!/bin/bash
# Prépare les sessions cloud de Claude Code. Ne fait rien en local.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
set -e
cd "$CLAUDE_PROJECT_DIR"

# La VM utilise Node 22 par défaut ; le projet demande Node 24.
export PATH=/opt/node24/bin:$PATH
echo 'export PATH=/opt/node24/bin:$PATH' >> "$CLAUDE_ENV_FILE"

# Même version de pnpm que .github/workflows/ci.yml
[ "$(pnpm -v)" = "12.18.0" ] || npm install -g pnpm@12.18.0
pnpm install --frozen-lockfile
pnpm sst install   # types SST, nécessaires à test:type
