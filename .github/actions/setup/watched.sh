#!/usr/bin/env bash
# watched.sh <label> <total seconds> <stall seconds> -- <command...>
#
# Runs a slow install so that only a real stall fails it (#316). The command is stopped when it has made no progress for
# <stall seconds>: no new output, and no new bytes in the folders named in WATCH_DIRS (where a download lands). A slow
# download that is still moving keeps going. After a stall or a failure it is tried once more, if the shared limit of
# <total seconds> for both tries leaves room. The limit is only a backstop, so the job's own timeout is never the one that ends it.
set -uo pipefail

label=$1 total=$2 stall=$3
shift 4
deadline=$(($(date +%s) + total))
TICK=${WATCH_TICK:-10}

# What has happened so far: bytes written to the log, and kilobytes in the watched folders.
progress() {
  local dirs size=0
  read -r -a dirs <<<"${WATCH_DIRS:-}"
  if [ "${#dirs[@]}" -gt 0 ]; then size=$( { sudo -n du -sk "${dirs[@]}" 2>/dev/null || du -sk "${dirs[@]}" 2>/dev/null; } | awk '{s += $1} END {print s + 0}'); fi
  echo "$(wc -c <"$1")-$size"
}

# Stops the command and everything it started (its own process group, through setsid).
# apt runs as root under sudo, so the signal is sent with sudo where it may be. Without setsid (not Linux), only the command itself.
stop() {
  local target="-$1"
  [ -n "$group" ] || target=$1
  sudo -n kill -TERM -- "$target" 2>/dev/null || kill -TERM -- "$target" 2>/dev/null
  for _ in 1 2 3; do kill -0 "$1" 2>/dev/null || return 0; sleep 5; done
  sudo -n kill -KILL -- "$target" 2>/dev/null || kill -KILL -- "$target" 2>/dev/null
}
group=$(command -v setsid || true)

for attempt in 1 2; do
  # A try needs more room than one stall, or it could not tell a stall from a slow start.
  if [ "$((deadline - $(date +%s)))" -le "$stall" ]; then break; fi
  log=$(mktemp)
  ${group:+setsid} "$@" >"$log" 2>&1 &
  pid=$!
  tail -n +1 -f "$log" &
  shown=$!
  disown "$shown"
  last=$(progress "$log")
  idle=0
  why=''
  while kill -0 "$pid" 2>/dev/null; do
    sleep "$TICK"
    now=$(progress "$log")
    if [ "$now" = "$last" ]; then idle=$((idle + TICK)); else idle=0; last=$now; fi
    if [ "$idle" -ge "$stall" ]; then why="made no progress for ${stall}s"; break; fi
    if [ "$(date +%s)" -ge "$deadline" ]; then why="was still running at its limit of ${total}s"; break; fi
  done
  if [ -n "$why" ]; then
    disown "$pid"
    stop "$pid"
    code=124
  else
    wait "$pid"
    code=$?
  fi
  sleep 1 # Let the last lines of the log reach the job's output.
  kill "$shown" 2>/dev/null
  rm -f "$log"
  if [ "$code" -eq 0 ]; then exit 0; fi
  echo "::warning::$label ${why:-failed with exit code $code} (attempt $attempt of 2)"
  sleep "${WATCH_PAUSE:-15}"
done
echo "::error::$label did not finish: it stalled or failed on every try, within its limit of ${total}s"
exit 1
