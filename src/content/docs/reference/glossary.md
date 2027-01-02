---
title: Glossary
description: The terms the GhostRack documentation uses, each with a link to the page that explains it.
---

## Accounts and money

### Account key

The random 256-bit secret that controls a GhostRack account; there is no email
address or chosen password. `ghost` stores it in a seed file. See
[Accounts and security](/accounts/).

### Seed file

The file that keeps the account key, `account.seed`: `ghost` keeps it by
default at `~/.config/ghost/account.seed`, and the website's **Create an
account** page downloads it. See
[Where the seed file is kept](/accounts/#where-the-seed-file-is-kept).

### Account alias

The short, stable name of an account, such as `gh-k3m7p2qa`, shown in the
website and support workflows. It grants no authority. See
[The three account identifiers](/accounts/#the-three-account-identifiers).

### Memo

The deposit memo: a 16-character value derived from the account's current
owner public key, which an MMX payment needs to carry to be credited to the
account. See [Funding your account](/start/funding/).

### MMX

The native coin of the [MMX blockchain](https://mmx.network), in which GhostRack accounts are funded.
See [What MMX is](/start/funding/#what-mmx-is).

### Deposit

MMX sent in to the platform's deposit address with an account's memo. One
no account can take is sent back less 0.1 MMX, or kept below 1 MMX. See
[Funding your account](/start/funding/).

### Balance hold

Cash or eligible trial credit that an instance locks for its lifetime,
shown as **Reserved** on the website. Deletion releases cash and any
still-live trial credit. See
[The balance hold](/start/pricing/#the-balance-hold).

### Protected balance

The part of your balance and trial credit that new rentals, upgrades,
backups and restores normally leave for current rentals and backups: $5
unless you choose another amount, at least $1. You can create an instance
directly without leaving this amount if you have no current rentals or
backups. See
[The protected balance](/start/pricing/#the-protected-balance).

### SLA tier

The level of service an instance was rented with, which sets the multiplier of
its SLA credits (1×, 5×, or 20×) and how long its provider's earnings are
held. See [SLA credits](/start/pricing/#sla-credits).

### SLA credit

What an instance earns while its provider's host is down, kept for you at that
provider. See [SLA credits](/start/pricing/#sla-credits).

## Renting

### Instance

A virtual machine (VM) you rent on GhostRack, or a
[container instance](#container-instance). Provider pages call an instance
on their host a **rental**, and the operating system inside it the **guest**.
See [Managing instances](/using/manage/).

### Container instance

An instance that boots a container image instead of an operating system: a
VM of its own with the same sizes, prices, disk, backups and addresses, which
can be smaller than a VM. It runs a [stock image](#stock-image) or an image
of your own. See
[Renting a container instance](/using/rent/#renting-a-container-instance).

### Stock image

One of the platform's container images of a Linux distribution, such as
Debian or Alpine, which runs the distribution's own init system and OpenSSH,
so a container instance of it is reached over SSH with your keys, like a
VM. See [Renting a container instance](/using/rent/#renting-a-container-instance).

### Restart policy

What happens when a container instance's process exits by itself: it is
started again always, only after a failure, or never, and the instance then
stays stopped. A crash counts as a failure. See [Logs](/using/manage/#logs).

### Offering

A configuration group and its exact terms (hardware, prices, and SLA) that
the catalog lists, with an ID that starts with `of2_`. It is not one physical
host. See [Offering IDs](/using/rent/#offering-ids).

### Size

An instance's vCPUs, RAM and disk. Every host offers one ladder of sizes. See
[Sizes](/using/rent/#sizes).

### Mid-step

A size on the same CPU cores as the one before it. It has either twice the
vCPUs for 1.25 times the base price, such as 4 vCPUs with the larger 2-vCPU
size's RAM and disk, or 1.5 times the RAM and disk for 1.5 times the base
price, such as 1 vCPU with 3 GiB after 1 vCPU with 2 GiB. See
[Sizes](/using/rent/#sizes).

### Home host

A provider's host behind a home or NAT connection (`mode = "home_gateway"`,
`home_gateway` in the catalog). Its instances reach the internet through a
hosted gateway. See [Home instances: gateway
tiers](/using/networking/#home-instances-gateway-tiers) and
[Home mode](/providers/home-mode/).

### Cloud host

A provider's server with a public IPv4 address, and optionally
additional ones for Dedicated IP
(`mode = "cloud_routed"`, `cloud_routed` in the catalog), which a router VM on the host routes to its
instances. See [Cloud mode](/providers/cloud-mode/).

### Router VM

The VM on a cloud host that routes its public addresses to the instances and
meters their traffic. See [Cloud mode](/providers/cloud-mode/).

### Gateway

The hosted machine through which a home host's instance reaches the internet:
shared by several instances, or one of the instance's own. See
[Connecting and networking](/using/networking/#home-instances-gateway-tiers).

### Gateway tier

How a home instance uses its gateway: Shared IPv4, Dedicated IPv4 or
Dedicated gateway. See
[Home instances: gateway tiers](/using/networking/#home-instances-gateway-tiers).

### Dedicated IP

A public IPv4 address of the instance's own: a cloud host's address, or an
address of its own on a home host's gateway (Dedicated IPv4 or Dedicated
gateway). See
[Kinds of public address](/using/networking/#kinds-of-public-address).

### Shared IP

A range of ports, TCP and UDP, of a public address that the instance shares
with others: a shared gateway's or a cloud host's own. See
[Shared IP and ports](/using/networking/#shared-ip-and-ports).

## Providers

### Host

A provider's physical Linux server that the hypervisor agent turns into a
provider host, a home host or a cloud host. See
[Becoming a provider](/providers/overview/).

### Enrollment token

The short-lived, single-use token from your account with which a host
enrolls. See [Enroll once](/providers/hypervisor/#enrolling-once).

### Capacity revision

A capacity GhostRack accepted for a host, recorded with its time and reason;
changing a host's capacity records the next one. See
[Change a host's capacity](/providers/operations/#change-a-hosts-capacity).

### Incident

An actionable warning GhostRack records for a provider's host, without
waiting for a renter to open a support request. See
[Review incidents](/providers/operations/#reviewing-incidents).

### Payout address

The one MMX address every payout of a provider goes to. Only a request
signed by `ghost` can set it. See
[The payout address](/providers/payouts/#the-payout-address).

### Payout hold

How long a provider's earnings are held before they convert to MMX and can
be paid out: 1, 5 or 20 days by the rental's SLA tier. See
[SLA tiers](/providers/overview/#sla-tiers).

### Earnings conversion

The daily move of a provider's released earnings from USD to MMX, at the
exchange rate current then. Payouts pay that MMX. See
[When earnings become MMX](/providers/payouts/#when-earnings-become-mmx).

## Backups and jobs

### Hosted backup

A backup kept off the host, in the platform's object storage, encrypted to
your account's recovery key. See [Backups and restore](/using/backups/).

### Local backup

A backup kept on a drive of the instance's host, restorable only there. See
[Backups and restore](/using/backups/).

### Final recovery backup

The backup the platform makes before it deletes an instance at a zero balance,
marked `final_recovery`. See
[If your balance runs low](/start/pricing/#if-your-balance-runs-low).

### Job

The asynchronous work a command that changes state starts, which `--wait` and
`ghost job watch` follow. See [Jobs](/reference/cli/#jobs).

### Idempotency key

The key that makes a retried request repeat exactly one change instead of
making a second one. See
[Retries and idempotency](/reference/cli/#retries-and-idempotency).
