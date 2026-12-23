# Alert-triage verdict review — 2026-12-06

## Scope and data quality

- Source: `verdicts.jsonl`, 10,955 rows, 2026-10-15 18:32 through 2026-12-06 17:41.
- **Caveat:** the file is not a clean shadow sample. Only 136 rows are `mode=shadow` (2026-10-15 to 2026-10-19); 10,819 rows are `mode=enforce`. Either the service was already flipped, or `mode` is being logged incorrectly.
- Counts below are for the full file unless marked shadow-only.
- Shadow-only counts: `notify/t1` 113, `notify/t2` 11, `suppress/t1` 12, `digest` 0. There were no shadow-mode t2 digest or suppress verdicts.

## 1. Counts by verdict and tier, full file

| verdict | tier | count |
|---|---:|---:|
| notify | t1 | 5,467 |
| notify | t2 | 458 |
| digest | t1 | 4,212 |
| digest | t2 | 1 |
| suppress | t1 | 817 |
| suppress | t2 | 0 |

Tier 2 total: 459 verdicts — 458 notify, 1 digest, 0 suppress.

Largest t1 effects: `Sanoid warning` produced 4,011 digests; dedupe produced most suppressions, including 224 critical `Sanoid CRITICAL` refires after an earlier page.

## 2. Tier-2 verdicts that look wrong

No clearly wrong real t2 verdict was found.

- There were **no t2 suppressions**, so the LLM never would have silently suppressed anything.
- The only t2 non-notify verdict was a synthetic smoke test, and digesting it looks correct:
  - rule `TRIAGE-ENFORCE-TEST`, verdict `digest`, reason: “Smoke test, likely benign. No recent issues.”
- The only other synthetic t2 row was not counted as wrong because the payload itself looked actionable:
  - rule `TRIAGE-LLM-TEST`, verdict `notify`, reason: “Pool nearing capacity, requires immediate review”

The concern is over-conservatism rather than dangerous suppression: t2 almost always says notify and often escalates chronic warning-level noise into “immediate” language.

Examples of noisy but not unsafe calls:

- `Sanoid snapshots monitor` — “ZFS snapshots stale - backups at risk” (112 times) and “ZFS snapshots stale - backups at risk, immediate action needed.” (25 times). The first firing is actionable, but the same fingerprint repeats roughly every two hours for weeks; refires should digest after the first page.
- `Disk temperature high` — “Persistent high temp, investigate airflow/enclosure” / variants (67 total t2 notifies). Actionable initially, but clearly chronic.
- `Host swap exhaustion (>85% used)` — “Swap >99% - Critical, immediate investigation needed.” Correctly urgent, but repeated 37 times across the same incident window.
- `Host load critical` — “Sustained critical load, immediate investigation needed.” Repeated 30 times in one aurora incident window.

Bottom line for section 2: no evidence of a harmful t2 false negative, but also almost no evidence that t2 can correctly choose digest/suppress on real alerts.

## 3. Fail-open count and causes

Fail-open total: **563** rows, all recorded as t1 `notify` with reason `fail-open (no LLM verdict)`.

Causes visible in the log:

- **561 rows hit the ~30s LLM timeout**: `ms` clustered at 30,007–30,048, median 30,031. The log does not distinguish ollama overload, model stall, network failure, or invalid/slow JSON; it only proves no verdict arrived before the timeout.
- **2 early rows had `ms=0`**: synthetic `TEST Triage` and `TRIAGE-TEST` on 2026-10-15, before normal t2 operation appeared. Likely initial wiring/no LLM configured, but the file alone cannot prove that.

Worst fail-open volume by rule:

- `Sanoid snapshots monitor`: 372
- `Sanoid health monitor`: 65
- `Disk temperature high`: 64
- `Host swap thrashing (sustained pswp rate)`: 42

Reliability degraded sharply over time:

| window | t2 successes | fail-opens | success rate |
|---|---:|---:|---:|
| Oct 15–26 | 143 | 16 | 89.9% |
| Nov 3–9 | 114 | 66 | 63.3% |
| Nov 17–23 | 63 | 113 | 35.8% |
| Dec 1–6 | 46 | 158 | 22.5% |

Even successful t2 calls are slow: median 25.2s, p90 29.2s, max 29.97s. The system is operating right at the timeout edge.

## 4. Other tuning observations

- `Sanoid warning` is blanket digest-listed and generated 4,011 digests. Its description covers “Pool capacity/health/snapshot freshness”; make sure this rule is really only the known standing capacity noise, or split capacity from health/snapshot freshness before enforcing.
- The same `Sanoid snapshots monitor` incident appears under multiple fingerprint shapes — normalized labels (`host_name`) versus dotted/raw labels (`host.name`). One shape had 180 t2 rows and another 39. Canonicalize labels before fingerprinting or dedupe will keep missing duplicates.
- Critical refire suppression is doing a lot of work (`Sanoid CRITICAL` alone: 224 suppressions). That is reasonable only because the first firing pages; make the intended critical-refire policy explicit.

## 5. Recommendation

**Needs tuning before `MODE=enforce` can be trusted.** The model is not showing dangerous suppressions, but the evidence does not prove the negative path, and the LLM tier is currently too slow and failure-prone to be the enforcement gate.

Before flipping or keeping enforce mode:

1. Fix tier-2 latency/reliability first: warm the model, use a faster quant/model or better runtime, reduce prompt/context size, and keep p95 comfortably below timeout. Also log the precise failure cause instead of the generic `fail-open (no LLM verdict)`.
2. Canonicalize fingerprint labels before dedupe.
3. Tune `rules.json` for chronic warning refires: first firing notifies, later firings digest. Start with `Sanoid snapshots monitor`, `Sanoid health monitor`, and host-level chronic swap/load/temperature refires. Do not blanket-suppress first firings of backup, ZFS-health, or outage alerts.
4. Tighten the prompt so “immediate investigation needed” is reserved for new/critical conditions, and repeated standing warnings are digested.
5. Collect a clean one-week shadow sample after those fixes. Require near-zero fail-open, no wrong critical digest/suppress, and meaningful use of digest/suppress on known noise before enforcement.
