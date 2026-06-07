#!/usr/bin/env bash
# Local dev launcher — starts backend + frontend side by side

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/apps/backend"
FRONTEND="$ROOT/apps/frontend"

# ── 1. Docker services ──────────────────────────────────────────────────────
echo "▶ Checking Docker services..."
if ! docker compose ps postgres 2>/dev/null | grep -q "healthy"; then
  echo "  Starting Postgres + Redis..."
  docker compose up postgres redis -d
  echo "  Waiting for healthy state..."
  until docker compose ps postgres | grep -q "healthy"; do sleep 1; done
fi
echo "  ✓ Postgres (port 5433) and Redis (port 6379) are up"

# ── 2. Start backend ────────────────────────────────────────────────────────
echo ""
echo "▶ Starting backend on http://localhost:3000 ..."
cd "$BACKEND"
bun run --watch src/index.ts 2>&1 | sed 's/^/[backend] /' &
BACKEND_PID=$!

# Wait for backend to be ready
echo "  Waiting for backend..."
for i in $(seq 1 30); do
  if curl -sf --max-time 2 http://localhost:3000/health > /dev/null 2>&1; then
    echo "  ✓ Backend ready"
    break
  fi
  sleep 1
done

# ── 3. Start frontend ───────────────────────────────────────────────────────
echo ""
echo "▶ Starting frontend on http://localhost:5200 ..."
cd "$FRONTEND"
bun run vite 2>&1 | sed 's/^/[frontend] /' &
FRONTEND_PID=$!

# ── 4. Summary ──────────────────────────────────────────────────────────────
echo ""
echo "┌─────────────────────────────────────────────────────────┐"
echo "│  HR KPI Portal — Local Dev                              │"
echo "├─────────────────────────────────────────────────────────┤"
echo "│  Frontend  →  http://localhost:5200                     │"
echo "│  Backend   →  http://localhost:3000                     │"
echo "│  DB studio →  cd apps/backend && bun run db:studio      │"
echo "├─────────────────────────────────────────────────────────┤"
echo ""
echo "Press Ctrl+C to stop everything."
echo ""

# ── 5. Cleanup on exit ──────────────────────────────────────────────────────
trap "echo ''; echo 'Stopping...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; wait 2>/dev/null; echo 'Done.'" EXIT INT TERM

wait
