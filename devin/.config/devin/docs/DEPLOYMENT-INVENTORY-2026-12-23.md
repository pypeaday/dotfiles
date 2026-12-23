# Deployment & backup inventory — 2026-12-23

Snapshot for the domain/deployment cleanup session. Mechanical scan of
`~/projects/personal` (158 dirs) plus live-service cross-references.
Re-run the scan before acting — this is a point-in-time view.

## Immediate risk: work that exists ONLY on aurora's disk

| Project | Exposure | Notes |
|---|---|---|
| sermon-edits | 37 commits, no remote | Active — last commit 2026-12-22 (yesterday at scan time) |
| trading-with-agents | 12 commits, no remote, 2 dirty | Has live herdr agents working in it |

**Resolved same-day**: cannalyze, cannalyze2 (1,297 commits!), DigitalHarbor-markata —
user-confirmed deletions, removed 2026-12-23. family-board pushed to Forgejo.

Fix pattern per repo: commit or stash the dirty tree, then
`git remote add origin ssh://git@git-ghost:222/nic/<name>.git && git push -u origin main`
(push-to-create is enabled on the server).

## Deliberately NOT repos (do not "fix")

- **jb-sleuth** — git-free on purpose (OSINT findings/targets stay local; only its `sentinel/` subdir is pushed as `nic/jb-sleuth`)
- notifiq-worktrees — worktree container, content lives in the soonish repo
- notes, election-watch, homelab-compose, solidcraft-artifacts — unverified; check contents before deciding

## Dirty trees with remotes (older state backed up, current work not)

Worst: DigitalHarbor-template (42 dirty, stale since Oct), digital-harbor-ops (13),
claritycare/neumans emdash (10-11), psychopomp/ansible-nas/pype.dev (7-8).
Long tail of DH client demos at 1-5 dirty files — most are probably build
artifacts; sample-check before bulk-committing anything.

## Health

109 of 152 repos are clean AND backed up — the bulk of the fleet is fine.

## Personal live services vs backup

| Service | Where served | Repo backed up? |
|---|---|---|
| jungle-gym.paynepride.com | ghost nginx/traefik | yes (2026-12-23) |
| pype.dev | GitHub Pages via Forgejo CI | yes |
| municipal-park-tycoon | offline (deliberate) | yes — redeploy = `npm run deploy` |
| brainrot/listener/blantons-watch/names-api | ghost | yes |
| crm.paynepride.com / collie | infra services | n/a (config in homelab-mono) |
| sentinel-j.paynepride.com | ghost | yes (nic/jb-sleuth) |
| cam-j.paynepride.com | ghost | yes (nic/sentinel-vid) |
| app.notifiq.net | ghost Komodo | yes |
| **cat-mine-tycoon.pages.dev** | Cloudflare Pages | **repo not found in ~/projects/personal — locate it** |

## Open questions for the cleanup session

1. cat-mine-tycoon repo location (a skill drives it live, but no repo in the scan)
2. ~~cannalyze/cannalyze2/DigitalHarbor-markata~~ — deleted 2026-12-23
3. sermon-edits + trading-with-agents still need remotes
4. Remotes outside git-ghost (12 repos on github/external) — intentional mirrors or drift?
5. DH demo sites dirty-check: bulk artifact noise vs real work
6. Where the deployment registry lives (pype-deploy skill has this open too)
