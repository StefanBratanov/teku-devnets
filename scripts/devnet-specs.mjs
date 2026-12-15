// Collects ethPandaOps devnet spec notes (notes.ethereum.org/@ethpandaops) for live and upcoming devnets
// and writes them to specs.json for the Specs page. notes.ethereum.org sends no CORS headers,
// so the browser can't fetch these itself.
//
// Kept: the spec of every live devnet (active in the networks feed, or in extra-networks.json),
// plus specs of devnets that have never been in the feed (upcoming) and were created after the
// oldest live devnet's spec. Everything else (finished devnets, older notes) is ignored.
//
// Run: node scripts/devnet-specs.mjs [output-path] [extra-networks-path]

import { readFileSync, writeFileSync } from 'node:fs';

const NOTES = 'https://notes.ethereum.org';
const TEAM = 'ethpandaops';
const FEED = 'https://ethpandaops-platform-production-cartographoor.ams3.cdn.digitaloceanspaces.com/networks.json';
const OUT = process.argv[2] || 'specs.json';
const EXTRA = process.argv[3] || 'extra-networks.json';

async function get(url, as = 'json') {
  const r = await fetch(url, { headers: { 'User-Agent': 'teku-devnets-specs' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return as === 'json' ? r.json() : r.text();
}

// "<series>-devnet-<n>" from a note's permalink (e.g. "hegota-devnet-1-draft" -> "hegota-devnet-1")
const devnetOf = (permalink) => (permalink || '').match(/^([a-z]+-devnet-\d+)(?:-draft)?$/)?.[1] || null;

const feed = (await get(FEED)).networks || {};
let extra = {};
try { extra = JSON.parse(readFileSync(EXTRA, 'utf8')).networks || {}; } catch { /* no discovered devnets */ }
const live = new Set([
  ...Object.entries(feed).filter(([, m]) => m.status === 'active' && m.selfHostedDns === true).map(([id]) => id),
  ...Object.keys(extra),
]);

const { notes = [] } = await get(`${NOTES}/api/@${TEAM}/overview`);
// Spec notes: permalink is exactly a devnet name (optionally "-draft"); analyses, schedules etc. are skipped
const specNotes = notes.filter(n => devnetOf(n.permalink));

// One note per devnet: prefer the plain permalink over a "-draft" one, then the most recently changed
const byDevnet = new Map();
for (const n of specNotes) {
  const id = devnetOf(n.permalink);
  const cur = byDevnet.get(id);
  const isDraft = n.permalink.endsWith('-draft');
  if (!cur || (cur.isDraft && !isDraft) || (cur.isDraft === isDraft && n.lastchangeAt > cur.note.lastchangeAt)) {
    byDevnet.set(id, { note: n, isDraft });
  }
}

const liveSpecs = [...byDevnet.entries()].filter(([id]) => live.has(id));
const cutoff = liveSpecs.length ? liveSpecs.map(([, v]) => v.note.createdAt).sort()[0] : null;

const selected = [...byDevnet.entries()].filter(([id, v]) =>
  live.has(id) || (!(id in feed) && cutoff && v.note.createdAt >= cutoff));

const specs = [];
for (const [id, { note }] of selected) {
  const markdown = await get(`${NOTES}/@${TEAM}/${note.permalink}/download`, 'text');
  // Skip placeholders (no heading yet) and notes marked cancelled near the top
  if (!/^#\s/m.test(markdown) || markdown.trim().length < 200) continue;
  if (/cancell?ed/i.test(markdown.split('\n').slice(0, 8).join('\n'))) continue;
  specs.push({
    devnet: id,
    status: live.has(id) ? 'live' : 'upcoming',
    title: note.title || id,
    url: `${NOTES}/@${TEAM}/${note.permalink}`,
    createdAt: note.createdAt,
    lastChangedAt: note.lastchangeAt,
    markdown,
  });
}

// Live first, then upcoming; newest note first within each
specs.sort((a, b) => (a.status === b.status ? 0 : a.status === 'live' ? -1 : 1) || b.createdAt.localeCompare(a.createdAt));
writeFileSync(OUT, JSON.stringify({ specs }, null, 2) + '\n');

console.log(`${notes.length} notes, ${byDevnet.size} devnet specs; live: ${[...live].join(', ') || 'none'}; cutoff ${cutoff || '-'}`);
for (const s of specs) console.log(`  ${s.status.padEnd(8)} ${s.devnet}  (${s.title}, changed ${s.lastChangedAt.slice(0, 10)})`);
