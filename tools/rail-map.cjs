// Run with Chrome and playwright-core. Optional: --capture BASE_SHA or --capture-pillars BASE_SHA
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdirSync, readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { chromium } = require('playwright-core');

const pillars = process.argv[2] === '--capture-pillars';
const capture = pillars || process.argv[2] === '--capture';
const before = capture && execFileSync('git', ['show', `${process.argv[3]}:public/index.html`], { maxBuffer: 4_000_000 });
const out = pillars ? 'docs/review/metro-pillars' : 'docs/review/rail-map';
const sites = [
  ['kachiguda', [78.498936, 17.38936], 'Indian Railways', [232, 194, 145]],
  ['sultan-bazar', [78.484024, 17.384447], 'Green Line Metro', [105, 229, 187]],
  ['gandhi-bhavan', [78.4731, 17.386107], 'Red Line Metro', [255, 144, 150]],
];
const server = createServer((req, res) => {
  const data = req.url === '/kachiguda.json';
  res.setHeader('Content-Type', data ? 'application/json' : 'text/html; charset=utf-8');
  res.end(data ? readFileSync('public/kachiguda.json') : req.url === '/before' ? before : readFileSync('public/index.html'));
});

async function check(browser, mobile, base = false) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/${base ? 'before' : ''}`);
    await page.getByRole('button', { name: /Start ride/ }).click();
    await page.waitForFunction(() => trip?.loaded && trip.mapStreets.length, null, { timeout: 60_000 });
    const map = page.locator('#exploreMap');
    if (mobile && (!base || pillars)) {
      // Phone rides hide the corner map; players open it from the Ride menu (#156).
      assert.equal(await map.isVisible(), false);
      await page.getByRole('button', { name: 'Ride menu' }).tap();
      await page.getByRole('button', { name: 'Street map', exact: true }).tap();
      assert.equal(await map.getAttribute('aria-expanded'), 'true');
    } else if (!mobile) {
      const rect = await map.boundingBox();
      assert(rect.y <= 12 && viewport.width - rect.x - rect.width <= 13, JSON.stringify(rect));
    }
    for (const [slug, pos, name, rgb] of mobile && !pillars ? sites.slice(0, 1) : sites) {
      const pixels = await page.evaluate(({ pos, rgb }) => {
        const [x,z] = worldPoint(pos);
        Object.assign(trip, { x, z, position: pos, heading: 0, v: 0, refresh: 0, loaded: false, lastBuild: -100 });
        streetFrame();
        drawExploreMap(trip, x, z);
        // Count track-colored pixels below the legend and above the captions.
        const data = dashboardMap.getContext('2d').getImageData(0, 145, 720, 331).data;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (rgb.every((channel, j) => data[i+j] === channel)) count++;
        }
        return count;
      }, { pos, rgb });
      const label = await map.getAttribute('aria-label');
      if (base && !pillars) {
        assert.equal(pixels, 0, `${slug}: baseline track pixels`);
      } else {
        assert(pixels > 100, `${slug}: only ${pixels} track pixels`);
        assert.match(label, new RegExp(`Rail: ${name}\\.`));
        assert.doesNotMatch(label, /Master Bakers|Ranadeep/i);
      }
      const note = /Estimated pillars · IDs unverified/;
      if (!base && name.endsWith('Metro')) assert.match(label, note);
      else assert.doesNotMatch(label, note);
      if (capture && (!pillars || slug === 'sultan-bazar')) {
        const suffix = `${mobile ? 'phone-' : ''}${base ? 'before' : 'after'}`;
        await (mobile ? page : map).screenshot({ path: `${out}/${slug}-${suffix}.jpg`, quality: 88 });
      }
      console.log(`${slug} ${mobile ? 'phone' : 'desktop'}${base ? ' before' : ''}: ${pixels} track pixels`);
    }
    if (mobile && !base) {
      const expanded = await map.boundingBox();
      await map.tap({ position: { x: expanded.width - 20, y: expanded.height - 20 } });
      assert.equal(await map.getAttribute('aria-expanded'), 'false');
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

server.listen(0, '127.0.0.1', async () => {
  let browser;
  try {
    if (capture) mkdirSync(out, { recursive: true });
    browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
    await check(browser, false);
    await check(browser, true);
    if (capture) {
      await check(browser, false, true);
      await check(browser, true, true);
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
