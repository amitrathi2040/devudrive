// Run from the repository root. Only synthetic WebGL pixels go into the sheets.
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright-core');

const data = require('../public/kachiguda.json');
const sites = [2447311750, 2447312068];
// Fixed vertices on the same Station Road carriageway, ordered east to west.
const stops = [[29711,-10376], [29394,-10361], [29205,-10389], [28945,-10440]];
const road = data.roads.find(r => r[0] === 238196322 && r[2] === 'Kachiguda Station Road');
const views = [];
for (const [x,z] of stops) {
  if (!road?.[1].some(([a,b]) => a === x && b === z)) throw Error('Recheck Station Road poses');
  for (const id of sites) {
    const pin = data.places.find(p => p[5]?.id === id);
    if (pin?.[5].building !== 351125336 || pin[4] !== 'place_of_worship') throw Error(`Recheck ${id}`);
    const position = [data.origin[0]+x*.1/data.east, data.origin[1]-z*.1/111195];
    const target = [data.origin[0]+pin[0]*.1/data.east, data.origin[1]-pin[1]*.1/111195];
    views.push({id, position, target});
  }
}

async function prepare() {
  $('local').hidden = false;
  await loadMapLibrary();
  if (!await loadNeighborhood()) throw Error('Missing extract');
  city = {on() {}, jumpTo() {}, querySourceFeatures: () => []};
  trip = routeSnapshot(localRides.find(r => r[0] === 'stationMarket'));
  Object.assign(trip, {east:111195*Math.cos(trip.points[0][1]*Math.PI/180), position:trip.points[0],
    d:0, walking:true, camera:1, look:0, stride:0, steer:0, travel:0, v:0, park:{x:-10000,z:-10000,h:0}});
  streetModels();
  streetFleet.forEach(t => t.g.visible = false);
  clock = 1;
}

function capture({position,target}) {
  const [x,z] = worldPoint(position), [tx,tz] = worldPoint(target);
  const heading = Math.atan2(tx-x,z-tz);
  Object.assign(trip,{position,heading,loaded:false,lastBuild:-100});
  streetFrame();
  const canvas = renderer.domElement;
  const probe = document.createElement('canvas').getContext('2d');
  probe.drawImage(canvas,0,0,32,32);
  const colors = new Set(new Uint32Array(probe.getImageData(0,0,32,32).data.buffer));
  if (!trip.loaded || colors.size < 32 || renderer.getContext().isContextLost() ||
      eye.position.y !== 1.62 || eye.rotation.y !== -heading) throw Error('Invalid walking frame');
  return {heading, pitch:eye.rotation.x, verticalFov:eye.fov, image:canvas.toDataURL()};
}

async function sheet({frames,columns}) {
  const canvas = document.createElement('canvas');
  canvas.width = columns*innerWidth;
  canvas.height = frames.length/columns*innerHeight;
  const ctx = canvas.getContext('2d');
  for (const [i,src] of frames.entries()) {
    const img = new Image();
    img.src = src;
    await img.decode();
    ctx.drawImage(img,i%columns*innerWidth,Math.floor(i/columns)*innerHeight,innerWidth,innerHeight);
  }
  return canvas.toDataURL('image/jpeg',.92).split(',')[1];
}

async function main() {
  const server = http.createServer((req,res) => {
    const file = req.url === '/' ? 'index.html' : req.url === '/kachiguda.json' ? 'kachiguda.json' : null;
    if (!file) return res.writeHead(404).end();
    res.setHeader('Content-Type',file === 'index.html' ? 'text/html; charset=utf-8' : 'application/json');
    fs.createReadStream(`public/${file}`).pipe(res);
  });
  let browser;
  try {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
    browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
    console.log(browser.version(),data.timestamp);
    const seen = new Set();
    const output = {};
    for (const mode of ['before','after']) {
      const page = await browser.newPage({viewport:{width:720,height:405}});
      const errors = [];
      page.on('pageerror',e => errors.push(e.message));
      await page.addInitScript(blind => {
        let seed = 13;
        Math.random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/2**32;
        if (blind) for (const method of ['fillText','strokeText']) CanvasRenderingContext2D.prototype[method] = () => {};
      },mode === 'after');
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.evaluate(prepare);
      const frames = [];
      for (const view of views) {
        const {image,...pose} = await page.evaluate(capture,view);
        if (seen.has(image)) throw Error(`Duplicate frame: ${mode} ${view.id}`);
        seen.add(image);
        frames.push(image);
        if (mode === 'before') console.log(JSON.stringify({...view,...pose}));
      }
      output[mode] = await page.evaluate(sheet,{frames,columns:sites.length});
      if (errors.length) throw Error(errors.join('; '));
      await page.close();
    }
    if (process.argv.includes('--write')) {
      fs.mkdirSync('docs/review/temples',{recursive:true});
      for (const [mode,jpeg] of Object.entries(output)) fs.writeFileSync(`docs/review/temples/${mode}.jpg`,Buffer.from(jpeg,'base64'));
    }
    console.log(`${seen.size} unique frames`);
  } finally {
    await browser?.close();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
