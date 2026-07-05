#!/bin/bash
# Fly-only entrypoint. repi's Settings reads *only* /app/.repi/config.json
# (env vars are intentionally dropped, see repi/core/config.py). Fly secrets
# arrive as env vars, so on first boot we materialize them into config.json.
set -euo pipefail

mkdir -p /app/.repi

python3 - <<'PYEOF'
import json
import os

fields = [
    "REPI_ENV", "LOG_LEVEL", "DATABASE_URL",
    "LLM_PROVIDER", "LLM_MODEL", "LLM_API_KEY",
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "MISTRAL_API_KEY",
    "GEMINI_API_KEY", "GOOGLE_API_KEY", "OPENROUTER_API_KEY",
    "FTS_BACKEND", "EMBEDDING_BACKEND", "CORS_ORIGINS",
    "DEMO_MODE", "DEMO_DAILY_LLM_BUDGET",
]

config = {k: os.environ[k] for k in fields if os.environ.get(k)}
with open("/app/.repi/config.json", "w") as f:
    json.dump(config, f, indent=2)
PYEOF

exec uvicorn repi.api:app --host "${REPI_API_HOST:-0.0.0.0}" --port "${REPI_API_PORT:-8000}"
