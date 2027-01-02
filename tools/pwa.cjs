// Run with Chrome and playwright-core. Pass --capture to save review screenshots.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const {chromium, devices} = require('playwright-core');

const read = file => fs.readFileSync(path.join(__dirname, '../public', file));
const capture = process.argv.includes('--capture');
const baselineIndex = process.argv.indexOf('--baseline');
const output = path.join(__dirname, '../docs/review/pwa');
const config = JSON.parse(read('staticwebapp.config.json'));
const extraMime = {'.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml'};
const phone = devices['Pixel 7 landscape'];
const chromeOptions = {channel: 'chrome', args: ['--enable-unsafe-swiftshader']};
let release = 'first';
let baselineHtml;
let failPack = false;
let delayWorker = false;
const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1).replace(/(^|\/)$/, '$1index.html');
  try {
    if (failPack && name === 'street-names.json') {
      response.writeHead(503).end();
      return;
    }
    let body = name === 'index.html' && baselineHtml ? baselineHtml : read(name);
    if (name === 'sw.js') body = body.toString().replace('__DEVU_RELEASE__', release);
    if (name === 'index.html') body = body.toString().replace('<html ', `<html data-test-release="${release}" `);
    const ext = path.extname(name);
    const send = () => response.writeHead(200, {
      'Content-Type': config.mimeTypes[ext] || extraMime[ext],
      'Cache-Control': 'no-cache',
      ...config.routes.find(route => route.route === url.pathname)?.headers
    }).end(body);
    if (name === 'sw.js' && delayWorker) {
      const timer = setTimeout(send, 30_000);
      response.on('close', () => clearTimeout(timer));
    } else send();
  } catch (error) {
    if (error.code !== 'ENOENT') console.error(error);
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});

const shot = (page, name) => capture && page.screenshot({path: path.join(output, name), animations: 'disabled'});

async function startRide(page) {
  const start = Date.now();
  await page.getByRole('button', {name: /Start ride/}).click();
  await page.waitForFunction(() => state === 'ride' && trip.loaded && localMap?.cells.size, null, {timeout: 45_000});
  return Date.now() - start;
}

async function handbook(page) {
  await page.getByRole('button', {name: 'Controls', exact: true}).click();
  await page.getByRole('heading', {name: 'Driver handbook'}).waitFor();
}

async function firstRide(browser, url) {
  const context = await browser.newContext({...phone, reducedMotion: 'reduce'});
  try {
    await context.route('https://tiles.openfreemap.org/styles/liberty', route => route.fulfill({
      headers: {'Access-Control-Allow-Origin': '*'},
      json: {version: 8, sources: {}, layers: [{id: 'building', type: 'background'}]}
    }));
    const page = await context.newPage();
    await page.goto(url);
    const elapsed = await startRide(page);
    assert.equal(await page.evaluate(() => !!navigator.serviceWorker.controller), false);
    return elapsed;
  } finally {
    await context.close();
  }
}

