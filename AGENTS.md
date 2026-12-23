# AGENTS

## Repo purpose

Personal dotfiles managed with GNU Stow. Each package directory mirrors `$HOME`
layout (`nvim/.config/nvim/`, `zsh/.zshrc`, ...). Synced to Forgejo at
`ssh://git@git-ghost:222/nic/dotfiles.git`.

## Entrypoints

- `./install` — re-stows every package listed in `dotfiles.txt`, then applies
  host-specific packages (`iron` when `$USER` contains `3`, `fin` for `81`,
  otherwise `zsh` + `git`). Use it, not bare `stow`.
- `stow <package>` — link one package; `stow -D <package>` — unlink.
- `stow -n <package>` — dry-run before changing links.

## Conventions

- Add a package: create `<name>/` mirroring the target `$HOME` path, add
  `<name>` to `dotfiles.txt`, run `./install`.
- User config lives here; **system provisioning does not**. apt packages,
  `/usr/local` binaries, `/etc` files belong in
  `~/projects/personal/ansible-playbooks` (`just dev` inside the box).
- `opencode/` is a dormant stow package (not in `dotfiles.txt`) — kept for
  future opencode use; `stow opencode` manually on hosts that need it.
  Windsurf is retired (replaced by devin). Working repos live in
  `~/projects/personal/` only — never clone directly into `~/`.
- Distrobox shares `$HOME` with the host, so everything stowed here is also
  live inside every container. Gate container-only behavior on
  `$CONTAINER_ID` (see `docker` role snippet writing `.bashrc.d/`).

## Gotchas

- **Folded dirs**: stow folds directories, so some `$HOME` paths are links
  into this repo — e.g. `~/.local/bin` → `workspaces/.local/bin`. A relative
  symlink created inside a folded dir resolves relative to the repo, not
  `~/.local` — emit absolute symlink targets (the `opencode` npm install hit
  this).
- **`private/` holds live API keys** — gitignored; keep it that way.
- `workspaces/.local/bin/` contains installed binaries, not source —
  gitignored.
- SSH topology: `ghost` = nic shell + docker context (skm RSA key);
  `git-ghost` = Forgejo git (ed25519). Remotes must use `git-ghost`.
- Forgejo repo creation: the devin API token lacks `write:user`, so
  POST /user/repos 403s — but push-to-create is ENABLED on the server:
  `git push -u origin main` to a nonexistent ssh remote creates the repo
  (private by default). Patch description/settings after with the token.
- Forgejo (ghost) is the primary remote; a GitHub mirror publishes the
  `docs/` mkdocs site to pypeaday.github.io/dotfiles.
- `~/.zshrc`, `~/.bashrc` are plain files (not stowed links) edited by
  installers — check both stow source and live file when debugging PATH.
- Desktop notification hooks must never make a Devin approval terminal ask for
  sudo. In containers they call `host-spawn --no-pty notify-send` directly, not
  `distrobox-host-exec`: distrobox's installer can spawn a foreground sudo
  password prompt that steals keystrokes from the agent pane. If `host-spawn`
  is missing inside a container, install it deliberately as a provisioning step.
- `herdr/.config/herdr-app/` holds only selected herdr-app config entries.
  `~/.config/herdr-app` itself must remain a real directory because Herdr writes
  live state there (`view.json`, sockets, `data/`); do not replace it with a
  folded symlink. Link individual files/mod folders instead. Links must have
  Stow's relative shape; absolute `/var/home/...` links work but are not owned
  by Stow. If `keys.json` disappears, Herdr recreates a default real file
  immediately — replace it atomically with the correct relative symlink. The
  `copy-pick` mod reads Devin CLI internals (`sessions.db`, `session_locks/`)
  to copy full agent commands/output; re-verify that mapping after Devin CLI
  upgrades. GNU Stow is installed in UbuntuDev, not on the Aurora host.
- Herdr releases through 0.9.5 keep the first Devin session id reported for a
  pane and drop later rotations (upstream #6208), so restart can resume a
  deleted session. `devin/.config/devin/herdr-agent-state.sh` deliberately calls
  `devin/.config/devin/scripts/herdr-devin-resume.py`; the script stores a
  resume override for the live session even while Herdr's displayed
  `agent_session` is stale. Reinstalling the Herdr Devin integration overwrites
  that call — restore it until running a Herdr release containing upstream
  commit `e31a0eb`.
- Aurora/Bluefin's user MOTD can consume Herdr's typed agent-resume command
  before the shell is ready (upstream #6246), leaving a pane that shows
  `devin --resume ...` but never runs it. `ublue/.config/no-show-user-motd`
  disables that banner; delete the file to restore it.

## Pointers

- `docs/` — mkdocs site with per-tool notes (humans).
- `distrobox/.config/distrobox/distrobox.ini` — `distrobox assemble` box
  definitions.
