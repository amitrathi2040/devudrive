// node tools/wrong-here.cjs with Chrome and playwright-core.
// In-game "Wrong here" reports (#130): saved on the device, exported as JSON, and "no divider" applies at once.
const {chromium,devices}=require('playwright-core');
const {gameServer}=require('./game-fixture.cjs');
const {readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const server=gameServer();
async function start(page,touch){
 const go=page.getByRole('button',{name:/Start ride/}).first();if(touch)await go.tap();else await go.click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
}
// Park beside an inferred divider on mapped one-way way 27934051 and return the divider pieces within 25 m.
const park=page=>page.evaluate(async()=>{
 const data=await (await fetch('/kachiguda.json')).json(),w=data.roads.find(r=>r[0]===27934051);
 const [x0,z0]=w[1][Math.floor(w[1].length/2)].map(v=>v/10),r=trip;
 const [x,z]=worldPoint([data.origin[0]+x0/data.east,data.origin[1]-z0/111195]);
 r.position=[r.points[0][0]+x/r.east,r.points[0][1]-z/111195];buildStreets(x,z);
 const s=r.mapStreets.filter(t=>t.id===27934051).map(t=>({t,q:closestOn(t,x,z)})).sort((a,b)=>a.q.d-b.q.d)[0];
 Object.assign(r,{x:s.q.x,z:s.q.z,heading:Math.atan2(s.t.dx,-s.t.dz),v:0,gas:false,refresh:0,tilePos:null});
 r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;clock+=1;driveTrip(0);
 return nearbyDividerWays(r);
});
async function checkNote(browser,mobile){
 const device=mobile?'phone':'desktop',page=await browser.newPage(mobile?devices['Pixel 7']:{viewport:{width:1280,height:800}});
 const press=l=>mobile?l.tap():l.click(),hit=id=>press(page.locator('#'+id));
 const note='No divider by the demo landmark',capture=process.env.CAPTURE;
 await page.goto(`http://127.0.0.1:${server.address().port}/`);await start(page,mobile);
 const before=await park(page);assert(before.length);
 await hit('moreControls');await hit('wrongHere');
 if(mobile){const sizes=await page.locator('#wrongDialog :is(label,button)').evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>[e.textContent.trim().slice(0,30),Math.round(e.getBoundingClientRect().height)]));
  assert.ok(sizes.length>=14,JSON.stringify(sizes));for(const [name,h] of sizes)assert.ok(h>=44,`report control "${name}" is ${h}px tall, under 44 px`)}
 await page.fill('#wrongNote','   ');assert(await page.isDisabled('#wrongSave'));
 await page.fill('#wrongNote',`  ${note}  `);
 assert.equal(await page.locator('#wrongKinds :checked').count(),0);
 if(['before','after'].includes(capture)){
  await page.evaluate(()=>$('wrongSave').scrollIntoView({block:'end'}));
  await page.screenshot({path:`docs/review/227-report/${device}-${capture}.jpg`,quality:90});
 }
 if(capture==='before'){assert(await page.isDisabled('#wrongSave'));await page.close();return}
 assert(await page.isEnabled('#wrongSave'));await hit('wrongSave');
 const [report]=await page.evaluate(()=>wrongReports());
 assert.equal(report.kind,'other');assert.equal(report.note,note);assert.equal(report.way,27934051);
 assert(!('ways' in report));assert.deepEqual(await page.evaluate(()=>nearbyDividerWays(trip)),before);
 await hit('wrongHere');assert(await page.isDisabled('#wrongSave'));
 await press(page.getByLabel(/Road width/));await hit('wrongSave');
 await hit('wrongHere');
 const file=page.waitForEvent('download');await hit('wrongDownload');
 const exported=JSON.parse(readFileSync(await (await file).path(),'utf8'));
 assert.deepEqual(exported[0],report);assert.equal(exported[1].kind,'width');assert(!('ways' in exported[1]));
 await page.reload();await start(page,mobile);
 assert.deepEqual(await park(page),before);assert.deepEqual(await page.evaluate(()=>wrongReports()),exported);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem(favoritesKey)||'[]')),[]);
 await page.close();console.log(device,'note and width saved, downloaded and reloaded without divider or pin changes');
}
async function check(browser,mobile){
 const ctx=await browser.newContext(mobile?devices['Pixel 7']:{viewport:{width:1280,height:800},acceptDownloads:true});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const press=async l=>mobile?l.tap():l.click();
 await page.goto(`http://127.0.0.1:${server.address().port}/`);await start(page,mobile);
 const before=await park(page);assert(before.length,'a divider is inferred beside way 27934051');
 await press(page.locator('#moreControls'));await press(page.locator('#wrongHere'));
 await page.locator('#wrongDialog').waitFor();
 const fit=await page.evaluate(()=>{const b=$('wrongDialog').getBoundingClientRect(),labels=[...document.querySelectorAll('#wrongKinds label')].map(l=>l.getBoundingClientRect().height);return {inside:b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth,minLabel:Math.min(...labels),where:$('wrongWhere').textContent}});
 assert(fit.inside,`dialog fits the screen ${JSON.stringify(fit)}`);assert(fit.minLabel>=40,`choices are tappable ${fit.minLabel}`);
 await press(page.getByLabel('There is no divider here'));
 const pose=await page.evaluate(()=>[trip.x,trip.z]);
 await page.locator('#wrongNote').focus();await page.keyboard.press('KeyW');await page.keyboard.press('ArrowUp');
 assert.equal(await page.locator('#wrongNote').inputValue(),'w','keys go to the note');await page.locator('#wrongNote').fill('No divider on this stretch');
 await page.evaluate(()=>{clock+=.5;driveTrip(.5)});
 assert.deepEqual(await page.evaluate(()=>[trip.x,trip.z]),pose,'typing a note does not drive');
 await press(page.locator('#wrongSave'));
 await page.waitForFunction(()=>localStorage.getItem('devudrive.wrongHere.v1'));
 const saved=await page.evaluate(()=>({list:JSON.parse(localStorage.getItem('devudrive.wrongHere.v1')),left:nearbyDividerWays(trip).length,status:$('vehicleStatus').textContent}));
 const [report]=saved.list;
 assert.equal(report.kind,'noDivider');assert.equal(report.note,'No divider on this stretch');assert.equal(report.way,27934051);
 assert.equal(report.routeId,null);assert.equal(report.step,null);
 assert.deepEqual([...report.ways].sort(),[...before].sort());assert.equal(saved.left,0,'divider removed at once');
 assert.match(saved.status,/divider removed here on this device/);
 // The correction persists after a reload.
 await page.reload();await start(page,mobile);
 assert.equal((await park(page)).length,0,'correction persists on this device');
 // The return and bus presets share a destination; identify the exact route and sheet step.
 await page.evaluate(async()=>{
  await loadMapLibrary();
  startSnapshot(routeSnapshot(localRides.find(([id])=>id==='return')),false);
 });
 await page.waitForFunction(()=>trip?.loaded&&trip.id==='return');
 await page.evaluate(()=>{
  const r=trip;r.d=r.turns[1].at-8;r.position=locationAt(r.d);
  [r.x,r.z]=worldPoint(r.position);r.v=0;
 });
 await press(page.locator('#moreControls'));await press(page.locator('#wrongHere'));
 await press(page.getByLabel('Gate or blockage is wrong'));await press(page.locator('#wrongSave'));
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('devudrive.wrongHere.v1')).length===2);
 await press(page.locator('#wrongHere'));
 await page.fill('#wrongNote','Demo step note');await press(page.locator('#wrongSave'));
 if(await page.locator('#wrongHere').isHidden())await press(page.locator('#moreControls'));
 await press(page.locator('#wrongHere'));
 assert.equal(await page.locator('#wrongDownload').innerText(),'Download reports (3)');
 const file=page.waitForEvent('download');await press(page.locator('#wrongDownload'));
 const exported=JSON.parse(readFileSync(await (await file).path(),'utf8'));
 await page.keyboard.press('Escape');
 assert.deepEqual(exported.map(r=>r.kind),['noDivider','gate','other']);
 for(const r of exported)for(const k of ['way','street','lat','lon','heading','route','turn','date'])assert(k in r,`${k} exported`);
 assert.deepEqual([exported[1].routeId,exported[1].step,exported[1].turn,exported[1].note],['return',1,'Turn left','']);
 assert.deepEqual([exported[2].routeId,exported[2].step,exported[2].turn,exported[2].note],['return',1,'Turn left','Demo step note']);
 await page.reload();assert.deepEqual(await page.evaluate(()=>wrongReports()),exported);
 assert.deepEqual(errors,[]);await ctx.close();
 return {fit,report,exported:exported.length};
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const mobile of [false,true])await checkNote(browser,mobile);
  if(process.env.CAPTURE==='before')return;
  const desk=await check(browser,false);
  console.log(`#130 desktop: Wrong here on way ${desk.report.way} at ${desk.report.lat}, ${desk.report.lon}; "no divider" removed ${desk.report.ways.length} paired ways at once and after reload; typing doesn't drive; ${desk.exported} reports exported as JSON`);
  const phone=await check(browser,true);
  console.log(`#130 Pixel 7: dialog fits, choices ${Math.round(phone.fit.minLabel)} px tall, persistence and ${phone.exported} reports exported by touch`);
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
