// node tools/local-landmarks.cjs — Chrome, playwright-core, fresh public station rides.
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const server=createServer((req,res)=>{
 const map=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',map?'application/json':'text/html;charset=utf-8');
 res.end(readFileSync(map?'public/kachiguda.json':'public/index.html'));
});
// Shared MapLibre glyph ranges carry no position or typed text; anything else leaving the device fails.
const glyphs=/^https:\/\/tiles\.openfreemap\.org\/fonts\/[^/?#]+\/\d+-\d+\.pbf$/;
const localOnly=url=>url.startsWith('http://127.0.0.1:')||glyphs.test(url);
for(const url of ['https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/1536-1791.pbf'])assert(localOnly(url),url);
for(const url of ['https://tiles.openfreemap.org/planet/20260101_001001_pt/14/11718/7471.pbf','https://tiles.openfreemap.org/fonts/Noto%20Sans%20Regular/0-255.pbf?lat=17.39','https://photon.komoot.io/api/?q=demo%20kiosk','https://router.project-osrm.org/route/v1/driving/78.49,17.39;78.50,17.39'])assert(!localOnly(url),url);
async function check(browser,mobile){
 const device=mobile?'phone':'desktop',page=await browser.newPage(mobile?devices['Pixel 7']:{viewport:{width:1280,height:800}});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
 // Use a tile-free basemap so camera movement cannot mask requests from local entry.
 await page.route('https://tiles.openfreemap.org/styles/liberty',route=>route.fulfill({json:{version:8,sources:{},layers:[]}}));
 const press=l=>mobile?l.tap():l.click(),hit=id=>press(page.locator('#'+id));
 const shot=async name=>{if(process.env.CAPTURE==='after')await page.screenshot({path:`docs/review/188-landmarks/${device}-after-${name}.jpg`,quality:88})};
 async function start(){
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await press(page.getByRole('button',{name:/Start ride/}).first());
  await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length);
 }
 await start();
 await hit('moreControls');await hit('wrongHere');await shot('choice');
 const map=page.locator('#exploreMap'),saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(favoritesKey)||'[]'));
 const initial=await page.evaluate(()=>trip.position);
 const monitor=req=>{if(!localOnly(req.url()))requests.push(req.url().slice(0,120))};
 page.on('request',monitor);
 assert.equal(await page.locator('#wrongKinds :checked').count(),0);
 await page.fill('#wrongNote','Demo report');assert(await page.isEnabled('#wrongSave'));
 await press(page.getByLabel('Landmark wrong or missing'));await hit('wrongSave');
 assert.deepEqual(await saved(),[]);await hit('wrongHere');assert(await page.isDisabled('#wrongSave'));
 await page.fill('#wrongNote','Demo note');await press(page.getByLabel('Save a landmark here'));
 await page.fill('#wrongName','  ');assert(await page.isDisabled('#wrongSave'));
 await page.fill('#wrongName','Demo kiosk');await hit('wrongSave');
 assert.deepEqual(await saved(),[{name:'Demo kiosk',pos:initial,region:0}]);
 assert.deepEqual(await page.evaluate(()=>wrongReports().map(w=>w.kind)),['landmark']);
 await hit('moreControls');await map.waitFor({timeout:5000});await shot('compact');
 assert.match(await map.getAttribute('aria-label'),/★ Demo kiosk/);
 if(mobile){await hit('moreControls');await hit('phoneMap')}else await hit('exploreMap');
 await page.waitForTimeout(300);await shot('expanded');
 assert.match(await map.getAttribute('aria-label'),/^Shrink.*★ Demo kiosk/);
 for(const large of [true,false]){
  const visible=await page.evaluate(large=>{
   dashboardMap.classList.toggle('large',large);
   return [false,true].map(memory=>{
    drawExploreMap({...trip,memory},trip.x+25,trip.z);
    return dashboardMap.getAttribute('aria-label').includes('Demo kiosk')
   })
  },large);
  assert.deepEqual(visible,[true,false],'nearby favorite only outside Memory');
 }
 page.off('request',monitor);
 await page.reload();await press(page.getByText('Choose map',{exact:true}));await press(page.locator('#mapCards button').first());
 await press(page.getByText('Plan my own'));await page.evaluate(()=>city.loaded()||new Promise(resolve=>city.once('idle',resolve)));
 page.on('request',monitor);
 await page.fill('#startPlace','demo kiosk');await hit('searchPlace');await press(page.getByText('Demo kiosk · ★ Saved here'));
 assert.deepEqual(await page.evaluate(()=>pins[0][0]),initial);
 await page.fill('#endPlace','91, 78');await hit('searchPlace');assert.equal(await page.evaluate(()=>pins[1]),null);
 await page.fill('#endPlace','17.38990, 78.49870');await press(page.getByLabel('Save destination'));
 await page.fill('#placeName','Demo kiosk');await press(page.locator('#customPlace button'));assert.match(await page.innerText('#saveNotice'),/already saved/);
 await page.fill('#placeName','Demo sign');await press(page.locator('#customPlace button'));
 assert.deepEqual((await saved())[1],{name:'Demo sign',pos:[78.4987,17.3899],region:0});
 await page.fill('#endPlace','17.38990, 78.49870');await hit('searchPlace');assert.deepEqual(await page.evaluate(()=>pins[1][0]),[78.4987,17.3899]);
 await press(page.locator('#manage summary'));await press(page.locator('#savedList button').getByText('Remove').first());
 assert.deepEqual((await saved()).map(f=>f.name),['Demo sign']);assert.deepEqual(requests,[],'external requests during local entry');
 assert.deepEqual(errors,[]);await page.close();console.log(device,'passed');
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome'});
 try{for(const mobile of [false,true])await check(browser,mobile)}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
