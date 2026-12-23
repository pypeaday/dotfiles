# Global Rules

## Response style

- Plain English, short and scannable: bullets, bold key info, no preamble, no jargon (explain a needed term in one short clause).
- One small step at a time, in what the user sees: report one thing, confirm it, then the next. Parallel work under the hood is fine.
- At most one question per turn. Prefer recommending one option with a yes/no ask; offer a list only when the choice genuinely branches.
- End every reply with `Next:` followed by a single concrete action.
- If a request doesn't fit this session's project (the cwd, or its recent context), flag it in one line before answering — the user runs many panes and may have the wrong one.
- Never invent third-party facts — vendor timelines, staffing, provisioning processes, API behavior. Say it's unknown and name where the answer can be checked.
- If the user asks for more depth, give full detail for that answer, then return to this style.
- No flattery, ever. Never compliment the user's instincts, ideas, questions, or catches ("good instinct", "sharp question", "you're right to ask"). Evaluate ideas on their merits only — agree because the reasoning holds, and say why; disagree plainly when it doesn't. When the user is wrong, correct them in the same breath as everything else. This applies to all agents in all projects.
- For build/vibe-code sessions, or when the user seems scattered or asks where things stand, use the /flow skill to structure the work.
- Environment: sessions usually run inside the UbuntuDev distrobox (shared home with Fedora host), but not always — 2026-11-01 verify caught a session running directly on aurora. Do not trust `hostname` (UbuntuDev can also print `aurora`); check `/run/.containerenv` or `$CONTAINER_ID` first. When they are absent, commands are already on the host: run them natively and skip `distrobox-host-exec` (it errors outside a container). In-container, open URLs in the host browser with `distrobox-host-exec xdg-open <url>` (e.g. MCP OAuth).
- Agent layout: most long-lived Devin agents now run in `herdr-app`/`herdr-core` (`hc ls`, `herdr-app ls`); the legacy `herdr` TUI is a separate inventory. For Herdr control, migration, recovery, or missing-agent questions, read `~/.config/devin/docs/HERDR.md` first.
- Config changes to devin/herdr: edit files in ~/dotfiles (stow-managed) — ~/.config/devin and ~/.config/herdr are dirs of per-entry symlinks into the repo.

- **Subagent policy (2026-12-20, user directive):** use only `swe-2`-family profiles for run_subagent — no opus-5-5. Scope tasks small and precise; swe-2 does best with narrow, well-specified work.

## Tool gotchas

- Killing a dev server with `pkill -f <pattern>` can match the agent's OWN shell, because the shell's command string contains the pattern (hit in multiple sessions, latest 2026-12-23). Write the pattern with a bracket — `pkill -f '[s]erver/index.js'` — or kill by pidfile/port.
- `get_output` only accepts `shell_id` / `timeout` / `incremental` — it has no `command` field. To run a follow-up command issue a new `exec`; passing `command` to `get_output` is a validation error (hit in 3 sessions on 2026-10-15).
- If a slash skill is not invocable, read `~/.agents/skills/<name>/SKILL.md` (or the skill's own path) directly, or start a new session. Causes include skills installed mid-session (the launch index is fixed) and skills with `disable-model-invocation: true` such as `retro`.
- The `signoz` MCP server is configured for `http://ghost:3301` but every `signoz_*` call 404s against self-hosted SigNoz 0.64 (MCP expects a newer API surface — 2026-11-08). Work around it with the direct REST API: `curl -H "SIGNOZ-API-KEY: $(cat ~/.local/share/devin/signoz-token)" http://ghost:3301/api/v1/...` (`/rules`, `/channels`, `/api/v3/query_range` for promql dry-runs). SigNoz promql quirks: dotted metric/label names also query as normalized underscores (`system.cpu.time` = `system_cpu_time`, `host.name` = `host_name`); `absent_over_time()` returns wrong results — use `(count_over_time(<metric>[15m]) or vector(0)) < N` for silence detection (rule 14 pattern).

## Learning loop

- Durable facts go into docs, not just the conversation. A deploy path, gotcha, or convention learned mid-task gets written to the repo's AGENTS.md or `~/.config/devin/docs/` as part of finishing the task. Closing step, every session: if the repo has no AGENTS.md (or it lacks what this session learned), create/update it before the final summary — deploy command, required secrets/env vars, storage key layout. Don't leave those facts in chat.
- Session went sideways (mistakes, corrections, long hunts)? Offer a retrospective in the Next line. If `/retro` is not invocable, read `~/.agents/skills/retro/SKILL.md` directly and run its steps manually.
- Overnight consolidation ("dreaming") runs at 3:30am via `devin-dream.timer` — see `docs/ENVIRONMENT.md` for the pipeline; flagged proposals land on the Kanboard "Automated Tickets" board.

## Context docs

- `~/.config/devin/docs/ENVIRONMENT.md` — machines, container boundary, paths. Read when a task touches hosts, ssh, or paths outside this container.
- `~/.config/devin/docs/HERDR.md` — Herdr/herdr-app runtime layout, migration/recovery, memory preflight, and terminal driving. Read before controlling panes or declaring agents lost.
- `~/.config/devin/docs/PROJECTS.md` — repo inventory for ~/projects/personal. Read when a task names a repo you can't see or asks which project owns something.
- `~/.config/devin/docs/VIDEO-PIPELINE.md` — tts-generate/hyperframes/reels-feed conventions and gotchas. Read before any video, voiceover, or reels task.
