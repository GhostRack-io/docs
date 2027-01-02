---
title: NixOS deploys
description: Deploy a NixOS instance from CI with an app key instead of your account key.
---

`ghost nixos deploy` builds a NixOS instance's configuration on a GhostRack
builder and deploys it. Your account key signs it by default. A CI job can
use an app key instead, so the job never holds a key that can move funds,
delete instances or change the account. Builds the key starts are charged to
the account.

When you build or deploy a local flake, Ghost uploads its source directly
to a Nix location. Use the current Ghost CLI for local flakes. Hosted
references such as `github:org/repo` are fetched by the builder.

## Rent a Radicle Node

A Radicle Node hosts public Radicle repositories on your server and syncs
them with other nodes. Your node starts empty. It only seeds the repositories
you choose. If a repository is already available on Radicle, you can seed
it from your rental without running a local node. GitHub mirroring requires
separate setup.

Radicle Node requires 350 MiB of RAM and 4 GiB of root disk for the guest.
Snapshot space comes out of the disk size you choose.

Open an offering, then select **Template** under **Instance type** and choose
**Radicle Node**. Add your SSH keys and choose the network as you would for any
rental. You can also rent from the CLI.

```sh
ghost catalog templates
ghost instance create --offering OFFERING --template radicle-node --wait
```

