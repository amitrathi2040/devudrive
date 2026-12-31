// node tools/routes.cjs — requires playwright-core, installed Chrome and the game's JS CDN.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const server = http.createServer((req, res) => {
  const map = req.url === '/kachiguda.json';
  res.setHeader('Content-Type', map ? 'application/json' : 'text/html;charset=utf-8');
  fs.createReadStream(map ? 'public/kachiguda.json' : 'public/index.html').pipe(res);
});

async function setupRide(page, touch) {
  const key = code => page.keyboard.press(code);
  const start = page.getByRole('button', {name:/Start ride/});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await start.waitFor();
  await page.evaluate(()=>{window.pickerOpened=false;new MutationObserver(changes=>{if(!$('rides').hidden||changes.some(c=>c.oldValue===null))window.pickerOpened=true}).observe($('rides'),{attributes:true,attributeOldValue:true,attributeFilter:['hidden']})});
  assert.equal(await page.inputValue('#rideTo'), '-1');
  assert.equal(await page.isVisible('#stylePicks'), false);
  assert.ok(await page.locator('#menu').evaluate(menu => menu.scrollWidth <= menu.clientWidth));
  if (touch) {
    await page.getByLabel('Bicycle', {exact:true}).tap();
    await page.selectOption('#rideTo', '2');
    await page.getByLabel('Explore', {exact:true}).tap();
    await start.tap();
  } else {
    for (const title of ['Controls', 'Settings']) {
      await page.getByRole('button', {name:title, exact:true}).press('Enter');
      await page.getByRole('button', {name:'← Back'}).press('Enter');
    }
    await page.getByLabel('Car', {exact:true}).focus();
    for (const code of ['ArrowRight','Tab','Tab','k','Tab','ArrowRight','Tab']) await key(code);
    assert.ok(await start.evaluate(el => el === document.activeElement));
    await key('Enter');
  }
  await page.waitForFunction(() => state === 'ride');
  assert.equal(await page.evaluate(()=>window.pickerOpened),false);
  assert.deepEqual(await page.evaluate(() => [save.model, trip.id, trip.memory, trip.explore]),
    touch ? [10,'clinic',false,true] : [5,'bus',true,false]);
  const session = touch && await page.context().newCDPSession(page);
  if (touch) {
    const box = await page.locator('#holdGas').boundingBox();
    await session.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
  } else await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => trip.v > 0);
  if (touch) await session.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]}); else await page.keyboard.up('ArrowUp');
  await page.getByRole('button', {name:'Map', exact:true}).click();
  await page.getByRole('button', {name:'Menu', exact:true}).click();
  await page.selectOption('#rideTo', '-1');
  await start.click();
  await page.waitForFunction(() => state === 'ride' && trip.roam);
  assert.equal(await page.evaluate(()=>window.pickerOpened),false);
  await page.waitForFunction(()=>trip.loaded);
  await page.evaluate(()=>{trip.blocked=true;trip.following=true;trip.offset=1;trip.refresh=0;driveTrip(0)});
  assert.equal(await page.textContent('#feedback'),'');
  assert.equal(await page.isVisible('#choices'),false);
  assert.equal(await page.isVisible('#road'),true);
  console.log('Setup, movement and return to free exploration passed', page.viewportSize());
}

