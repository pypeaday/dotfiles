# Projects

Inventory of `~/projects/personal/`. Read when a task names a repo you can't see, or asks which project owns something.

## Client and business websites

Most deploy to Cloudflare via `wrangler`; several carry ansible playbooks for server provisioning.

**Deploy map:** the live URL is always `https://<wrangler.jsonc "name">.<account-subdomain>.workers.dev`. Which account/subdomain each site uses lives in `digital-harbor-ops/registry/sites.yaml` (and `accounts/<client>/`). Dedicated-account clients have their own accounts; demos, hosted sites, and shared-account clients share the Digital Harbor account (`digitalharbor.workers.dev`); personal sites share `nicpayne713`. Zoneless DH-account sites also serve at `<slug>.mydigitalharbor.com` — custom domains tofu-managed in `DigitalHarbor/infra/dns.tf` (fleet `for_each` map). **Always source the site's `.envrc` (per-account `CLOUDFLARE_ACCOUNT_ID` + deploy token) before any `wrangler`/D1/R2 op** — default wrangler auth is the personal OAuth account, so `wrangler d1 execute` on a client DB reports "database not found". Tokens regenerate via `tofu -chdir=accounts/<acct> output -raw deploy_token` inside digital-harbor-ops.

| repo | what it is |
| --- | --- |
| 1man1band-website | band site (EmDash on CF Workers, Digital Harbor account — `1man1band.com` + `1man1.band`) |
| church-calendar-homepage | church calendar site (node + compose, not wrangler) |
| claritycare-website | prospect demo — Clarity Care (Fox Cities nonprofit care agency, claritycare.org); static Astro + Worker `/api/contact` → Resend, DH account (`claritycare.mydigitalharbor.com`); modeled on zingler-meats-website |
| claritycare-website-emdash | prospect demo — EmDash rebuild of Clarity Care (same agency); Turnstile + time-trap + honeypot on the contact form; DH account |
| dad-can-i-wear | "Dad, Can I Wear This?" app (compose + python) |
| dh-qr | Digital Harbor dynamic QR router — CF Worker on DH account: `qr.mydigitalharbor.com/{code}` → 302 to the repointable destination + Workers Analytics scan events (`/c/{slug}` public per-client QR art gallery); pairs with qr-forge |
| flashback-martial-arts-website | client site — EmDash, scaffolded from reveal-fitness-website, live on Digital Harbor account (`flashback.mydigitalharbor.com` + `flashback-martial-arts-website.digitalharbor.workers.dev`) |
| freedomchurch-website | client site — Freedom Church Vero Beach (one-pager EmDash, cloned from tranquil-living; DH account, canonical `freedomchurch.mydigitalharbor.com`; old Radiant site stays live until cutover, `demo_mode` banner on) |
| DigitalHarbor | Digital Harbor site — Astro 7 + EmDash CMS on CF Workers (`mydigitalharbor.com`); `/sites` board backed by `src/data/sites.ts` + `OPS_DATA`; wave-1 `/start/<slug>` signup pages are live in Stripe **test mode only** (shared payment-link config in `src/data/signups.ts`; no live signup/checkout objects) since the 2026-12-19 reconcile deploy |
| DigitalHarbor-markata | markata variant of DigitalHarbor |
| DigitalHarbor-template | template repo |
| hofackers-website | client site (Astro 7 + EmDash on CF Workers) — moved 2026-10-19 off its dedicated "Hofackers Farm" account (parked unused) to the shared Digital Harbor account: `hofackers-website.digitalharbor.workers.dev` + `hofackers.mydigitalharbor.com` |
| holysmokes-website | prospect demo — Holy Smokes (8-location WI/MI smoke-shop chain, pitch to switch them off a rented AMP template); EmDash on CF Workers, DH account, live at `holysmokes.mydigitalharbor.com` + `holysmokes-website.digitalharbor.workers.dev` (demo_mode on, sites.ts registered) |
| jacobs-meat-market-website | client site — Astro 7 + EmDash on CF Workers, Digital Harbor account (`jacobs.mydigitalharbor.com`); declined prospect, stays up as portfolio piece |
| neumans-website-emdash | client site — Neumans Auto Repair (Appleton); EmDash on CF Workers, DH account (`neumans.mydigitalharbor.com`); repo `nic/neumans-website-emdash` — canonical per digital-harbor-ops sites.yaml |
| neumans-website | static zingler-clone predecessor of neumans-website-emdash — **SUPERSEDED 2026-10-26**, worker stays deployed on `neumans-website.digitalharbor.workers.dev` as instant rollback; do not deploy to preview domain. Note: `dh-site new` scaffolded into this occupied path 2026-11-17 — see REPO-FINDINGS before treating its contents as the old rollback |
| olivet-website, olivet-website-emdash | client site — `olivet-website-emdash` is production on the DH account; **public canonical is `https://olivetbiblechurch.org` since 2026-11-25** (`apex`/`www` are Workers custom domains, zone active in the DH account with Google MX public, registration still at register.com); `olivet.mydigitalharbor.com` intentionally remains the admin/passkey origin. Seed markdown lives at `olivet-website-emdash/seed/content/`; `olivet-website` superseded (worker torn down 2026-10-23) — archive only: `weebly-capture/` mirror of the old Weebly site + git history (`-emdash` also holds shared `.agents/skills/{building-emdash-site,emdash-cli,creating-plugins}` plus the repo-local project-to-graph projection system in `.github/projections/` with extractor CLI `.github/projections/lib/olivet.mjs` and agent skill `.agents/skills/projections/`) |
| power-washing-website | flagship DH demo site (Good Works — `gdwrks.com`, DH account; fictional 555 contact info since 2026-10-27; retired `personal` config removed 2026-10-23) |
| reveal-fitness-website | client site (Astro 7 + EmDash on CF Workers) — production editing origin `https://revealfitness.mydigitalharbor.com` on the **Digital Harbor account**; the dedicated Reveal account was torn down 2026-10-28, and `revealfitness.org` still points at Squarespace pending explicit DNS cutover |
| tranquil-living-website | client site — Tranquil Living Pathways (adult family home near Appleton WI; owner Valerie Adamski — other details unverified); static Astro + Worker `/api/contact` → Resend, DH account; **parked/offline 2026-10-25** (canonical `tranquil-living.mydigitalharbor.com` removed); cloned from claritycare-website |
| tranquil-living-website-emdash | client site — EmDash rebuild of Tranquil Living Pathways; **the dh-websites reference implementation** for the one-pager + contact-form EmDash shape (clone this for new sites); DH account |
| vans-construction-website | client site for **711 Custom Home Designs** (Josh VanStraten), Digital Harbor account; **production canonical `https://711customhomedesigns.com` (+ `www`) live since 2026-12-13**; legacy repo/worker slug and `711-designs.mydigitalharbor.com` preview alias remain — NOT `vansconstruction.com`; `711chd.com` is Josh's separate Google Workspace mail domain, not the site target |
| sites-dashboard | dashboard across the sites |
| pilgrims-process-website | Pilgrim's Process book site — EmDash on CF Workers, Digital Harbor account (`pilgrims-process.digitalharbor.workers.dev`); audiobook/text/trailers seeded from `~/Downloads/ThePilgrimsProcess*` |
| zingler-meats-website | client site — Eric Zingler, deer processing ($170) + taxidermy prep ($50); static Astro + Worker `/api/contact` → Resend, DH account (`zingler-meats-website.digitalharbor.workers.dev`); modeled on power-washing-website |
| bw-lawn-website | client site — B&W Lawn Services (mow/trim/edging, flat $30/service); static Astro + Worker `/api/contact` → Resend, DH account (`bw-lawn-website.digitalharbor.workers.dev`); cloned from zingler-meats-website |
| complete-auto-website | DH client site (dh-site scaffold; details in repo AGENTS.md + digital-harbor-ops registry) |
| gem-barber-website | DH client site (dh-site scaffold) |
| integrity-auto-website | DH client site (dh-site scaffold) |
| mclovin-website | DH client site (dh-site scaffold) |
| moonwater-website | DH client site (dh-site scaffold) |
| neenah-main-website | DH client site (dh-site scaffold) |
| oldglory-website | DH client site (dh-site scaffold) |
| salon-enbrosia-website | DH client site (dh-site scaffold) |
| tidypups-website | prospect demo — Tidy Pups Dog Grooming (Appleton); DH account, `demo_mode` on |
| tonys-barber-website | DH client site (dh-site scaffold) |
| ae-heating-website | DH spike prospect demo — AE Heating and Air Conditioning LLC; EmDash on DH account, live at `ae-heating.mydigitalharbor.com` (noindex/demo) |
| alltemp-heating-website | DH spike prospect demo — Alltemp Heating & Cooling, LLC; EmDash on DH account, live at `alltemp-heating.mydigitalharbor.com` (noindex/demo) |
| arrow-hvac-website | DH spike prospect demo — Arrow HVAC LLC; EmDash on DH account, live at `arrow-hvac.mydigitalharbor.com` (noindex/demo) |
| atlas-heating-website | DH spike prospect demo — Atlas Heating & Sheet Metal Work, Inc.; EmDash on DH account, live at `atlas-heating.mydigitalharbor.com` (noindex/demo) |
| bintz-heating-website | DH spike prospect demo — Bintz Heating & Sheet Metal Inc; EmDash on DH account, live at `bintz-heating.mydigitalharbor.com` (noindex/demo) |
| ccs-services-website | DH spike prospect demo — CCS Services, LLC; EmDash on DH account, live at `ccs-services.mydigitalharbor.com` (noindex/demo) |
| danco-heating-website | DH spike prospect demo — Danco Heating & Cooling; EmDash on DH account, live at `danco-heating.mydigitalharbor.com` (noindex/demo) |
| pointon-heating-website | DH spike prospect demo — Pointon Heating & Air Conditioning Inc; EmDash on DH account, live at `pointon-heating.mydigitalharbor.com` (noindex/demo) |
| reliable-heating-cooling-website | DH spike prospect demo — Reliable Heating & Cooling, Service & Repair; EmDash on DH account, live at `reliable-heating-cooling.mydigitalharbor.com` (noindex/demo) |
| river-falls-heating-website | DH spike prospect demo — River Falls Heating; EmDash on DH account, live at `river-falls-heating.mydigitalharbor.com` (noindex/demo) |
| staley-plumbing-hvac-website | DH spike prospect demo — Staley Plumbing and HVAC LLC; EmDash on DH account, live at `staley-plumbing-hvac.mydigitalharbor.com` (noindex/demo) |
| eagle-tree-care-website | DH batch-2 prospect demo — Eagle Tree Care LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `eagle-tree-care.mydigitalharbor.com` |
| tosa-plumbing-website | DH batch-2 prospect demo — Tosa Plumbing LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `tosa-plumbing.mydigitalharbor.com` |
| prime-electric-website | DH batch-2 prospect demo — Prime Electric LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `prime-electric.mydigitalharbor.com` |
| great-river-roofing-website | DH batch-2 prospect demo — Great River Roofing; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `great-river-roofing.mydigitalharbor.com` |
| comfort-systems-website | DH batch-2 prospect demo — Comfort Systems Heating and Air Conditioning LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `comfort-systems.mydigitalharbor.com` |
| stars-n-stripes-website | DH batch-2 prospect demo — Stars 'N Stripes Lock and Door; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `stars-n-stripes.mydigitalharbor.com` |
| dechamps-plumbing-website | DH batch-2 prospect demo — Dechamps Plumbing; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `dechamps-plumbing.mydigitalharbor.com` |
| madison-power-cleaners-website | DH batch-2 prospect demo — Madison Power Cleaners LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `madison-power-cleaners.mydigitalharbor.com` |
| vannattas-plumbing-website | DH batch-2 prospect demo — Van Natta's Plumbing; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `vannattas-plumbing.mydigitalharbor.com` |
| rogers-control-website | DH batch-2 prospect demo — Rogers Control Inc.; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `rogers-control.mydigitalharbor.com` |
| wi-tree-service-website | DH batch-2 prospect demo — WI Tree Service; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `wi-tree-service.mydigitalharbor.com` |
| simacs-plumbing-website | DH batch-2 prospect demo — Simac's Plumbing LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `simacs-plumbing.mydigitalharbor.com` |
| tj-concrete-foundations-website | DH batch-2 prospect demo — T&J Concrete Foundations, INC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `tj-concrete-foundations.mydigitalharbor.com` |
| pelikan-plumbing-website | DH batch-2 prospect demo — Pelikan Plumbing LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `pelikan-plumbing.mydigitalharbor.com` |
| aaa-pressure-washing-website | DH batch-2 prospect demo — AAA Professional Pressure Washing and Window Cleaning; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `aaa-pressure-washing.mydigitalharbor.com` |
| kreft-tree-service-website | DH batch-2 prospect demo — Kreft Tree Service; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `kreft-tree-service.mydigitalharbor.com` |
| meyer-plumbing-website | DH batch-2 prospect demo — Meyer Plumbing & Heating LLC; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `meyer-plumbing.mydigitalharbor.com` |
| tom-van-handel-website | DH batch-2 prospect demo — Tom Van Handel Corporation; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `tom-van-handel.mydigitalharbor.com` |
| country-pumpers-website | DH batch-2 prospect demo — Country Pumpers; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `country-pumpers.mydigitalharbor.com` |
| howe-construction-website | DH batch-2 prospect demo — Howe Construction; EmDash on DH account, `internalOnly` in `sites.ts`, reachable at `howe-construction.mydigitalharbor.com` |
| pype.dev, pypeaday | personal blog — markata-go build → GitHub Pages via Forgejo Actions (`gh-pages.yml` builds `markout-go` → GitHub `markout` branch); also hosts the public homelab intro at `/lab` (landing + hardware + services pages, nosy-servant); standalone dirs under `static/<dir>/` bypass templates and serve at `/<dir>/` (e.g. `/shut-the-box/` playable game, bold-cobra) |
| pype.dev-go | pype.dev ported to markata-go (migration workspace) |
| images.pype.dev | image repo backing pype.dev |

