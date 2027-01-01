// node tools/metro-supports.cjs [--capture BASE_SHA] with Chrome and playwright-core (#263).
// Estimated Metro supports must stand clear of every carriageway and stop a car driven into them.
// --capture saves matched driver-seat views from BASE_SHA (before) and the working tree (after).
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {mkdirSync, readFileSync} = require('node:fs');
const {chromium} = require('playwright-core');
const {gameServer} = require('./game-fixture.cjs');

const argv = process.argv.slice(2), base = argv.includes('--capture') ? argv[argv.indexOf('--capture') + 1] : null;
const out = 'docs/review/metro-supports';
const html = readFileSync('public/index.html', 'utf8');
const corridors = [...html.matchAll(/corridor\((0x[0-9a-f]+),\d+,(\[\[.*?\]\]),/g)].map(m => ({color: m[1], track: JSON.parse(m[2]).map(([x, y]) => [78.4 + x / 1e6, 17.3 + y / 1e6])}));
// Southbound carriageway 312540040 under the Green Line (#226), nearside lane, facing travel.
const views = [[78.489181, 17.391151, 192.8, '25'], [78.489259, 17.391492, 191.5, '50'], [78.489332, 17.391833, 191.5, '75']];

async function open(browser, url, options) {
  const page = await browser.newPage(options), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    let seed = 263;
    Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32;
  });
  await page.goto(url);
  await page.evaluate(() => enterMap(0));
  await page.locator('.miniTrip').first().waitFor();
  await page.locator('.miniTrip').nth(0).locator('.primary').click();
  await page.waitForFunction(() => trip?.loaded, null, {timeout: 60000});
  return {page, errors};
}

const place = ([lon, lat, bearing]) => {
  const r = trip, [x, z] = worldPoint([lon, lat]), h = bearing * PI / 180;
  Object.assign(r, {position: [lon, lat], x, z, heading: h, v: 0, gas: false, brake: false, steer: 0, camera: 1, look: 0, walking: false, tilePos: [x, z], refresh: 0});
  buildStreets(x, z); r.loaded = true; r.lastBuild = clock; dirtyCity = false; clock += 1;
  streetFrame();
};

async function check(browser, url) {
  const {page, errors} = await open(browser, url, {viewport: {width: 1280, height: 800}});
  const result = await page.evaluate(corridors => {
    let spots = 0, inLane = 0, placed = 0, skipped = 0, worst = Infinity, centres = 0;
    const seen = new Set();
    for (const {track} of corridors) {
      for (let i = 1; i < track.length; i++) {
        const [a, b] = [track[i - 1], track[i]], steps = Math.max(1, Math.ceil(hypot((b[0] - a[0]) * trip.east, (b[1] - a[1]) * 111195) / 150));
        for (let j = 0; j < steps; j++) {
          const pos = [a[0] + (b[0] - a[0]) * j / steps, a[1] + (b[1] - a[1]) * j / steps];
          if (!inNeighborhood(pos)) continue;
          const [x, z] = worldPoint(pos);
          trip.position = pos; buildStreets(x, z); centres++;
          const lanes = trip.driveways, gap = (px, pz) => Math.min(...lanes.map(s => closestOn(s, px, pz).d - s.w / 2));
          for (const s of district.userData.supports) {
            const {x: sx, z: sz} = metroPoint(s.spans, s.d), key = `${s.height}:${Math.round(s.d)}`;
            if (hypot(sx - x, sz - z) > 120 || seen.has(key)) continue;
            seen.add(key); spots++;
            if (gap(sx, sz) < 1) inLane++;
            const mine = trip.pillars.filter(p => hypot(p.x - sx, p.z - sz) < 16);
            mine.length ? placed++ : skipped++;
          }
          for (const p of trip.pillars) worst = Math.min(worst, gap(p.x, p.z));
        }
      }
    }
    return {centres, spots, inLane, placed, skipped, worst: +worst.toFixed(2)};
  }, corridors);
  // Drive into a support on open ground in Explore: it must stop the car with the pillar notice.
  const crash = await page.evaluate(() => {
    const r = trip, {w, d} = streetCar.userData;
    for (const p of trip.pillars) {
      for (let k = 0; k < 8; k++) {
        const h = k * PI / 4, back = 1 + d / 2 + .3, x = p.x - sin(h) * back, z = p.z + cos(h) * back;
        Object.assign(r, {explore: true, memory: false, walking: false, x, z, heading: h, v: 5, steer: 0});
        const road = nearestSegment(r.driveways, x, z, h);
        if (!road || road.gap < 0 || openGround(r, x, z, h, road) !== 'open') continue;
        const before = [r.x, r.z];
        for (let i = 0; i < 6; i++) { r.v = 5; driveTrip(.05); }
        return {surface: r.surface, moved: +hypot(r.x - before[0], r.z - before[1]).toFixed(2), reach: +(hypot(r.x - p.x, r.z - p.z)).toFixed(2), notice: $('vehicleStatus')?.textContent || ''};
      }
    }
    return null;
  });
  assert.deepEqual(errors, []);
  await page.close();
  return {...result, crash};
}

async function capture(browser, url, label) {
  mkdirSync(out, {recursive: true});
  for (const [device, options] of [['desktop', {viewport: {width: 1280, height: 800}}], ['pixel7', {viewport: {width: 412, height: 839}, isMobile: true, hasTouch: true}]]) {
    const {page, errors} = await open(browser, url, options);
    for (const view of views) {
      if (device === 'pixel7' && view[3] !== '50') continue;
      await page.evaluate(place, view);
      await page.waitForTimeout(400);
      await page.screenshot({path: `${out}/${device}-south-${view[3]}-${label}.jpg`, type: 'jpeg', quality: 78});
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
}

(async () => {
  const before = base && execFileSync('git', ['show', `${base}:public/index.html`], {maxBuffer: 1 << 26}).toString();
  const server = gameServer(before ? {'/before': before} : {});
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
  const url = `http://127.0.0.1:${server.address().port}/`;
  try {
    const r = await check(browser, url);
    console.log(r);
    assert(r.spots > 20, 'sampled too few supports');
    assert(r.inLane > 0, 'fixture no longer has estimated spots on a carriageway');
    assert(r.worst >= 1, `a placed support is ${r.worst} m from a carriageway edge`);
    assert(r.skipped <= r.spots * .05, `${r.skipped} of ${r.spots} supports left out`);
    assert(r.crash, 'no support reachable on open ground');
    assert.equal(r.crash.surface, 'pillar');
    assert(r.crash.reach > 1, 'car drove into the support');
    console.log(`#263 ${r.placed}/${r.spots} supports clear of carriageways (${r.inLane} estimated spots were on one, ${r.skipped} left out); Explore stops at pillar after ${r.crash.moved} m`);
    if (base) {
      await capture(browser, `${url}before`, 'before');
      await capture(browser, url, 'after');
      console.log(`Captured ${out} (before ${base})`);
    }
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