async function test(page, touch = false) {
  page.setDefaultTimeout(15000);
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  // No live tiles, searches or directions. A different return step catches stale previews.
  await page.route(/^https:\/\//, route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'cdn.jsdelivr.net') return route.continue();
    if (url.hostname === 'tiles.openfreemap.org') return route.fulfill({ json: {
      version: 8, sources: {openmaptiles: {type: 'vector', tiles: []}}, layers: [{id:'building', type:'background'}]
    }});
    return route.abort();
  });
  await page.route('https://router.project-osrm.org/route/v1/driving/**', route => {
    const url = new URL(route.request().url());
    const coordinates = url.pathname.split('/').pop().split(';').map(p => p.split(',').map(Number));
    requests.push(coordinates);
    const name = requests.length === 1 ? 'Outbound' : 'Return';
    const steps = [{name, maneuver:{type:'depart'}, distance:200}, {name, maneuver:{type:'arrive'}, distance:0}];
    return route.fulfill({json: {waypoints:coordinates.map(location => ({location, distance:0})),
      routes:[{distance:200, geometry:{type:'LineString', coordinates}, legs:[{steps}]}]}});
  });
  await setupRide(page, touch);
  assert.deepEqual(errors, []);
  if (touch) return;
  const cards = page.locator('.miniTrip');
  async function open() {
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.evaluate(() => enterMap(0));
    await cards.first().waitFor();
  }
  await open();
  assert.equal(await cards.count(), 8);
  const destinations = ['Govt. Junior College','Kachiguda bus stop','Railway Health Unit','Arya Bhatta Primary School',
    'Sundarayya Park','Kachiguda bus stop','Maheshwari Parmeshwari Mall','Jagdish Market, Abids'];
  for (const [i, destination] of destinations.entries()) {
    const card = cards.nth(i);
    await card.locator('summary').click();
    const directions = await card.locator('li').allTextContents();
    assert.ok(directions.at(-1).endsWith('Arrive · ' + destination));
    assert.equal(directions.length, [3,3,5,7,7,8,8,14][i]);
    assert.match(await card.locator('details').innerText(), /cannot tell you when a child is ready/);
    await card.locator('summary').click();
    await card.locator('.primary').click();
    assert.deepEqual(await page.evaluate(() => [state, trip.to, trip.memory, trip.explore]), ['ride', destination, false, false]);
    await page.keyboard.press('Escape');
    await page.click('#moreRides');
  }
  assert.equal(requests.length, 0);
  console.log('Eight preset reviews and one-tap guided starts passed');

  // Simulate approach and departure positions. Neither path may pause for a quiz.
  async function recall(wrong) {
    await cards.first().getByText('Test my memory').click();
    await page.waitForFunction(() => trip.loaded);
    await page.evaluate(wrong => {
      const r=trip,t=r.turns[1];r.v=4;r.d=t.at-4;[r.x,r.z]=worldPoint(locationAt(r.d));observeTurns(r);
      if(r.waiting||!r.approach||r.v!==4)throw Error('Forced stop');
      const [x,z]=worldPoint(locationAt(t.at)),[a,b]=worldPoint(locationAt(t.at+12));
      r.heading=Math.atan2(a-x,z-b);r.d=t.at+12;r.x=wrong?2*x-a:a;r.z=wrong?2*z-b:b;observeTurns(r);
      r.v=0;r.travel=r.length;[r.x,r.z]=r.path.at(-1);driveTrip(0);
    },wrong);
    assert.equal(await page.innerText('#score'), `${wrong ? 0 : 1} / 1 first try`);
    assert.equal((await page.innerText('#recap')).includes('Review: Turn right'), wrong);
    await page.click('#anotherRide');
  }
  await recall(true);
  assert.match(await cards.first().innerText(), /Memory best: 0 \/ 1/);
  await recall(false);
  await recall(true);
  await open();
  assert.match(await cards.first().innerText(), /Memory best: 1 \/ 1/);
  assert.match(await cards.nth(1).innerText(), /New route/);
  console.log('Wrong turn, correction, first-try score and persistent best passed');

  await cards.first().locator('.primary').click();
  await page.keyboard.press('Escape');
  const endpoints = await page.evaluate(() => pins.map(([p]) => p));
  await page.click('[aria-label="Save start"]');
  await page.locator('#saveOptions').getByText('Home').click();
  await page.click('[aria-label="Save destination"]');
  await page.locator('#saveOptions').getByText('Home').click();
  assert.match(await page.innerText('#saveNotice'), /already saved/);
  await page.locator('#saveOptions').getByText('School').click();
  await page.click('#moreRides');
  await cards.nth(3).locator('.primary').click();
  await page.keyboard.press('Escape');
  await page.click('[aria-label="Save start"]');
  await page.locator('#saveOptions').getByText('Grocery').click();
  await page.click('[aria-label="Save destination"]');
  await page.fill('#placeName', 'Public landmark');
  await page.click('#customPlace button');
  await open();
  await page.getByText('Plan my own').click();
  assert.equal(await page.inputValue('#startPlace'), 'Home');
  await page.locator('#favorites').getByText('Grocery').click();
  assert.equal(await page.inputValue('#endPlace'), 'Grocery');
  await page.locator('#favorites').getByText('Public landmark').click();
  assert.equal(await page.inputValue('#endPlace'), 'Public landmark');
  await page.click('#schoolTrip');
  await page.click('#plannerReview summary');
  assert.deepEqual(requests, [endpoints]);
  assert.match(await page.innerText('#plannerReview'), /Start · Outbound/);
  await page.getByText('Plan return drive').click();
  await page.click('#plannerReview summary');
  assert.match(await page.innerText('#plannerReview'), /Start · Return/);
  assert.deepEqual(requests, [endpoints, [...endpoints].reverse()]);
  assert.equal(await page.inputValue('#startPlace'), 'School');
  assert.equal(await page.inputValue('#endPlace'), 'Home');
  await page.click('#manage summary');
  await page.locator('#savedList > div').filter({hasText:'School'}).getByText('Remove').click();
  assert.equal(await page.isVisible('#schoolTrip'), false);
  assert.deepEqual(errors, []);
  console.log('Four favorites, duplicate protection, reload, mock school/return routing and removal passed');
}

server.listen(0, '127.0.0.1', async () => {
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
    await test(await browser.newPage());
    for (const viewport of [{width:390,height:844},{width:768,height:1024}]) {
      const page = await browser.newPage({viewport,isMobile:true,hasTouch:true});
      await test(page, true);
      await page.close();
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
