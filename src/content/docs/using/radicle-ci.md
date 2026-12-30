---
title: Radicle CI
description: Run CI for Radicle repositories on GhostRack and read the results on the website.
---

GhostRack can run builds and tests for your Radicle repository. Eligible
public repositories can run in the free pool when it is available. You'll
need the Radicle CLI and, for paid CI, a GhostRack account. See the
[Radicle user guide](https://radicle.dev/guides/user)
to set up Radicle.

:::caution[Use public repositories for now]
Radicle's network protocol can expose private repositories even with an
allow list. GhostRack's CI node uses Radicle 1.11.0, which is affected.
Wait until your Radicle network and the GhostRack CI node are running a
fixed version before using private CI. See [Radicle's security advisory](https://radicle.dev/2026/09/23/disclosure-of-vulnerability-in-network-protocol).
:::

## Add a CI file

Save this example as `.radicle/ghostrack.yaml` in a Rust repository with
a committed `Cargo.lock`. Commit the file and push it to the repository's
default branch on Radicle.

```yaml
version: 1
image: rust:1.91-bookworm
timeout: 30m
fetch:
  - run: cargo fetch --locked
steps:
  - name: Build
    run: cargo build --locked --offline --all-targets
  - name: Test
    run: cargo test --locked --offline
cache:
  - target
```

- `image:` selects the container image. Without it the run uses GhostRack's
  default build image
- `fetch:` runs commands with network access before `steps:`. If present,
  including as `fetch: []`, subsequent steps are offline unless a step
  sets `network: true`. Omit `fetch:` to keep network access for the steps
- `steps:` lists the commands to run in order. A step can set its own
  `timeout:`, for example `5m`
- `timeout:` caps the builder lease and defaults to 1 hour. Paid leases
  have a 12-hour cap and free leases have a 1-hour cap. Queueing, getting
  a builder and reporting the result have their own limits
- `on.patches` defaults to `true`. Use `on: { patches: false }` to
  skip patches
- `on.tags` and `on.branches` choose which tags and other branches run.
  See [Run tags and other branches](#run-tags-and-other-branches)
- `cache:` saves paths after a successful run. Relative paths start
  at the checkout. The cache stays on the builder and applies to the
  same account and repository scope, visibility, image and set of
  paths. A run can land on a different builder or miss the cache, so
  its steps must also work from scratch

Use one version 1 file, either `.radicle/ghostrack.yaml` or
`.ghostrack.yaml` at the repository root. If both exist at the revision being
built, the run shows **Not run**. If neither exists, GhostRack looks for
`.radicle/native.yaml` with a single `shell:` string.

### Run directly in the builder VM

GhostRack runs the Native `shell:` in the checkout as the unprivileged
`ci` user with Bash and network access. Each run starts on a clean
builder VM. The pool resets the VM to its snapshot or retires it at the
end of the lease.

The Debian 13 guest includes build tools, Git, curl, jq, Crane, rootless
Buildah, Nix and Rust stable via rustup. Cargo uses the toolchain declared
by the repository when one is present. Include any additional helpers or
approval checks your shell uses in the repository.

GhostRack files continue to run steps in containers and keep their
`fetch:` network rules.

### Use a Nix dev shell

Set `nix: .` to use the checked-out flake's default dev shell. You can
also select a local output with a value such as `./ci#checks`. Choose
either `nix:` or `image:` in a CI file. Each step runs inside the
prepared dev shell.

```yaml
version: 1
nix: .
steps:
  - run: nix flake check
```

This example leaves network access on so Nix can download flake inputs
and dependencies when it prepares the shell in the first step's
container. With `fetch: []`, that first step is offline unless it sets
`network: true`, and shell preparation fails if inputs or dependencies
are missing. A successful Nix run can also cache the local Nix store
and download cache on the builder.

To start from a working repository, copy
[ghostrack-ci-example](https://radicle.ghostrack.io/nodes/radicle.ghostrack.io/rad:zgTzRmeviDThqizbYJGQr15K4y2U).
It runs CI with a Nix dev shell and deploys `main` to a managed NixOS
instance.

### Run tags and other branches

With paid CI, a delegate's tags run too. A run of an annotated tag builds
the commit the tag points to. To run other branches, open **Settings** on the
repository page, check **Run every branch** (or **Run and publish every branch**
for a public repository), and select **Update**.
Free runs cover only the default branch and patches.

Tags run by default; other branches run once a sponsor chooses them. Use `on.tags: false` to skip tags, or list the tags
and branches to run:

```yaml
on:
  tags: ["v*"]
  branches: ["release/*", "feature/**"]
```

`*` matches any characters except `/` and `**` matches any characters.
Each list takes up to 64 patterns. The default branch always runs.

### Publish artifacts

A paid run of a public repository can publish the files it builds.
List them under `artifacts:`. A file is published as one artifact and a
directory as one collection. `name:` is optional and defaults to the
path.

```yaml
artifacts:
  - path: target/release/tool
    name: tool-x86_64-linux
  - path: dist
```

Paths are relative to the checkout. A run publishes at most 256
artifacts and 10 GiB in all. A collection can hold up to 256
files. Symlinks are followed, so a path such as Nix's `result`
publishes what it points to.

With `.radicle/native.yaml`, put each artifact in the directory that
`GHOSTRACK_ARTIFACTS` names. Each file or directory in it is published
under its own name. Symlinks in it are followed too.

Artifacts are published after a successful paid run of a push to the
default branch, of a delegate's tag, or of a paid run you start. When the
paying sponsor runs every branch, pushes to other branches publish too.
Free runs and patches do not publish. The upload counts as the run's
network traffic.

The run page lists each artifact with its size and CID. **Download**
saves a file, and **Files** lists a directory's files, each one a
download. Fetch an artifact with
[rad-artifact](https://crates.io/crates/radicle-artifact):

```sh
rad-artifact download --cid CID
```

Artifacts are on IPFS too. The release lists an `ipfs://` address for
each one, with its own CID, which an IPFS client can fetch:

```sh
ipfs get IPFS_CID
```

GhostRack's CI node writes each release, so add `--all-authors` when
you list a repository's artifacts.

### Artifact storage

Your account pays $0.02 per GiB per month for the artifacts it keeps.
Each artifact counts once for your account, whoever else published the
same file. The limit is 100 GiB until you change it with **Change limit**
under **Artifact storage** on the Radicle CI page, from 1 GiB to 10 TiB:

```sh
ghost app radicle_ci GET /artifacts/storage
ghost app radicle_ci POST /artifacts/limit --body '{"limit_bytes": 53687091200}'
```

When an upload or a lower limit needs room, your oldest artifacts are
released first, never those of the run that is uploading, and an upload
is never refused for the limit. A released artifact shows **Released** on
its run page, and the artifact nodes delete it an hour later unless it is
published again or another account keeps it. While a storage charge is
unpaid, runs do not publish artifacts.

## Start one paid run

You can start a run of a public repository already seeded by GhostRack's
CI node. Open the repository in **Radicle CI**, select **Run**, then choose
a branch or tag and a **Tier**.

You can also use your GhostRack account key with the CLI. It runs the
current default branch, or a delegate's branch or tag with `--branch` or
`--tag`. Use `rad .` in the repository checkout to get its ID.

```sh
ghost radicle-ci run "$(rad .)"
ghost radicle-ci run "$(rad .)" --tag v1.0.0
```

The branch or tag does not need to be listed in `on.branches` or `on.tags`.

Your account pays for builder time and metered network traffic for this
run. You can choose a builder tier with `--tier`. The default is `4k`.
`--max-time` sets the run's time limit, such as `30m` or `2h`, up to 12 hours,
in place of the CI file's timeout. `--provider` and `--location` choose where
this run's builder is. `--provider` takes a provider's alias, such as
`gh-abcdefgh`, or its ID. An alias is found while the provider has something
on sale, so use the ID otherwise. `--location` takes a location code such as
`eu-fra`, a country code such as `DE`, or a continent: `africa`, `antarctica`,
`asia`, `europe` (or `EU`), `north-america`, `oceania` or `south-america`.
`NA`, `SA`, `AF` and `AS` are countries. Repeat a flag or separate values with
commas. When no builder matches at the moment, the run is refused at once.

```sh
ghost radicle-ci run "$(rad .)" --location europe --max-time 30m
```

The command returns a run ID and a results link that opens once the CI
node verifies the repository and workflow.

If the response is lost, repeat the exact command with the same
`--idempotency-key` within seven days. The CLI generates a key if you do
not supply one and shows it in the retry hint. When your run queue is full,
no run starts and the key is not used up, so you can repeat the command once
a run finishes. Use the signed status command to read a run's outcome and
any reason it could not start.

```sh
ghost app radicle_ci GET /runs/RUN_ID
```

## Enable paid CI

1. In the repository checkout, run `rad .` to find the repository ID
2. Sign in to GhostRack and open **Radicle CI** from **Apps**.
   Paste the ID into **Repository ID** and select **Enable**
3. Choose a **Tier**, then select **Enable paid CI**

Each GhostRack account can sponsor the same repository with its own plan.
GhostRack selects one funded, eligible plan at the highest available tier.
If several qualify at that tier, it chooses among them at random. Trial
credit pays when no eligible sponsor's balance covers a run with a timeout
of up to 1 hour. The run then uses a shared 4k builder. Up to 2 trial builds
and paid CI runs combined run at a time per account, and the rest wait.
Trial credit can also pay for artifact storage. When no paid plan qualifies,
an eligible public run can use the free pool.

The [builder tiers](/using/builders/#build-and-fetch-an-artifact) list each
tier's CPU score, RAM, disk and highest hourly price.

**Trusted providers** limits which providers can run your account's paid CI
jobs, in all your repositories and in one-off runs. Open **Radicle CI** and
select **Change providers**, or use `ghost radicle-ci providers --set
gh-abcdefgh`. Leave the list empty to use any eligible provider. Changes apply
to newly queued runs. A one-off run with `--provider` uses that list instead.

Use **Patch public keys** to allow your plan to fund patches. Enter one
Radicle node ID, `did:key` identifier or OpenSSH Ed25519 public key per line.
The original patch author and the author of the current revision must both
be on your plan's list. An empty list limits your plan to default-branch
pushes and tags. In **Settings**, you can edit the tier, keys, and
which branches run. Select **Update** to save. Only a sponsor who runs every
branch pays for other branches. Use **Disable paid CI** to turn off your plan.

### Private repositories after the Radicle fix

Once your Radicle network and the GhostRack CI node are running a fixed
version, request paid CI as above. Open **Private repository access** on
the repository page and give the account ID and allow command to a repository
maintainer.

The maintainer runs the `rad id update --allow …` command from the repository
checkout and gets any delegate approvals required for the identity update.
They add the sponsor's GhostRack account ID to `.radicle/ghostrack-sponsors`,
one account ID per line, and push the file to the canonical default branch.
Keep a Radicle node with the updated repository available so the CI node can
fetch it. Reload the GhostRack repository page to check when **Pending**
changes to **Enabled**.

## Triggers, runs and charges

GhostRack checks a delegate's push to the default branch and new or updated
patches. With paid CI it also checks a delegate's tags and, when a sponsor
runs every branch, a delegate's pushes to other branches. For the free pool and older paid plans that have yet to save patch
keys, a patch can run without approval when both its author and its current
revision's author are delegates. Otherwise a current delegate can start it with
a `/ci` comment on that exact revision:

```sh
rad patch comment REVISION_ID --message "/ci"
```

The comment does not accept the patch. Accepting the revision with
`rad patch review PATCH_ID --revision REVISION_ID --accept` starts it too.
A subsequent outside revision needs its own comment or approval. After a
skipped run, such as at the weekly free-run limit, a new `/ci` comment starts
CI again. A patch waiting for approval incurs no charge.

When GhostRack's CI node first fetches a repository, what it already has does
not run. A new commit or tag runs, and a patch that was open then runs when it
gets a new revision; `ghost radicle-ci run` starts a run of a branch or tag.

Open the repository in **Radicle CI** and find **Recent runs**. Select
a run's **Received** time, then select a step under **Step logs**.
The run page shows the result and the reason when available. It also
shows builder time and the paying account's charge when those are
available. Paid runs can incur a charge for builder time even if they
fail or time out. There is no charge when a run never gets a builder
lease or its builder is lost.

When the free pool is available, a public repository with an eligible CI
file on its default branch can run without paid enablement, subject to
capacity. By default, each repository can start up to 50 free runs in a
rolling week.

When the public results site is available, open **Repositories** to search
by the start of a repository's name or ID and browse its run history. Open
**All runs** and search the same way to see the newest runs of the first
100 repositories that match. Paid and free public runs and their retained logs are
available without signing in while a repository has a current public
confirmation and the run was triggered publicly. [Radicle CI results](https://ci.radicle.ghostrack.io/)

### Read public results from tools

Add `format=json` to the repository index, all runs, a repository's history
or a run's details. The HTML response advertises the JSON URL in its
`Link` header and an alternate link in the document head.

- [Repository index](https://ci.radicle.ghostrack.io/?format=json)
- [Search repositories for `radicle`](https://ci.radicle.ghostrack.io/?format=json&q=radicle)
- [Search the runs of repositories named `radicle`](https://ci.radicle.ghostrack.io/runs?format=json&q=radicle)

Use `q` for search and URL-encode it when constructing a request. Follow
`links.next` to continue a list, `history` to open a repository, and `run`
to open a run. Each run lists its steps with an exit code and timeout flag
so you can find failed steps. A run waiting for approval has no step output.

The step's `output` link returns its retained output as plain UTF-8 text.
GhostRack keeps the newest output, up to 64 KiB per step across both views,
for 30 days. Longer runs can retain a smaller tail for each step.
Use `stderr` when that step has a separately retained error stream. If the
link is absent, use `output` for the combined log. On the run page, the
**Plain text** link opens the currently selected step and output filter.
For example, `/runs/<run-id>/log?step=2` reads step 2, and
`/runs/<run-id>/log?step=2&log=stderr` reads only its retained stderr.

The paying account can read its own runs and logs, including private runs,
and view its charges in GhostRack. A repository with a paid enablement
publishes a job on each commit it runs for Radicle followers, with a link
to the run page. Other repositories publish none for their automatic runs.
The job carries no build logs. In any public repository, a run started by hand
also shows on Radicle once its steps pass or fail, whoever paid for it. A patch
that waits for a delegate's approval shows no result there.

## Source and builder access

GhostRack sends the source and its history to a builder VM on a
provider's host. The operator of that host can access the VM and its
data. Radicle's allow list is intended to restrict which peers may fetch
a private repository. On affected versions, the allow list cannot prevent
exposure through the network protocol. See [Radicle's security advisory](https://radicle.dev/2026/09/23/disclosure-of-vulnerability-in-network-protocol).

GhostRack supplies no workflow secrets. The builder pool isolates paid
jobs by paying account and free jobs by repository.
Steps run in containers, and GhostRack cleans up the job's checkout
and containers after the run. A builder can be reused within the same
isolation scope and is reset before reuse in a different scope.

## Adapter source

GhostRack runs the broker and adapter for hosted CI. The adapter source
is available under Apache 2.0.
[GhostRack CI adapter on GitHub](https://github.com/GhostRack-io/radicle-ci/tree/main/adapter).
