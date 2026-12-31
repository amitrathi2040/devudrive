// Local release rehearsal. See docs/release-checks.md for dependencies and scope.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {tmpdir} = require('node:os');
const {pathToFileURL} = require('node:url');
const {chromium, firefox, webkit} = require('playwright-core');

const read = file => fs.readFileSync(file, 'utf8');
const html = read('public/index.html');
const three = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';
const modules = process.env.RELEASE_MODULES || 'node_modules';
function asset(name, version, file) {
  const dir = path.join(modules, name);
  assert.equal(JSON.parse(read(path.join(dir, 'package.json'))).version, version);
  return read(path.join(dir, file));
}
const engine = asset('three', '0.160.0', 'build/three.min.js');

function packageRide() {
  let result = html;
  function replaceOnce(token, value) {
    assert.equal(result.split(token).length, 2, `Expected one ${token}`);
    result = result.replace(token, () => value);
  }
  const map = file => asset('maplibre-gl', '5.6.2', `dist/maplibre-gl.${file}`);
  const script = code => `<script>${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  assert(html.includes('maplibre-gl@5.6.2/dist/maplibre-gl'));
  const tag = html.match(/<script src="[^"]+"[^>]*><\/script>/)[0];
  assert(tag.includes(`src="${three}"`));
  replaceOnce(tag,
    script(engine) + `<style>${map('css')}</style>` + script(map('js')));
  // Keep the real MapLibre renderer and route layers, without requesting remote tiles.
  replaceOnce("'https://tiles.openfreemap.org/styles/liberty'",
    JSON.stringify({version:8, sources:{}, layers:[{id:'building', type:'background'}]}));
  const data = fs.readFileSync('public/kachiguda.json').toString('base64');
  replaceOnce("fetch('./kachiguda.json')", `fetch('data:application/json;base64,${data}')`);
  return result;
}

async function outage(browser, blockThree) {
  const page = await browser.newPage();
  const blocked = [];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^https?:/, route => {
    const url = route.request().url();
    if (url === 'https://release.invalid/') return route.fulfill({body:html, contentType:'text/html'});
    if (url === 'https://release.invalid/kachiguda.json') return route.fulfill({path:'public/kachiguda.json'});
    if (url === three && !blockThree) return route.fulfill({body:engine, contentType:'text/javascript'});
    blocked.push(url);
    return route.abort();
  });
  await page.goto('https://release.invalid/');
  if (blockThree) {
    assert(blocked.includes(three));
    await page.locator('#error').waitFor();
    const message = await page.innerText('#error');
    assert.match(message, /Three\.js didn’t load.*internet connection/);
    assert.equal(await page.getAttribute('#error', 'role'), 'alert');
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Try again');
    assert.deepEqual(errors, []);
    console.log('Three.js blocked:', message);
  } else {
    await page.getByRole('button', {name:/Start ride/}).click();
    await page.locator('#loadText').filter({hasText:'Map library unavailable'}).waitFor();
    assert(blocked.some(url => url.endsWith('/maplibre-gl.js')));
    assert.deepEqual(errors, []);
    console.log('MapLibre blocked:', await page.innerText('#loadText'));
  }
  await page.close();
}

async function pedals(page) {
  const session = await page.context().newCDPSession(page);
  const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', {type, touchPoints});
  const cover = await page.locator('#holdBrake').evaluate(button => {
    const r = button.getBoundingClientRect();
    return document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)?.id;
  });
  if (cover === 'cluster') {
    console.log('GAP brake center covered by cluster; dragging display up by touch');
    const {x,y,width,height} = await page.locator('#cluster').boundingBox();
    await touch('touchStart', {x:x+width/2, y:y+height/2});
    await touch('touchMove', {x:x+width/2, y:height});
    await touch('touchEnd');
  }
  for (const [id, key] of [['holdGas','gas'], ['holdBrake','brake']]) {
    await page.locator('#'+id).click({trial:true, timeout:5000});
    const box = await page.locator('#'+id).boundingBox();
    const point = {x:box.x+box.width/2, y:box.y+box.height/2};
    await touch('touchStart', point);
    await page.waitForFunction(k => trip[k], key);
    if (key === 'gas') await page.waitForFunction(() => trip.v > 0 && trip.travel > 0.5);
    await touch('touchEnd');
    await page.waitForFunction(k => !trip[k], key);
  }
  console.log('PASS touch: hold drive, move, release, hold brake, release');
}

async function check(type, file) {
  const chrome = type === chromium;
  const browser = await type.launch(chrome ? {channel:'chrome', args:['--enable-unsafe-swiftshader']} : {});
  try {
    console.log(chrome ? 'Chrome' : type.name(), browser.version(), '1024 x 768');
    const page = await browser.newPage({hasTouch:chrome, viewport:{width:1024,height:768}, offline:true});
    const errors = [];
    page.on('pageerror', e => { console.error(e.message); errors.push(e.message); });
    await page.route(/^https?:/, route => route.abort());
    await page.goto(file);
    const before = await page.evaluate(() => save.sound);
    await page.getByRole('button', {name:'Settings'}).click();
    await page.getByRole('button', {name:/Engine & road audio/}).click();
    await page.reload();
    assert.equal(await page.evaluate(() => save.sound), !before);
    await page.getByRole('button', {name:/Start ride/}).click();
    await page.waitForFunction(() => state === 'ride' && trip.loaded && localMap?.cells.size);
    if (chrome) await pedals(page);
    else {
      await page.keyboard.down('ArrowUp');
      await page.waitForFunction(() => trip.v > 0 && trip.travel > 0.5);
      await page.keyboard.up('ArrowUp');
    }
    assert.deepEqual(errors, []);
    console.log('PASS offline file: audio setting reload, indexed ward, default ride movement');
    await page.close();
    if (chrome) {
      await outage(browser, true);
      await outage(browser, false);
    }
  } finally { await browser.close(); }
}

async function main() {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'release-'));
  try {
    const file = path.join(dir, 'ride.html');
    fs.writeFileSync(file, packageRide());
    for (const type of [chromium, firefox, webkit]) await check(type, pathToFileURL(file).href);
  } finally { fs.rmSync(dir, {recursive:true, force:true}); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
