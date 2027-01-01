// node tools/rider-contact.cjs [--offline] with Chrome and playwright-core.
// Rider contact and steered front ends (#7): hands stay on the grips through full lock, feet on the pegs,
// hips on the seat, commuter forks turn about the front axle, and car calipers steer without spinning.
const {chromium}=require('playwright-core');
const {gameServer}=require('./game-fixture.cjs');
const {dirname,join}=require('node:path');
const assert=require('node:assert/strict');
const server=gameServer();
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 if(process.argv.includes('--offline')){
  await page.route('https://**',route=>route.abort());
  await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
   const url=route.request().url();
   if(url.endsWith('/three@0.160.0/build/three.min.js'))return route.fulfill({path:join(dirname(require.resolve('three')),'three.min.js')});
   if(url.includes('/maplibre-gl@5.6.2/dist/maplibre-gl.'))return route.fulfill({path:join(dirname(require.resolve('maplibre-gl')),url.endsWith('.css')?'maplibre-gl.css':'maplibre-gl.js')});
   return route.abort();
  });
  await page.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{version:8,sources:{openmaptiles:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},layers:[{id:'building',type:'fill',source:'openmaptiles'}]}}));
 }
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;renderer.setPixelRatio(.35)});

 const bikes=await page.evaluate(()=>{
  // Far end of the forearm cylinder, in the vehicle's frame.
  const reach=(m,from)=>{const half=new V(0,m.scale.y/2,0).applyQuaternion(m.quaternion),a=m.position.clone().add(half),b=m.position.clone().sub(half);return a.distanceTo(from)>b.distanceTo(from)?a:b};
  const gripIn=(g,arm)=>{const u=g.userData;if(!u.fork)return arm.grip.clone();const p=arm.gripBar.clone();u.fork.bar.updateMatrix();u.fork.pivot.updateMatrix();return p.applyMatrix4(u.fork.bar.matrix).applyMatrix4(u.fork.pivot.matrix)};
  const out=[];
  for(const [type,rider] of [[5,3],[6,3],[7,3],[8,3],[9,3],[18,3],[7,undefined],[18,undefined],[8,11]]){
   const g=vehicle(type,'#1f4f8f',rider===undefined,rider);g.rotation.y=0;rollWheels(g,0);const u=g.userData,row={type,rider:rider??'player',fork:!!u.fork};
   const gap=()=>Math.max(...u.contact.arms.map(a=>a.forearm?reach(a.forearm,a.elbow).distanceTo(gripIn(g,a)):0));
   const elbows=()=>Math.max(...u.contact.arms.map(a=>a.forearm?Math.min(...[1,-1].map(k=>{const h=new V(0,k*a.forearm.scale.y/2,0).applyQuaternion(a.forearm.quaternion);return a.forearm.position.clone().add(h).distanceTo(a.elbow)})):0));
   row.rest=gap();const grip0=gripIn(g,u.contact.arms[0]);
   if(u.fork){const hub=()=>{const p=new V();u.wheels[0].getWorldPosition(p);return p},h0=hub();
    for(const lock of [.25,-.25]){for(let i=0;i<30;i++)rollWheels(g,0,lock);
     row['lock'+Math.sign(lock)]={gap:gap(),elbow:elbows(),bar:u.fork.bar.rotation.y,gripMove:gripIn(g,u.contact.arms[0]).distanceTo(grip0),hubMove:hub().distanceTo(h0)}}
    for(let i=0;i<30;i++)rollWheels(g,0,0)}
   if(u.pegs)row.feet=u.contact.soles.map(s=>{const p=u.pegs.reduce((a,b)=>a.distanceTo(s)<b.distanceTo(s)?a:b);return {dy:s.y-p.y,dz:s.z-p.z,x:Math.abs(s.x)}});
   row.seat=u.contact.hip-u.seatTop;out.push(row);removeCar(g)}
  return out});
 for(const b of bikes){
  const name=`type ${b.type} (${b.rider})`;
  assert.ok(b.rest<.001,`${name}: forearm reaches the grip at rest (${b.rest})`);
  assert.ok(b.seat<=.01&&b.seat>=-.06,`${name}: hips sit on the seat (${b.seat.toFixed(3)})`);
  if(b.feet)for(const f of b.feet)assert.ok(Math.abs(f.dy)<.02&&Math.abs(f.dz)<.04&&f.x>.12&&f.x<.29,`${name}: sole on the peg ${JSON.stringify(f)}`);
  if([7,8,18].includes(b.type)){
   assert.ok(b.fork,`${name}: front end steers`);
   for(const k of ['lock1','lock-1']){const l=b[k];
    assert.ok(Math.abs(Math.abs(l.bar)-.25)<.01,`${name}: full lock reached (${l.bar})`);
    assert.ok(l.gap<.001&&l.elbow<.001,`${name}: hands stay on the grips and elbows in place at ${k} (${l.gap}, ${l.elbow})`);
    assert.ok(l.gripMove>.04,`${name}: the handlebar actually turns (${l.gripMove.toFixed(3)} m)`);
    assert.ok(l.hubMove<.002,`${name}: the fork turns about the front axle (${l.hubMove})`)}}
 }

 // Car calipers steer with the wheel and stay put while it rolls.
 const car=await page.evaluate(()=>{
  const g=vehicle(0,'#eeeeea',false,3);g.rotation.y=0;rollWheels(g,0);const w=g.userData.wheels.find(m=>m.position.z<0),k=w.userData.caliper.children[0];
  const at=()=>{g.updateMatrixWorld(true);const p=new V(),c=new V();k.getWorldPosition(p);w.getWorldPosition(c);return p.sub(c)};
  const a=at();rollWheels(g,1.37);const rolled=at().distanceTo(a);
  for(let i=0;i<30;i++)rollWheels(g,0,.5);const s=at(),yaw=w.rotation.y,expect=a.clone().applyAxisAngle(new V(0,1,0),yaw);
  rollWheels(g,.9,.5);const steeredRoll=at().distanceTo(s);removeCar(g);
  return {rolled,steer:s.distanceTo(expect),steeredRoll,yaw}});
 assert.ok(car.rolled<1e-6,`caliper holds still while the wheel rolls (${car.rolled})`);
 assert.ok(car.yaw>.45&&car.steer<1e-6,`caliper turns with the steered wheel (${car.steer})`);
 assert.ok(car.steeredRoll<1e-6,`caliper holds still while a steered wheel rolls (${car.steeredRoll})`);

 // Live traffic: every visible commuter bike keeps its hands on the grips while weaving through Kachiguda.
 const live=await page.evaluate(()=>{
  $('pickerTraffic').value='2';spawnStreetTraffic();let worst=0,checked=0,steer=0;
  const reach=(m,from)=>{const half=new V(0,m.scale.y/2,0).applyQuaternion(m.quaternion),a=m.position.clone().add(half),b=m.position.clone().sub(half);return a.distanceTo(from)>b.distanceTo(from)?a:b};
  for(let n=0;n<120;n++){clock+=.05;driveTrip(.05);for(const t of streetFleet){const u=t.g.userData;if(!u.fork||!t.g.visible)continue;
   for(const a of u.contact.arms){const p=a.gripBar.clone().applyMatrix4(u.fork.bar.matrix).applyMatrix4(u.fork.pivot.matrix);worst=Math.max(worst,reach(a.forearm,a.elbow).distanceTo(p));checked++}
   steer=Math.max(steer,Math.abs(u.fork.bar.rotation.y))}}
  return {worst,checked,steer}});
 assert.ok(live.checked>20,`commuter bikes checked in traffic (${live.checked})`);
 assert.ok(live.worst<.001,`live hands stay on the grips (${live.worst})`);
 assert.deepEqual(errors,[]);
 const forks=bikes.filter(b=>b.fork);
 console.log(`#7 riders: ${bikes.length} two-wheelers keep hands on grips, hips on seats${bikes.some(b=>b.feet)?' and feet on pegs':''}; ${forks.length} commuter front ends steer ±0.25 rad about the axle (grip travel ${Math.min(...forks.map(b=>b.lock1.gripMove)).toFixed(3)} m)`);
 console.log(`#7 calipers: still while rolling, follow a ${car.yaw.toFixed(2)} rad steer · traffic: ${live.checked} hand checks, worst gap ${live.worst.toExponential(1)} m, max fork ${live.steer.toFixed(2)} rad`);
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
