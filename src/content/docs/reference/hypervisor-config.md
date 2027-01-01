---
title: Hypervisor configuration
description: Every hypervisor.toml setting the docs describe, the host conditions, metrics, the image cache, and how the agent works.
---

The agent reads `/etc/ghostrack/hypervisor.toml`. For a first setup, see
[Creating the configuration](/providers/hypervisor/#creating-the-configuration).

## Settings

Where no default is given, you set the value as
[the setup page](/providers/hypervisor/#creating-the-configuration) shows.

| Setting | Default | Meaning | More |
| --- | --- | --- | --- |
| `backend_url` | `https://api.ghostrack.io` | The API the agent talks to | [The backend URL](#the-backend-url) |
| `host_label` | | The host's label | [Enrolling once](/providers/hypervisor/#enrolling-once) |
| `location` | Required | A location slug from `ghost catalog locations` | [Location](/providers/hypervisor/#location) |
| `mode` | | `home_gateway` or `cloud_routed` | [Home mode](/providers/home-mode/), [cloud mode](/providers/cloud-mode/) |
| `cpu_core_limit_per_numa_node` | | The vCPUs sold on each allowed NUMA node; `0` takes them all | [Capacity](#capacity) |
| `memory_bytes_per_cpu_core` | | Saleable RAM per hardware thread; every size is derived from it and the disk | [CPUs, RAM and disk](/providers/hypervisor/#cpus-ram-and-disk) |
| `root_storage_bytes_per_cpu_core` | | Saleable root storage per hardware thread | [CPUs, RAM and disk](/providers/hypervisor/#cpus-ram-and-disk) |
| `[[capacity_profiles]]` | | A root pool's profile: `root_pool`, `root_storage_bytes_per_cpu_core` and `cpu_thread_limit` when the host has more than one root pool | [Add a capacity profile](/providers/operations/#add-a-capacity-profile) |
| `allowed_numa_nodes` | | The NUMA nodes the host sells | [Change a host's capacity](/providers/operations/#change-a-hosts-capacity) |
| `libvirt_uri` | | Only `qemu:///system` is accepted | [What enrollment checks](/providers/hypervisor/#what-enrollment-checks) |
| `cloud_uplink` | `"auto"`: the interface of the default IPv4 route | A cloud host's uplink | [Configuring cloud mode](/providers/cloud-mode/#configuring-cloud-mode) |
| `dns_servers` | | The IPv4 resolvers of a cloud host's router VM and guests | [Configuring cloud mode](/providers/cloud-mode/#configuring-cloud-mode) |
| `cache_directory` | `/var/cache/ghostrack` | Where the image and container caches are | [Paths](#paths) |
| `image_cache_max_bytes` | `"32G"`, at least `"4G"` | The image cache's limit | [The image cache](#the-image-cache) |
| `container_cache_max_bytes` | `"32G"`, at least `"8G"` | The container cache's limit | [The image cache](#the-image-cache) |
| `image_predownload` | `true` | Download the catalog's images and the stock container images ahead of demand | [Downloads ahead of demand](#downloads-ahead-of-demand) |
| `image_predownload_rate_bps` | 10 Mbit/s | Their pace while the host has no network test | [Downloads ahead of demand](#downloads-ahead-of-demand) |
| `security_updates` | `true` | Apply security updates automatically, the kernel and virtualization packages held | [Security updates](#security-updates) |
| `backup_upload_rate_bps` | 500 Mbit/s on a cloud host, 50 Mbit/s on a home host | The aggregate hosted-backup upload limit, in bit/s | [Backup transfers](#backup-transfers) |
| `[[file_storage_pools]]` | | A file-backed pool: `external_id`, `kind` (`root` or `backup`), `directory`, optional `storage_class` (root), optional `size_limit` (root), optional `hardware_raid_level` | [Preparing storage](/providers/hypervisor/#preparing-storage) |
| `[[lvm_storage_pools]]` | | A thin-LVM pool: `external_id` (`volume_group/thin_pool`), `kind`, optional `storage_class` (root), optional `size_limit` (root), optional `hardware_raid_level` | [Preparing storage](/providers/hypervisor/#preparing-storage) |

A host with one capacity profile has exactly one pool with `kind = "root"`.
A host with several has one per profile, each on drives of its own. The
primary is the pool the state's `pool.json` names, kept as the first
`[[capacity_profiles]]` table; before enrollment, the first table's pool. The
agent keeps the host's state on the primary's drive ([Paths](#paths)), and
[`move-primary`](/providers/operations/#move-the-primary-pool) moves it. Older configurations' path settings
(`state_directory`, `state_file` and the like) are ignored, with a warning.
One that names the host's state somewhere other than on the root pool's
drive stops the agent and enrollment, and the message names both places.

A root pool's `storage_class` may be `"ssd"` or `"hdd"`. It sets the media
used for guest disk I/O limits when a hardware RAID controller hides its
drives. It can also lower a detected class. A directly attached or verified
hard disk keeps the pool at HDD limits. NVMe is detected from the hardware.

A root pool's `size_limit`, such as `"1000G"`, caps how much of the pool
the guests' disks take. What the host keeps for itself and the files already
on its filesystem come beside it. When the limit is below what
rentals hold, they keep their disks and nothing new is sold on the pool until
it is back under the limit. The agent reads it when it starts. Older agents
do not start with this setting.

A root or backup pool's `hardware_raid_level` describes a controller volume
whose RAID level the agent cannot identify. Accepted values are `"jbod"`,
`"raid0"`, `"raid1"`, `"raid5"`, `"raid6"`, `"raid10"`, `"raid50"` and
`"raid60"`. A detected volume level takes precedence. Known member counts
set the combined IOPS multiplier for supported layouts. With unknown width, a single
hardware virtual volume has a 1× multiplier by default. An explicit,
compatible `"raid0"` or `"raid10"` fallback gives 2×. Restart the agent after
changing these settings.

```toml
[[lvm_storage_pools]]
external_id = "vg0/guest-root"
kind = "root"
storage_class = "ssd"
hardware_raid_level = "raid10"
```

## Guest root-disk I/O limits

An offering and an instance's **I/O limits** show its peak combined read
and write IOPS, peak write rate and sustained write allowance in GiB per day.
Each guest gets a share of its root
pool's limits based on its vCPU count, CPU tier and the pool's CPU thread
limit. A pool with no cap, or an older agent, uses the host's sellable
threads.

| Root pool | Sustained / peak pool write | Guest sustained write ceiling | Base combined IOPS |
| --- | ---: | ---: | ---: |
| NVMe | 64 / 1,024 MiB/s | 16 MiB/s | 128,000 |
| SSD | 64 / 512 MiB/s | 16 MiB/s | 32,000 |
| HDD | 64 / 128 MiB/s | 16 MiB/s | 128 |

These are the platform defaults. RAID width scales the IOPS budget.
The guest's share is its vCPUs divided by the product of its CPU tier's
share ratio and the smaller of its profile cap and the host's sellable
threads, up to a whole pool share.
Each rate rounds up to a whole byte per second or IOPS. Sustained writes
take that share of the sustained pool rate, raised to at least 64 KiB/s
and capped at the guest ceiling. Peak writes take the share of the peak
pool rate, with a separate minimum of 4 MiB/s.

Sustained IOPS use the rounded-up share with a minimum of 4. Peak IOPS
use four times the rounded-up share on HDD pools and eight times on
SSD and NVMe pools by default. The multiplier applies before the sustained
minimum, with a separate peak minimum of 20 and a configured burst length of
60 seconds. Older agents use the SSD/NVMe multiplier on every pool.
There is a burst when its peak exceeds its sustained rate. With full
credit the write burst targets about 10 minutes at peak. Credit
replenishes while writes stay below the sustained rate.

The platform can change the pool budgets, ceilings, floors and burst
settings. A capable host keeps its last accepted settings through a restart
or a backend outage. Hosts that have yet to receive a policy, including
earlier agents, use sustained pool budgets of 8, 8 and 16 MiB/s. Current
agents apply changed settings to running guests after checking in. If a
guest is busy or a tune fails, the host retries after at least 30 seconds.

A new QEMU process starts with full credit, including with GhostRack's
**Reboot** and **Reset** actions. An in-guest reboot keeps its credit if the
same QEMU process continues running. A change to live I/O limits resets
credit. A refresh that leaves the tunables equal preserves credit.

## Writing it with setup

`sudo ghostrack-hypervisor setup` asks each setting in this order, with the
default in brackets; each flag answers its question.

| Flag | Setting | Default |
| --- | --- | --- |
| `--config PATH` | The file written | `/etc/ghostrack/hypervisor.toml` |
| `--backend-url URL` | `backend_url` (a flag only) | `https://api.ghostrack.io` |
| `--mode cloud_routed\|home_gateway` | `mode` | `cloud_routed` for a public address of the default route, else `home_gateway` |
| `--numa-nodes 0,1` | `allowed_numa_nodes` | Every node with CPUs and memory |
| `--cpu-limit N` | `cpu_core_limit_per_numa_node` | `0` |
| `--memory-per-cpu SIZE` | `memory_bytes_per_cpu_core` | Worked out, see below |
| `--uplink auto\|IFACE` | `cloud_uplink` | `auto` |
| `--root-pool VG/POOL\|/DIR` | A root pool; repeated, each is a capacity profile and the first is the primary | The largest thin pool, else the filesystem with the most room, else `/srv/ghostrack-root` |
| `--backup-pool VG/POOL\|/DIR` | A backup pool | None |
| `--root-storage-per-cpu SIZE` | `root_storage_bytes_per_cpu_core`; repeated, one per `--root-pool` in order | Worked out, see below |
| `--root-cpu-thread-limit N` | `cpu_thread_limit`; repeated in `--root-pool` order and required for every root pool with multiple pools in noninteractive setup | Asked for with multiple root pools, omitted for a single pool |
| `--root-storage-class auto\|ssd\|hdd` | Root pool `storage_class`; repeated, one per `--root-pool` in order | `auto` (detected, SSD fallback) |
| `--cache-size SIZE` | The caches' size where a root pool is on their filesystem, written as `image_cache_max_bytes` and `container_cache_max_bytes` | Worked out, see below |
| `--label TEXT` | `host_label` | The host name |
| `--location SLUG` | `location` | The nearest location |
| `--cache-directory PATH` | `cache_directory` (a flag only) | `/var/cache/ghostrack`, not written |
| `--disable-unattended-upgrades` | `security_updates = false`, and unattended upgrades off | On |
| `--security-updates` | `security_updates`, back on after an opt-out | On |
| `--non-interactive` | Asks nothing; `--mode` and `--location` are then needed | |
| `--force` | Replaces an existing file, kept as `.bak`; never an enrolled host's | |

- RAM per hardware thread: the most enrollment accepts, rounded down to a
  round size.
- Root disk per hardware thread: the most the root pool's room allows,
  rounded down to a round size above 95 % of it. A root pool on the
  filesystem of the caches' directory leaves the caches the size asked, and
  8 GiB for a container's unpack, beside the system's larger of 16 GiB and
  5 %. Setup asks the caches' size there: by default a tenth of the
  filesystem in a round step, at most 64 GiB, never below 12 GiB, the
  floors of the image cache (4 GiB) and the container cache (8 GiB). The
  size is split between the two caches, written as `image_cache_max_bytes`
  and `container_cache_max_bytes` unless it is 64 GiB, their defaults.
  Before each disk question, setup shows the pool's room and what is kept
  of it.
- A root pool elsewhere, a thin pool or another filesystem, needs the
  caches' filesystem to have 20 GiB free, the caches' floors of 4 GiB and
  8 GiB and the unpack's 8 GiB, beside the system's share; setup stops
  before it changes anything when it has less.
- After the questions, setup shows each root pool's sizes and asks before
  it writes. Answering No asks the CPUs, RAM and disk again, with your
  answers as the defaults.
- A further root pool, another capacity profile, needs drives of its own: a
  thin pool in a volume group of its own, or a filesystem of its own.
  Without `--root-pool` flags, setup asks "Another root pool for a capacity
  profile?" after the first pool's disk and offers the pools that remain; with
  one or more, the flags alone name the pools.
- A further pool's disk per hardware thread is worked out as the first's, from the
  pool's own room less what the agent keeps in that pool: the router's and the
  address check's room, the state's room and the backup scratch, as in the
  first pool.
- A single uncapped root pool uses the flat
  `root_storage_bytes_per_cpu_core`. A capped single pool or several root
  pools use a `[[capacity_profiles]]` table for each pool, the primary's first.
  File pools are `root-images`, `root-images-2`, `root-images-3`, and so on
  in order. A thin pool keeps its `VG/POOL`.
- A chosen thin pool gets LVM zeroing turned on, which enrollment requires.
- Locations are listed nearest first:
  [IP Geolocation by DB-IP](https://db-ip.com).

It exits with 0 when the file is written and passes `check`, with 1 when
the file was not written, and with 3 when the file is written but `check`
failed.

## Capacity

The automatic value of a CPU limit of `0` is worked out at enrollment. Once
the host is enrolled, a `0` stands for the limit GhostRack accepted, and the
agent never lowers or raises the limit by itself, except in
`update-capacity`, where a CPU limit of `0` takes every CPU of the smallest
allowed node (see
[Change a host's capacity](/providers/operations/#change-a-hosts-capacity)).

A host with several capacity profiles has a `[[capacity_profiles]]` table for
each root pool, and no flat `root_storage_bytes_per_cpu_core`. A profile's disk
per hardware thread can increase on an empty pool. A decrease can keep
existing disks up to four times their new standard, with disk price
adjustments subject to the 12-hour compute publication interval and 90 days'
notice. See [the capacity change conditions](/providers/operations/#change-a-hosts-capacity).
Adding or removing a profile uses `update-capacity` too (see
[Add a capacity profile](/providers/operations/#add-a-capacity-profile)).

`cpu_thread_limit` is an integer from 1 to 67,108,864 in a
`[[capacity_profiles]]` table. It limits reserved hardware threads across all
NUMA nodes for that profile and determines each guest's disk I/O share.
When enrolling or changing a host with several root pools, set a limit in
every profile. Setup asks for those limits. With `--non-interactive`,
repeat `--root-cpu-thread-limit` in the same order as `--root-pool`.
A single root pool can use a table to set the limit or omit it to use the
host's sellable threads. Existing configurations can use the earlier spelling
`logical_cpu_limit`.
[Set or clear a CPU limit](/providers/operations/#set-a-cpu-limit-for-a-capacity-profile).

## Paths

The agent keeps the host's state on the root pool's drive, in a directory it
finds from the root pool, which
[enrollment makes](/providers/hypervisor/#the-hosts-state-on-the-root-pools-drive):
`.ghostrack` in a file-backed root pool's directory, or the
`ghostrack-state` volume of a thin-LVM root pool, mounted at
`/var/lib/ghostrack`. `/var/lib/ghostrack` is that directory, or a link to
it. It holds the state, journal, telemetry spool, VM state and container
kernels (`state.json`, `journal.sqlite3`, `telemetry.sqlite3`, `instances/`,
`kernels/`), `pool.json`, which names its root pool, and a copy of the
configuration the agent last started with. The image and container caches
are in `cache_directory` (`images/`, `containers/`), `/var/cache/ghostrack`
on the system drive by default. One you set is an absolute path outside the
state directory, without a symbolic link on the way. A changed `cache_directory`
takes effect at the agent's next start; the old directory stays as it was,
its reserve files included, and may be removed.

The agent does not start when the directory is not on the root pool's
filesystem, or, for a thin-LVM root pool, when what is mounted there is not
that pool's `ghostrack-state` volume. `sudo ghostrack-hypervisor paths`
prints where the state is. A relative path in the configuration, such as a
pool's `directory`, is resolved against the configuration file's directory.

### The agent's filesystem

The agent also watches the filesystem of its state. With less than 10% of it
free you get an incident, and with less than 5% the host is degraded and
takes no new rentals until more is free. The host's Overview and
`ghost provider host metrics` show its size and free space.

## The backend URL

`backend_url` defaults to `https://api.ghostrack.io` when omitted.

- A plain HTTP URL is accepted only when its host is a literal IPv4 or IPv6
  address for testing. `http://localhost` and every other hostname are not
  accepted.
- Enrollment and control requests never follow redirects.
- The agent does not resolve the telemetry hostname. GhostRack alone resolves
  `telemetry.ghostrack.io` and publishes its current IPs in the signed
  discovery manifest used for HTTP bulk traffic.

## The image cache

The agent caches the operating-system images it downloads in `images/` of
`cache_directory`, and container images' layers in `containers/`.
`image_cache_max_bytes` and `container_cache_max_bytes` bound the two
caches.

- Before a download and once an hour the agent evicts the images used the
  longest ago until the cache fits.
- An image unused for 30 days goes in any case, except on a host that
  downloads the catalog ahead of demand (below).
- An image that a job is using is never evicted, and a VM's disk is a copy,
  so an evicted image only costs a download when it is next used.
- A download needs the image and 5 GiB beside it free on the cache's
  filesystem. Cached images that no job uses make that room too, the least
  recently used first. Only when even they would not do does the creation
  fail, with a message that says so, before anything is written.
- When the caches' filesystem has less than the larger of 2 GiB and 5 % free
  before or during a download, the least recently used entries of both
  caches go until it has.
- Each cache keeps its floor, 4 GiB for images and 8 GiB for containers (the
  largest image a pull accepts), in a file, `.floor-reserve`, which only
  its own downloads use, so other programs cannot take that room. A
  container's unpack keeps its 8 GiB the same way, in
  `containers/layers/.unpack-reserve`. The files grow only while 12 % of
  the filesystem stays free.

### Downloads ahead of demand

```toml
image_predownload = true
image_predownload_rate_bps = 10000000
```

Every host downloads the catalog's images and the stock container images
ahead of demand, so that a new or reinstalled instance does not wait for its
image. `image_predownload = false` turns this off.

- The agent asks GhostRack every 15 minutes which images to keep: the enabled
  catalog images your largest VM size can take and the stock container
  images your largest container size can take, the most used distributions
  first.
- It downloads them one at a time, each only while it fits within its
  cache's limit beside what is already cached and leaves a fifth of the
  filesystem free, at least 5 GiB. An image that does not fit is left out,
  and a smaller one may still fit. The whole catalog takes about 10.4 GB,
  so the default limit holds it.
- The downloads take at most half the download bandwidth your host's network
  tests measured, or `image_predownload_rate_bps` while there is no
  measurement. They pause while a VM's or a container's own image, or a
  restore's backup, downloads, or a network test runs, then continue.
- Each image is verified by its checksum before it enters the cache. One
  that is withdrawn from the catalog is removed within about 15 minutes, and
  one replaced by a newer build once the newer one is cached, when no job
  uses it.
- The cached images, and the stock container images' layers, stay however
  long they go unused, and an instance's own download evicts what is
  outside the plan first.

`ghost provider host get` shows the cache (`image_cache`): what the images
take, the filesystem's size and free space, the pace, and each image with its
state, `cached`, `downloading`, `pending`, `left_out` or `failed`, and why.

## Backup transfers

Setting `backup_upload_rate_bps` keeps backups from crowding out guest
traffic. On a home host, a value of what its upload can spare works well. At
50 Mbit/s a backup of 30 GB takes about 80 minutes to upload.

- Local and hosted backups both stream through two reusable 64 MiB transfer
  buffers, and no complete raw staging disk is created.
- All-zero regions of a disk are stored without data.
- Backups written by current agents use a container format that older agents
  cannot restore, although current agents restore older backups. Updating
  the agent when a new release is published avoids this.
- A hosted backup that may grow beyond about 625 GiB uploads in larger parts,
  the smallest whole number of MiB that fits it into S3's 10,000 parts, and
  its two buffers grow to that size, so GhostRack accepts larger disks too.
- Running guests use libvirt pull mode and therefore need temporary
  copy-before-write scratch capacity in the root pool
  ([the backup scratch](/providers/hypervisor/#the-root-pools-backup-scratch)).
- Restore recreates the root and writes into it directly, without a restore
  staging volume.

## Backup stores

Configure at most one `[backup_store]` table per host. The store ID must
differ from the host's storage pool IDs. The shared capacity is the
smallest reported capacity across attached hosts. The optional `rate_bps`
caps the store's transfers separately from `backup_upload_rate_bps`.

### S3

Use an unversioned S3-compatible bucket. The agent needs `s3:GetBucketVersioning` on the
bucket, as well as permission to read, write, delete, and list the backup
and probe objects. Listing permission can be limited to the configured
prefix. Keep credential files readable only by root.

```toml
[backup_store]
id = "shared-backups"
kind = "s3"
capacity_bytes = 10995116277760
endpoint = "https://storage.example.net"
region = "us-east-1"
bucket = "ghostrack"
prefix = "backups"
access_key_id = "backup-agent"
secret_access_key_file = "/etc/ghostrack/backup-store-s3.key"
# ca_file = "/etc/ghostrack/backup-store-ca.pem"
# rate_bps = 500000000
```

The region defaults to `us-east-1` and the prefix defaults to the bucket
root. The optional `ca_file` supplies a private certificate authority.
Plain HTTP is accepted only when every resolved address is private.

### SFTP

Create the work directory on the storage box and grant the SFTP account
read, write, list and delete access there. The agent reserves the
`ghostrack` subdirectory for its backups. Install an unencrypted SSH
private key in a root-owned file with mode `0600`. Get the server's
SHA-256 host key fingerprint from your storage provider.

```toml
[backup_store]
id = "shared-backups"
kind = "sftp"
capacity_bytes = 10995116277760
host = "storage.example.net"
port = 22
user = "backup-agent"
private_key_file = "/etc/ghostrack/backup-store-sftp.key"
host_key_sha256 = "SHA256:REPLACE_WITH_THE_SERVER_FINGERPRINT"
directory = "backups"
```

The port defaults to 22. A relative directory starts in the SFTP session's
working directory. Set `capacity_bytes` to the work directory's budget.
When the server supports `statvfs@openssh.com`, the filesystem size caps
that budget and available blocks also limit new backups. The agent uses
`hardlink@openssh.com` when available or SFTP v3 rename to publish parts
and manifests without replacing existing files.

## Guest disks

GhostRack does not encrypt live VM root volumes.

- Enrollment and inventory refresh need thin-LVM pool zeroing, which
  prevents newly provisioned blocks from exposing previous guest data without
  writing the entire virtual disk.
- Qcow2 roots are always fresh, use `preallocation=falloc`, and have no
  backing file.
- Image conversion may punch sparse ranges, so the agent fallocates the
  complete populated file again and verifies its physical allocation before
  boot. This reserves capacity without a full-volume write.
- Backup artifacts remain compressed and encrypted independently.

## Console logs

libvirt's `virtlogd`, which libvirt uses by default, writes what each guest
prints on its serial console to `console.log` in the guest's directory under
`/var/lib/ghostrack/instances`, with mode `0600`.

- The agent keeps at most 4 MiB of it per guest, and every ten seconds sends
  the end of each log that changed, up to 64 KiB for each of eight guests,
  for the renter to read.
- When it starts a guest again, it first keeps the end of what the guest
  wrote since its previous start, up to 64 KiB, in `console.boot` beside the
  log, also mode `0600`, and sends that once too, so a report takes at most
  about 1 MiB.
- `sudo virsh console` still attaches to a running guest's console.
- A renter's [live console](/using/manage/#the-live-console) session runs
  `virsh console --force` through the agent, so it takes the console over
  from a `virsh console` of yours, and yours takes it back; the session it
  took the console from is told and closes. The agent never logs what a
  console shows. A break the renter sends goes through the guest's monitor
  (`virsh qemu-monitor-command … chardev-send-break`).

## Metrics

Beside the guests' metrics, the agent reports the host's own every minute:

- CPU busy and steal time overall and per NUMA node, and load;
- memory and hugepages;
- each storage pool's usage;
- disk I/O per pool device, counted above any RAID, so a mirrored write
  counts once;
- SMART health per physical disk;
- traffic on the uplink, and its IP addresses;
- temperatures where sensors exist;
- the memory errors the kernel has counted.

The readings appear under **Status** on the host's **Overview** tab on the
website (`/provider/hosts/HOST_ID`), traffic in the bit/s unit it fills
(kbit/s, Mbit/s, Gbit/s) and disk rates in binary units such as MiB/s, with
the history on its **Usage** tab, and through `ghost provider host get`,
`metrics`, and `instance-usage`.

## Host conditions

The agent judges its readings and reports what is worth your attention as a
condition of the host, which you get as an incident for as long as it lasts
([what a condition does](/providers/operations/#the-hosts-overview-tab)).

| Condition | Warning | Critical |
|---|---|---|
| CPU temperature | 5 °C below the CPU's own limit; 98 °C on an AMD CPU, which names none | the CPU's own limit; 105 °C on an AMD CPU |
| Disk temperature (NVMe) | the drive's warning temperature | the drive's critical temperature |
| Memory module temperature | 75 °C | the module's critical temperature, 85 °C |
| Disk health | | its SMART self-assessment failed |
| Disk wear | 80% of its rated endurance used | 95% |
| Disk media errors | the count rose within the last 24 hours | |
| Memory errors | | an error could not be corrected since the host started; corrected ones are only counted |
| Hardware RAID array | it is being rebuilt, or its controller names a state the agent does not know | it is degraded, failed or offline |
| Hardware RAID controller | the state of its arrays cannot be read | |
| Root pool | | less than 5% free |
| Backup pool | missing: its directory is gone, or on the root filesystem or another pool's filesystem, or its volume group or thin pool cannot be read | |
| Agent filesystem | less than 10% free | less than 5% free |
| Memory | | less than 2% available |
| Accepted capacity | | a NUMA node has fewer CPUs or less memory, or the root pool less room, than the capacity GhostRack accepted for the host; checked at every start of the agent too |
| Guest shadow stacks | | guests would get CET shadow stacks, and the host does not run with `clearcpuid=519` |
| Clock not synchronized | no time service has kept the host's clock for 30 minutes; the host's router and container instances take their time from it | |
| Shared IP port in use (cloud hosts) | a service listens publicly on a port from 1000 to 60999 of the host's address, which are GhostRack's for VMs that share it ([Shared IP](/providers/cloud-mode/#shared-ip-the-hosts-own-address)) | |

### Temperatures

A temperature counts once three samples in a row, three minutes, were at or
over its limit.

- Only the sensors of the CPU (`k10temp`, `coretemp`), of NVMe drives, and of
  memory modules (`spd5118`, `jc42`) are judged.
- The sensor chips of mainboards are shown and not judged: an input that
  nothing is connected to reads over 100 °C for good.
- A Ryzen 7000 or 9000 holds 95 °C under full load by design, which is no
  condition.

### Memory errors

Memory errors are counted only on a host whose memory corrects errors (ECC)
and whose kernel has the EDAC driver of its memory controller loaded. On
every other host the host's Overview says that they are not available,
which is not the same as none. `ghostrack-install-hypervisor-deps --check`
tells which of these sensors the host reads and which module to load for one
that it does not, without failing for it.

## CET shadow stacks

`sudo ghostrack-hypervisor shadow-stacks` says what guests get, and exits
with:

| Status | Meaning |
| --- | --- |
| 0 | Guests get none, or the agent turns them off |
| 2 | The parameter is needed and GRUB's configuration lacks it |
| 3 | The configuration has it but the host has not started since |

On AlmaLinux 10, `--add-boot-parameter` uses `grubby` to add `519` to
each boot entry’s `clearcpuid` list. On Ubuntu and Debian it writes
`/etc/default/grub.d/90-ghostrack-no-shadow-stacks.cfg` and runs
`update-grub`. The parameter takes effect when the host starts again, which
you can schedule like any reboot. Linux then marks its kernel tainted, a warning
that changes nothing else. Until the host runs with the parameter, it has
the critical condition `guest_shadow_stacks` and takes no new rentals.

## Security updates

The agent keeps the host's security updates applied, every day, with
unattended-upgrades and needrestart, or dnf-automatic on AlmaLinux. It never
reboots the host and never restarts a guest. These wait for an update you
plan, with a reboot:

- The kernel and its boot packages: GRUB, shim, microcode
- QEMU and libvirt
- nftables, systemd and udev
- GhostRack's own packages

The agent checks every 6 hours which security updates still wait and tells
the platform. To manage updates yourself, run setup with
`--disable-unattended-upgrades`: unattended upgrades are turned off and the
agent leaves the package configuration alone.

Setup does not run on an enrolled host. There, set `security_updates = false`
and restart the agent with `sudo systemctl restart ghostrack-hypervisor`.
A minute later it removes its own update settings and leaves yours as they
are; you can then turn unattended upgrades off as on any server.

## The host's shutdown

When the host shuts down, all its VMs are asked to shut down at once. On
Debian and Ubuntu the agent sets `PARALLEL_SHUTDOWN` and `SHUTDOWN_TIMEOUT`
(300 s for all VMs together) in `/etc/default/libvirt-guests`, unless you have
changed the shutdown values in that file. To use your own values, set them
there. `PARALLEL_SHUTDOWN=0` stops one VM after another.

## Hibernation

`sudo ghostrack-hypervisor hibernation` says whether the host's kernel
hibernates, and exits with:

| Status | Meaning |
| --- | --- |
| 0 | Hibernation is off, or the kernel has none |
| 2 | Hibernation is on and GRUB's configuration or its boot menu lacks `nohibernate` |
| 3 | The configuration has it but the host has not started since |
| 4 | The host started since the configuration had it and still hibernates, so its boot loader does not read GRUB's configuration |

On AlmaLinux 10, `--add-boot-parameter` uses `grubby` to add `nohibernate` to
each boot entry. On Ubuntu and Debian it writes
`/etc/default/grub.d/90-ghostrack-nohibernate.cfg` and runs `update-grub`, and
runs `update-grub` again if an earlier run did not finish. The parameter takes
effect when the host starts again. With status 4, the parameter belongs in the
boot loader's own kernel command line.

## Inventory

The running agent recollects inventory on startup and every 15 minutes. It
publishes a new revision only when CPU, NUMA, memory, or usable storage
changes, or when the parts of 100.64.0.0/10 that other software on a home host
uses change (see [Tunnel addresses](/providers/home-mode/#tunnel-addresses)).
Revision state is written durably, so retries after a crash are idempotent.

## Work slots

The agent advertises independent free slots for provisioning, backup,
restore, upload, and maintenance work, along with the exact step kinds
supported by its binary.

- GhostRack leases only compatible work and atomically claims every resource
  a step touches, such as its instance or backup, so two steps never work on
  the same one at once.
- Storage pools are not claimed. The free slots bound how much work runs on
  them.
- On every host the steps that move a whole disk, a backup's upload or local
  write and a restore's writing, share two slots, and GhostRack starts no more
  than two backups and restores of a host at a time. The other backup steps,
  such as starting a backup or publishing it, run beside them.

## The control protocol

Enrollment also agrees with GhostRack on a version of the control protocol.
When GhostRack no longer speaks an agent's version, it does not accept the
agent's requests until the agent is updated, and it names the release to
install, as it does for a release it no longer serves
([support window](/providers/operations/#updating-within-the-support-window)).

- The agent logs this once as an error, keeps its VMs running, and asks
  again only with its heartbeat, at the heartbeat interval.
- The [install command](/providers/hypervisor/#installing-the-agent) updates
  it and restarts it.
- `sudo ghostrack-hypervisor check` shows the version the agent speaks,
  whether GhostRack turned it away, and whether GhostRack has the agent's
  message types.
