// Run from the repository root. Only synthetic WebGL pixels go into the sheets.
const fs = require('node:fs');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright-core');

const compare = process.argv[2] === '--compare';
const base = compare && execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4_000_000});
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

function capture({position,target,expectedNames,sharedWay}) {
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
  if (!expectedNames.every(name => trip.placeNodes.some(place => place.name === name))) throw Error('Missing mapped worship point');
  const {project} = nearbyData(trip);
  const outline = JSON.stringify(sharedWay.map(project));
  if (!trip.solid.some(ring => JSON.stringify(ring) === outline)) throw Error('Missing shared outline');
  let namedFacade = false;
  district.traverse(obj => { if (obj.userData.osmBuilding === 351125336) namedFacade = true; });
  const inferredTower = !!district.getObjectByName(expectedNames[0]);
  return {heading, pitch:eye.rotation.x, verticalFov:eye.fov, inferredTower, namedFacade, image:canvas.toDataURL()};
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
    if (req.url === '/base' && base) {
      return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(base);
    }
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
    let framesChecked = 0;
    const out = 'docs/review/temples';
    const expectedNames = sites.map(id => data.places.find(p => p[5]?.id === id)[2]);
    const sharedWay = data.buildings.find(b => b[0] === 351125336)[1];
    const cases = compare ? [['street-before',true,true],['street-after',true,false]] : [['labelled',false,false],['label-free',true,false]];
    for (const [mode,blind,isBase] of cases) {
      const page = await browser.newPage({viewport:{width:720,height:405}});
      const errors = [];
      page.on('pageerror',e => errors.push(e.message));
      await page.addInitScript(blind => {
        let seed = 13;
        Math.random = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0)/2**32;
        if (blind) {
          window.omittedText = 0;
          for (const method of ['fillText','strokeText']) CanvasRenderingContext2D.prototype[method] = () => {};
        }
      },blind);
      await page.route('https://upload.wikimedia.org/**',route => route.abort());
      await page.goto(`http://127.0.0.1:${server.address().port}/${isBase ? 'base' : ''}`);
      await page.evaluate(prepare);
      let inferred = 0;
      const frames = [],seen = new Set();
      for (const view of views) {
        const {image,inferredTower,namedFacade,...pose} = await page.evaluate(capture,{...view,expectedNames,sharedWay});
        if (inferredTower || namedFacade) inferred++;
        if (seen.has(image)) throw Error(`Duplicate frame: ${mode} ${view.id}`);
        seen.add(image);
        frames.push(image);
        if (mode === cases[0][0]) console.log(JSON.stringify({...view,...pose}));
      }
      if (isBase ? inferred === 0 : inferred !== 0) throw Error(`Unexpected named street geometry: ${mode} ${inferred}/${views.length}`);
      if (compare) {
        fs.mkdirSync(out,{recursive:true});
        const jpeg = await page.evaluate(sheet,{frames,columns:sites.length});
        fs.writeFileSync(`${out}/${mode}.jpg`,Buffer.from(jpeg,'base64'));
      }
      if (errors.length) throw Error(errors.join('; '));
      await page.close();
      framesChecked += seen.size;
      console.log(`${mode}: ${inferred}/${views.length} views with inferred named street geometry; both worship points and the shared outline retained`);
    }
    console.log(`${framesChecked} frames checked`);
  } finally {
    await browser?.close();
    server.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
