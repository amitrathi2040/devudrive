const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync('public/index.html', 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert(scripts.length && html.includes('Explore Kachiguda'));
for (const [, code] of scripts) new vm.Script(code);
require('./traffic-turns.cjs');
const data = fs.readFileSync('public/kachiguda.json');
assert(data.length < 25_000_000, 'Map exceeds the 25 MB asset budget');
const map = JSON.parse(data);
assert.equal(map.ward.id, 7866628);
assert.equal(map.ward.name, 'Ward 80 Kachiguda');
assert(map.ward.sqKm > 1.4 && map.ward.sqKm < 2);
assert.deepEqual(map.bounds,[78.465,17.376,78.509,17.403]);
assert.deepEqual(map.origin,[78.47,17.38]);
assert(Math.abs(map.east-106112.55525429934)<1e-6);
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
assert(map.roads.length >= 3300 && map.buildings.length >= 20000 && map.places.length >= 500);
assert.equal(new Set(map.buildings.map(b=>b[0])).size,map.buildings.length);
assert.equal(businesses.size,map.places.length);
assert.equal(businesses.get(2261561636)[2],'Abids');
assert.equal(businesses.get(2460493707)[2],'Kacheguda');
assert(map.roads.some(r=>r[2]==='Abids Road' && !r[6]));
// Check actual geometry beyond all four former edges, not just declared bounds.
const outside = {
  west: ([x])=>x<2100, east: ([x])=>x>36900,
  south: ([,z])=>z>0, north: ([,z])=>z< -22000
};
for(const [side,test] of Object.entries(outside)){
  assert(map.roads.filter(r=>r[1].some(test)).length>=250,`Sparse roads: ${side}`);
  assert(map.buildings.filter(b=>b[1].some(test)).length>=1500,`Sparse buildings: ${side}`);
}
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
