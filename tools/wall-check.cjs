// Isolated Chrome contexts only. No test switch or fixture files in public/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright-core');
const example = require('../docs/review/facades/result/manifest.json');
const id = `${example.wall.way}-${example.wall.edge}`;
const origin = 'http://127.0.0.1:4389';

async function run(browser, mobile) {
  const page = await browser.newPage({viewport:mobile ? {width:390,height:844} : {width:1366,height:768}, hasTouch:mobile});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let manifest = example, jpegRequests = 0, missing = false;
  await page.route(`${origin}/**`, route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({path:'public/index.html'});
    if (path === '/kachiguda.json') return route.fulfill({path:'public/kachiguda.json'});
    if (path === `/facades/${id}/manifest.json`) return route.fulfill({json:manifest});
    if (path === `/facades/${id}/wall.jpg`) {
      jpegRequests++;
      if (!missing) return route.fulfill({path:'docs/review/facades/result/wall.jpg'});
    }
    return route.fulfill({status:404});
  });
  await page.addInitScript(() => {
    let seed = 13;
    Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32;
  });
  await page.goto(origin);
  await page.evaluate(async ([lon,lat,heading]) => {
    $('local').hidden = false;
    await loadMapLibrary();
    await loadNeighborhood();
    city = {on(){},jumpTo(){},querySourceFeatures:()=>[]};
    trip = routeSnapshot(localRides.find(spec => spec[0] === 'stationMarket'));
    Object.assign(trip,{east:111195*Math.cos(trip.points[0][1]*Math.PI/180),position:[lon,lat],
      heading:heading*Math.PI/180,d:0,walking:true,camera:1,look:0,stride:0,steer:0,travel:0,v:0,park:{x:-10000,z:-10000,h:0}});
    streetModels();
    photoModels.forEach(m=>streetScene.remove(m));
    streetFleet.forEach(t => t.g.visible = false);
    clock = 1;
  }, example.wall.camera);
  async function load() {
    return page.evaluate(async id => {
      await loadFacades(localMap,[id]);
      return localMap.facades.size;
    },id);
  }
  async function frame() {
    return page.evaluate(() => {
      clock = localMap.facades.size ? 2 : 1;
      streetFrame();
      if (!trip.loaded || renderer.getContext().isContextLost()) throw Error('No street frame');
      return renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1];
    });
  }
  const before = await frame();
  assert.equal(await load(),0,'synthetic manifest');
  // Mock the provider fields in memory only. No Commons file is fetched or claimed.
  const mock = structuredClone(example);
  Object.assign(mock.source,{kind:'commons-photo',item:'https://commons.wikimedia.org/wiki/File:TEST_ONLY_SYNTHETIC.jpg'});
  for (const mutate of [m=>m.wall.packTimestamp='old',m=>m.wall.edgeDm[0][0]++,m=>m.wall.edge++,
    m=>m.wall.way++,m=>m.wall.leftDm=m.wall.rightDm,m=>m.wall.widthM++,m=>m.source.review.privacy=false,
    m=>m.cornersPx.reverse(),m=>m.wall.camera[2]=0,m=>m.texture.sizePx[0]++,m=>m.texture.uvTL_TR_BR_BL.reverse(),
    m=>m.texture.file='../other.jpg',m=>m.licenseUrl='javascript:void(0)',m=>m.wall.credit='unknown']) {
    manifest = structuredClone(mock);
    mutate(manifest);
    assert.equal(await load(),0,String(mutate));
  }
  assert.equal(jpegRequests,0);
  manifest = structuredClone(mock);
  manifest.texture.sha256 = '0'.repeat(64);
  assert.equal(await load(),0,'digest mismatch');
  manifest = mock;
  missing = true;
  assert.equal(await load(),0,'missing JPEG');
  assert.equal(jpegRequests,2);
  assert.ok(before === await frame(),'fallback must preserve the original frame');
  missing = false;
  assert.equal(await load(),1);
  const after = await frame();
  assert.ok(before !== after,'fixture should change street pixels');
  const details = await page.evaluate(({way,edge}) => {
    const face = localMap.facades.get(way).edges.get(edge);
    const meshes = district.children.filter(m=>m.material===face.material);
    const credit = $('photoInfo').parentElement.lastElementChild;
    return {count:meshes.length,uv:Array.from(meshes[0].geometry.attributes.uv.array),
      text:credit.textContent,links:Array.from(credit.querySelectorAll('a'),a=>a.href)};
  },mock.wall);
  assert.equal(details.count,1);
  assert.deepEqual(details.uv,[0,1,1,1,0,0,0,0,1,1,1,0]);
  assert.deepEqual(details.links,[mock.source.item,mock.licenseUrl,mock.wall.copyright]);
  for(const field of [mock.source.author,mock.source.notices,mock.changes,mock.wall.credit]) assert.ok(details.text.includes(field));
  assert.deepEqual(errors,[]);
  if (process.argv.includes('--images')) {
    for(const [label,data] of Object.entries({before,after})) {
      fs.writeFileSync(`docs/review/wall-runtime/${mobile?'mobile-':''}${label}.jpg`,Buffer.from(data,'base64'));
    }
  }
  console.log(mobile?'Phone':'Desktop', 'fallback, reviewed edge, UVs and credits passed');
  await page.close();
}

(async()=>{
  const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {await run(browser,false);await run(browser,true)} finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
