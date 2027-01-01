// node tools/wheels.cjs with Chrome and playwright-core.
// Wheel roll and steering (#163): every model class, live street traffic, the ambulance and the player's car.
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(data?readFileSync('public/kachiguda.json'):readFileSync('public/index.html'));
});
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});

 // Each class rolls on its own radius, steers only its front wheels, and turns back in reverse.
 const models=await page.evaluate(()=>{
  const out={};
  for(const type of [0,1,2,3,4,13,16,17,5,6,7,8,18,9,10,11,12,14,15]){
   const g=vehicle(type,'#ffffff',false,3);g.rotation.y=0;rollWheels(g,0);
   const wheels=g.userData.wheels,radii=wheels.map(w=>w.userData.r),start=wheels.map(w=>w.rotation.x);
   rollWheels(g,1);const spin=wheels.map((w,i)=>(start[i]-w.rotation.x)*radii[i]);
   for(let i=0;i<20;i++){g.rotation.y+=.02;rollWheels(g,.5)}
   const fork=g.userData.fork,front=fork?[fork.bar.rotation.y]:wheels.filter(w=>w.position.z<0).map(w=>w.rotation.y),rear=(fork?wheels.slice(1):wheels.filter(w=>w.position.z>=0)).map(w=>w.rotation.y);
   const x=wheels[0].rotation.x;rollWheels(g,-.5);const back=wheels[0].rotation.x-x;
   const held=wheels[0].rotation.x;rollWheels(g,0);
   out[type]={n:wheels.length,radii:radii.map(r=>+r.toFixed(3)),spin,front,rear,back,still:wheels[0].rotation.x===held};removeCar(g)
  }
  return out});
 for(const [type,m] of Object.entries(models)){
  assert.ok(m.n>=2,`type ${type} has wheels`);
  m.spin.forEach(s=>assert.ok(Math.abs(s-1)<1e-6,`type ${type}: 1 m of travel turns each wheel 1 m of tread`));
  assert.ok(m.front.length&&m.front.every(a=>a>.02),`type ${type}: front wheels steer into a left-hand yaw`);
  assert.ok(m.rear.every(a=>a===0),`type ${type}: rear wheels stay straight`);
  assert.ok(m.back>0,`type ${type}: reversing turns the wheels back`);
  assert.ok(m.still,`type ${type}: parked wheels hold still`);
 }
 assert.ok(Math.abs(models[10].radii[0]-.5)<.01&&models[14].radii[0]<.3,'bus and auto use their own wheel sizes');

 // Live traffic: tread travelled matches ground travelled for every moving vehicle.
 const traffic=await page.evaluate(()=>{
  $('pickerTraffic').value='2';spawnStreetTraffic();
  for(let n=0;n<40;n++){clock+=.1;driveTrip(.1)}
  const seen=streetFleet.map(t=>({t,p:[t.g.position.x,t.g.position.z],w:t.g.userData.wheels.map(w=>w.rotation.x),ground:0,steer:0}));
  for(let n=0;n<60;n++){clock+=.05;driveTrip(.05);for(const s of seen){const {x,z}=s.t.g.position;const step=hypot(x-s.p[0],z-s.p[1]);if(step>3)s.skip=true;if(s.t.g.visible)s.ground+=step;s.p=[x,z];
   s.steer=max(s.steer,abs(s.t.g.userData.fork?.bar.rotation.y??0),...s.t.g.userData.wheels.map(w=>abs(w.rotation.y)))}}
  return seen.filter(s=>s.ground>1&&!s.skip).map(s=>{const w=s.t.g.userData.wheels;return {type:s.t.g.userData.type,ground:s.ground,tread:abs(s.w[0]-w[0].rotation.x)*w[0].userData.r,steer:s.steer}})
 });
 assert.ok(traffic.length>=5,`enough moving traffic (${traffic.length})`);
 for(const s of traffic)assert.ok(Math.abs(s.tread-s.ground)<Math.max(.25,s.ground*.08),`type ${s.type}: tread ${s.tread.toFixed(2)} m vs ground ${s.ground.toFixed(2)} m`);

 // Player on mapped streets rolls forward and steers with the wheel input.
 const player=await page.evaluate(()=>{
  const r=trip,w=streetCar.userData.wheels,x0=w[0].rotation.x,t0=r.travel;
  for(let n=0;n<30;n++){r.gas=true;clock+=.05;driveTrip(.05)}r.gas=false;
  streetCar.userData.travel=r.travel;r.steer=1;rollWheels(streetCar,0,-r.steer*.55);for(let i=0;i<10;i++)rollWheels(streetCar,0,-r.steer*.55);
  return {travel:r.travel-t0,tread:(x0-w[0].rotation.x)*w[0].userData.r,front:w.filter(m=>m.position.z<0).map(m=>m.rotation.y)}
 });
 assert.ok(player.travel>.5&&Math.abs(player.tread-player.travel)<.05,`player tread ${player.tread.toFixed(2)} vs ${player.travel.toFixed(2)} m`);
 assert.ok(player.front.every(a=>a<-.4),'player front wheels follow a full right steer');

 // Ambulance drives in on rolling wheels and parks with them still.
 const amb=await page.evaluate(()=>{
  const r=trip;r.position=[78.49855,17.38985];let [x,z]=worldPoint(r.position);buildStreets(x,z);
  const {s,q}=nearestSegment(r.driveways,x,z,0),h=Math.atan2(s.dx,-s.dz),off=min(1.65,s.w*.24);
  Object.assign(r,{x:q.x+s.dz/s.len*off,z:q.z-s.dx/s.len*off,heading:h,v:0,gas:false,refresh:0,camera:0,tilePos:null,walking:false});
  r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;
  for(const t of streetFleet){t.g.visible=false;t.edge=null}
  const t=streetFleet.find(t=>!t.g.userData.bike&&!t.g.userData.big)||streetFleet[0];
  t.g.visible=true;t.g.position.set(r.x+sin(h)*4.6,0,r.z-cos(h)*4.6);t.g.rotation.y=-h;t.v=0;t.yieldUntil=clock+3;
  clock+=1;r.impactUntil=0;r.v=9;mappedImpact(t);r.v=0;
  const log={ground:0,tread:0,steer:0,parkedSpin:0,moved:false};let last=null,rot=null;
  for(let n=0;n<200;n++){clock+=.1;driveTrip(.1);const a=crash?.amb;if(!a?.visible)continue;const w=a.userData.wheels[0];
   if(last){const d=hypot(a.position.x-last[0],a.position.z-last[1]);log.ground+=d;log.tread+=abs(w.rotation.x-rot)*w.userData.r;
    if(crash.ambStage==='stopped'&&d<1e-6)log.parkedSpin+=abs(w.rotation.x-rot)}
   log.steer=max(log.steer,...a.userData.wheels.map(m=>abs(m.rotation.y)));last=[a.position.x,a.position.z];rot=w.rotation.x}
  return {...log,wheels:crash?.amb?.userData.wheels.length??ambulance?.userData.wheels.length}
 });
 assert.equal(amb.wheels,4,'ambulance has four separate wheels');
 assert.ok(amb.ground>5,`ambulance drove (${amb.ground.toFixed(1)} m)`);
 assert.ok(Math.abs(amb.tread-amb.ground)<Math.max(.5,amb.ground*.1),`ambulance tread ${amb.tread.toFixed(1)} vs ground ${amb.ground.toFixed(1)} m`);
 assert.equal(amb.parkedSpin,0,'parked ambulance wheels hold still');
 assert.deepEqual(errors,[]);
 console.log(`#163 wheels: ${Object.keys(models).length} classes roll on their own radius (bus ${models[10].radii[0]} m, auto ${models[14].radii[0]} m), front wheels steer, reverse and park`);
 console.log(`#163 traffic: ${traffic.length} moving vehicles, tread within ${Math.max(...traffic.map(s=>Math.abs(s.tread-s.ground))).toFixed(2)} m of ground, max steer ${Math.max(...traffic.map(s=>s.steer)).toFixed(2)} rad`);
 console.log(`#163 player ${player.tread.toFixed(2)}/${player.travel.toFixed(2)} m · ambulance ${amb.tread.toFixed(1)}/${amb.ground.toFixed(1)} m, steer ${amb.steer.toFixed(2)} rad, parked still`);
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
