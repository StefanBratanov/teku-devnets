// Finds running ethPandaOps devnets that the networks feed doesn't list as active yet,
// and writes them to extra-networks.json for the dashboard to merge with the feed.
//
// Naming rule: repo ethpandaops/<name>-devnets + folder network-configs/<dir> => devnet <name>-<dir>.
// A devnet counts as running when its node inventory (config.<devnet>.ethpandaops.io) responds.
//
// Run: GITHUB_TOKEN=... node scripts/discover-devnets.mjs [output-path]

import { writeFileSync } from 'node:fs';

const ORG = 'ethpandaops';
const FEED = 'https://ethpandaops-platform-production-cartographoor.ams3.cdn.digitaloceanspaces.com/networks.json';
const OUT = process.argv[2] || 'extra-networks.json';
const TOKEN = process.env.GITHUB_TOKEN;

async function get(url, { timeoutMs = 15000, github = false } = {}) {
  const headers = { 'User-Agent': 'teku-devnets-discovery' };
  if (github) {
    headers.Accept = 'application/vnd.github+json';
    if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  }
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) {
    const err = new Error(`HTTP ${r.status} for ${url}`);
    err.status = r.status;
    throw err;
  }
  return r.json();
}

async function devnetRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await get(`https://api.github.com/orgs/${ORG}/repos?per_page=100&page=${page}`, { github: true });
    repos.push(...batch.filter(r => r.name.endsWith('-devnets') && !r.archived));
    if (batch.length < 100) break;
  }
  return repos;
}

async function networkDirs(repo) {
  try {
    const items = await get(`https://api.github.com/repos/${ORG}/${repo.name}/contents/network-configs`, { github: true });
    return items.filter(i => i.type === 'dir').map(i => i.name);
  } catch (e) {
    if (e.status === 404) return [];   // repo without network-configs/
    throw e;
  }
}

async function isRunning(id) {
  try {
    const inv = await get(`https://config.${id}.ethpandaops.io/api/v1/nodes/inventory`, { timeoutMs: 10000 });
    return !!inv && typeof inv === 'object' && 'ethereum_pairs' in inv;
  } catch {
    return false;
  }
}

// Run fn over items with limited concurrency
async function pool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

const feed = await get(FEED);
const activeInFeed = new Set(Object.entries(feed.networks || {})
  .filter(([, m]) => m.status === 'active' && m.selfHostedDns === true).map(([id]) => id));

const repos = await devnetRepos();
const candidates = (await pool(repos, 5, async repo => {
  const prefix = repo.name.slice(0, -'-devnets'.length);
  return (await networkDirs(repo)).map(dir => ({
    id: `${prefix}-${dir}`,
    repository: `${ORG}/${repo.name}`,
    path: `network-configs/${dir}`,
    url: `https://github.com/${ORG}/${repo.name}/tree/${repo.default_branch}/network-configs/${dir}`,
  }));
})).flat().filter(c => !activeInFeed.has(c.id));

const running = (await pool(candidates, 10, async c => (await isRunning(c.id)) ? c : null)).filter(Boolean);

// Stable output (no timestamps) so the file only changes when the set of devnets changes
const networks = Object.fromEntries(running.sort((a, b) => a.id.localeCompare(b.id))
  .map(({ id, ...rest }) => [id, rest]));
writeFileSync(OUT, JSON.stringify({ networks }, null, 2) + '\n');

console.log(`${repos.length} devnet repos, ${candidates.length} devnets not active in the feed, ${running.length} running:`);
for (const id of Object.keys(networks)) console.log(`  ${id}`);
