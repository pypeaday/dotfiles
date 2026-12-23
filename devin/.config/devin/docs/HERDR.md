# Herdr agent operations

Read this before inspecting, controlling, migrating, or recovering agents in Herdr or herdr-app, and before declaring panes or sessions lost.

## Runtime inventory

Two separate runtimes exist on aurora:

- Legacy `herdr` TUI server: `herdr workspace list`, `herdr tab list`, `herdr agent list`; workspaces, tabs, and panes.
- `herdr-app`/`herdr-core`: `herdr-app ls` for visible spaces/tabs, `hc ls` for core terminals and agent operations.

They do not share pane inventories. Within the app/core runtime, `herdr-app` controls the visible window while `hc` owns terminal operations. Inspect the runtime named by the user; if the runtime is unclear or something appears missing, inspect both.

A shell inside legacy Herdr normally has `HERDR_ENV=1`. In that runtime, `/resume <session-id>` resumes a past Devin session in its pane.

After the 2026-12-18 migration, most long-lived Devin agents live in `herdr-app`. Legacy Herdr may still contain shells, disconnected clients, or the session currently driving legacy-Herdr work.

## Current app layouts

Current herdr-app UX uses two purpose layouts in dotfiles: `herdr/.config/herdr-app/layouts/home.json` and `digital-harbor.json`. Both use custom `context-side`/`context-tabs` mods; `dh-company` and `websites` form the Digital Harbor lens, while `home` orders/filters nic/homelab/trading-with-agents/jb-sleuth/bible-workspace and collapses idle spaces. `keys.json` binds ctrl-shift-h to layout `home`, ctrl-shift-d to `digital-harbor`; ctrl-shift-l still cycles layouts. Do not re-add Digital Harbor entries to Home — adjust the lens/filter props in the layout mod instead.

## Settling completed agents

The custom `settle-pick` picker is the supported cleanup path for finished herdr-app agents. Open it with ctrl-shift-s, or click the settled-count badge in the `context-tabs` tab bar. It runs `~/.config/herdr-app/scripts/settle_candidates.py`, which is read-only and classifies tabs as safe, review, protected, or settled.

`tab.settle` only hides/folds a tab on this screen; the terminal and agent keep running. Use the picker's Bring back action or `tab.unsettle` to restore it. Closing a tab is different: it ends the terminals in that tab.

Bulk-safe means local, unpinned, non-current Devin work finished for at least 30 minutes, exactly mapped to one live session, with no active todos, no sub-agents, and no standing Digital Harbor role. Review rows need manual evidence (commonly multi-pane tabs or agents finished less than 30 minutes ago); protected rows include pinned, standing, working, current, or active-todo agents. The CLI equivalent after a fresh scan is:

```bash
herdr-app do tab.settle --id <tab-id>
```

Verify with `herdr-app ls` or by rerunning the scanner. Do not bulk-close finished agents merely because they are idle; settle first, then close only when the user explicitly wants the processes ended.

## Legacy TUI restore behavior

- Herdr 0.9.3/0.9.5 restore spawns a shell and types `devin --resume <id>` into it; echoed scrollback text is not proof the command executed. Validate Devin startup evidence and `~/.local/share/devin/cli/sessions.db` before assuming a resume ran. Aurora/Bluefin's user MOTD can consume the typed command before the shell is ready (upstream #6246); the dotfiles `ublue/.config/no-show-user-motd` marker disables that banner.
- Herdr releases through 0.9.5 keep the first Devin session id reported for a pane and drop later rotations (upstream #6208). The displayed `agent_session` can therefore be stale even when the typed restore command executes. `~/.config/devin/herdr-agent-state.sh` deliberately calls `~/.config/devin/scripts/herdr-devin-resume.py`, which stores a fresh `resume_argv` override. Reinstalling the Herdr Devin integration overwrites that call; restore it unless running a Herdr release containing upstream commit `e31a0eb`.
- Resolve a migration target by corroborating the displayed ID with `agent_resume.argv` in `~/.config/herdr/session.json`, the live process argv, and transcript/session-db evidence. On reused or rotating panes the override changes often; treat contradictory evidence as manual review rather than guessing.

## Migrating a Devin agent into herdr-app

Use this sequence for each agent:

1. Map the old workspace/tab placement with `herdr workspace list`, `herdr tab list`, and `herdr agent list`.
2. Resolve the effective Devin session ID as above.
3. Check memory before launch. Use roughly 8 GiB `MemAvailable` as the current floor for a batch operation; stop below it.
4. Release the session lock cleanly. For a healthy Devin client, `/exit` is a real slash command: clear any partial input or picker first, send `/exit`, press Enter, and verify the client process exits. Force open is not a migration mechanism; use it only after explicit user approval when cleaner paths fail.
5. Launch the replacement in its final runtime shape:

   ```bash
   hc run --bg --keep --no-parent \
     --name <session-id> \
     --cwd <project-dir> \
     --label herdr.space=<space-id> \
     --label herdr.tab=<tab-id> \
     -- devin --resume <session-id>
   ```

   `herdr.space` and `herdr.tab` control app placement; `where` is display metadata for `hc ls`, not proof of window placement. Use an existing tab ID to share a tab or a fresh ID to create a new unnamed tab; unknown space/tab IDs become new app objects. Labels use IDs local to that machine; strip any `<machine>/` prefix shown by the app. Adoption also enables core keep, and explicit `--keep` makes the durability intent visible in `hc`.
6. Verify the replacement before closing anything old: `hc get` shows live and `keep=true`; `herdr-app ls` shows the intended space/tab; the screen has the expected conversation content; the session is unlocked and idle or working normally.
7. Only after that verification, close the disconnected legacy duplicate pane. Do not migrate the session currently supervising the migration; exclude it or handle it as a final explicit handoff.

`hc keep` only works on live terminals. Finished `keep=false` terminals cannot be made durable retroactively, so set placement labels and `--keep` correctly at launch.

## Memory preflight

`hc-hold-*.service` memory is cgroup-wide. Child work inside agent terminals — parallel `npm install`, `astro build`, test suites, browsers — counts against the holder even when the Devin frontend processes look small. Before batch terminal work:

```bash
free -h
systemctl --user --no-pager --type=service --state=running | rg 'hc-hold'
systemctl --user show <holder-service> -p MemoryCurrent -p MemoryPeak
```

A full or nearly full swap makes large batches risky. systemd-oomd can kill the whole holder unit, which ends every unkept terminal in it with `holder_lost`.

## Driving terminal UIs

To verify UI/terminal-app behavior in legacy Herdr, use a disposable pane where possible:

```bash
herdr pane split --current --direction right --cwd "$PWD" --no-focus
```

Then use `pane run`, `send-keys`, `send-text`, and `read` to drive and inspect it. Headless nvim never fires `UIEnter`, so LazyVim's `VeryLazy` event and `LazyFile` plugins do not run unless triggered manually; use `nvim_feedkeys(..., "m", false)` rather than `normal!` when testing mappings.

In a live Devin client, read the screen, return it to a normal prompt, send one exact command, and verify the result. Use disposable panes for exploratory key input.

## Detailed local references

- Migration incident notes and current operational outcomes: `~/.config/herdr-app/AGENTS.local.md`
- Original home migration dry run: `/var/home/nic/projects/personal/.devin/herdr-home-migration-dry-run.md` plus the `.json` beside it
- Devin session database and transcript guidance: `ENVIRONMENT.md` under “Agent runtime”
