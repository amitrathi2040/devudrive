// node tools/resume-play.cjs [--capture] [--baseline SHA], with Chrome and playwright-core.
// Use installed CDN versions and synthetic saved places; no external requests or private locations.
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const {readFileSync,mkdirSync}=require('node:fs');
const {gameServer}=require('./game-fixture.cjs');
const {execFileSync}=require('node:child_process');
const {dirname,join}=require('node:path');
const baseline=process.argv.indexOf('--baseline'),before=baseline!==-1,capture=process.argv.includes('--capture');
const html=before?execFileSync('git',['show',`${process.argv[baseline+1]}:public/index.html`],{maxBuffer:4000000}):readFileSync('public/index.html');
const out='docs/review/205-206-resume-play';
const server=gameServer({'/':html});
async function check(browser,mobile){
 const device=mobile?'phone':'desktop',page=await browser.newPage(mobile?{...devices['Pixel 7'],deviceScaleFactor:1}:{viewport:{width:1280,height:800}});
 const errors=[],external=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**',route=>{external.push(route.request().url());return route.abort()});
 await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
  const url=route.request().url();
  if(url.endsWith('/three@0.160.0/build/three.min.js'))return route.fulfill({path:join(dirname(require.resolve('three')),'three.min.js')});
  if(url.includes('/maplibre-gl@5.6.2/dist/maplibre-gl.'))return route.fulfill({path:join(dirname(require.resolve('maplibre-gl')),url.endsWith('.css')?'maplibre-gl.css':'maplibre-gl.js')});
  return route.abort();
 });
 await page.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{version:8,sources:{openmaptiles:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},layers:[{id:'building',type:'fill',source:'openmaptiles'}]}}));
 await page.addInitScript(()=>{
  if(!localStorage.getItem('coast-drive-v1'))localStorage.setItem('coast-drive-v1',JSON.stringify({model:5,sound:false,quality:false}));
  if(!localStorage.getItem('devu-places-v1'))localStorage.setItem('devu-places-v1',JSON.stringify([
   {name:'Demo courtyard',pos:[78.4988,17.3893],region:0},
   {name:'Different city',pos:[78.4988,17.3893],region:1}
  ]));
 });
 async function start(reload=false){
  if(reload)await page.reload();else await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(()=>{$('pickerTraffic').value='0'});
  await page.getByRole('button',{name:/Start ride/}).click();
  await page.waitForFunction(()=>trip?.loaded&&trip.mapStreets.length,null,{timeout:60000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0});
 }
 const riderState=()=>page.evaluate(()=>{
  const u=streetCar.userData;
  const visible=m=>{for(let p=m;p;p=p.parent)if(!p.visible)return false;return true};
  return {walking:trip.walking,parked:streetCar.visible,rider:u.rider?visible(u.rider):null,hands:(u.fork?.arms||[]).map(a=>visible(a.hand))};
 });
 await start();
 await page.keyboard.press('KeyF');
 await page.evaluate(()=>{streetFrame();drawExploreMap(trip,trip.x,trip.z)});
 if(capture)await page.screenshot({path:`${out}/${before?'before':'after'}-${device}.jpg`,quality:88});
 assert.equal((await riderState()).walking,true,'F dismounts the bike');
 if(before){
  assert.equal((await riderState()).rider,null,'baseline has no separable rider');
  assert.equal(await page.evaluate(()=>streetScene.children.some(m=>m.name==='Demo courtyard')),false,'baseline has no saved 3D marker');
  console.log(`${device}: reproduced inseparable seated rider and missing saved 3D landmark`);
  await page.close();return;
 }
 assert.equal((await riderState()).rider,false,'parked scooter has no seated player');
 await page.evaluate(()=>{renderer.setPixelRatio(.35)});
 console.log(device,'initial dismount and legacy landmark restored');
 assert.equal(await page.evaluate(()=>savedPlaceModels.length),1,'only current-city legacy saves become markers');
 assert.match(await page.getAttribute('#exploreMap','aria-label'),/Demo courtyard/);
 assert.match(await page.innerText('#landmark'),/Demo courtyard/);
 assert.equal(await page.evaluate(()=>savedPlaceModels[0].visible),true);
 const marker=await page.evaluate(()=>({pixels:savedPlaceModels[0].scale.x*eye.projectionMatrix.elements[5]*innerHeight/2,limit:min(260,innerWidth*.55),clip:savedPlaceModels[0].position.clone().project(eye).toArray()}));
 assert(Math.abs(marker.pixels-marker.limit)<.01,'marker has a bounded screen width');
 assert(Math.abs(marker.clip[0])<.8&&Math.abs(marker.clip[1])<.8,'synthetic landmark is inside the camera view');
 for(const type of [5,6,7,8,9,18,15]){
  await page.evaluate(type=>{
   if(trip.walking)onFoot();
   changeVehicle(type);onFoot();streetFrame();
  },type);
  assert.equal(await page.evaluate(()=>save.model),type);
  const parked=await riderState();
  assert.equal(parked.walking,true,`vehicle ${type} dismounts`);
  assert.equal(parked.parked,true,`vehicle ${type} remains parked`);
  assert.equal(parked.rider,false,`vehicle ${type} hides the seated player`);
  assert(parked.hands.every(v=>!v),`vehicle ${type} hides reparented hands`);
  for(const camera of type===7?[0,1,2,3,4]:[0]){
   await page.evaluate(camera=>{trip.camera=camera;streetFrame()},camera);
   assert.equal((await riderState()).rider,false,`vehicle ${type}, camera ${camera} keeps the rider hidden`);
  }
  await page.evaluate(()=>{trip.camera=0;onFoot();streetFrame()});
  const mounted=await riderState();
  assert.equal(mounted.walking,false);
  assert.equal(mounted.rider,true,`vehicle ${type} restores the rider`);
  assert(mounted.hands.every(Boolean),`vehicle ${type} restores the hands`);
 }
 console.log(device,'vehicle transitions passed');
 const walk=await page.evaluate(()=>{
  onFoot();const park={...trip.park},from=[trip.x,trip.z];trip.gas=true;
  for(let i=0;i<10;i++)walkFrame(trip,.05);
  trip.gas=false;
  return {park,now:trip.park,moved:hypot(trip.x-from[0],trip.z-from[1])};
 });
 assert.deepEqual(walk.now,walk.park,'walking does not move the parked bike');
 assert(walk.moved>.2,'the independent player can actually walk');
 await page.evaluate(()=>{trip.x=trip.park.x+6;trip.z=trip.park.z;onFoot();streetFrame()});
 assert.equal((await riderState()).walking,true,'cannot remotely remount');
 assert.equal((await riderState()).rider,false);
 await page.evaluate(()=>{trip.x=trip.park.x;trip.z=trip.park.z;onFoot();streetFrame()});
 await page.evaluate(()=>{trip.memory=true;streetFrame();streetHud(trip);drawExploreMap(trip,trip.x,trip.z)});
 assert.equal(await page.evaluate(()=>savedPlaceModels.some(m=>m.visible)),false,'Memory hides custom markers');
 assert.doesNotMatch(await page.innerText('#landmark'),/Demo courtyard/);
 assert.doesNotMatch(await page.getAttribute('#exploreMap','aria-label'),/Demo courtyard/);
 await page.evaluate(()=>{trip.memory=false;reportWrong(trip)});
 await page.getByLabel('Save a landmark here').check();
 await page.fill('#wrongName','Demo sign');await page.click('#wrongSave');
 assert.equal(await page.evaluate(()=>savedPlaceModels.length),2,'saving while playing updates the scene immediately');
 assert.equal(await page.evaluate(()=>savedPlaceModels.find(m=>m.name==='Demo sign').visible),true);
 await start(true);
 assert.equal(await page.evaluate(()=>favorites.length),3,'saved data survives reload unchanged');
 assert.equal(await page.evaluate(()=>savedPlaceModels.length),2,'reload does not duplicate markers');
 const resumed=await page.evaluate(()=>{editTrip();const paused=!$('roamPanel').hidden;resumeRoam();for(let i=0;i<3;i++){clock+=.2;driveTrip(.2)}streetFrame();
  return {paused,markers:savedPlaceModels.length,sprites:streetScene.children.filter(m=>m.isSprite&&m.name==='Demo courtyard').length,visible:savedPlaceModels.find(m=>m.name==='Demo courtyard')?.visible}});
 assert.deepEqual(resumed,{paused:true,markers:2,sprites:1,visible:true},'pausing to the map and resuming keeps one visible marker per saved place');
 await page.evaluate(()=>{for(let i=0;i<3;i++)buildStreets(trip.x,trip.z);streetFrame()});
 assert.equal(await page.evaluate(()=>streetScene.children.filter(m=>m.isSprite&&['Demo courtyard','Demo sign'].includes(m.name)).length),2);
 const hidden=await page.evaluate(()=>{
  const [x,z]=worldPoint(trip.position),previous=trip.position;
  trip.position=[previous[0]+200/trip.east,previous[1]];streetFrame();
  const visible=savedPlaceModels.some(m=>m.visible);
  trip.position=previous;streetFrame();return {visible,x,z};
 });
 assert.equal(hidden.visible,false,'distant markers are hidden');
 await page.evaluate(()=>{
  window.originalSetItem=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){if(key===favoritesKey)throw new DOMException('Full','QuotaExceededError');return originalSetItem.call(this,key,value)};
  reportWrong(trip);
 });
 await page.getByLabel('Save a landmark here').check();await page.fill('#wrongName','Not saved');await page.click('#wrongSave');
 assert.match(await page.innerText('#wrongError'),/Could not save/);
 assert.equal(await page.evaluate(()=>favorites.some(f=>f.name==='Not saved')),false,'storage failure leaves prior saves intact');
 assert.equal(await page.evaluate(()=>savedPlaceModels.length),2);
 await page.evaluate(()=>{Storage.prototype.setItem=originalSetItem;wrongDialog.close();keepPlaces(favorites.filter(f=>f.name!=='Demo sign'))});
 assert.equal(await page.evaluate(()=>savedPlaceModels.length),1,'removing a favorite removes its marker');
 const buses=await page.evaluate(()=>{
  const roads=trip.driveways;
  $('pickerTraffic').value='2';spawnStreetTraffic();
  const buses=()=>streetFleet.filter(t=>t.g.userData.type===10&&t.g.visible);
  for(let i=0;i<80&&!buses().length;i++){clock+=.1;roamingTraffic(trip,.1)}
  const before=buses();trafficGraph(trip);
  const kept=before.length>0&&before.every(t=>t.g.visible&&t.edge);
  trip.driveways=roads.map(s=>({...s,w:min(s.w,6.99)}));trafficGraph(trip);
  const cleared=streetFleet.filter(t=>t.g.userData.type===10).every(t=>!t.edge&&!t.plan&&!t.turn&&!t.g.visible);
  for(let i=0;i<60;i++){clock+=.1;roamingTraffic(trip,.1)}
  const forbidden=buses().length;
  trip.driveways=roads;trafficGraph(trip);
  let eligible=true;
  for(let i=0;i<120;i++){clock+=.1;roamingTraffic(trip,.1);eligible&&=buses().every(t=>trafficFits(t.edge,t.g.userData)&&(!t.turn||trafficFits(t.turn.edge,t.g.userData)))}
  return {kept,shown:before.length,forbidden,cleared,eligible};
 });
 assert.equal(buses.forbidden,0,'live buses never spawn on roads narrower than 7 m');
 assert.equal(buses.kept,true,`a same-width street rebuild keeps ${buses.shown} visible bus(es) in place`);
 assert.equal(buses.cleared,true,'a rebuild that narrows a bus lane removes the bus immediately');
 assert.equal(buses.eligible,true,'every visible bus remains on eligible roads throughout the live run');
 assert.deepEqual(errors,[]);
 assert(external.every(url=>!url.includes('Demo%20')&&!url.includes('Demo courtyard')),'saved names stay local');
 await page.close();console.log(`${device}: dismount/remount for seven bikes, five cameras, walking, legacy saves, reload, live save/removal, Memory, distance, storage failures and live bus clearance passed`);
}
(async()=>{
 if(capture)mkdirSync(out,{recursive:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const mobile of [false,true])await check(browser,mobile)}finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
