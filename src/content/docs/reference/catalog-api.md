---
title: Catalog API
description: Read GhostRack's offerings, prices, locations and providers without an account, for comparison sites, scripts and agents.
---

The catalog answers without an account: every offering that can be rented
now, with its size, prices, location, hardware, CPU score and measured
network. A comparison site or an agent can read prices from it directly
rather than copy them by hand.

```sh
curl -s 'https://api.ghostrack.io/v1/catalog/offerings?ip=shared&limit=50'
```

| Request | Answer |
| --- | --- |
| `GET /v1/catalog/offerings` | The offerings that can be rented now, cheapest first |
| `GET /v1/catalog/offerings/{offering_id}` | One offering while it is listed, with its hardware profiles and each host's drives |
| `GET /v1/catalog/locations` | The locations, with `?listed=true` only those with an offering now |
| `GET /v1/catalog/providers` | The providers with at least one public offering |

- Answers are JSON, cached for the few seconds their `Cache-Control` gives,
  so reading more often returns the same list
- Past a per-address request limit, the API answers `429` with `Retry-After`.
  Re-reading once an hour or once a day, as a comparison site does, stays far
  below it
- An offering ID (`of2_…`) names exact terms, and a change of them lists the
  offering under a new ID. For tracking offerings over time, the provider,
  location and size make a steadier key

## Query options

All are optional, and they combine. The list is filtered before `limit`
cuts it.

