const fs = require('node:fs');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright-core');

// Runs before game textures are drawn, in a fresh browser context only.
function blindMode() {
  window.omittedText = 0;
  for (const method of ['fillText', 'strokeText']) {
    CanvasRenderingContext2D.prototype[method] = () => { window.omittedText++; };
  }
  let seed = 13;
  Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32;
}

async function prepare({full,recognition}) {
  $('local').hidden = false; // pause the garage render loop
  await loadMapLibrary();
  const data = await loadNeighborhood();
  if (!data) throw Error('Missing neighborhood extract');
  city = { on() {}, jumpTo() {}, querySourceFeatures: () => [] };
  trip = routeSnapshot(localRides.find(spec => spec[0] === 'stationMarket'));
  const { points, distances, length, turns } = trip;
  const decisions = turns.filter(t => t.ask);
  if (decisions.length !== 12 || !(length > 3500 && length < 3540) ||
      distances.some((d,i) => !Number.isFinite(d) || (i && d <= distances[i-1])) ||
      turns.some((t,i) => !distances.includes(t.at) || (i && t.at <= turns[i-1].at))) {
    throw Error('Unexpected stationMarket length, segment or decision sequence');
  }
  Object.assign(trip, { east: 111195 * Math.cos(points[0][1] * Math.PI / 180),
    position: points[0], d: 0, walking: true, camera: 1, look: 0, stride: 0,
    steer: 0, travel: 0, v: 0, park: {x: -10000, z: -10000, h: 0} });
  streetModels();
  streetFleet.forEach(t => t.g.visible = false);
  clock = 1;

  // Check the baked surface independently of the route's own road overlay.
  const project = nearbyData(trip).project;
  const triangles = data.asphalt.map(t => t.map(project));
  function covers([x,z]) {
    return triangles.some(([a,b,c]) => {
      const cross = (p,q) => (q[0]-p[0])*(z-p[1]) - (q[1]-p[1])*(x-p[0]);
      const u = cross(a,b), v = cross(b,c), w = cross(c,a);
      return Math.abs(u+v+w) > 1e-8 && (Math.min(u,v,w) >= -1e-8 || Math.max(u,v,w) <= 1e-8);
    });
  }
  const gaps = [];
  let previous;
  for (let i = 0; i <= Math.ceil(length); i++) {
    const d = Math.min(i,length), pos = locationAt(d), p = worldPoint(pos);
    if (!p.every(Number.isFinite) || (previous && Math.hypot(p[0]-previous[0],p[1]-previous[1]) > 1.01)) {
      throw Error(`Route jump at ${d} m`);
    }
    previous = p;
    if (!inNeighborhood(pos) || !covers(p)) {
      if (gaps.at(-1)?.end === i-1) gaps.at(-1).end = i;
      else gaps.push({start:i, end:i});
    }
  }
  const views = [];
  function view(id, pos, a, b, d = 0) {
    if (!inNeighborhood(pos)) throw Error(`Outside extract: ${id}`);
    const h = Math.atan2(b[0]-a[0], a[1]-b[1]);
    views.push({id, pos, h, d});
  }
  function along(d, direction) {
    view(`${d}m-${direction > 0 ? 'out' : 'back'}`, locationAt(d),
      worldPoint(locationAt(d-3*direction)), worldPoint(locationAt(d+3*direction)), d);
  }
  for (let d = 0; d <= 500; d += 100) along(d, 1);
  along(0, -1);
  if (recognition) along(300, -1);
  for (const id of recognition ? [28110954, 28110959, 281764070] : [28110954, 28110959]) {
    const road = data.roads.find(r => r[0] === id && !r[2] && r[5] === 'residential' && !r[6]);
    if (!road) throw Error(`Review ordinary lane ${id}`);
    const line = road[1].map(project), i = Math.floor(line.length/2);
    const a = line[i-1], b = line[i];
    const pos = [points[0][0]+(a[0]+b[0])/2/trip.east, points[0][1]-(a[1]+b[1])/2/111195];
    view(`way-${id}`, pos, a,b);
    if (recognition && id === 28110959) view(`way-${id}-back`, pos, b,a);
  }
  // Sample ordinary streets across the mapped ward, not just the curated route.
  const sampled = new Set();
  for (const [id,line,,width,,kind,restricted] of data.roads) {
    if(kind!=='residential'||restricted||width<3)continue;
    const i=Math.floor(line.length/2),mid=line[i];
    if(!data.ward.polygons.some(([shell,...holes])=>containsPoint(shell,...mid)&&!holes.some(h=>containsPoint(h,...mid))))continue;
    const cell=`${Math.floor(mid[0]/5000)},${Math.floor(mid[1]/5000)}`;
    if(sampled.has(cell))continue;
    const a=project(line[i-1]),b=project(mid);if(Math.hypot(b[0]-a[0],b[1]-a[1])<3)continue;
    sampled.add(cell);
    view(`ward-${id}`, [data.origin[0]+mid[0]*.1/data.east,data.origin[1]-mid[1]*.1/111195],a,b);
  }
  if(sampled.size<4)throw Error('Too few ward street samples');
  if (full) for (const t of decisions) for (const dir of [1,-1]) along(Math.round(t.at)-8*dir, dir);
  const wardBench=['ward-28110312','ward-142301215'];
  if(recognition&&!wardBench.every(id=>views.some(v=>v.id===id))) throw Error('Review fixed ward benchmark samples');
  return {source: data.source, timestamp: data.timestamp, length, decisions: decisions.map(t => t.at), gaps,
    views: recognition ? views.filter(v => !v.id.startsWith('ward-')||wardBench.includes(v.id)) : views};
}

