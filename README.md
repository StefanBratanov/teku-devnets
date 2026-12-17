# Teku devnets

A one-page dashboard of every Teku node running on ethPandaOps devnets.

**Live:** https://stefanbratanov.github.io/teku-devnets/

## What it shows

For each active devnet that has Teku nodes:

- Finality status, current epoch and slot, and the consensus client mix
- Links to the devnet's Dora, Forky, Forkmon, Assertoor, checkpoint sync and config pages
- Last-epoch participation
- Per Teku node: execution client pair, status, head slot, peers (inbound/outbound), validators (with slashed count; Dora's online/offline split is on hover only, since not every validator attests every epoch on all devnets), recent block proposals (proposed / missed / orphaned) and version
- Copy buttons for the node's beacon API, execution RPC and SSH host
- A **Logs** link that opens the node's Teku logs in [ethPandaOps Grafana](https://grafana.observability.ethpandaops.io)

Devnets are ordered by genesis time, newest first. Click a devnet's name (or ▾) to collapse it, or use "Collapse all"; collapsed devnets are remembered in your browser.

The page refreshes every 60 seconds. Use the search box to filter by devnet, node, EL or version, and tick "Devnets without Teku" to also list devnets with no Teku nodes.

## PQ column (Orbit devnets)

On Orbit devnets (`orb-devnet-*`, set by `PQ_DEVNETS` in `index.html`) each Teku node gets a **PQ ↗** link. It opens Grafana Explore on the devnet's ClickHouse database with three tables for the last hour:

- **Orbit block verification**: time to verify the PQ signatures in a block (p50/p95), signatures per block and signature cache hit rate, for this node vs. the other clients
- **Orbit role**: how many of this node's validators are in each epoch's core and orbit attesting sets
- **Gossip validation time** per object kind, for this node vs. the other clients

Like the Logs link, it uses your own Grafana login. The node's validator index ranges come from `validator-ranges.json`, which the hourly discovery job saves for every live devnet, since some devnets' config servers can't be read from the browser.

## Specs page

`specs.html` summarises the ethPandaOps devnet spec notes ([notes.ethereum.org/@ethpandaops](https://notes.ethereum.org/@ethpandaops)) for devnets that are **live**, plus **upcoming** ones: notes for devnets that have never been in the networks feed, written after the oldest live devnet's spec. Older, finished, cancelled and placeholder notes are left out.

Each spec shows its launch line, scope, draft status, pre-launch checklist progress and every line that mentions Teku, with the full note rendered on demand. The notes are collected hourly into `specs.json` by the same GitHub Action as the devnet discovery (`scripts/devnet-specs.mjs`), since notes.ethereum.org can't be read from the browser.

## Data sources

Everything is fetched in the browser; there is no backend.

- [ethPandaOps networks feed](https://ethpandaops-platform-production-cartographoor.ams3.cdn.digitaloceanspaces.com/networks.json) for active devnets
- `https://config.<network>.ethpandaops.io/api/v1/nodes/inventory` for each devnet's nodes
- Each devnet's Dora API for client status, network overview, validator activity, proposals and participation (network splits)

## When Dora calls fail

Each Dora call is independent, so one failing doesn't block the rest. If a call fails, the page keeps showing the last good data from that call with a yellow **stale** marker; if there is no earlier data, the value shows **?**. The devnet header gets a **Dora partial: …** chip naming the failed calls (or **Dora unavailable** if all fail). Hover any marker for the error.

## Logs links

Each Logs link opens Grafana Explore on the `clickhouse-raw` datasource with a SQL query on `external.otel_logs`, filtered to the node's network and host, the `beacon` and `validator` services, and the `DEBUG`, `INFO`, `WARN` and `ERROR` levels, over the last hour. Edit the query in Grafana to change the filters, for example add `AND Body ILIKE '%error%'` to search messages.

You need access to the ethPandaOps Grafana for these links to work.

## Devnets missing from the feed

New devnets can take a while to appear in the ethPandaOps networks feed. A GitHub Action (`.github/workflows/discover.yml`) runs hourly and scans the `ethpandaops/*-devnets` repos. A repo `<name>-devnets` with a folder `network-configs/<dir>` is devnet `<name>-<dir>`. Every devnet the feed doesn't list as active, but whose node inventory responds, is written to `extra-networks.json` with its genesis time (`MIN_GENESIS_TIME + GENESIS_DELAY` from its CL config), and committed when the list changes. The page merges that file with the feed (the feed wins) and labels those devnets "not in feed yet".

To run it by hand: `GITHUB_TOKEN=$(gh auth token) node scripts/discover-devnets.mjs`, or trigger the workflow from the Actions tab.

## Running locally

It's a single static `index.html`. Open it in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

## Configuration

Constants in `common.js` (shared by both pages) and at the top of the script in `index.html`:

| Constant | Purpose |
| --- | --- |
| `CLIENT` | Consensus client to list (`teku`) |
| `CLIENT_LOGO` | Header logo and favicon (`teku-logo.png`) |
| `CLIENT_COLOR` | Brand colour for borders, header glow and links (`#2f5be3`, Teku blue) |
| `REFRESH_MS` | Refresh interval |
| `LAG_WARN` | Slots behind head before a node's status turns yellow |
| `PROPOSAL_EPOCHS` | Look-back window for the Proposals column |
| `GRAFANA`, `LOGS_DS` | Grafana URL and logs datasource |
| `LOG_SERVICES`, `LOG_LEVELS` | Default service and level filters in the Logs query |
