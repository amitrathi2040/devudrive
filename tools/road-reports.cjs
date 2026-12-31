// Synthetic reports at public locations. No camera, live feed or saved player data.
const { chromium } = require('playwright-core');
const { strict: assert } = require('node:assert');
const fs = require('node:fs');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const base = process.argv[2];
const server = http.createServer((req, res) => {
  const map = req.url === '/kachiguda.json';
  res.setHeader('Content-Type', map ? 'application/json' : 'text/html; charset=utf-8');
  res.end(req.url === '/before' ? execFileSync('git', ['show', `${base}:public/index.html`]) : fs.readFileSync(map ? 'public/kachiguda.json' : 'public/index.html'));
});

async function test(browser, mobile, before=false) {
  const page = await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile});
  const requests=[], errors=[];
  const now=Date.now(), day=86400000;
  let offline=false;
  page.on('pageerror', e=>errors.push(e.message));
  await page.route('https://deargormint-api.azurewebsites.net/**', route=>{
    requests.push(route.request().url());
    if(offline)return route.abort();
    const items=['active','fixed','stale','confirmed','active'].map((status,i)=>({
      status,lon:78.498936,lat:17.38936,lastSeen:now-[1,0,0,8,-1][i]*day,maxSeverity:'MAJOR',count:4
    }));
    return route.fulfill({json:{clusters:false,items}});
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/${before?'before':''}`);
  await page.evaluate(()=>enterMap(0));
  await page.waitForSelector('.miniTrip');
  await page.getByText('Plan my own').click();
  await page.click('#conditions summary');
  await page.waitForFunction(()=>roughAreas?.length);
  await page.evaluate(()=>city.easeTo({center:[78.498936,17.38936],zoom:17,offset:mapOffset(),duration:0})&&true);
  await page.waitForTimeout(650);
  const shot=async name=>{if(base)await page.screenshot({path:`docs/review/road-reports/${name}.jpg`,quality:84})};
  if(before){await shot('before');return page.close()}
  assert.equal(await page.evaluate(()=>roughAreas.length),1);
  const spot=await page.evaluate(()=>{const {x,y}=city.project([78.498936,17.38936]);return [x+27,y+18]});
  if(mobile)await page.touchscreen.tap(...spot);else await page.mouse.click(...spot);
  assert.match(await page.innerText('#joltNote'),/major jolts nearby.*\d{4}/);
  await page.selectOption('#holeSeverity','severe');
  await page.click('#addHole');
  await page.evaluate(()=>{city.stop();city.setZoom(19);markPothole([78.498936,17.38936])});
  assert.equal(await page.evaluate(()=>holes[0]?.severity),'severe');
  await page.locator('#holeList').scrollIntoViewIfNeeded();
  await shot(mobile?'phone':'after');
  await page.click('#moreRides');await page.click('#freeNeighborhood');
  await page.waitForFunction(()=>trip?.loaded&&trip.roam);
  assert.equal(await page.evaluate(()=>trip.holes.length),1);
  await page.waitForFunction(()=>document.querySelector('#rough').textContent.includes('major jolts'));
  await shot(mobile?'phone-street':'street');
  const values=await page.evaluate(()=>{
    save.sound=false;
    function run(severity,miss=false,reverse=false){
      const wheel=streetCar.userData.wheels[0].position;
      const h={x:wheel.x+(miss?4:0),z:wheel.z,inside:new Set(),report:{date:Date.now(),pos:trip.position,severity}};
      const r={holes:[h],x:0,z:reverse?1:-1,heading:0,v:reverse?-6:6,bumpSize:0};
      roadBumps(r,{x:0,z:-r.z,h:0});return r.bumpSize;
    }
    return [run('minor'),run('major'),run('severe'),run('severe',true),run('major',false,true)]
  });
  assert.ok(values[0]>0&&values[0]<values[1]&&values[1]<values[2]);assert.equal(values[3],0);assert.equal(values[4],values[1]);
  await page.evaluate(()=>{roughAreas[0][4]-=week;expireReports()});
  assert.equal(await page.evaluate(()=>roughAreas.length),0);
  offline=true;await page.evaluate(async()=>{roughFetched=0;await fetchRoughAreas()});
  assert.equal(await page.evaluate(()=>roughAreas),null);
  await page.evaluate(()=>{editTrip();endRoam(true);customDrive();$('conditions').open=true});
  await page.getByText('Repaired / remove').click();
  assert.equal(await page.evaluate(()=>holes.length),0);
  await page.evaluate(()=>{holes.push({pos:[78.498936,17.38936],date:Date.now()-expiry-1});expireReports()});
  assert.equal(await page.evaluate(()=>holes.length),0);
  assert.ok(requests.length>=2&&requests.every(url=>url==='https://deargormint-api.azurewebsites.net/api/v1/potholes?bbox=17.382,78.471,17.401,78.506&zoom=17'));
  assert.deepEqual(errors,[]);console.log(mobile?'Phone':'Desktop','freshness, offline, roam, repair, severity, tyre hit/miss and fixed request passed');await page.close();
}
server.listen(0,'127.0.0.1',async()=>{let browser;try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  if(base)await test(browser,false,true);await test(browser,false);await test(browser,true);
}catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}});
