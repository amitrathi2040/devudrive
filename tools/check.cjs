const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync('public/index.html', 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert(scripts.length && html.includes('Explore Kachiguda'));
for (const [, code] of scripts) new vm.Script(code);
const map = JSON.parse(fs.readFileSync('public/kachiguda.json'));
const point = p => p.length === 2 && p.every(Number.isFinite);
assert(map.source.includes('OpenStreetMap') && Date.parse(map.timestamp));
assert(map.roads.length >= 600 && map.buildings.length >= 3500);
assert(map.roads.some(r => r[2] === 'Kachiguda Station Road'));
assert(map.buildings.some(b => b[0] === 238196320));
for (const [, points, , width] of map.roads) assert(points.length >= 2 && points.every(point) && width > 0);
for (const [, ring] of map.buildings) {
  assert(ring.length >= 4 && ring.every(point));
  assert.deepEqual(ring[0], ring.at(-1));
}
for (const layer of [map.edges, map.asphalt]) {
  assert(layer.length > 1000);
  for (const t of layer) assert(t.length === 3 && t.every(point));
}
console.log(`Checked game script syntax and ${map.roads.length} roads, ${map.buildings.length} buildings, ${map.asphalt.length} road triangles.`);