| Option | Lists |
| --- | --- |
| `ip` | `dedicated` (default): priced with an address of the instance's own. `shared`: with a [Shared IP](/reference/glossary/#shared-ip). `any`: every offering by its listed price |
| `kind` | `vm` (default), `container` or `any` |
| `mode` | `cloud_routed` or `home_gateway` hosts |
| `location`, `country`, `continent` | A location code from `/v1/catalog/locations`, an ISO country code, or a continent code such as `EU` |
| `provider` | One provider, by its `provider_id` or alias (`gh-…`) |
| `minimum_vcpus`, `minimum_memory_bytes`, `minimum_root_disk_bytes` | At least this size |
| `minimum_available` | At least this many instances rentable now |
| `minimum_single_thread_mark`, `minimum_instance_mark` | At least this [CPU score](#cpu-score) |
| `cpu_model`, `minimum_x86_64_level` | This CPU model (`/v1/catalog/cpu-models` lists them), or at least this x86-64 level (1 to 4) |
| `memory` | `ddr2` to `ddr5`, or `ecc` for error-correcting memory |
| `disk`, `redundant_disks` | Root drives all `nvme`, `ssd`, `hdd` or `raid`, and `true` for mirrored or parity RAID |
| `minimum_burst_iops`, `minimum_sustained_iops`, `minimum_burst_write_bytes_per_second`, `minimum_sustained_write_bytes_per_second` | At least these root-disk limits |
| `minimum_bandwidth_mbit`, `maximum_traffic_microusd_per_tib` | At least this bandwidth, at most this traffic price, with the address `ip` asks for |
| `ipv6` | `true` for a public IPv6 address |
| `monthly_traffic_gb`, `cpu_load_percent` | Ordered by the monthly total for this traffic (1, 10, 20, 50 … 100000 GB) and average CPU load (1, 5, 10, 20, 30, 50, 70 or 100 %), leaving out what cannot carry it |
| `limit`, `after` | Pages: at most `limit` offerings (500 by default and at most), then the next page after the last one's price and ID, joined by a dot (`3100000.of2_…`) |

The other options (`host_id`, `lan_mesh`, `clone_of`, `move_of`,
`restore_of`, `trial_host`) serve the website's and `ghost`'s own forms.

## Prices

Every price is a whole number of micro-USD (1,000,000 is $1.00), and a
month is a fixed 30 days.

| Field | What it is |
| --- | --- |
| `base_price_microusd_per_month` | The size with no CPU use: the provider's price plus GhostRack's fixed price per instance |
| `full_utilization_price_microusd_per_month` | The same size with every vCPU busy all month |
| `address_microusd_per_month` | A cloud offering's Dedicated IP, beside the base price; 0 on a home offering and where the hosts have no address left |
| `network_prices[]` | One entry per address, as below |
| `gateway_locations[]` | A home offering's gateway locations, each with what a Dedicated IP (`gateway_…`) and a Shared IP (`shared_ip_…`) pay there a month and per TB; a Dedicated IP without a choice takes the `preselected` one |
| `instance_creation_charge_microusd` | Paid once, when an instance is created |
| `balance_reservation_microusd` | Less `address_microusd_per_month`, what is held from the balance while the instance exists and released when it is deleted, not charged. A home instance with a Shared IP or a Dedicated gateway also holds its gateway's monthly base charge, and paid bandwidth adds to the hold |

Each entry of `network_prices`:

| Field | What it is |
| --- | --- |
| `gateway_tier` | `null` for a cloud offering's Dedicated IP, `shared_ip` for a Shared IP, `shared_bandwidth` or `high_bandwidth` for a home offering's gateway |
| `gateway_base_charge_microusd_per_month` | A home offering's gateway or Shared IP per month, beside the base price; 0 on a cloud offering |
| `combined_microusd_per_tib` | Traffic per TB (10<sup>12</sup> bytes), in and out together |
| `bandwidth.limit_mbit` | The bandwidth limit with that address; `null` for none |
| `cloud_bandwidth_options[]` | More bandwidth on a cloud host: `limit_mbit` for `extra_microusd_per_month` |
| `setup_fee_microusd` | Paid once, for a Dedicated IP or a gateway of its own |

The price the list orders by is the base price plus the charge of the
address `ip` asks for:
`address_microusd_per_month` for a cloud Dedicated IP, the preselected
gateway's charge for a home one, and with `ip=shared` the `shared_ip`
entry's `gateway_base_charge_microusd_per_month`.
[Pricing and billing](/start/pricing/) has every charge in full.

### CPU use is billed on top

The base price assumes idle vCPUs. CPU time, as the provider's hypervisor
measures it, adds its share of the step up to the price at full use, so a
month costs

```
base + address or gateway charge
     + average CPU load × (full_utilization − base)
     + TB of traffic × combined_microusd_per_tib
```

where the load runs from 0 (idle) to 1 (every vCPU busy). A stopped instance
uses no CPU time. For a comparison that assumes full use, the price at full
use plus the address is the right figure, and for a quiet server the base
price is closer.

### Hourly rates

Charges run for the time an instance exists, so an hour costs a 720th of the
monthly price (30 days × 24 hours). A base price of 3,600,000 micro-USD
($3.60 a month) is $0.005 an hour, and a price at full use of $10.80 a month
is $0.015 an hour.

For the Shared IP prices of a page of offerings, by the hour:

```sh
curl -s 'https://api.ghostrack.io/v1/catalog/offerings?ip=shared&limit=50' |
  jq -r '.[] | (.network_prices[] | select(.gateway_tier == "shared_ip")) as $ip
    | [.offering_id, .location, .vcpu_count, .memory_bytes,
       (.base_price_microusd_per_month + $ip.gateway_base_charge_microusd_per_month) / 720e6,
       (.full_utilization_price_microusd_per_month + $ip.gateway_base_charge_microusd_per_month) / 720e6]
    | @tsv'
```

## CPU score

`cpu_benchmark` is GhostRack's own measurement of the host's processor,
`null` until a host has run it. [How the CPU score is measured](/reference/cpu-score/)
has the details.

| Field | What it is |
| --- | --- |
| `single_thread_mark` | How fast one core runs a suite of everyday workloads, on a scale where an Intel Xeon E5-2683 v4 scores 1696: each host's best of its last 7 daily runs, averaged over the offering's hosts |
| `estimated_instance_mark` | An estimate of what the size's vCPUs do together: the single-thread score scaled up by the vCPUs, each further core adding a little less and each vCPU beyond the NUMA node's physical cores about a fifth. The CPU tier's sharing is left out |
| `measured_at`, `suite` | When the newest best run started, and the suite's version |

## Network

`network` holds the best current readings of the offering's hosts against
GhostRack's test servers: `best_download_bits_per_second`,
`best_upload_bits_per_second` and `lowest_latency_ms` (one way), each with
the test server's location. A reading with `…_at_limit` reached the test
server's own limit, so the host's link is at least that fast.
