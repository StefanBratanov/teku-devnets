# Teku devnets

A one-page dashboard of every Teku node running on ethPandaOps devnets.

**Live:** https://stefanbratanov.github.io/teku-devnets/

## What it shows

For each active devnet that has Teku nodes:

- Finality status, current epoch and slot, and the consensus client mix
- Links to the devnet's Dora, Forky, Forkmon, Assertoor, checkpoint sync and config pages
- Per Teku node: execution client pair, status, head slot, peers (inbound/outbound) and version
- Copy buttons for the node's beacon API, execution RPC and SSH host
- A **Logs** link that opens the node's Teku logs in [ethPandaOps Grafana](https://grafana.observability.ethpandaops.io)

The page refreshes every 60 seconds. Use the search box to filter by devnet, node, EL or version, and tick "Devnets without Teku" to also list devnets with no Teku nodes.

## Data sources

Everything is fetched in the browser; there is no backend.

- [ethPandaOps networks feed](https://ethpandaops-platform-production-cartographoor.ams3.cdn.digitaloceanspaces.com/networks.json) for active devnets
- `https://config.<network>.ethpandaops.io/api/v1/nodes/inventory` for each devnet's nodes
- Each devnet's Dora API for client status and network overview

## Logs links

Each Logs link opens Grafana Explore on the `clickhouse-raw` datasource with a SQL query on `external.otel_logs`, filtered to the node's network and host, the `beacon` and `validator` services, and the `DEBUG`, `INFO`, `WARN` and `ERROR` levels, over the last hour. Edit the query in Grafana to change the filters, for example add `AND Body ILIKE '%error%'` to search messages.

You need access to the ethPandaOps Grafana for these links to work.

## Running locally

It's a single static `index.html`. Open it in a browser, or serve the folder:

```sh
python3 -m http.server 8000
```

## Configuration

Constants at the top of the script in `index.html`:

| Constant | Purpose |
| --- | --- |
| `CLIENT` | Consensus client to list (`teku`) |
| `CLIENT_LOGO` | Header logo and favicon (`teku-logo.png`) |
| `CLIENT_COLOR` | Brand colour for borders, header glow and links (`#2f5be3`, Teku blue) |
| `REFRESH_MS` | Refresh interval |
| `LAG_WARN` | Slots behind head before a node's status turns yellow |
| `GRAFANA`, `LOGS_DS` | Grafana URL and logs datasource |
| `LOG_SERVICES`, `LOG_LEVELS` | Default service and level filters in the Logs query |
