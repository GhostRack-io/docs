---
title: Temporary builders
description: Start a fresh builder from the CLI, run a build in /workspace, and retrieve its artifacts.
---

Start a builder with a funded GhostRack account, the `ghost` CLI, OpenSSH,
and an SSH key pair. Local builder commands use your saved account key.
Use `--seed-file` to select another account key.

For CI, create a key under [Account → Keys](https://ghostrack.io/account#app-keys-title)
with **Builders** chosen and give the job its secret as `GHOST_BUILD_KEY`. A
key for Builders alone begins with `ghb_`. One for more apps, such as
[Nix](/using/nixos/#deploy-from-ci) too, begins with `gha_` and needs ghost
1.39 or newer. Each key can list, read, connect to and delete the leases it
starts. The account key manages leases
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

Choose a tier (`2k`, `4k`, `8k`, `12k`, `16k`, `24k` or `32k`) and a time
limit with `--max-time`, such as `90s`, `15m` or `2h`, or a number of minutes,
up to 12 hours. The clock starts when the lease is accepted, including time
spent provisioning. The host stops the builder at the deadline even if it
cannot reach GhostRack. Early deletion or key revocation disconnects
SSH when the host or gateway applies the change.

Each tier sets a minimum CPU score, RAM and disk.

| Tier | Minimum CPU score | RAM | Disk | Most an hour |
| --- | ---: | ---: | ---: | ---: |
| `2k` | 1,200 | 3 GiB | 20 GiB | $0.03 |
| `4k` | 2,400 | 5 GiB | 25 GiB | $0.05 |
| `8k` | 4,800 | 10 GiB | 50 GiB | $0.10 |
| `12k` | 7,200 | 14 GiB | 60 GiB | $0.15 |
| `16k` | 9,600 | 20 GiB | 80 GiB | $0.25 |
| `24k` | 14,400 | 28 GiB | 100 GiB | $0.40 |
| `32k` | 19,200 | 42 GiB | 120 GiB | $0.60 |

The minimums shown are 60% of the nominal tier scores. The per-vCPU minimum
also applies. Placement prefers the cheapest eligible offering up to 250% of
the nominal score, then the smallest overshoot if none has room.
A machine below the nominal score needs longer for the same build, so its
price is compared as if it had that score. You pay its actual price.

```sh
lease=$(ghost builder start --kind native --image rocky-9 --tier 4k \
  --max-time 15m --ssh-key-file ~/.ssh/id_ed25519.pub \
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

## Run one command

`ghost builder run` starts a builder, runs one command on it over SSH and
deletes it. It takes the same options as `start`, and `--max-time` is 2 hours
unless you set it.

```sh
ghost builder run --kind native --image debian-13 --tier 2k \
  --ssh-key-file ~/.ssh/id_ed25519.pub -- uname -a
```

The command's output is on standard output, and your standard input goes to
it, so you can pipe an archive in. Ghost's own messages, including the lease
ID and the deletion, go to standard error. The exit code is the command's.
Ghost's own errors exit with 255.

As with `ssh`, the words after `--` are joined with spaces and read again by
the builder's shell. Quote a whole command line, such as
`-- 'cd /workspace && make'`.

In a terminal, Ctrl+C goes to the command on the builder, and OpenSSH's `~.`
ends the session. When Ghost itself is interrupted, it deletes the lease and
exits with 128 plus the signal's number. If it cannot delete the lease, it
prints the `ghost builder delete` command to run. The time limit ends the
lease in any case.

## Choose providers and places

`start` and `run` take `--provider` and `--location` for that one lease. Repeat
a flag or separate values with commas. A builder matches any provider and any
location you name, and both lists apply.

`--provider` takes a provider's alias, such as `gh-abcdefgh`, or its ID. An
alias is found while the provider has something on sale, so use the ID
otherwise. `--location` takes a location code such as `eu-fra`, a country code
such as `DE`, or a continent: `africa`, `antarctica`, `asia`, `europe` (or
`EU`), `north-america`, `oceania` or `south-america`. `NA`, `SA`, `AF` and
`AS` are countries.

```sh
ghost builder run --kind native --image debian-13 --tier 4k \
  --location europe --ssh-key-file ~/.ssh/id_ed25519.pub -- nproc
```

When no builder matches at the moment, the request is refused at once and
nothing is charged. A later try can succeed.

## Usage and charges

Compute charges start when the builder is ready and SSH access has been
verified. With them you pay the
[creation charge](/start/pricing/#creating-an-instance) of the builder once.
Metered ingress and egress are charged separately for the lifetime of the
builder, including setup and teardown, as for Nix builds and Radicle CI runs.
A builder that never became ready costs nothing.

GhostRack reserves part of your balance when the lease is accepted, so your
balance decides how many builders you can have at once. `ghost builder tiers`
shows the amount for each tier, and takes `--provider` and `--location`:

```sh
ghost builder tiers --location europe
```

- The amount follows the prices of the builders that match, so it can change
  from one start to the next. A short time limit can reserve less than the
  table says
- If you have trial credit, it pays first when it covers the whole reservation
- Once the builder is ready, what it does not need is back in your balance
- When the builder is deleted, all of it is back, less what you used. That
  takes 10 minutes at most after the lease ends
- A start always leaves your
  [protected balance](/start/pricing/#the-protected-balance). When your
  balance is too low, Ghost says how much to add
- Reserved balance does not pay for the instances you rent. If you run
  builders beside them, a higher protected balance keeps more for them

The [Builders page](https://ghostrack.io/apps/builders) shows active builds
and build history. End a CLI build there or with `ghost builder delete`.
Use `ghost builder get "$lease" --json` for the measured RAM and disk peaks,
RAM cap and settled charge when available. Account → Keys
shows settled spending for each key.

The writable root and `/workspace` are encrypted on the provider and
discarded with the lease. Their disk encryption keys live only in memory.
