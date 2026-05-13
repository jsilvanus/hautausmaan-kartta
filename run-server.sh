#!/usr/bin/env bash
PORT=${1:-8000}
DIR=${2:-.}
RESTART_DELAY=2

# change to script directory
cd "$(dirname "$0")" || exit 1
if [ -d "$DIR" ]; then
  cd "$DIR" || exit 1
else
  echo "Directory '$DIR' not found; using script directory"
fi

# choose python
if command -v python3 >/dev/null 2>&1; then
  PY=python3
elif command -v python >/dev/null 2>&1; then
  PY=python
else
  echo "No python or python3 in PATH" >&2
  exit 1
fi

while true; do
  echo "Starting $PY -m http.server $PORT (serving $(pwd))"
  "$PY" -m http.server "$PORT" --bind 127.0.0.1
  status=$?
  echo "Server exited with status $status; restarting in $RESTART_DELAY seconds..."
  sleep $RESTART_DELAY
done
