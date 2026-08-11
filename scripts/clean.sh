#!/usr/bin/env bash
# Frees the ports `npm run dev` uses, killing whatever's listening on them.
#
# Dev watchers (tsx watch, nodemon, ...) respawn their child process if it's killed directly, so
# killing only the pid bound to the port isn't enough — the watcher just restarts a replacement
# and re-occupies the port moments later. We also kill that pid's immediate parent, UNLESS the
# parent is an interactive shell — that means the process was started directly with no watcher,
# and killing the shell would take down whoever's terminal it is.
set -euo pipefail

SERVER_PORT="${PORT:-3001}"
CLIENT_PORT="${CLIENT_PORT:-5173}"

SHELL_NAMES="bash zsh sh dash fish tcsh csh"

free_port() {
  local port="$1"
  local pid ppid pcomm attempt is_shell name

  for attempt in 1 2 3 4 5; do
    pid=$(lsof -ti:"$port" -sTCP:LISTEN 2>/dev/null | head -1)
    if [ -z "$pid" ]; then
      if [ "$attempt" -eq 1 ]; then
        echo "Port $port: already free."
      else
        echo "Port $port: freed."
      fi
      return
    fi

    ppid=$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')
    pcomm=$(ps -o comm= -p "$ppid" 2>/dev/null || true)

    is_shell=0
    for name in $SHELL_NAMES; do
      [ "$pcomm" = "$name" ] && is_shell=1
    done

    if [ -n "$ppid" ] && [ "$ppid" != "1" ] && [ "$is_shell" -eq 0 ]; then
      echo "Port $port: stopping pid $pid (and watcher parent $ppid/$pcomm)"
      kill "$pid" "$ppid" 2>/dev/null || true
    else
      echo "Port $port: stopping pid $pid"
      kill "$pid" 2>/dev/null || true
    fi

    sleep 1
  done

  pid=$(lsof -ti:"$port" -sTCP:LISTEN 2>/dev/null | head -1)
  if [ -n "$pid" ]; then
    echo "Port $port: still occupied by pid $pid, forcing."
    kill -9 "$pid" 2>/dev/null || true
  fi
}

free_port "$SERVER_PORT"
free_port "$CLIENT_PORT"
