---
name: zfs-docker-datasets
description: "THE LAW: every docker service on ghost stores its data in its own zfs child dataset tank/encrypted/docker/<name>-zfs — never a plain directory in the docker parent. Use whenever creating, deploying, migrating, or backing up any docker service on ghost or ghost-vault, or when touching zfs-ops, sanoid.conf, or syncoid replication scripts."
---

# zfs docker datasets — the homelab storage law

## The law

**Every docker service on ghost gets its own child dataset
`tank/encrypted/docker/<name>-zfs`. Never a plain directory inside the
docker parent dataset.**

Why it is a law and not a preference:

- Snapshot retention, replication inclusion, and blast radius are all
  per-dataset decisions. A plain directory inherits the parent's generic
  policy and is invisible to the per-service tooling.
- Child datasets do NOT ride the parent's non-recursive send to
  ghost-vault — each needs an explicit line in the vault pull script. The
  enumeration is manual; forgetting it means silent zero off-box backup.
- A new child dataset with **no snapshots breaks `--no-sync-snap`
  replication runs** for everything after it in the ordering (the
  family-board incident, commit a671610 in zfs-ops). Snapshot at creation.
- Directories *named* `*-zfs` that are not datasets exist in the wild
  (authentik-zfs, freshrss-zfs as of 2026-12-22) — the name is not the
  thing. Verify with `zfs list`, never the path.

## The happy path — new service

Run `hosts/ghost/new-docker-service.sh <name>` on ghost (in the zfs-ops
checkout). It creates the dataset, adds BOTH sanoid.conf entries (tank
`production` + harbor `backup_production`), adds the vault pull line, and
snapshots immediately. Then:

1. `sudo zfs mount tank/encrypted/docker/<name>-zfs` — mounting is the ONE
   operation Linux will not delegate to nic; it needs root once. After the
   first mount it survives reboots via zfs-mount.service like the others.
2. Commit + push zfs-ops; `ssh ghost-vault 'cd ~/zfs-ops && git pull'` —
   the vault runs its own checkout and does not auto-update.
3. Point the service's volume at `/tank/encrypted/docker/<name>-zfs`.

## Verifying — the check

`hosts/ghost/check-docker-datasets.sh` cross-references live container
bind mounts against `zfs list` and exits 1 on violations. Run it on ghost
after creating any service, and when auditing. As of the law's writing
~47 services violate it — migrating them is deliberate per-service work,
not a bulk job (each migration is a small production cutover).

## Migrating an existing service (the scriptorium procedure, 2026-12-22)

1. Create dataset + snapshot + sanoid/vault config as above (but do not
   copy data yet).
2. `docker stop` the service — sqlite/db files must be quiesced; copying
   live database files corrupts them.
3. `cp -a` contents into the mounted dataset; verify byte-identity with
   `diff -r` both directions BEFORE switching anything.
4. Switch the compose volume path; `docker compose up -d`; verify at the
   DATA level (row counts inside the container), not just the 200s.
5. Rename the old directory to `<name>.pre-zfs-migration` — inert fallback;
   delete after a calm week. Snapshots cover it regardless.

Rollback shape: anything failing before completion restarts the container
on the pre-migration state automatically. The full script with rollback
lives at /tmp/scr-migrate.sh on ghost (ephemeral) — the procedure above is
the durable record.

## Operational facts that bite

- `/etc/sanoid/sanoid.conf` on ghost is a SYMLINK into
  `~/zfs-ops/hosts/ghost/sanoid.conf` — editing the checkout edits the live
  config; sanoid re-reads each 15-min timer run, no reload needed.
- `zfs allow` delegations cover create/snapshot/send/receive but NOT the
  actual mount(2) syscall — plan one sudo command per new dataset.
- Replication chains: tank→harbor is recursive (`--skip-parent -r`, even
  hours, runs ON ghost); ghost→vault is per-dataset pull (odd hours, the
  timer and script live ON THE VAULT — ghost-only inspection finds nothing).
- Backup restores are PROVEN, not assumed: `hosts/ghost/restore-drill.sh
  <dataset>` runs the zero-sudo drill (raw stream -> scratch receive ->
  load-key -> container-namespace mount -> integrity check). First pass
  2026-12-22 on scriptorium-zfs: integrity ok, row counts exact. The
  zfs-runner docker image is the lever that mounts without root — Linux
  never delegates mount(2), and user namespaces are disabled on ghost.
- Vault stores raw encrypted sends (`--sendoptions=w`): ciphertext at rest,
  nothing mounted there, `ls` shows nothing — that is correct, not broken.
  Restores need the zfs encryption keys.
- Harbor receive failures of the form `dataset is busy` on
  `harbor/encrypted/nas` are a known transient (2026-12-22); docker children
  replicate BEFORE nas in the ordering, so they survive that failure mode.
