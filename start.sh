#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

# Load environment variables from .env if present
if [[ -f ".env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
else
  echo "No .env file found. Copying .env.example to .env..."
  cp .env.example .env
  echo "Please edit .env to set DB_PASSWORD and JWT_SECRET, then re-run ./start.sh"
  exit 1
fi

if [[ -z "${DB_PASSWORD:-}" ]]; then
  echo "Error: DB_PASSWORD is empty in .env. Please set a database password in .env first."
  exit 1
fi

# Verify required runtimes
for cmd in java mvn node npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Error: '$cmd' is not installed."
    echo "Install prerequisites on macOS with Homebrew:"
    echo "  brew install openjdk@21 maven node postgresql@16"
    exit 1
  fi
done

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-stubpass}"
DB_USERNAME="${DB_USERNAME:-stubpass}"
BACKEND_PORT="${BACKEND_PORT:-8080}"
export DB_URL="${DB_URL:-jdbc:postgresql://${DB_HOST}:${DB_PORT}/${DB_NAME}}"
export DB_USERNAME DB_PASSWORD BACKEND_PORT

# Ensure PostgreSQL is running (auto-start via Docker Compose if port is closed and Docker is available)
if ! nc -z "$DB_HOST" "$DB_PORT" >/dev/null 2>&1; then
  if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    echo "Starting PostgreSQL via Docker Compose..."
    docker compose up -d postgres
    echo "Waiting for PostgreSQL on ${DB_HOST}:${DB_PORT}..."
    for _ in $(seq 1 30); do
      if nc -z "$DB_HOST" "$DB_PORT" >/dev/null 2>&1; then
        break
      fi
      sleep 1
    done
  else
    echo "Error: PostgreSQL is not reachable at ${DB_HOST}:${DB_PORT}."
    echo "Start PostgreSQL locally (e.g. 'brew services start postgresql@16') or start Docker Desktop and re-run ./start.sh."
    exit 1
  fi
fi

# Cleanly stop both backend and frontend on Ctrl+C / exit
BACKEND_PID=""
FRONTEND_PID=""
cleanup() {
  echo ""
  echo "Stopping StubPass..."
  [[ -n "$FRONTEND_PID" ]] && kill "$FRONTEND_PID" >/dev/null 2>&1 || true
  [[ -n "$BACKEND_PID" ]] && kill "$BACKEND_PID" >/dev/null 2>&1 || true
}
trap cleanup INT TERM EXIT

# Start Spring Boot backend
echo "Starting Spring Boot backend on http://localhost:${BACKEND_PORT}..."
(
  cd "$ROOT_DIR/backend"
  mvn spring-boot:run
) &
BACKEND_PID=$!

# Wait for backend health endpoint before starting frontend
echo "Waiting for Spring Boot API to become ready..."
for i in $(seq 1 60); do
  if ! kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
    echo "Error: Spring Boot backend exited unexpectedly. Check the logs above."
    exit 1
  fi
  if curl -sf "http://localhost:${BACKEND_PORT}/api/health" >/dev/null 2>&1; then
    echo "Spring Boot backend is ready."
    break
  fi
  if [[ "$i" -eq 60 ]]; then
    echo "Warning: Backend health check timed out after 60s; starting frontend anyway."
  fi
  sleep 1
done

# Install frontend dependencies if needed and start React dev server
echo "Starting React frontend on http://localhost:3000..."
(
  cd "$ROOT_DIR/frontend"
  if [[ ! -d "node_modules" ]]; then
    npm install
  fi
  VITE_API_TARGET="http://localhost:${BACKEND_PORT}" npm run dev
) &
FRONTEND_PID=$!

echo ""
echo "StubPass is running:"
echo "  Frontend: http://localhost:3000"
echo "  Backend:  http://localhost:${BACKEND_PORT}"
echo "Press Ctrl+C to stop both services."

wait "$BACKEND_PID" "$FRONTEND_PID"
