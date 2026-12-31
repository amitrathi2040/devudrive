// node tools/crash-scene.cjs [--capture|--capture-pedestrian BASE_SHA] with Chrome and playwright-core.
// Regression cases for crash aftermath (#94): tiers, crowd, ambulance, footprints and clean-up.
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const capture=['--capture','--capture-pedestrian'].includes(process.argv[2]);
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const out='docs/review/crash-scene';
const pedestrianOut='docs/review/pedestrian-impact';
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(data?readFileSync('public/kachiguda.json'):req.url==='/before'?before:readFileSync('public/index.html'));
});
// Public streets near named Kachiguda landmarks.
const places={station:[78.49855,17.38985],market:[78.4751,17.3913]};
async function open(browser,base=false){
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 if(process.env.THREE_BUNDLE)await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js',route=>route.fulfill({body:readFileSync(process.env.THREE_BUNDLE),contentType:'text/javascript'}));
 if(process.env.MAPLIBRE_JS)await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.2/dist/maplibre-gl.js',route=>route.fulfill({body:readFileSync(process.env.MAPLIBRE_JS),contentType:'text/javascript'}));
 if(process.env.MAPLIBRE_CSS)await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.2/dist/maplibre-gl.css',route=>route.fulfill({body:readFileSync(process.env.MAPLIBRE_CSS),contentType:'text/css'}));
 await page.route('https://tiles.openfreemap.org/styles/liberty',route=>route.fulfill({json:{version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#102132'}}]}}));
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
 return {page,errors};
}
// Park on the nearest street, put a hatchback 4.6 m ahead, and hit it at the given closing speed.
function collide(page,[lon,lat],speed){
 return page.evaluate(([lon,lat,speed])=>{
  const r=trip;r.position=[lon,lat];let [x,z]=worldPoint(r.position);buildStreets(x,z);
  const {s,q}=nearestSegment(r.driveways,x,z,0),h=Math.atan2(s.dx,-s.dz),off=min(1.65,s.w*.24);
  Object.assign(r,{x:q.x+s.dz/s.len*off,z:q.z-s.dx/s.len*off,heading:h,v:0,gas:false,refresh:0,camera:0,tilePos:null,walking:false});
  r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;
  for(const t of streetFleet){t.g.visible=false;t.edge=null}
  const t=streetFleet.find(t=>!t.g.userData.bike&&!t.g.userData.big)||streetFleet[0];
  t.g.visible=true;t.g.position.set(r.x+sin(h)*4.6,0,r.z-cos(h)*4.6);t.g.rotation.y=-h;t.v=0;t.yieldUntil=clock+3;
  const base={walkers:r.walkers.length,children:crashGroup.children.length};
  clock+=1;r.impactUntil=0;r.v=speed;mappedImpact(t);r.v=0;
  return {base,tier:crash?.tier??0,crowd:crash?.crowd.length??0,route:!!crash?.route,news:$('incident').textContent}
 },[lon,lat,speed]);
}
function driveAtPedestrian(page,lateral=0){
 return page.evaluate(([lateral,[lon,lat]])=>{
  const r=trip;r.position=[lon,lat];let [x,z]=worldPoint(r.position);buildStreets(x,z);
  const {s,q}=nearestSegment(r.driveways,x,z,0),h=Math.atan2(s.dx,-s.dz),off=min(1.65,s.w*.24);
  Object.assign(r,{x:q.x+s.dz/s.len*off,z:q.z-s.dx/s.len*off,heading:h,v:9,gas:true,brake:false,auto:false,drag:0,steer:0,refresh:0,camera:0,tilePos:null,walking:false,offroad:false});
  r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;
  for(const t of streetFleet){t.g.visible=false;t.edge=null}
  const p={x:r.x+sin(h)*3.5+cos(h)*lateral,z:r.z-cos(h)*3.5+sin(h)*lateral,dx:1,dz:0,range:0,seed:.3,task:'stand',face:h};
  p.look=pedestrianLook(p.seed);r.walkers=[p];clock+=.2;driveTrip(.2);r.gas=false;
  return {speed:r.v,tier:crash?.tier??0,crowd:crash?.crowd.length??0,route:!!crash?.route,news:$('incident').textContent,x:r.x}
 },[lateral,places.station]);
}
// Step the ride and record what happens. Every person and the ambulance must stay out of footprints.
function run(page,seconds,shotAt){
 return page.evaluate(([seconds,shotAt])=>{
  const r=trip,raw=nearbyData(r),inside=footprintIndex([...raw.buildings].map(b=>b[1].map(raw.project)).concat(r.solid)),log={news:[],peak:0,amb:null,arrived:null,medics:0,indoors:0,ambIndoors:0,okay:null,end:null,stopGap:null};
  for(let n=0;n<seconds*10;n++){clock+=.1;updateCrash(r,.1);const c=crash;if(!c){log.end??=n/10;continue}
   const news=$('incident').textContent;if(news&&log.news.at(-1)!==news)log.news.push(news);
   log.peak=max(log.peak,c.crowd.filter(m=>!m.medic).length);log.medics=max(log.medics,c.crowd.filter(m=>m.medic).length);
   for(const m of c.crowd){const q=walkerPose(m.p);if(inside(q.x,q.z))log.indoors++}
   if(c.amb?.visible){log.amb??=n/10;const a=c.amb,{w,d}=a.userData;if(!footprintClear(r.solidAt,a.position.x,a.position.z,-a.rotation.y,w,d,0))log.ambIndoors++;
    if(c.ambStage==='stopped'&&log.arrived===null){log.arrived=n/10;log.stopGap=+hypot(a.position.x-c.x,a.position.z-c.z).toFixed(1)}}
   if(c.stage==='okay')log.okay??=n/10;
   if(shotAt!==null&&c.stage==='check'&&c.crowd.filter(m=>m.medic).every(m=>clock>m.start+4))return {...log,paused:true}
  }
  return {...log,left:{crash:!!crash,children:crashGroup.children.length,temps:r.walkers.filter(p=>p.temp).length,crowd:r.walkers.filter(p=>p.crowd).length,walkers:r.walkers.length,siren:!!siren,blink:streetCar.userData.blink?.every(m=>m.color.getHex()===hazardOff)??true}}
 },[seconds,shotAt]);
}
async function check(browser){
 const {page,errors}=await open(browser);
 const tap=await collide(page,places.station,1.5);
 assert.equal(tap.tier,0,'a tap stays a tap');
 const bump=await collide(page,places.station,5);
 assert(bump.tier===1&&bump.crowd>=1&&bump.crowd<=4&&!bump.route&&/Hard bump/.test(bump.news),JSON.stringify(bump));
 const after=await run(page,40,null);
 assert(after.amb===null&&!after.indoors&&after.end!==null,JSON.stringify(after));
 assert.deepEqual([after.left.crash,after.left.children,after.left.temps,after.left.crowd,after.left.walkers,after.left.siren,after.left.blink],[false,0,0,0,bump.base.walkers,false,true]);
 console.log(`#94 hard bump: ${bump.crowd} people come over, no ambulance, scene clears at ${after.end}s`);

 for(const [name,place] of Object.entries(places)){
  const big=await collide(page,place,9);
  assert(big.tier===2&&big.crowd>=5&&/Big crash/.test(big.news),`${name}: ${JSON.stringify(big)}`);
  const log=await run(page,80,null);
  assert(!log.indoors&&!log.ambIndoors,`${name}: inside a building ${JSON.stringify(log)}`);
  if(big.route)assert(log.amb!==null&&log.arrived!==null&&log.medics===2&&log.okay!==null&&log.stopGap<14,`${name}: ${JSON.stringify(log)}`);
  assert(log.news.some(t=>/okay/.test(t)),`${name}: ${log.news}`);
  assert.deepEqual([log.left.crash,log.left.children,log.left.temps,log.left.crowd,log.left.walkers,log.left.siren,log.left.blink],[false,0,0,0,big.base.walkers,false,true],`${name} clean-up`);
  console.log(`#94 big crash at ${name}: crowd of ${log.peak}${big.route?`, ambulance in at ${log.amb}s, stopped ${log.stopGap} m away at ${log.arrived}s, 2 paramedics`:' (no mapped approach, help caption only)'}, "everyone is okay" at ${log.okay}s, clear at ${log.end}s · nobody inside a building`);
 }
 const near=await driveAtPedestrian(page,2.5);
 assert(near.tier===0&&near.speed>1&&!near.news,'a near miss must not start an incident');
 const hit=await driveAtPedestrian(page);
 assert(hit.tier===2&&hit.speed===0&&/Pedestrian collision/.test(hit.news),JSON.stringify(hit));
 const afterHit=await run(page,80,null);
 assert(afterHit.news.some(t=>/okay/i.test(t))&&!afterHit.indoors&&!afterHit.ambIndoors,JSON.stringify(afterHit));
 if(hit.route)assert(afterHit.amb!==null&&afterHit.arrived!==null&&afterHit.medics===2,JSON.stringify(afterHit));
 assert.deepEqual([afterHit.left.crash,afterHit.left.children,afterHit.left.temps,afterHit.left.crowd,afterHit.left.walkers,afterHit.left.siren,afterHit.left.blink],[false,0,0,0,1,false,true],JSON.stringify(afterHit.left));
 console.log(`#115 pedestrian impact: near miss ignored; contact brings ${afterHit.peak} bystanders, ${hit.route?'108 and 2 paramedics':'help caption'}, then everyone is okay and the scene clears`);
 assert.deepEqual(errors,[]);await page.close();
}
async function views(browser,base){
 const {page,errors}=await open(browser,base);mkdirSync(out,{recursive:true});
 if(base){
  // The old build at the same moment: two seconds after the same big crash.
  await page.evaluate(([lon,lat])=>{const r=trip;r.position=[lon,lat];let [x,z]=worldPoint(r.position);buildStreets(x,z);
   const {s,q}=nearestSegment(r.driveways,x,z,0),h=Math.atan2(s.dx,-s.dz),off=min(1.65,s.w*.24);
   Object.assign(r,{x:q.x+s.dz/s.len*off,z:q.z-s.dx/s.len*off,heading:h,v:0,refresh:0,camera:0,tilePos:null});r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;
   for(const t of streetFleet){t.g.visible=false;t.edge=null}const t=streetFleet[0];t.g.visible=true;t.g.position.set(r.x+sin(h)*4.6,0,r.z-cos(h)*4.6);t.g.rotation.y=-h;t.v=0;t.yieldUntil=clock+60;
   clock+=1;r.impactUntil=0;r.v=9;mappedImpact(t);r.v=0;for(let n=0;n<20;n++){clock+=.1;driveTrip(.1)}},places.station);
  await page.waitForTimeout(500);await page.screenshot({path:`${out}/before-big-crash.jpg`,quality:84});
 }else{
  await collide(page,places.station,9);await run(page,2,null);
  await page.waitForTimeout(300);await page.screenshot({path:`${out}/after-big-crash.jpg`,quality:84});
  const held=await run(page,80,true);assert(held.paused,`no paramedic moment to capture ${JSON.stringify(held)}`);
  await page.evaluate(()=>{trip.camera=3;trip.refresh=0;driveTrip(0)});await page.waitForTimeout(400);await page.screenshot({path:`${out}/after-ambulance-overhead.jpg`,quality:84});
  await page.evaluate(()=>{trip.camera=4;trip.refresh=0;driveTrip(0)});await page.waitForTimeout(400);await page.screenshot({path:`${out}/after-paramedics.jpg`,quality:84});
 }
 assert.deepEqual(errors,[]);await page.close();
}
async function pedestrianView(browser,base){
 const {page,errors}=await open(browser,base),hit=await driveAtPedestrian(page);
 assert(base?hit.tier===0:hit.tier===2,JSON.stringify(hit));
 await page.evaluate(()=>{trip.v=0;trip.gas=false;for(let i=0;i<60;i++){clock+=.1;updateCrash(trip,.1)}});
 await page.evaluate(()=>{$('cityAlert').hidden=true}); // The offline map-style fixture can raise an unrelated load warning.
 mkdirSync(pedestrianOut,{recursive:true});await page.waitForTimeout(500);
 await page.screenshot({path:`${pedestrianOut}/${base?'before':'after'}-impact.jpg`,quality:84,timeout:120000});
 assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  await check(browser);
  if(process.argv[2]==='--capture-pedestrian'){await pedestrianView(browser,true);await pedestrianView(browser,false)}
  else if(capture){await views(browser,false);await views(browser,true);await pedestrianView(browser,true);await pedestrianView(browser,false)}
 }catch(error){console.error(error);process.exitCode=1}finally{await browser?.close();server.close()}
});
