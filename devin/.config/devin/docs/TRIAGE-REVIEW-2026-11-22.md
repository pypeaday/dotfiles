# Alert-Triage Review — verdicts.jsonl (2026-10-15 → 2026-11-22)

**First, a correction:** the log is not shadow-only. `mode=shadow` covers the
first 4 days (136 rows, Oct 15–19); `mode=enforce` covers the remaining 7,185
rows — the service has been enforcing since Oct 19 19:52 ( flipped at the
`TRIAGE-ENFORCE-TEST` smoke test). Findings below therefore describe real
paging behavior, not advisory verdicts.

## 1. Counts by verdict × tier (total 7,321)

| verdict   | t1    | t2  |
|-----------|-------|-----|
| notify    | 3,958 | 368 |
| digest    | 2,390 | 1   |
| suppress  | 604   | 0   |

t1 notify breakdown: `critical bypass` (~2,200 incl. Sanoid CRITICAL 854, DH —
Site DOWN 202, Edge silent 117), `resolved notice` (~1,700), `fail-open` 258,
severity-floor pass-throughs for the rest.

## 2. t2 verdicts that look wrong

**Nothing dangerous.** Zero t2 suppressions; the only t2 digest was
`TRIAGE-ENFORCE-TEST` — `"Smoke test, likely benign. No recent issues."` —
a correct call on a synthetic alert. No real outage was digested and nothing
actionable was suppressed. Fail-open only ever over-notifies.

**The failure mode is chronic over-notify — t2 exercises no judgment:**

- `Sanoid snapshots monitor`: **189 t2 evals across only 2 fingerprints**
  (Nov 4–22), every one `notify` — `"ZFS snapshots stale - backups at risk,
  immediate action needed."` / `"ZFS snapshots critical, backups at risk"`.
  Same standing broken-autosnap condition re-paged every time the dedupe
  cooldown expired (~95 pages per fingerprint). In enforce mode these were
  real pages. This is exactly the "standing alert should digest, not page"
  case the digest list exists for — the LLM never once said so.
- `Disk temperature high`: 65 evals / 2 fps — `"Persistent high temp,
  immediate check needed."` every time, despite t1 already digesting refires.
- `Host swap exhaustion (>85% used)`: 37 evals / 2 fps — `"Swap >99% -
  Critical, immediate investigation needed."`
- `Sanoid health monitor`: 31 evals / 4 fps — `"ZFS errors - investigate
  immediately"`.
- `DH — Site probe STALE`: 37 evals / 6 fps — `"Persistent stale probe -
  potential outage."`

The reasons are near-templated echoes of the alert description — gemma3:4b is
rubber-stamping `notify` on 368/369 evals. As deployed, t2 is a pass-through
that adds ~25 s of latency and no filtering value.

## 3. Fail-open: 258 events (3.5%)

- **Cause:** 256/258 are `ms ≈ 30,030` — the ollama call hitting the ~30 s
  timeout. Not an outage: spread evenly across the whole window (1–3 per 2 h).
  The other 2 (`ms=0`, Oct 15) are the pre-LLM synthetic tests.
- **Hot spot:** `Sanoid snapshots monitor` 172 + `Sanoid health monitor` 65
  = 92% of fail-opens — also the two slowest t2 rules (24–27 s responses).
- LLM latency overall: p50 25 s, p90 29 s — gemma3:4b runs permanently on the
  edge of the timeout, so any slowdown becomes a fail-open.

## 4. Bottom line: needs tuning — and it's already enforcing

Don't flip `MODE=enforce` — it's been on since Oct 19. What needs fixing:

1. **Add `Sanoid snapshots monitor` + `Sanoid health monitor` to the t1
   refire-digest list** (same "first firing paged, refires digest" pattern
   already working for `Disk temperature high` and `Host swap thrashing`).
   This kills ~2/3 of t2 volume and most fail-opens at zero cost.
2. **Fix t2 or cut it.** Options: (a) prompt change — feed "this fingerprint
   paged N times already, still firing" so the model can pick digest;
   (b) drop t2 to a smaller/faster model — p50 25 s means the box or model is
   too slow for the 30 s timeout; (c) remove t2 for rules covered by t1 lists.
   Right now t2 returns `notify` 99.7% of the time — it earns its latency only
   if it starts saying `digest`.
3. **Watch dedupe-echo volume:** `Sanoid CRITICAL` produced 854 pages +
   786 resolved notices in 5 weeks; 92 suppressions were `dedupe: notified
   0min ago` — same-instant duplicate webhook deliveries, worth a look at the
   SigNoz channel config (possible double-send).

**Working well:** critical bypass (all `DH — Site DOWN` paged), dedupe (604
suppressions), digest list (`Sanoid warning`: 2,202 digested — the biggest
volume win), zero false suppress/digest from the LLM, fail-open fails toward
the pager.
