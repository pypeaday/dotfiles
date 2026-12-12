# Alert-triage shadow review

Data: `verdicts.jsonl`, 9,051 webhook events, 2026-10-15 18:32 through 2026-11-29 17:41, all `mode=shadow`.
Counts are webhook events, not unique incidents; before the late-November fingerprint canonicalization, SigNoz duplicate label-series often produced two events for one incident.

## 1. Counts by verdict and tier

| verdict | tier | count |
|---|---:|---:|
| notify | t1 | 4,602 |
| notify | t2 | 409 |
| digest | t1 | 3,370 |
| digest | t2 | 1 |
| suppress | t1 | 669 |
| suppress | t2 | 0 |
| **total** |  | **9,051** |

By status: firing events were 2,156 notify / 2,553 digest / 645 suppress; resolved events were 2,855 notify / 818 digest / 24 suppress.

Tier-1 detail:

- `digest`: 3,169 are the deliberate `Sanoid warning` digest-list entries (2,351 firing + 818 resolved); 201 are configured refires of `Disk temperature high` or `Host swap thrashing`.
- `suppress`: 645 normal dedupe suppressions after a delivered notification, plus 24 resolves without a paged firing. No static `suppress_rules` are configured.
- `notify`: 1,358 critical bypasses, 2,855 resolved notices, and 389 fail-open fallbacks.

## 2. Tier-2 verdict correctness

**No dangerous over-filtering found.** Tier 2 emitted zero `suppress` verdicts and only one `digest`: the synthetic `TRIAGE-ENFORCE-TEST` — "Smoke test, likely benign. No recent issues." That call was correct. There is no shadow evidence that gemma3 would have digested or suppressed a real outage.

The failure mode is the opposite: tier 2 is a notify echo. It returned `notify` for 409 of 410 verdicts (99.8%), including obvious standing/repeating warning conditions. Wrong-looking groups, using repeat-after-first-per-fingerprint as the repeat count:

- `Sanoid snapshots monitor` — 219/219 `notify`; 217 repeats, median gap 120 minutes. Examples: "ZFS snapshots stale - backups at risk" and "ZFS snapshots stale - backups at risk, immediate action needed." First page is reasonable; weeks of two-hourly repeats should digest.
- `Disk temperature high` — 66/66 `notify`; 63 repeats. Example: "Persistent high temp, investigate airflow/enclosure". The word "persistent" is in the model's own reason, yet it still paged.
- `DH — Site probe STALE` — 37/37 `notify`; 31 repeats. Example: "Persistent stale probe - potential outage." Real issue, but a standing monitor/probe outage belongs in digest after the first page.
- `Host swap exhaustion (>85% used)` — 37/37 `notify`; 35 repeats. Example: "Swap >99% - Critical, immediate investigation needed." First page is actionable; repeating the same host/fingerprint every few hours for days is not new information.
- `Sanoid health monitor` — 34/34 `notify`; 29 repeats. Example: "ZFS errors warrant immediate investigation". Data errors justify the first page; standing/refiring repeats should digest.
- `ghost ZFS pool capacity high` — 2/2 `notify`, despite the prompt explicitly naming capacity as digest-class. Example: "High ZFS capacity & write-throttles indicate potential performance issues. Immediate investigation advised."
- The synthetic capacity probe `TRIAGE-LLM-TEST` also produced `notify` for "zfs pool tank is at 86% capacity", confirming the prompt does not make capacity=digest stick.

Calls that look correct: first-time `Host load critical`, `Host blocked-task pileup (D-state)`, `Traefik 5xx spike`, and the first occurrence of genuinely severe swap/ZFS-error incidents. Those are not the problem.

## 3. Fail-open count and causes

Fail-open total: **389** events, all `notify` with reason `fail-open (no LLM verdict)`.

- 387 cluster at 30,007-30,038 ms — hard `OLLAMA_TIMEOUT=30` timeouts.
- 2 are 0 ms synthetic events on Oct 15, consistent with tier 2 not yet being wired/configured.
- Denominator: 799 LLM-eligible events (410 completed tier-2 verdicts + 389 fail-opens), so the overall fail-open rate is **48.7%**.
- Since Nov 27 it is worse: 57 fail-opens versus only 9 completed tier-2 verdicts (86% fail rate).
- Successful tier-2 calls are barely faster than the timeout: median 25.4s, p90 29.2s, max 29.974s.
- `verdicts.jsonl` does not record the underlying exception; `llm_error` goes only to container stdout. Timeout duration is the only evidence in this file.

## 4. Enforce-relevant noise outside tier 2

- `Sanoid warning` digesting is working and is the largest real noise win.
- `Sanoid CRITICAL` is the largest remaining problem: 2,148 events overall, still roughly 24 firing + 24 resolved events on many days. Because it is critical, it bypasses the LLM. The alternating fire/resolve pattern looks like a flapping or mis-severed backup check, not a continuous critical outage.
- Since Nov 27, `Sanoid snapshots monitor` alone produced 94 events: 45 firing notify and 42 resolved notify. Enforcing today would still page this chronic flapper.
- Resolved notices are a large volume by themselves: 2,855 overall. Consider digesting resolutions for noisy warning rules after the firing path is fixed.

## 5. Bottom line

**Needs tuning before `MODE=enforce`.** The current design is unlikely to eat pages — fail-open works and gemma is heavily notify-biased — but enforce would not yet deliver reliable triage. Tune in this order:

1. Fix or re-severity the Sanoid checks at the source. `Sanoid CRITICAL` should not be a daily fire/resolve critical; if it is truly chronic-but-noncritical, downgrade it rather than teaching triage to hide criticals.
2. Add `Sanoid snapshots monitor` to `digest_on_refire` or an equivalent standing-alert rule. Consider the same for recurring `Sanoid health monitor` and swap-exhaustion refires after the first page.
3. Make refire/digest state survive resolves, or use an explicit per-fingerprint cooldown. Today `digest_on_refire` is weakened for flap-around-threshold rules because resolution consumes the paged marker.
4. Do not rely on the prompt to fix repeats; gemma3:4b is 99.8% notify and often says "persistent" while paging. Move standing/repeat classification into deterministic tier-1 rules.
5. Fix tier-2 latency/coverage before trusting any future digest/suppress output: prewarm/use GPU or a smaller model, and log the actual LLM error class into `verdicts.jsonl`.
6. Re-run shadow for several clean days after those changes. Flip only when tier 2 has enough non-timeout coverage and its digest/suppress precision remains clean.
