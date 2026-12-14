#!/usr/bin/env bash
# Sirve El Sistema en localhost. Uso: ./serve.sh [puerto]
set -euo pipefail

cd "$(dirname "$0")"
PORT="${1:-8000}"

echo "⟡ EL SISTEMA"
echo "  http://localhost:${PORT}"
echo "  Ctrl+C para detener."
echo

exec python3 -m http.server "$PORT"