## Homelab

| repo | what it is |
| --- | --- |
| ansible-nas, ansible-playbooks | NAS and server automation |
| homelab-argocd | cluster GitOps |
| homelab-compose | docker-compose services |
| homelab-mono | primary homelab monorepo — source of truth for `compose/<host>/<stack>/` service definitions (ghost/ghost-vault/aurora/j-sentinel observability, alert-triage, dh-outreach-console, most ghost apps), plus `infrastructure/`, `kubernetes/`, `docs/`, and `site/`; remote `ssh://git-ghost/nic/homelab-mono.git` |
| homelab-dev | GitHub-only legacy homelab experiment/learning repo (`git@github.com:pypeaday/homelab-dev.git` — k8s/helm/terraform/ansible/ucore spikes); its own README says production applications deploy from homelab-mono, not here |
| digital-harbor-ops | **DH home repo** — renamed from terraform-cloudflare-factory (~2026-11-18; remote `nic/digital-harbor-ops`). Fleet brain: AGENTS.md, dh-websites skill (symlinked into `~/.config/devin/skills` — edit it in-repo, not the dotfiles link), prospects/, pitch/, registry/ (`sites.yaml` + `pipeline.jsonl`), `scripts/dh-site`. Plus per-client Cloudflare accounts IaC (`accounts/<client>/`, MinIO state at `s3.paynepride.com`, `WORKFLOW.md` + `EMDASH-DEPLOY.md`) — source its `.envrc` before any `tofu` command or the S3 backend auth fails. Client repos stay code-only + 2-line AGENTS.md pointer. Also owns `workers/site-monitor` (5-min uptime probes → SigNoz; `src/sites.json` is regenerated from the registry via `scripts/export_sites.py`) and `dashboards/` (SigNoz dashboard JSON sources). `dh-site` = prospect→demo→live lifecycle CLI (`new <slug>` scaffolds + deploys an EmDash demo cloned from `tranquil-living-website-emdash`, `convert` demo→live, `status` shows pipeline + demo expiry; appends `registry/pipeline.jsonl` events so CRM writes can replay while ghost is down). Note the ghost coupling: MinIO state is hosted on ghost — while ghost is down, `deploy_token` minting fails and DH-site `.envrc` files can't mint `CLOUDFLARE_API_TOKEN`, so wrangler deploys fail. Also owns the prospect-discovery loop: `registry/prospects.yaml` (exclusion/coverage list), `registry/markets.yaml`, `scripts/dh-prospect`, `docs/prospect-discovery.md` — agent-session prospect sweeps via the `browse` MCP against the real browser. It also owns the fleet-validation gate (`scripts/dh-verify`, `validation/`, `docs/validation.md`, and the protected per-site diagnostics contract) plus the Herdr employee model (`agents/herdr-core` role templates and `docs/agent-*.md` governance/orchestration docs); newsletter operations are rooted in `registry/newsletter.yaml` (generated audience mirror reconciled from Twenty + registry, with conflicts recorded rather than silently resolved) and `newsletter/drafts/` (unsent drafts with fact-check appendices) |
| aurora-zfs | personal aurora-dx-nvidia-open bootc image with ZFS overlaid from akmods-zfs (the `AURORA-ZFS-F45.md` option-A build; `just build`/`just switch` run locally on aurora. "Runner can't do image builds" is stale — `.forgejo/workflows/build.yml` already does `docker build`/`push` on the `docker` runner via DinD (`DOCKER_HOST: tcp://docker-in-docker.docker.internal:2375`, privileged job containers)) |
| zfs-ops | ZFS replication configs + systemd timers per host |
| stable-diffusion-webui-docker | SD WebUI docker stack |