GhostRack installs NixOS and requests the first deployment from the
`radicle-node` configuration of [nixos-apps](https://github.com/GhostRack-io/nixos-apps#radicle-node).
Open your instance's **Settings → Automatic deployments** to check the
deployment and to edit or pause updates from the repository's main branch.
An account can have up to 100 automatic deployment and publication rules.
New targets start with a daily cap of 100 builds triggered by updates.

After the first deployment succeeds, use the **Radicle Node** section on
the instance Overview to connect over SSH and seed a public repository.
Copy its repository ID from the [Radicle explorer](https://radicle.ghostrack.io/)
and replace the example ID in the commands. Verify its refs after it syncs.
The section also shows the node's public endpoint. A shared IPv4 rental
forwards a slot in its public range to port 8776 when it is created. See
**Settings** for the current port mapping and to change it.

The Radicle template keeps both repository data and node identity in
`/var/lib/radicle` and `/var/lib/radicle-identity`. It sets these paths
when you rent or redeploy from the template.

To switch an existing compatible instance to the template, choose **Template**
under **Change image and settings**. Review the template's kept paths and
confirm the root replacement and any automatic deployment rule replacement.
The redeploy replaces the rest of the root disk apart from paths declared
as volumes by the current and new container images.

```sh
ghost instance redeploy INSTANCE --template radicle-node --yes --wait
```

## Rent a Radicle Seed

Radicle Seed follows announcements for all public repositories and relays
them to peers. Its default policy allows seeding with scope `all`, which
fetches every peer's namespace for a repository. The rental follows new
announcements. It has no scheduled backfill job, and what it can fetch
depends on the peers and repositories online. Use only public repositories.

Radicle Seed requires 3 GiB of RAM and 15 GiB of root disk for the guest.
Allow extra disk space for snapshots.

Open an offering, select **Template** under **Instance type** and choose
**Radicle Seed**. Add your SSH keys and choose the network. You can also rent
from the CLI.

```sh
ghost instance create --offering OFFERING --template radicle-seed --wait
```

GhostRack installs NixOS and requests the first deployment of
the [`radicle-seed` configuration](https://github.com/GhostRack-io/nixos-apps#radicle-seed).
Track the deployment and main-branch updates in **Settings → Automatic deployments**.

After the first deployment succeeds, use **Radicle Seed** on the instance
Overview to connect over SSH and check the node.

```sh
rad-system node status
```

The Overview shows the public endpoint. Connect to TCP port 8776 with
dedicated IPv4, or use the mapped public port with shared IPv4. A mapping
makes the node reachable. To announce that address for peer discovery, set
`services.radicle.settings.node.externalAddresses` in your fork to a list
containing the public `host:port` and redeploy.

Monitor disk use, CPU and network traffic as your seed grows. The
installation minimums cover the initial system. In December 2026 our
public seed held 188 GiB of repository data.

If your instance meets the new template’s minimums, you can switch by
choosing the template under **Change image and settings** and confirming the root and
automatic deployment rule replacement.

```sh
ghost instance redeploy INSTANCE --template radicle-seed --yes --wait
```

Both templates keep `/var/lib/radicle` and `/var/lib/radicle-identity`.
Repositories, explicit seeding policies and node identity carry over in
both directions. Review explicit policies after a switch. Use the
instance's **Backups** tab to [back up or restore the instance](/using/backups/),
which includes those directories.

## Deploy from CI

Create a key under [Account → Keys](https://ghostrack.io/account#app-keys-title)
with **Nix** chosen and the instances the job deploys, and save its secret in
the job's secret store as `GHOST_DEPLOY_KEY`. The job then runs
`ghost nixos deploy`:

```sh
ghost nixos deploy "$INSTANCE" --flake-ref "github:org/repo/$COMMIT#app"
```

With `GHOST_DEPLOY_KEY` set, `ghost nixos deploy`, `build`, `status`,
`rollback` and `cancel` use the key and need no account key file.
A key for Nix alone begins with `ghd_`. To use one key for
[builders](/using/builders/) too, choose both apps: it begins with `gha_` and
needs ghost 1.39 or newer. The key works only for the instances it names. `--local` and `--snapshot`
need the account key.

The account page shows when each key was last used and what the builds it
started cost. Revoke a key there when the job no longer needs it; it stops
at once.

## Choose where builds run

Remote builds with `ghost nixos deploy` and `ghost nixos build` take
`--provider`, `--location` and `--max-time` for that one build:

```sh
ghost nixos deploy "$INSTANCE" --location europe --max-time 1h
```

`--provider` takes a provider's alias, such as `gh-abcdefgh`, or its ID. An
alias is found while the provider has something on sale, so use the ID
otherwise. `--location` takes a location code such as `eu-fra`, a country code
such as `DE`, or a continent: `africa`, `antarctica`, `asia`, `europe` (or
`EU`), `north-america`, `oceania` or `south-america`. `NA`, `SA`, `AF` and
`AS` are countries. Repeat a flag or separate values with commas. When no
builder matches at the moment, the build is refused at once. `--max-time` is 2
hours unless you set it, up to 12 hours.

Trial credit pays when your balance doesn't cover a private build. The
build then runs on a shared 4k builder for up to 1 hour. Up to 2 trial builds
and paid CI runs combined run at a time per account, and the rest wait.

To keep all your builds on providers you trust, open **Nix**, then **Change
providers** under **Trusted providers**, or use the CLI. Automatic builds use
this list too.

```sh
ghost nixos providers --set gh-abcdefgh
ghost nixos providers
ghost nixos providers --clear
```

`--provider` replaces the list for one build. When you have a list, a Deploy
key can only choose providers on it.

## Public cache

`ghost nixos build --public` builds one output of your flake at a commit on
a clean builder and releases it to `https://nix.ghostrack.io`, a cache
anyone can read without an account. Your users then download your binaries
instead of building them:

```sh
ghost nixos build --public "github:org/repo/$COMMIT#packages.x86_64-linux.app"
```

To read it, add these two lines to `nix.conf` (or `nix.settings` on NixOS):

```text
extra-substituters = https://nix.ghostrack.io
extra-trusted-public-keys = nix.ghostrack.io-1:qCD2z1KtkfDfgWo3OmDg+htoTFcmrXoW7B21Jj0Rc7A=
```

The Nix app's **Public cache** panel lists your projects with their
releases, storage, downloads and this month's cost. A project's page lists
its releases: **Pin** keeps one however old it gets, and **Delete**
withdraws it now. From the command line, `ghost nixos public list
[REPOSITORY]` shows the same, and `ghost nixos public pin`, `unpin` and
`delete` take a release's ID.

Releases nobody downloads are withdrawn after a while, unless pinned.
Storage is billed at the cache storage price and downloads at $3 per TB,
daily. Trial accounts cannot publish.

## Automatic builds and deployments

Follow an exact branch or tag of a public repository. Each run uses the
commit GhostRack observed and the complete `flake.lock` committed with it.
Choose scheduled checks, verified source events, or both.

- Scheduled checks accept `github:`, `gitlab:`, `sourcehut:` and `git+https:`
  repositories. Choose an anchor time in UTC and an interval from 1 to 168
  hours. Checks are spread over the following ten minutes. For `git+https:`,
  use the final public Git URL that serves the repository directly.
  The scheduled resolver does not follow HTTP redirects
- For GitHub events, install [GhostRack's GitHub App](https://github.com/apps/ghostrack-events)
  on the public repository only (**Only select repositories**), then push to the branch or tag named in the rule. The first verified push
  binds the repository to the rule
- A push from another repository under the same name pauses the rule as
  **Source changed**. Resuming it accepts that repository
- For Radicle events, name the public `rad:z…` repository. A canonical
  branch follows the repository's default branch. Name its delegate's
  `did:key:…` to follow a delegate branch or tag

For rules that follow events, choose a daily cap from 1 to 100 builds per
instance or public project. Rules that run only on a schedule have no daily
cap and do not count towards it. Each output build counts separately. Builds use the normal remote-build
rates, including failed builds that spent chargeable time on a builder.
Unchanged revisions and checks without a build do not count. A new
commit during a run replaces any older pending commit for that rule.

### Deploy an instance

In the instance's **Settings**, open **Automatic deployments** and choose
**Set up**. Enter the public source and its exact branch or tag and the name
from `nixosConfigurations`. Choose a **Trigger** and save. **Edit**, **Pause**,
and **Resume** are in the same section. Saving from Settings authorizes
deployments directly for that instance.

From the CLI, create a key for Nix that covers the instance and pass its ID.

```sh
ghost nixos automation set INSTANCE --deploy-key KEY_ID \
  --source github:owner/config --kind branch --reference main \
  --output server --time 02:00 --repeat-hours 24 \
  --daily-limit 3 --max-seconds 3600
ghost nixos automation status INSTANCE
ghost nixos automation pause INSTANCE --version VERSION
ghost nixos automation resume INSTANCE --version VERSION
```

Use the version shown by status for an edit, pause or resume. If the new
generation fails its deployment health checks, the guest rolls back to
the prior generation. A manual deploy or rollback accepted while the
automatic build is running takes priority. Revoking a CLI rule's key
prevents new deployments through that key. Editing and saving the rule from
Settings authorizes future deployments directly.

### Publish to the public cache

Open **Nix → Public cache → Auto-publish to public cache**, or open the project's
**Auto-publish to public cache** section to edit, pause or resume a rule. Enter the
public source, then choose **Branch**, **Tag** or **Tag prefix**. **Flake output** starts at
`packages.x86_64-linux.default`. Change it if your flake publishes a
different output. GitHub and hosted Radicle rules default to **On branch or tag updates**.
Choose **On a schedule** or **Updates and schedule** to set **Time** and **Repeat**. Set the **Time limit** in minutes. The initial
**Daily limit** is 100 builds per project. It applies to rules that follow updates. To publish two outputs, add a
rule for each output. They share the project's daily build cap.

```sh
ghost nixos public automation set --source github:owner/project \
  --kind tag --reference stable --output packages.x86_64-linux.default \
  --events --daily-limit 8 --max-seconds 3600
ghost nixos public automation list
ghost nixos public automation pause RULE --version VERSION
ghost nixos public automation resume RULE --version VERSION
```

Use **Tag prefix** with a literal name such as `v` or `release/` to build
each new matching tag. The rule starts in **Waiting for source** while
GhostRack records the existing tags. Once enabled, the rule builds new
matches on its configured triggers. If several tags arrive together,
they are queued in discovery order. With events, they share the project's
daily limit. On a schedule alone, every new tag is built.
A matching exact tag rule takes priority for the same output. Otherwise
the longest matching prefix wins. A paused rule keeps its priority.

If the worker loses its saved tag inventory, GhostRack takes a fresh
baseline and builds tags discovered after it. Tags added during the gap
are skipped.

A tag name of 246 to 255 bytes on a `git+https://` source needs an
updated builder. GhostRack retries it without charging for an
incompatible builder.

For GitHub or hosted Radicle, you can use events. For other public Git
hosts, set a UTC time and repeat interval. Hosted Radicle tag rules
need a delegate. With the CLI, use `--kind tag --reference 'v*'` for a
prefix of `v`. For a single tag named `v`, use `--reference v`.

Use the rule's latest build link to view the result in Nix. Prior
releases retain their usual retention and pin settings. A failed build
leaves the rule enabled for the next commit. If the ref is deleted or the
repository stops being public, GhostRack keeps the current deployment and
prior public releases.
