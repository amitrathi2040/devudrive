// Chrome + playwright-core. Pass a baseline SHA to capture matching outage views.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {readFileSync} = require('node:fs');
const {chromium} = require('playwright-core');
const baseline = process.argv[2];
const current = readFileSync('public/index.html');
const before = baseline && execFileSync('git', ['show', `${baseline}:public/index.html`]);

async function test(browser, phone) {
  const name = phone ? 'phone' : 'desktop';
  const viewport = phone ? {width:390,height:844} : {width:1280,height:720};
  const page = await browser.newPage({viewport, isMobile:phone, hasTouch:phone});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let body = before || current, blocked = true, attempts = 0;
  const url = 'http://127.0.0.1/';
  await page.route(url, route => route.fulfill({body, contentType:'text/html'}));
  await page.route('**/three.min.js', route => {
    attempts++;
    return blocked ? route.abort() : route.continue();
  });
  const capture = stage => page.screenshot({path:`docs/review/three-retry/${name}-${stage}.png`});
  if (before) {
    await page.goto(url);
    assert.match(await page.innerText('#error'), /Vector3/);
    await capture('before');
    errors.length = attempts = 0;
    body = current;
  }
  const retry = page.getByRole('button', {name:'Try again'});
  async function outage() {
    await retry.waitFor();
    assert.match(await page.innerText('#error'), /Three.js.*internet.*cdn.jsdelivr.net/);
    assert.doesNotMatch(await page.innerText('body'), /Vector3|TypeError|Loading/);
    assert.equal(await page.evaluate(() => typeof home), 'undefined');
    const box = await retry.boundingBox();
    assert(box.y >= 0 && box.y + box.height <= viewport.height);
  }
  async function again() {
    await Promise.all([page.waitForEvent('load'), phone ? retry.tap() : page.keyboard.press('Enter')]);
  }
  async function loaded() {
    await page.getByRole('button',{name:/Start ride/}).waitFor();
    assert(await page.isHidden('#error'));
    assert.equal(await retry.count(), 0);
    await page.getByRole('button', {name:'Settings'}).click();
    await page.getByRole('button', {name:/Engine & road audio/}).waitFor();
    assert.deepEqual(errors, []);
  }
  await page.goto(url);
  await outage();
  if (baseline) await capture('after');
  await again();
  await outage();
  assert.equal(attempts, 2);
  blocked = false;
  await again();
  await loaded();
  await page.goto(url);
  await loaded();
  assert.equal(attempts, 4);
  await page.close();
  console.log(`PASS ${name}: blocked twice, ${phone?'tap':'Enter'} retry, CDN recovery, normal load + Settings`);
}

(async () => {
  const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
  try { await test(browser, false); await test(browser, true); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
