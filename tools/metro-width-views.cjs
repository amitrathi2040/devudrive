// node tools/metro-width-views.cjs [OUT_DIR] with Chrome and playwright-core (#226).
// Matched driver-seat views on both one-way carriageways under the Green Line near Basant Talkies Road.
// Game renders of the checked-in OSM pack, not photographs or surveyed widths.
const assert = require('node:assert/strict');
const {mkdirSync, writeFileSync} = require('node:fs');
const {chromium} = require('playwright-core');
const {gameServer} = require('./game-fixture.cjs');

const out = process.argv[2] || 'docs/review/metro-widths';
const devices = {desktop: {viewport: {width: 1280, height: 800}}, pixel7: {viewport: {width: 412, height: 839}, isMobile: true, hasTouch: true, deviceScaleFactor: 1}};

async function main() {
  const server = gameServer();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader']});
  const rows = [];
  try {
    mkdirSync(out, {recursive: true});
    for (const [device, options] of Object.entries(devices)) {
      const page = await browser.newPage(options), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => {
        let seed = 226;
        Math.random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32;
      });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.evaluate(() => enterMap(0));
      const cards = page.locator('.miniTrip');
      await cards.first().waitFor();
      await cards.nth(0).locator('.primary').click();
      await page.waitForFunction(() => trip?.loaded, null, {timeout: 60000});
      const sites = await page.evaluate(() => {
        const {origin, east, roads} = localMap;
        const road = id => roads.find(r => r[0] === id)[1].map(([x, z]) => worldPoint([origin[0] + x / 10 / east, origin[1] - z / 10 / 111195]));
        const at = (pts, f) => {
          const len = pts.slice(1).map((b, i) => hypot(b[0] - pts[i][0], b[1] - pts[i][1]));
          let d = len.reduce((a, b) => a + b, 0) * f;
          for (let i = 0; i < len.length; i++) {
            if (d <= len[i]) { const t = d / len[i], a = pts[i], b = pts[i + 1]; return {x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: Math.atan2(b[0] - a[0], a[1] - b[1])}; }
            d -= len[i];
          }
        };
        const north = road(1318600447), south = road(312540040), result = [];
        for (const f of [.25, .5, .75]) {
          const n = at(north, f);
          // Matching point on the southbound way: nearest vertex-interpolated point to the northbound sample.
          let best = null;
          for (let g = 0; g <= 1.0001; g += .0025) { const s = at(south, Math.min(g, 1)); const gap = hypot(s.x - n.x, s.z - n.z); if (!best || gap < best.gap) best = {...s, gap}; }
          // India drives on the left: sit in the nearside (left) lane, 1.6 m left of each centreline.
          for (const [way, p] of [[1318600447, n], [312540040, best]]) {
            const x = p.x - cos(p.h) * 1.6, z = p.z - sin(p.h) * 1.6;
            result.push({way, fraction: f, x, z, h: p.h});
          }
        }
        return result;
      });
      for (const s of sites) {
        const view = await page.evaluate(({x, z, h}) => {
          const r = trip, pos = [r.points[0][0] + x / r.east, r.points[0][1] - z / 111195];
          Object.assign(r, {position: pos, x, z, heading: h, v: 0, gas: false, brake: false, steer: 0, camera: 1, look: 0, walking: false, tilePos: null, lastBuild: -100, refresh: 0});
          buildStreets(x, z); r.tilePos = [x, z]; r.lastBuild = clock; r.loaded = true; dirtyCity = false; clock += 1;
          streetFrame();
          return {lon: +pos[0].toFixed(6), lat: +pos[1].toFixed(6), bearing: +((h * 180 / PI + 360) % 360).toFixed(1)};
        }, s);
        await page.waitForTimeout(400);
        const file = `${device}-${s.way}-${Math.round(s.fraction * 100)}.jpg`;
        await page.screenshot({path: `${out}/${file}`, type: 'jpeg', quality: 78});
        rows.push({device, way: s.way, fraction: s.fraction, ...view, file});
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
    writeFileSync(`${out}/views.json`, JSON.stringify(rows, null, 1) + '\n');
    console.table(rows);
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
