#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
TARGET="${1:-}"

if [ -z "$TARGET" ]; then
  echo "Uso: $0 <nombre_bd | create-template>" >&2
  exit 1
fi

npx tsx "$DIR/fresh-db.ts" "$TARGET"
