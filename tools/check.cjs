const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync('public/index.html', 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert(scripts.length && html.includes('Explore Kachiguda'));
for (const [, code] of scripts) new vm.Script(code);
const map = JSON.parse(fs.readFileSync('public/kachiguda.json'));
assert.equal(map.ward.id, 7866628);
assert.equal(map.ward.name, 'Ward 80 Kachiguda');
assert(map.ward.sqKm > 1.4 && map.ward.sqKm < 2);
const [west,south,east,north] = map.bounds;
assert(west<=78.472 && south<=17.380905 && east>=78.503792 && north>=17.398804);
const cells=Object.values(map.coverage.cells);
assert(cells.length>=40 && map.coverage.totals.buildings>=2400);
for(const [key,total] of Object.entries(map.coverage.totals)){
  assert.equal(cells.reduce((s,c)=>s+c[key],0),total,`coverage mismatch: ${key}`);
}
const businesses = new Map(map.places.map(p=>[p[5].id,p]));
for(const [id,ring,,,,meta] of map.buildings){
  for(const [name,,,node] of meta.occupants||[]){
    const [x,z,title,,,data]=businesses.get(node);
    assert.equal(name,title);assert.equal(data.building,id);
    let inside=false;
    for(let i=1;i<ring.length;i++){
      const [a,b]=ring[i-1],[c,d]=ring[i];
      if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))inside=!inside;
    }
    assert(inside,`POI ${node} outside ${id}`);
  }
}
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
