#!/bin/sh
set -eu

if [ -z "${OLLAMA_API_KEY:-}" ]; then
  echo "OLLAMA_API_KEY is required."
  exit 1
fi

export OLLAMA_HOST="${OLLAMA_INTERNAL_HOST:-127.0.0.1:11434}"
ollama serve &
OLLAMA_PID=$!

attempt=0
until ollama list >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -gt 90 ]; then
    echo "Ollama did not become ready."
    kill "$OLLAMA_PID" || true
    exit 1
  fi
  sleep 2
done

ollama pull "${OLLAMA_MODEL:-llama3.2:3b}"

export PORT="${PORT:-8080}"
envsubst '${PORT} ${OLLAMA_API_KEY}' < /opt/netguard-local-ai/nginx.conf.template > /etc/nginx/nginx.conf

nginx -g 'daemon off;' &
NGINX_PID=$!

trap 'kill "$NGINX_PID" "$OLLAMA_PID" 2>/dev/null || true' INT TERM EXIT
wait "$NGINX_PID"
