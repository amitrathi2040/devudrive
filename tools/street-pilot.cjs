// Paired walking views for #165. Run from the repository root with Chrome and playwright-core.
const {chromium} = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const out = 'docs/review/street-pilot';

// Same browser fixture as street-check, with photo panels disabled before the first build.
async function prepare() {
  $('local').hidden = false;
  photoPanel = () => {};
  await loadMapLibrary();
  const data = await loadNeighborhood();
  city = {on() {}, jumpTo() {}, querySourceFeatures: () => []};
  trip = routeSnapshot(localRides.find(r => r[0] === 'stationMarket'));
  const start = trip.points[0];
  Object.assign(trip, {east:111195*Math.cos(start[1]*Math.PI/180), position:start,
    walking:true, camera:1, look:0, stride:0, steer:0, travel:0, v:0,
    park:{x:-10000,z:-10000,h:0}});
  streetModels();
  streetFleet.forEach(t => t.g.visible = false);
  clock = 1;
  const sites = [];
  for (let d = 0; d <= 500; d += 100) {
    const a = worldPoint(locationAt(Math.max(0,d-3))), b = worldPoint(locationAt(d+3));
    sites.push({segment:`stationMarket ${d}m`, d, position:locationAt(d), h:Math.atan2(b[0]-a[0],a[1]-b[1])});
  }
  const [cx,cz] = data.places.find(p => p[5]?.id === 2935028744);
  // Zero-based start vertex of a straight section; face increasing OSM node order.
  for (const [id,i] of [[28110958,4],[28110959,6],[281764070,0]]) {
    const road = data.roads.find(r => r[0] === id && !r[2] && r[5] === 'residential' && !r[6]);
    if (!road) throw Error(`Review lane access: ${id}`);
    const [a,b] = road[1].slice(i,i+2);
    const x = (a[0]+b[0])/2, z = (a[1]+b[1])/2;
    const metresFromNode = Math.hypot(x-cx,z-cz)/10;
    if (!(metresFromNode <= 300)) throw Error(`Outside sample: ${id}`);
    sites.push({segment:`way ${id} edge ${i}`, metresFromNode:+metresFromNode.toFixed(1), d:0,
      position:[data.origin[0]+x/10/data.east,data.origin[1]-z/10/111195], h:Math.atan2(b[0]-a[0],a[1]-b[1])});
  }
  return {timestamp:data.timestamp,sites};
}

function capture({position,d,h}) {
  Object.assign(trip,{position,d,heading:h,loaded:false,lastBuild:-100});
  streetFrame();
  const canvas = renderer.domElement, probe = document.createElement('canvas').getContext('2d');
  probe.drawImage(canvas,0,0,32,32);
  const colors = new Set(new Uint32Array(probe.getImageData(0,0,32,32).data.buffer));
  const [x,z] = worldPoint(position);
  if (!trip.loaded || !window.omittedText || colors.size < 32 || renderer.getContext().isContextLost() ||
      eye.position.distanceTo(new T.Vector3(x,1.62,z)) > .001 || eye.rotation.y !== -h) throw Error('Invalid view');
  return canvas.toDataURL('image/jpeg',.9).split(',')[1];
}

async function main() {
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    const errors = [], frames = new Map(), rows = [];
    page.on('pageerror',e => errors.push(e.message));
    await page.route('**/*',route => {
      const req = route.request();
      if (req.url() === 'http://localhost/') return route.fulfill({path:'public/index.html'});
      if (req.url() === 'http://localhost/kachiguda.json') return route.fulfill({path:'public/kachiguda.json'});
      return ['script','stylesheet'].includes(req.resourceType()) ? route.continue() : route.abort();
    });
    await page.addInitScript(() => {
      window.omittedText = 0;
      for (const method of ['fillText','strokeText']) CanvasRenderingContext2D.prototype[method] = () => window.omittedText++;
      let seed = 165;
      Math.random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/2**32;
    });
    await page.goto('http://localhost/');
    const {timestamp,sites} = await page.evaluate(prepare);
    for (const {segment,metresFromNode,position,d,h} of sites) {
      for (const direction of ['forward','reverse']) {
        const angle = direction === 'forward' ? h : h+Math.PI;
        const jpeg = await page.evaluate(capture,{position,d,h:angle});
        const file = `${String(rows.length+1).padStart(2,'0')}.jpg`;
        assert(!frames.has(jpeg),`Duplicate frame: ${file}`);
        frames.set(jpeg,file);
        rows.push({file,segment,direction,lon:+position[0].toFixed(6),lat:+position[1].toFixed(6),
          bearing:+((angle*180/Math.PI+360)%360).toFixed(1),metresFromNode});
      }
    }
    assert.deepEqual(errors,[]);
    fs.mkdirSync(out,{recursive:true});
    for (const [jpeg,file] of frames) fs.writeFileSync(`${out}/${file}`,Buffer.from(jpeg,'base64'));
    fs.writeFileSync(`${out}/key.json`,JSON.stringify({timestamp,rows},null,2)+'\n');
    console.table(rows);
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
