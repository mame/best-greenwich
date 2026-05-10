// Download Natural Earth 1:10m country geometry and convert it into the
// TopoJSON file the app loads (docs/world.topo.json).
//
// Run:
//   npm install
//   node make-topojson.js

import { topology } from 'topojson-server';
import { writeFileSync } from 'node:fs';

const SRC = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';
const OUT = 'docs/world.topo.json';

console.log(`Fetching ${SRC} ...`);
const geo = await fetch(SRC).then(r => {
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
});
console.log(`features: ${geo.features.length}`);

console.log('Building topology + quantizing ...');
// Quantization (1e5) drops integer precision to ~3.6m on the equator — well
// below the line widths the app draws — and shrinks the JSON ~4×.
const topo = topology({ countries: geo }, 1e5);

writeFileSync(OUT, JSON.stringify(topo));
console.log(`Wrote ${OUT}`);
