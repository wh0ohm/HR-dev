#!/usr/bin/env bash
# Reset dev data for fresh UX testing
# Usage:
#   ./reset-dev.sh          → soft reset (clears submissions/tasks/onboardings/offboardings/notifications, keeps users/cycles/templates/audit logs)
#   ./reset-dev.sh --full   → full reset (clears all KPI history including cycles + audit logs, keeps users/departments/templates/service owners)
#   ./reset-dev.sh --nuke   → nuke (wipes everything and re-seeds from scratch)

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

MODE="soft"
[[ "${1}" == "--full" ]] && MODE="full"
[[ "${1}" == "--nuke" ]] && MODE="nuke"

echo ""
case "$MODE" in
  full) echo "⚠  FULL RESET — clears all KPI history (including cycles) and audit logs. Keeps users, departments, templates, service owners." ;;
  nuke) echo "🔥 NUKE — wipes all data including users and re-seeds from scratch." ;;
  *)    echo "▶  SOFT RESET — clears submissions, tasks, onboardings, offboardings, notifications. Keeps users, cycles, templates, audit logs." ;;
esac
echo ""
read -p "Continue? (y/N) " confirm
[[ "$confirm" =~ ^[Yy]$ ]] || { echo "Cancelled."; exit 0; }

echo ""
echo "▶ Resetting database..."

if [[ "$MODE" == "nuke" ]]; then
  docker exec -i hr_postgres psql -U hr_user -d hr_db -q <<'SQL'
TRUNCATE
  audit_logs,
  notifications,
  email_dispositions,
  offboardings,
  onboardings,
  kpi_tasks,
  kpi_submissions,
  kpi_cycles,
  core_kpi_templates,
  service_owners,
  users,
  departments
RESTART IDENTITY CASCADE;
SQL
  echo "  ✓ Database wiped"
  echo "  Seeding..."
  cd "$ROOT/apps/backend"
  bun run db:seed
  echo "  ✓ Seed complete"

elif [[ "$MODE" == "full" ]]; then
  # Clear all KPI history (including cycles) and audit logs — keep users, departments, templates, service owners
  docker exec -i hr_postgres psql -U hr_user -d hr_db -q <<'SQL'
TRUNCATE
  audit_logs,
  notifications,
  email_dispositions,
  offboardings,
  onboardings,
  kpi_tasks,
  kpi_submissions,
  kpi_cycles
CASCADE;
SQL
  echo "  ✓ Cleared: KPI cycles, submissions, tasks, onboardings, offboardings, notifications, audit logs"
  echo "  Kept: users, departments, core KPI templates, service owners, roles"

else
  # Soft reset — keep users, departments, cycles, core templates, service owners, audit logs
  docker exec -i hr_postgres psql -U hr_user -d hr_db -q <<'SQL'
TRUNCATE
  notifications,
  email_dispositions,
  offboardings,
  onboardings,
  kpi_tasks,
  kpi_submissions
CASCADE;
SQL
  echo "  ✓ Cleared: submissions, tasks, onboardings, offboardings, notifications"
  echo "  Kept: users, departments, KPI cycles, core templates, service owners, audit logs"
fi

echo ""
echo "┌─────────────────────────────────────────────────────────┐"
echo "│  Reset complete. Start the app:                         │"
echo "│    ./dev.sh                                             │"
echo "│  Then go to http://localhost:5200 and log in fresh.     │"
echo "└─────────────────────────────────────────────────────────┘"
echo ""
