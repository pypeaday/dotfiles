#!/usr/bin/env bash
# Stop hook: ping the host desktop when an agent turn finishes inside a herdr
# pane. Skips when a previous stop hook is still active to avoid double pings.
# Always exits 0; never blocks the session.

set -u

[ "${HERDR_ENV:-}" = "1" ] || exit 0
command -v notify-send >/dev/null 2>&1 || command -v distrobox-host-exec >/dev/null 2>&1 || exit 0

notify_host() {
  if [ -n "${CONTAINER_ID:-}" ] && command -v host-spawn >/dev/null 2>&1; then
    # Never use distrobox-host-exec here: if host-spawn is missing/stale it
    # tries to sudo-install it and the password prompt steals the agent pane's
    # keyboard. host-spawn itself is already the host execution primitive.
    host-spawn --no-pty notify-send "$@"
  elif command -v notify-send >/dev/null 2>&1; then
    notify-send "$@"
  fi
}

payload="$(cat 2>/dev/null || true)"
printf '%s' "$payload" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true' && exit 0

name="$(basename "${PWD:-$HOME}")"
notify_host --app-name=Devin "Devin idle" "Agent finished in ${name}" >/dev/null 2>&1 || true
exit 0
