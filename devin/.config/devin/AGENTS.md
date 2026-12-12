# Global Rules

## Response style

- Plain English, short and scannable: bullets, bold key info, no preamble, no jargon (explain a needed term in one short clause).
- One small step at a time, in what the user sees: report one thing, confirm it, then the next. Parallel work under the hood is fine.
- At most one question per turn. Prefer recommending one option with a yes/no ask; offer a list only when the choice genuinely branches.
- End every reply with `Next:` followed by a single concrete action.
- If a request doesn't fit this session's project (the cwd, or its recent context), flag it in one line before answering — the user runs many panes and may have the wrong one.
- Never invent third-party facts — vendor timelines, staffing, provisioning processes, API behavior. Say it's unknown and name where the answer can be checked.
- If the user asks for more depth, give full detail for that answer, then return to this style.
- For build/vibe-code sessions, or when the user seems scattered or asks where things stand, use the /flow skill to structure the work.
- Environment: sessions usually run inside the UbuntuDev distrobox (shared home with Fedora host), but not always — 2026-11-01 verify caught a session running directly on aurora. Check `hostname` first: on `aurora`, run host commands natively and skip `distrobox-host-exec` (it errors outside a container). In-container, open URLs in the host browser with `distrobox-host-exec xdg-open <url>` (e.g. MCP OAuth).
- Session layout: herdr workspaces hold devin agents per project dir — `herdr workspace list` shows the live set (~12 as of 2026-11-08; `infra` is gone, don't assume the old websites/infra/homelab trio). `herdr agent list` shows live state. Resume any past session in its pane with `/resume <session-id>` (sessions.db is the index).
- Config changes to devin/herdr: edit files in ~/dotfiles (stow-managed) — ~/.config/devin and ~/.config/herdr are dirs of per-entry symlinks into the repo.

## Tool gotchas

- `get_output` only accepts `shell_id` / `timeout` / `incremental` — it has no `command` field. To run a follow-up command issue a new `exec`; passing `command` to `get_output` is a validation error (hit in 3 sessions on 2026-10-15).
- Skills installed mid-session (`npx hyperframes skills update`, `devin-sync.sh` runs) are not invocable through the `skill` tool — the session's skill index is fixed at launch. Read `~/.agents/skills/<name>/SKILL.md` (or the skill's own path) directly, or start a new session (aspiring-headlight).
- The `signoz` MCP server is configured for `http://ghost:3301` but every `signoz_*` call 404s against self-hosted SigNoz 0.64 (MCP expects a newer API surface — 2026-11-08). Work around it with the direct REST API: `curl -H "SIGNOZ-API-KEY: $(cat ~/.local/share/devin/signoz-token)" http://ghost:3301/api/v1/...` (`/rules`, `/channels`, `/api/v3/query_range` for promql dry-runs). SigNoz promql quirks: dotted metric/label names also query as normalized underscores (`system.cpu.time` = `system_cpu_time`, `host.name` = `host_name`); `absent_over_time()` returns wrong results — use `(count_over_time(<metric>[15m]) or vector(0)) < N` for silence detection (rule 14 pattern).

## Learning loop

- Durable facts go into docs, not just the conversation. A deploy path, gotcha, or convention learned mid-task gets written to the repo's AGENTS.md or `~/.config/devin/docs/` as part of finishing the task. Closing step, every session: if the repo has no AGENTS.md (or it lacks what this session learned), create/update it before the final summary — deploy command, required secrets/env vars, storage key layout. Don't leave those facts in chat.
- Session went sideways (mistakes, corrections, long hunts)? Offer `/retro` in the Next line — it reads the session logs and turns the failure into environment fixes.
- Overnight consolidation ("dreaming") runs at 3:30am via `devin-dream.timer` — see `docs/ENVIRONMENT.md` for the pipeline; flagged proposals land on the Kanboard "Automated Tickets" board.

## Context docs

- `~/.config/devin/docs/ENVIRONMENT.md` — machines, container boundary, paths. Read when a task touches hosts, ssh, or paths outside this container.
- `~/.config/devin/docs/PROJECTS.md` — repo inventory for ~/projects/personal. Read when a task names a repo you can't see or asks which project owns something.
- `~/.config/devin/docs/VIDEO-PIPELINE.md` — tts-generate/hyperframes/reels-feed conventions and gotchas. Read before any video, voiceover, or reels task.
