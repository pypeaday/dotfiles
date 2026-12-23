# Alert-triage verdict review — 2026-12-13

## Scope caveat

- Source: `verdicts.jsonl`; 12,370 valid rows, 0 malformed rows, covering 2026-10-15 18:32:43 through 2026-12-13 17:46:20 local time.
- The premise and data disagree: only 136 rows say `mode=shadow`; 12,234 say `mode=enforce`, starting 2026-10-19 14:52. This is not a clean shadow trial.
- Counts below cover all rows because the shadow-only t2 sample is just 11 rows. Shadow-only counts: notify/t1 113, notify/t2 11, suppress/t1 12, digest 0.

## 1. Counts by verdict + tier

| verdict | t1 | t2 | total |
|---|---:|---:|---:|
| notify | 6,016 | 471 | 6,487 |
| digest | 5,049 | 1 | 5,050 |
| suppress | 833 | 0 | 833 |
| **total** | **11,898** | **472** | **12,370** |

- Real t2 outcomes are maximally conservative: excluding the two synthetic `TRIAGE-*` rows, 470/470 real t2 verdicts are `notify`.
- The only t2 non-notify is synthetic `TRIAGE-ENFORCE-TEST` — verdict `digest`, reason "Smoke test, likely benign. No recent issues." That call looks correct.
- Top t1 notify causes: resolved notice 3,545; critical bypass 1,797; fail-open 674.
- Top t1 digest causes: `Sanoid warning` digest-list hits 4,847; refire digests 202. Top suppress cause: dedupe 699.

## 2. Wrong-looking t2 verdicts

Safety-critical false negatives: none observed. No real outage/actionable alert received a t2 `digest` or `suppress`; in fact no real alert received either verdict.

The wrong direction is over-notifying. I count a t2 `notify` as wrong when the same entity/fingerprint already fired within the prior 24h, or when the prompt explicitly makes capacity a digest case. Counts are grouped; exact representative reasons are quoted. Missing site/host labels make the stale-probe count a minimum.

| rows | rule | quoted t2 reason | why the call is wrong |
|---:|---|---|---|
| 218 | `Sanoid snapshots monitor` | "ZFS snapshots stale - backups at risk" | Same ghost snapshot-freshness warning repeated about every 2h from Nov 3-27. After the first page this is a standing warning: digest, not notify. |
| 64 | `Disk temperature high` | "Persistent high temp, investigate airflow/enclosure" | Same aurora nvme0 temperature warning repeated for days. The LLM even says "Persistent" but still pages; `digest_on_refire` was intended to catch this. |
| 35 | `Host swap exhaustion (>85% used)` | "Swap >99% - Critical, immediate investigation needed." | First page per host is defensible; repeats over six days are a standing state and belong in digest. |
| 32 | `DH — Site probe STALE` | "Persistent stale probe - potential outage." | Same fingerprints refire; again the LLM says "Persistent" but chooses notify. `digest_on_refire` already lists this rule. |
| 30 | `Sanoid health monitor` | "Persistent ZFS errors - immediate investigation needed." | Initial ZFS-error notification is page-worthy; repeated standing errors every few hours should digest after that first page. |
| 3 | `ghost ZFS pool capacity high` | "High ZFS capacity & write-throttles indicate potential performance issues. Immediate investigation advised." | Capacity is explicitly a digest example in the prompt, not a page. |
| 1 synthetic | `TRIAGE-LLM-TEST` | "Pool nearing capacity, requires immediate review" | Same capacity misclassification; useful as a prompt test failure, not counted as a real alert. |

Total: **382 real t2 rows look wrong** (81.3% of 470 real t2 verdicts), plus the synthetic capacity-test failure. These counts cover every real t2 row I judge wrong, grouped by rule.

Not counted as wrong: `Host swap thrashing (sustained pswp rate)`, `Host load critical`, `Host blocked-task pileup (D-state)`, and `Traefik 5xx spike`. Those are active wedge/outage signals where `notify` is defensible even when repetitive; they still need deterministic repeat policy, but they are not clear LLM misjudgments.

## 3. Fail-open count and causes

- Fail-open rows: **674**, all warning/firing and all recorded as `notify/t1` with reason "fail-open (no LLM verdict)".
- Denominator: 674 fail-open + 472 completed t2 verdicts = 1,146 LLM-eligible attempts, so the fail-open rate is **58.8%**.
- Cause pattern: 672/674 rows have `ms` 30002-30048, a hard `OLLAMA_TIMEOUT=30s` timeout. The exact exception text is not in this JSONL.
- The remaining 2 rows are the Oct 15 synthetic startup tests with `ms=0`, consistent with tier2/Ollama not yet being wired.
- This is getting worse, not better: fail-open rate by month is Oct 10.6% (17/160), Nov 59.0% (388/658), Dec 82.0% (269/328).
- Even successful t2 calls are slow: median 25.0s, p95 29.7s, max 29.974s. CPU-only `gemma3:4b` plus the verbose prompt is too slow for a paging path.

## 4. Bottom line

**Needs tuning before MODE=enforce can be considered validated.** The LLM is not dangerous in the narrow false-negative sense — it almost never digests or suppresses anything — but it is also not acting as a useful filter, and most LLM attempts time out.

Recommended order:

1. Reconcile mode first: the log says enforce since Oct 19. If the goal is a real shadow trial, set `MODE=shadow` again and collect a clean week after the fixes below.
2. Fix tier2 latency: use a smaller/faster model or GPU-backed Ollama, and trim raw label/schema noise plus recent-verdict context from the prompt. Target p95 under 5-10s; merely raising the timeout delays pages.
3. Move repeat policy into deterministic rules: fix `digest_on_refire` so fire/resolve flapping does not reset the incident marker on every resolution.
4. Tune `rules.json`: add refire-digest handling for `Sanoid snapshots monitor`, `Sanoid health monitor`, and `Host swap exhaustion (>85% used)`; make capacity rules deterministic digest. Do not fully suppress the Sanoid data-protection rules.
5. Review critical bypass: `Sanoid CRITICAL` alone caused 1,163 critical-bypass pages. A standing snapshot-critical condition should page once, then digest refires rather than bypass judgment forever.
6. Prompt changes: repeated same alert in `RECENT VERDICTS` means digest; capacity means digest; duplicate label-schema twin means suppress; notify is only for first occurrence, escalation, or new evidence.
7. Reduce digest noise before enforcing: `Sanoid warning` generated 4,847 t1 digest rows. Dedupe digest-queue entries by fingerprint/rule, or the digest itself becomes a firehose.
8. Enforce gate: after tuning, require a clean shadow run with zero real actionable digest/suppress mistakes, fail-open under 5%, and no repeated-standing notify pattern.
