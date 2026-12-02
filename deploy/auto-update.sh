#!/usr/bin/env bash
# Daily auto-update check, run by the fitness-planner-update.timer that install.sh sets up
# when AUTO_UPDATE=on. Does nothing (no restart, no package updates) unless GitHub has new
# commits; then runs the normal update. If the new code can't be fast-forwarded (e.g. the
# history was rewritten), it stops and logs why, and the running app is left alone.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$APP_DIR"

git fetch --quiet origin
here=$(git rev-parse HEAD)
there=$(git rev-parse '@{upstream}')
if [ "$here" = "$there" ]; then
  echo "Up to date at ${here:0:7}; nothing to do."
  exit 0
fi
if ! git merge-base --is-ancestor "$here" "$there"; then
  echo "GitHub's history doesn't continue from ${here:0:7} (rewritten?). Not updating; see docs/DEPLOY.md." >&2
  exit 1
fi
echo "Updating ${here:0:7} -> ${there:0:7}"
exec bash "$APP_DIR/deploy/update.sh"