## Apps

| repo | what it is |
| --- | --- |
| cannalyze, cannalyze2 | FastAPI full-stack app |
| names-api | name meaning/origin REST API — FastAPI + Postgres on ghost, names.paynepride.com (Cloudflare worker/D1 deleted 2026-10-15) |
| soonish | **a Notifiq monorepo checkout** — misleading dir name; remote is `nic/notifiq.git` on git-ghost. FastAPI + Temporal worker + multiple frontends served from one image. Live at `app.notifiq.net` — prod is a **Komodo stack `soonish` on ghost** (`/tank/encrypted/docker/komodo-zfs/periphery/stacks/soonish`) running a hand-built `notifiq-app:dev` image, NOT the documented registry release-image flow — deployment reality drifted from the repo's deploy skill (ambitious-dirigible). Prod health is green except `/api/v1/events?upcoming` (500'd on a tz-aware/naive datetime compare during the audit; returns 200 `[]` on 2026-11-16 recheck — data-dependent). Canonical checkout; remote `nic/notifiq.git` on git-ghost |
| soonish-sh | small unrelated app scaffold (github `pypeaday/soonish-sh`, created Oct 4) |
| notifiq, notifiq-worktrees | second checkout of the same `nic/notifiq.git` monorepo + its git worktrees — **`notifiq` is a STALE pre-canonical clone** (36 commits behind `origin/main`; its own AGENTS.md still describes Temporal as required); never edit or deploy from it, `soonish` is canonical (ambitious-dirigible) |
| psychopomp | rust project |
| sculta | pure-Rust headless 3D modeling engine for agents (CLI + MCP; `Sculta-Pipe`, watertight exports/previews) — local clone of `wrong-nebula/sculta` |
| solidcraft | open-source parametric 3D CAD application in Rust — local clone of `tangency-labs/solidcraft`; agent path is the Python package/MCP (`uvx solidcraft mcp`) rather than a full source build |
| markata-go | Go rewrite of upstream markata — plugin-driven SSG; installed binary at `~/.local/bin/markata-go` |
| blantons-watch | Blanton's letter-set price/stock monitor on ghost (blantons.paynepride.com) |
| listener | "Article Listener" clone — URL/text → Kokoro TTS → web player + private podcast feed (listen.paynepride.com, ghost) |
| brainrot | FreshRSS unread queue → trafilatura → Kokoro TTS → captioned 9:16 MP4s in a scroll-snap doomscroll feed (brainrot.paynepride.com, ghost, Komodo stack). TTS/textprep vendored from listener; reads + mark-reads FreshRSS's live sqlite; drop gameplay .mp4s in `/tank/encrypted/docker/brainrot/clips/` |
| pilgrims-process | The Inquirer book project — manuscript + HyperFrames chapter trailers (videos/). Website is pilgrims-process-website |
| sermon-prep | Markdown sermon/notes app at sermons.paynepride.com (ghost, Komodo stack) — md editor, `[[` verse autocomplete (vendored BSB+KJV), present mode, print. Staple homelab app (built for Simeon Trust Nov 2026, now weekly worksheets); `scripts/publish-to-blog.py` exports a doc to pype.dev as a markata note, `export-docs.py` dumps prod; `npm test` = server smoke |
| simeon-trust-nov-2026 | **Archived 2026-11-16** — Simeon Trust workshop materials + PLAN.md (Forgejo-only); working notes live in sermon-prep under the `simeon-2026` project |
| bible-workspace | Agent home-repo for bible study sessions (Matt Pocock home-repo pattern — sessions START here, navigate out to sermon-prep/pype.dev): `.devin/skills/` = CoA exegesis grafts + midvash + weekly-worksheet loop, `.devin/mcp_config.json` = coa/studybible/midvash keyless MCPs, `docs/` = research. No code, no study data — agent context only |
| halloween-timeline | Static interactive Halloween-history timeline ("The Long Night") at halloween.paynepride.com — nginx on ghost, Komodo stack |
| santa-tracker | Family-friendly North Pole CCTV camera-wall site; canonical `https://santa.paynepride.com` (`santa-tracker.paynepride.com` legacy alias) — Forgejo repo `nic/santa-tracker`; dependency-free static app in `public/` with nginx/Docker packaging, compressed MP4s, and Projections definitions (`camera-network`, `media-pipeline`, `release-path`) |
| luke-and-lunges | Static Advent Luke-and-lunges pose counter at `https://luke-and-lunges.paynepride.com` — Vite/TS + same-origin MediaPipe wasm/model, no backend, progress in browser localStorage; Forgejo image deployed through Komodo `homelab-stack` (phantomlink-only) |
| jb-sleuth | OSINT case workspace (phone/email/username footprinting — maigret/sherlock/holehe/phoneinfoga; **not git-tracked**, sensitive) + `sentinel/` subdir = buy-guide site for the client's covert camera install at sentinel-j.paynepride.com (repo `nic/jb-sleuth`, nginx on ghost, Komodo stack, no auth) |
| sentinel-vid | Reolink clip viewer for j-sentinel (house camera laptop): Go+vanilla-JS continuous timeline player at cam-j.paynepride.com (whitelist: LAN+tailnet); repo `nic/sentinel-vid`, Komodo stack `sentinel-vid` (web + rclone sftp pull from `minec@j-sentinel.tail91d75.ts.net`). Footage → `tank/encrypted/nas/sentinel-j` — **deliberately not backed up anywhere** (harbor-excluded, unlisted in vault/aurora replication + sanoid), 3.5T quota, 30d retention via the sync container |
| olivet-snow | Snow-crew scheduler for Olivet Bible Church at snow.paynepride.com (ghost, Komodo stack) — Open-Meteo-driven clearing events before Sun 07:00 / Thu 17:30 deadlines; coordinator assigns plow/blower volunteers, APP_PASSWORD cookie auth |
| pray-for-our-leaders-politics | "Pray for Our Leaders" — address → elected officials lookup; static SPA + `server.py`/`src/worker.ts` same-origin proxy for Election Wrld (keyless, POST has no CORS headers). DH-account Worker+ASSETS deploy was mid-flight 2026-11-13; county/local/school-board coverage needs a WardAtlas or Cicero key (see repo findings) |
| qr-forge | artisanal AI-QR generation service — FastAPI in front of ComfyUI on aurora (SD1.5 + ControlNet QR Code Monster v2), verifies every output decodes; payloads point at `qr.mydigitalharbor.com/{code}` so printed art stays repointable via dh-qr |
| dh-outreach-console | Digital Harbor operations cockpit + outreach review bench + gated one-click sender — stdlib Python app at `https://sendbench.paynepride.com` (whitelist-gated ghost container); extracted from `digital-harbor-ops/tools/send-console` on 2026-12-17 and is the source of truth going forward. Cockpit phase 1 adds receipt, feedback, lifecycle, and analytics lanes over a checksummed ops projection synced by `digital-harbor-ops/scripts/dh-cockpit-projection --sync-ghost`. Image `git.paynepride.com/nic/dh-outreach-console:latest`; mutable data `/tank/encrypted/docker/dh-outreach-console/data`, plus a read-only `/tank/encrypted/docker/dh-outreach-console/content` mount for drafts/evidence/comparisons/signup-pages/architecture/ops-projection artifacts; **not Komodo-adopted as of 2026-12-19** |
| election-watch | polls Outagamie County election-result PDFs, snapshots votes over time (python + sqlite + compose; **not git-tracked**) |
| family-board | family wall-display app — FastAPI + SQLite + vanilla JS touch grid for an AIO touchscreen (chores with daily/weekly/every-N/one-shot schedules, snooze+1d, overdue flags, shared lists); pushes `sensor.family_board_*` entities + events to Home Assistant on ghost (LAN 192.168.1.70:8123); serves at :8321, wall is just a Chromium `--kiosk` browser |
| devin-usage-dashboard | privacy-preserving multi-machine Devin CLI prompt-usage dashboard at devin-usage.paynepride.com (ghost, Komodo stack, read-only behind authentik forward-auth); static nginx + merged schema-2 JSON snapshots pushed by enrolled machine timers to ghost (aurora + pnc enrolled; ghost is merge/host only) |
| build-my-jungle-gym | browser-based 3D jungle-gym design simulator (React Three Fiber + zustand) at jungle-gym.paynepride.com; static nginx on ghost, git repo currently local-only; deploy/test contract in repo AGENTS.md |
| municipal-park-tycoon | browser RCT2-inspired municipal park builder (TypeScript/Vite/canvas 2D); Cloudflare Workers static assets on the personal account, git repo synced to Forgejo; repo AGENTS.md says **currently torn down** as of 2026-12-23 pending domain cleanup, so verify before sharing park.pype.dev; redeploy with `npm run deploy` and use `pype-deploy` for `*.pype.dev` conventions |
| trading-with-agents | agentic quant-trading research/backtesting repo — strict causal backtesting, paper trading, and production-promotion planning for US equities/ETFs plus defined-risk options; project skills in `.devin/skills/`, broker decision in `docs/BROKER_STACK.md` |