function capture({id, pos, h, d}) {
  Object.assign(trip, {position: pos, heading: h, d, loaded: false, lastBuild: -100});
  const start = performance.now();
  streetFrame();
  const canvas = renderer.domElement;
  const probe = document.createElement('canvas').getContext('2d');
  probe.drawImage(canvas, 0, 0, 32, 32);
  const colors = new Set(new Uint32Array(probe.getImageData(0,0,32,32).data.buffer));
  if (!trip.loaded || !window.omittedText || eye.position.y !== 1.62 || colors.size < 32 || renderer.getContext().isContextLost()) {
    throw Error(`Invalid street frame: ${id}`);
  }
  return {ms: Math.round(performance.now()-start), jpeg: canvas.toDataURL('image/jpeg', .9).split(',')[1]};
}

async function main() {
  const profile = process.argv[2] || 'laptop';
  const [width,height] = {laptop:[1366,768], phone:[390,844], tablet:[820,1180], recognition:[960,540]}[profile];
  const recognition=profile==='recognition',full=process.argv.includes('--full')&&!recognition;
  const revision = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  fs.mkdirSync('node_modules/.street-check', {recursive:true});
  const out = fs.mkdtempSync(`node_modules/.street-check/${profile}-`);
  const server = http.createServer((req,res) => {
    const file = req.url === '/' ? 'index.html' : req.url === '/kachiguda.json' ? 'kachiguda.json' : null;
    if (!file) return res.writeHead(404).end();
    res.setHeader('Content-Type', file.endsWith('json') ? 'application/json' : 'text/html; charset=utf-8');
    fs.createReadStream(`public/${file}`).pipe(res);
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
    const page = await browser.newPage({viewport:{width,height}, hasTouch: profile !== 'laptop'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    if (recognition) await page.route(/^https?:\/\//,route=>{
      const {hostname}=new URL(route.request().url());
      return ['127.0.0.1','cdn.jsdelivr.net'].includes(hostname)?route.continue():route.abort();
    });
    await page.addInitScript(blindMode);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const report = await page.evaluate(prepare,{full,recognition});
    const frames = new Set();
    for (const [i,view] of report.views.entries()) {
      const {jpeg,ms} = await page.evaluate(capture,view);
      if (frames.has(jpeg)) throw Error(`Repeated frame at ${view.id}`);
      frames.add(jpeg);
      view.file = `${String(i+1).padStart(2,'0')}.jpg`;
      view.ms = ms;
      fs.writeFileSync(`${out}/${view.file}`,Buffer.from(jpeg,'base64'));
    }
    Object.assign(report,{revision,chrome:browser.version(),width,height,errors});
    fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));
    console.log(out, report.chrome, report.length, 'm; gaps:',report.gaps,'frame ms:',report.views.map(v=>v.ms));
    if (errors.length) throw Error(errors.join('; '));
    if (report.gaps.length) process.exitCode = 1;
  } finally {
    server.close();
    await browser?.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
