---
title: Temporary builders
description: Start a fresh builder from the CLI, run a build in /workspace, and retrieve its artifacts.
---

Start a builder with a funded GhostRack account, the `ghost` CLI, OpenSSH,
and an SSH key pair. Local builder commands use your saved account key.
Use `--seed-file` to select another account key.

For CI, create a [Build key](https://ghostrack.io/account#build-keys-title) and
give the job its secret as `GHOST_BUILD_KEY`. Each Build key can list, read,
connect to and delete the leases it starts. The account key manages leases
started with an account key. OpenSSH connects directly to the builder and
verifies its lease-specific host key. The SSH private key stays with your
SSH client.

## Choose an image

Native Linux supports `arch-rolling`, `debian-12`, `debian-13`, `rocky-9`,
`ubuntu-22.04`, `ubuntu-24.04` and `ubuntu-26.04`. Choose
`--kind vm --image ghostrack-renter-builder` for a Debian 13 VM with Docker
and nested KVM.

Each lease pins the image's SHA-256 digest. `ghost builder start --json`
returns the image slug and the resolved digest as `image` and `sha256`.
Pass that digest with `--sha256` to require the exact image on a later build.
For the VM, a digest selects any of its builds that is still offered;
without one, a lease takes the newest. A lease boots the build it pinned.

## Build and fetch an artifact

Choose a tier (`2k`, `4k`, `8k`, `12k`, `16k`, `24k` or `32k`) and a wall
time in seconds (1–43,200). The clock starts when the lease is accepted,
including time spent provisioning. The host stops the builder at the
deadline even if it cannot reach GhostRack. Early deletion or key revocation
disconnects SSH when the host or gateway applies the change.

A builder has at least the CPU score, RAM and disk of its tier:

| Tier | CPU score | RAM | Disk | Most an hour |
| --- | ---: | ---: | ---: | ---: |
| `2k` | 2,000 | 2.5 GiB | 20 GiB | $0.02 |
| `4k` | 4,000 | 5 GiB | 30 GiB | $0.05 |
| `8k` | 8,000 | 10 GiB | 50 GiB | $0.10 |
| `12k` | 12,000 | 15 GiB | 60 GiB | $0.15 |
| `16k` | 16,000 | 20 GiB | 80 GiB | $0.25 |
| `24k` | 24,000 | 30 GiB | 100 GiB | $0.35 |
| `32k` | 32,000 | 40 GiB | 120 GiB | $0.50 |

At most one vCPU per 1,000 points counts towards the score. A builder can
have more vCPUs than that.

```sh
lease=$(ghost builder start --kind native --image rocky-9 --tier 4k \
  --duration 900 --ssh-key-file ~/.ssh/id_ed25519.pub \
  --idempotency-key "$BUILD_REQUEST_ID" --json | jq -er .id)
ghost builder get "$lease" --wait 300
```

Set `BUILD_REQUEST_ID` to a value unique to this run, 16–128 printable ASCII
characters without spaces. Reuse it and the same start arguments if the
request needs another attempt. When omitted, ghost generates a key and
prints it in the result or retry hint.

On Unix, upload your source to `/workspace`, run the compiler there, and
fetch the result before the lease ends. The builder already has ghostd. These
commands use your local OpenSSH identity or agent.

```sh
ghost ghostd put "builder:$lease" hello.c /workspace/hello.c
ghost x "builder:$lease" --cwd /workspace -- cc hello.c -o hello
ghost ghostd get "builder:$lease" /workspace/hello ./hello &&
  ghost builder delete "$lease"
```

Use `ghost builder connect "$lease"` for a shell. Add `-i FILE` to select a
specific private key with connect, `ghost x`, or the file commands.

## Usage and charges

GhostRack reserves balance when the lease is accepted. Compute charges
start when the builder is ready and SSH access has been verified. Metered
ingress and egress are charged separately for the lifetime of the builder,
including setup and teardown, as for Nix builds and Radicle CI runs.

The [Builders page](https://ghostrack.io/apps/builders) shows active builds
and build history. End a CLI build there or with `ghost builder delete`.
Use `ghost builder get "$lease" --json` for the measured RAM and disk peaks,
RAM cap and settled compute charge when available. Account → Build keys
shows settled compute spending for each key.

The writable root and `/workspace` are encrypted on the provider and
discarded with the lease. Their disk encryption keys live only in memory.
