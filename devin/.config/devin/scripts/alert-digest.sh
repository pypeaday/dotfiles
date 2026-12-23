#!/usr/bin/env bash
# alert-digest.sh — recurring homelab alert digest+triage agent.
# Pulls alert-triage's verdict log + raw payloads from ghost, runs a headless
# devin session that explains the last N hours in plain English, tunes
# alert-triage's rules.json (digest/suppress lists — additive, live, revertible),
# files Kanboard tickets for actionable items, then posts the digest to Gotify.
# Fired by devin-alert-digest.timer (08:00 + 20:00 daily).
set -uo pipefail

DATE="$(date +%F-%H%M)"
STATE="$HOME/.local/share/devin/cli"
LOGDIR="$STATE/dream-logs"
WORK="$STATE/alert-digest/$DATE"
DEVIN="$HOME/.local/bin/devin"
HOURS="${DIGEST_HOURS:-12}"
mkdir -p "$WORK" "$LOGDIR"

for H in ghost ghost2; do
  if ssh -o ConnectTimeout=5 "$H" true 2>/dev/null; then
    scp -q "$H:/tank/encrypted/docker/alert-triage/data/verdicts.jsonl" \
      "$WORK/verdicts.jsonl" || true
    ssh "$H" 'cd /tank/encrypted/docker/alert-triage/data/raw 2>/dev/null && \
      ls -t | head -150 | xargs tar czf - 2>/dev/null' \
      > "$WORK/raw.tgz" || true
    break
  fi
done

if [ ! -s "$WORK/verdicts.jsonl" ]; then
  distrobox-host-exec notify-send "Alert digest $DATE" \
    "FAILED: could not pull verdicts.jsonl from ghost" 2>/dev/null || true
  exit 1
fi
mkdir -p "$WORK/raw" && tar xzf "$WORK/raw.tgz" -C "$WORK/raw" 2>/dev/null || true

cd "$WORK"
"$DEVIN" -p --permission-mode smart --respect-workspace-trust false -- \
  "You are the homelab alert-digest agent. A service called alert-triage sits \
between SigNoz alertmanager and Gotify on host 'ghost' (ssh ghost works; if \
DNS flaps use ghost2). Every alert gets a verdict record in \
$WORK/verdicts.jsonl — one JSON/line: ts (epoch), rule, severity, verdict \
(notify=paged the owner | digest=queued for periodic summary | \
suppress=dropped), status (firing|resolved), reason, tier (t1=deterministic \
rules, t2=ollama LLM), kv (identifying labels), desc. Raw alertmanager \
payloads for recent alerts are in $WORK/raw/*.json.

The owner is buried in alert noise and wants ONE plain-English brief per run \
plus autonomous cleanup of anything clearly mechanical.

DO:
1. Read verdicts.jsonl, filter to the last $HOURS hours. Write \
$WORK/DIGEST.md — under 50 lines, plain English, no jargon: grouped by theme \
(not per-event), what each theme MEANS (e.g. 'aurora ran out of memory headroom \
6 times'), what's real vs noise, and a one-line bottom line. Name hosts and \
datasets where known.
2. TRIAGE what's clearly mechanical: recurring flappers, resolve-echoes, \
known standing conditions. Your lever is the digest/suppress allowlists in \
/home/nic/homelab-mono/compose/ghost/alert-triage/rules.json on ghost — read \
it first (ssh ghost cat ...), add rules ONLY to digest_rules, \
digest_on_refire, or suppress_rules arrays for rules that paged \
>5 times in the window with no real incident. Be conservative: when in \
doubt leave it paging. If you change the file, 'cd /home/nic/homelab-mono \
&& git add ... && git commit && git push' on ghost so the edit is \
versioned. rules.json is reloaded per-request — no restart needed.
3. ACTIONABLE items (real outage, failing replication, disk filling, \
something a human or a later agent should fix): file a Kanboard ticket on \
the Homelab project via the API token in \
~/.local/share/devin/kanboard-token (kanboard.paynepride.com, JSON-RPC). \
Title = one-line symptom; description = evidence + what you ruled out.
4. When done reply with ONLY one line: \
'digest: <N alerts> → <M paged>, <theme summary in <80 chars>'" \
  >> "$LOGDIR/alert-digest-$DATE.log" 2>&1

# deliver: gotify via the alert-triage container's own app token
TOKEN="$(ssh -o ConnectTimeout=5 ghost \
  'docker exec alert-triage sh -c "echo \$GOTIFY_TOKEN"' 2>/dev/null || true)"
if [ -s "$WORK/DIGEST.md" ] && [ -n "$TOKEN" ]; then
  python3 - "$WORK/DIGEST.md" "$TOKEN" <<'PY'
import sys, urllib.parse, urllib.request
body = open(sys.argv[1]).read()
title = "homelab digest — " + (body.splitlines()[0][:60] if body else "")
data = urllib.parse.urlencode(
    {"title": title, "message": body, "priority": 3}).encode()
try:
    urllib.request.urlopen(
        urllib.request.Request(
            f"https://gotify.paynepride.com/message?token={sys.argv[2]}",
            data=data),
        timeout=10)
except Exception as e:
    print("gotify post failed:", e, file=sys.stderr)
PY
fi

summary="$(tail -5 "$LOGDIR/alert-digest-$DATE.log" | grep -o 'digest:.*' | tail -1)"
distrobox-host-exec notify-send "Alert digest $DATE" \
  "${summary:-digest done — see gotify}" 2>/dev/null || true
exit 0
