---
name: pype-deploy
description: "Deploy, redeploy, verify, or tear down any static site, game, or toy on a *.pype.dev subdomain using Cloudflare Workers static assets on the personal account. Use whenever a session puts a browser-playable thing or standalone site onto pype.dev, edits wrangler.jsonc for one, debugs a 404/403 on a pype.dev subdomain, or removes one. Covers the account pinning, workers.dev fallback, split-horizon verification, and clean-teardown conventions."
---

# pype-deploy — static sites on *.pype.dev

Harness for putting standalone static builds (games, dashboards, toys,
single-page sites) onto `<name>.pype.dev`. Proven end-to-end 2026-12-23:
deploy → verify → teardown all green on a scratch worker.

**What belongs here:** self-contained static output (vite/webpack/whatever
builds to a directory). **What does not:** the pype.dev blog itself
(markata-go, Forgejo CI → GitHub Pages — own pipeline), anything needing a
server-side backend (that's a real Worker with code, out of scope here),
anything homelab-internal (internal services live on paynepride.com).

## Deploy steps

1. **Copy the template** `template/wrangler.jsonc` into the project root and
   replace both `PROJECT-NAME` placeholders with the lowercase-hyphen project
   name. Build output must land in `./dist` — adjust `assets.directory` if
   the project builds elsewhere. Completion: `npx wrangler deploy` exits
   clean and prints both the custom domain and the workers.dev trigger.
   - `wrangler` is never global — always invoke via `npx wrangler`, including
     inside package.json scripts.
   - First deploy of a custom domain takes a few seconds for edge routing;
     a same-second curl can 404/525. Recheck after ~5s before debugging.
2. **Verify with `template/verify.sh <host> [marker]`** — it resolves via
   DoH and pins curl to the edge IP. Completion: prints `OK`. Never trust a
   bare local curl on paynepride.com names (pihole wildcard-pins the whole
   zone to LAN traefik); pype.dev is currently clean, but verify through the
   script anyway so the check survives future DNS changes.
3. **Report the URL** — both `https://<name>.pype.dev` and the workers.dev
   fallback.

## Teardown steps

1. `npx wrangler delete <name>` — no `--yes` flag exists; non-interactive
   mode auto-confirms. Completion: custom domain's public A record
   disappears (DoH returns no Answer) and the workers.dev URL 404s. Both
   happen within seconds; nothing else to clean up — custom-domain DNS is
   worker-managed and vanishes with it.
2. Keep the project's `wrangler.jsonc` in its repo — redeploying later is
   one command, and the config is the record that the deployment shape exists.

## Gotchas (each one cost session time — trust them)

- **Six accounts in OAuth.** Without `account_id` in the config, wrangler
  errors non-interactively with the account list. The template pins the
  personal account; the list includes Digital Harbor and client accounts —
  deploying to the wrong one attaches nothing and bills the wrong owner.
- **`workers_dev` defaults off once custom-domain routes exist.** The
  template opts in explicitly; the fallback URL is the verification path
  that home-LAN DNS cannot lie about.
- **Split-horizon DNS is real.** `*.paynepride.com` resolves to LAN traefik
  (192.168.1.9) at home regardless of what public DNS says. A 404 at home
  means nothing; verify at the edge.
- **Browser verification**: chromium `--host-resolver-rules=MAP <host> <edge-ip>`
  pins DNS when a page-load probe is needed (canvas apps, JS boot checks).
- **Name = subdomain = worker name.** Keep all three identical
  (`park-tycoon` → park.pype.dev) so teardown is guess-free and the
  Cloudflare dashboard reads as an inventory.

## Open questions for the domain-cleanup session

- Registry of live deployments (who owns `<name>.pype.dev` inventory) —
  undecided where it lives; candidate: append-only yaml alongside this skill
  or the future homelab-mono DNS IaC.
- Whether games/toys get a namespace convention (`play.pype.dev` etc.) —
  flat subdomains until decided.