async function main() {
  if (capture) fs.mkdirSync(output, {recursive: true});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(chromeOptions);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'devu-pwa-'));
  let context;
  try {
    if (baselineIndex !== -1) {
      const baseline = process.argv[baselineIndex + 1];
      assert.match(baseline, /^[0-9a-f]{7,40}$/);
      baselineHtml = execFileSync('git', ['show', `${baseline}:public/index.html`]);
      const before = await browser.newContext({...devices['iPhone 13']});
      const page = await before.newPage();
      await page.goto(url);
      await handbook(page);
      await shot(page, 'handbook-before.png');
      await before.close();
      const beforeTime = await firstRide(browser, url);
      baselineHtml = undefined;
      delayWorker = true;
      const afterTime = await firstRide(browser, url);
      delayWorker = false;
      console.log(`PASS first ride did not wait for the worker (local click to ready: ${baseline} ${beforeTime} ms, PWA ${afterTime} ms)`);
    }

    const ios = await browser.newContext({...devices['iPhone 13'], reducedMotion: 'reduce'});
    const tips = await ios.newPage();
    await tips.goto(url);
    await handbook(tips);
    await tips.getByText('In Safari, tap Share, then Add to Home Screen.').waitFor();
    await tips.getByText('Offline ride ready.').waitFor({timeout: 60_000});
    await shot(tips, 'handbook-ios-hint.png');
    await ios.close();

    // Chromium suppresses installability checks in incognito contexts.
    context = await chromium.launchPersistentContext(profile, {...chromeOptions, ...phone, reducedMotion: 'reduce'});
    const workerResponse = await context.request.get(`${url}sw.js`);
    assert.equal(workerResponse.headers()['cache-control'], 'no-cache');
    assert.equal(workerResponse.headers()['service-worker-allowed'], '/');
    assert.equal((await context.request.get(`${url}manifest.webmanifest`)).headers()['content-type'], 'application/manifest+json');
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, {timeout: 60_000});
    assert.deepEqual(await page.evaluate(() => caches.keys()), ['devu-drive-pwa-first']);
    assert.equal(await page.locator('#pwaUpdate').isVisible(), false, 'First install is not an update');

    const cdp = await context.newCDPSession(page);
    const {manifest, data} = await cdp.send('Page.getAppManifest');
    const {installabilityErrors} = await cdp.send('Page.getInstallabilityErrors');
    assert.deepEqual(installabilityErrors, []);
    assert.equal(manifest.name, 'Devu Drive');
    const declared = JSON.parse(data);
    assert.equal(declared.display, 'standalone');
    assert.equal(declared.orientation, 'landscape');
    assert.equal(manifest.startUrl, url);
    const outputLines = [
      `Chrome ${browser.version()} · Pixel 7 landscape emulation`,
      `Chrome Page.getAppManifest: ${manifest.name} · ${declared.display} · ${declared.orientation}`,
      `Chrome Page.getInstallabilityErrors: ${JSON.stringify(installabilityErrors)}`,
      'The initial online visit only opened the home screen; no ride had been started.'
    ];
    console.log(outputLines.join('\n'));

    await context.setOffline(true);
    await page.reload();
    const offlineTime = await startRide(page);
    await page.keyboard.down('ArrowUp');
    await page.waitForFunction(() => trip.travel > 0.5);
    await page.keyboard.up('ArrowUp');
    assert.equal(await page.locator('#pwaUpdate').isVisible(), false);
    await shot(page, 'offline-ride.png');
    console.log(`PASS offline reload and ride movement (${offlineTime} ms to ready)`);
    // Offline, an unknown page path still opens the cached game at / (#383).
    await page.goto(`${url}plan`);
    await page.waitForFunction(() => typeof state !== 'undefined' && state === 'home');
    assert.equal(new URL(page.url()).pathname, '/');
    console.log('PASS offline unknown path opens the game');
    await startRide(page);

    await context.setOffline(false);
    // Online, the worker leaves real folders with their own pages alone.
    const kit = await context.newPage();
    await kit.goto(`${url}recognition/`);
    assert.equal(await kit.evaluate(() => typeof state), 'undefined', '/recognition/ shows the benchmark, not the game');
    await kit.close();
    console.log('PASS online /recognition/ keeps its own page');

    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    release = 'broken';
    failPack = true;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'redundant') document.documentElement.dataset.rejectedUpdate = 'true';
        });
      }, {once: true});
      await registration.update();
    });
    await page.waitForFunction(() => document.documentElement.dataset.rejectedUpdate === 'true');
    assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).waiting), false);

    release = 'second';
    failPack = false;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
    assert.equal(await page.locator('#pwaUpdate').isVisible(), false, 'Do not prompt mid-ride');
    assert.equal(await page.locator('html').getAttribute('data-test-release'), 'first');
    await page.evaluate(() => leaveCity());
    await page.getByText('Update available').waitFor();
    await shot(page, 'update-prompt.png');
    await page.getByRole('button', {name: 'Reload', exact: true}).click();
    await page.waitForFunction(() => document.documentElement.dataset.testRelease === 'second');
    assert.deepEqual(await page.evaluate(() => caches.keys()), ['devu-drive-pwa-second']);
    assert.deepEqual(errors, []);
    console.log('PASS failed install retained the current build; update waited for Reload, then activated and retired older caches');

    if (capture) {
      const result = await browser.newPage({viewport: {width: 960, height: 260}});
      await result.setContent('<body style="margin:24px;background:#0b131e;color:#f7fafc;font:18px system-ui"><h1>Devu Drive | PWA installability</h1><pre style="line-height:1.8"></pre>');
      await result.locator('pre').evaluate((pre, lines) => {pre.textContent = lines.join('\n');}, outputLines);
      await shot(result, 'chrome-installability.png');
    }
  } finally {
    await context?.close();
    fs.rmSync(profile, {recursive: true, force: true});
    await browser.close();
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;})
  .finally(() => server.close());
