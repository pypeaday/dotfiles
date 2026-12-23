# Alert-triage shadow review — verdicts.jsonl

Window: 2026-10-15 → 2026-12-20, 13,986 rows, 22 rules. All rows `mode` field noted below.

**Premise correction:** the log shows `mode: enforce` from 10-19 onward (13,850 rows);
only 136 rows (10-15→10-19) are `shadow`. The service already flipped to enforce ~2
months ago — this is enforce-mode production data, not a shadow trial. Verdicts below
are what actually fired/suppressed/digested in Gotify.

## 1. Counts by verdict × tier

| verdict | t1 (rules) | t2 (ollama gemma3:4b) | total |
|---|---|---|---|
| notify  | 6,620 | 488 | 7,108 |
| digest  | 6,014 | 1   | 6,015 |
| suppress| 863   | 0   | 863   |

By status: firing 7,654 / resolved 6,332. t2 was reached on only ~3.5% of rows —
tier-1 absorbs nearly everything (dedupe, digest list, critical bypass, resolves).

## 2. Wrong t2 (LLM) calls

**None harmful — because the LLM never filters.** 488/489 t2 verdicts are `notify`.
The single `digest` is a synthetic smoke test:

- `TRIAGE-ENFORCE-TEST` (warning, firing) → digest — "Smoke test, likely benign.
  No recent issues."

Every real t2 verdict is notify with a generic "investigate now" reason
(e.g. "ZFS snapshots stale - backups at risk", "Swap >99% - Critical…"). Zero
suppress, zero real digests. The LLM is a notify-always oracle: it adds ~25s
median latency (p90 29s) per call and has never once changed an outcome.

The wrong-looking calls are all **t1/rules.json**, not the LLM — see §4.

## 3. Fail-open

- **758 rows (5.4%)**, all `verdict: notify` — fail-open worked as designed; nothing eaten.
- All logged `tier: t1`, `ms ≈ 30030` — a **30s timeout**, not the 10s in the skill doc.
- Cause: ollama unreachable/overloaded. Weekly t2-verdicts vs fail-opens:
  W43 130/14 → W47 67/109 → W49 49/174 → W51 16/79. LLM success ≈ 39% overall and
  collapsing since mid-Nov; one 144-event cluster 11-18→11-26.
- Concentrated on high-volume warning rules: `Sanoid snapshots monitor` 517,
  `Disk temperature high` 72, `Host swap thrashing` 71, `Sanoid health monitor` 67.

## 4. Real problems found (t1 / rules.json)

- **Two severity=critical rules sit on the digest list** (added ~12-19):
  - `Sanoid CRITICAL` — 19 firing digests, still firing ~every 2h on 12-20.
    1,229 prior notify firings show it's a standing/flapping condition — but it is
    severity *critical*, and critical-bypass does not protect digest-listed rules.
    A genuinely new ZFS fault under this rule would land in a digest, not a page.
  - `Host memory pressure (>90% used)` — 16 firing digests; rapid 5-min flap cycles.
- `Sanoid warning` digest-listed from day one: 3,709 firing + ~2k resolve digests —
  intended use (standing alert), working as designed.
- Dedupe is sound: every `dedupe:` suppress cites a prior `notified` firing;
  all 202 `refire … (first firing paged)` digests verified to have a prior paged
  firing; `resolve without a paged firing` correctly drops resolve echoes;
  `critical bypass` covers DH Site DOWN / Edge silent / Traefik 5xx first-fires.

## 5. Recommendation: needs-tuning before calling this done

Not because enforce is unsafe overall — dedupe/resolve/critical-bypass logic is
correct — but two fixes first:

1. **rules.json**: pull `Sanoid CRITICAL` and `Host memory pressure (>90%)` off the
   digest list, or downgrade their SigNoz severity to `warning` if they are truly
   standing conditions. Critical severity must page; don't let the digest list
   silently downgrade it.
2. **LLM tier**: gemma3:4b is timing out ~60% of the time at a 30s timeout (spec
   says 10s) and has never returned suppress/digest on a real alert. Either fix
   the ollama host/model and retune the prompt to actually filter, or accept
   tier-1-only operation and stop paying 25s/alert for a notify stamp.

MODE=enforce has effectively been live since 10-19; the remaining risk is the
critical-severity digest entries, not the flip itself.