Correction rule: keep this table one line per repo; detail belongs in each repo's own AGENTS.md.

**Not a repo:** `~/projects/personal/notes/` — loose cross-repo research/findings drop (sauna-options.md/.json, office-sauna-infrared.*, sauna-report.html). Not git-tracked; files that belong to one project still go in that repo's `docs/`.

## Twenty CRM

`twenty` MCP server = Nic's client CRM. Seeded 2026-10-05 from `sites-dashboard/src/sites.ts`. **The live client registry is now `DigitalHarbor/src/data/sites.ts`** (plus `registry/sites.yaml` in digital-harbor-ops) — the dh-websites checklist updates it on every site change; sites-dashboard is deprecated (the `sites` worker was deleted 2026-10-16, superseded by the DH `/sites` page; the repo keeps registry history only). The seed created: companies + contacts + a CUSTOMER opportunity + "Website project" note per client. Jacob's Meat Market recorded as declined prospect. Digital Harbor / Good Works / 1Man1Band are Nic's own cos. Update Twenty when sites.ts gains a client.

Digital Harbor pipeline sync machinery lives in `digital-harbor-ops`: `scripts/dh-crm-sync` (idempotent dry-run/apply reconciliation between the registry/pipeline ledger and Twenty) and `scripts/dh-outreach-board` (generated outreach board). The DH workspace has a custom company text field `dhSlug`; use it as the durable link back to registry slugs when present, falling back to exact demo-host/domain matching.
