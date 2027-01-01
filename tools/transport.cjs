// node tools/transport.cjs [--capture BASE_SHA] · Chrome + playwright-core
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture',out='docs/review/transport';
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
// Optional integration rehearsal without changing either worker's checkout.
let html=readFileSync('public/index.html','utf8');
if(process.env.MODEL_SHA){
 const source=execFileSync('git',['show',`${process.env.MODEL_SHA}:public/index.html`],{encoding:'utf8',maxBuffer:4000000});
 html=html.replace(/function ambulanceModel\(\)[\s\S]*?(?=function sirenSound)/,()=>source.slice(source.indexOf('function ambulanceSigns()'),source.indexOf('function sirenSound')));
}
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(data?readFileSync('public/kachiguda.json'):req.url==='/before'?before:html);
});
async function run(browser,mobile,base){
 const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:844,height:390}:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.mapStreets.length);
 // Freeze only the game loop. Advance the actual ride, crash and renderer at deterministic intervals.
 await page.evaluate(()=>{
  const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f===frame?0:raf(f);
 });
 await page.waitForTimeout(150);
 await page.evaluate(()=>{
  const r=trip;r.position=[78.49855,17.38985];const [x,z]=worldPoint(r.position);buildStreets(x,z);
  const {s,q}=nearestSegment(r.driveways,x,z,0),h=Math.atan2(s.dx,-s.dz),off=min(1.65,s.w*.24);
  Object.assign(r,{x:q.x+s.dz/s.len*off,z:q.z-s.dx/s.len*off,heading:h,camera:1,v:0,refresh:0});
  r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;
  const t=streetFleet.find(t=>!t.g.userData.bike&&!t.g.userData.big);streetFleet=[t];t.g.visible=true;t.yieldUntil=clock+300;
  const point=d=>({x:r.x+sin(h)*d,z:r.z-cos(h)*d});
  const place=d=>{const p=point(d);t.g.position.set(p.x,0,p.z);t.g.rotation.y=-h};
  window.tick=()=>{clock+=.1;driveTrip(.1)};
  window.check=(ok,label)=>{if(!ok)throw Error(label)};
  window.strike=()=>{
   place(-5);const p=vehiclePose(t.g);place(5);t.v=10;t.walkerHit=null;t.contactCar=null;r.impactUntil=0;
   check(trafficBlocked(t,r,{...p,h:-h,visible:true}),'swept traffic hit');place(-5);t.v=0
  };
  place(-5);streetFrame();strike();tick()
 });
 const shot=async name=>{if(capture)await page.screenshot({path:`${out}/${mobile?'phone':'desktop'}-${name}.jpg`,quality:89})};
 if(base){
  await page.evaluate(moment=>{for(let n=0;n<moment;n++)tick()},base);
  await shot('before');
 }else{
  const moment=await page.evaluate(()=>{
   check(crash?.transport&&crash.route,'no 108 dispatch');
   for(let n=1;n<=500;n++){
    tick();const t=crash?.transport;
    if(t?.phase==='escort'&&t.s>t.route.length-4){
     check(crash.crowd.filter(m=>m.medic&&hypot(m.transfer.x-t.patient.x,m.transfer.z-t.patient.z)<1).length===2,'missing escort');return n
    }
    check(t,'lost transfer at '+n+' '+incident.textContent)
   }throw Error('escort timed out')
  });
  await shot('escort');
  await page.keyboard.press('f');await page.keyboard.press('c');await page.keyboard.press('w');
  await page.evaluate(model=>{
   check(!trip.walking&&!trip.gas&&trip.camera===1&&$('holdGas').closest('[inert]'),'locked controls');
   for(let n=0;n<80;n++){tick();if(crash?.transport?.patient?.lift>.18){
    const doors=crash.amb.userData.doors;if(model||doors)check(doors[0].rotation.y< -1.5&&doors[1].rotation.y>1.5,'rear doors');return
   }}throw Error('no step up')
  },!!process.env.MODEL_SHA);
  await shot('boarding');
  await page.evaluate(()=>{
   for(let n=0;n<120;n++){tick();const t=crash?.transport;if(t?.phase==='ride'&&abs(t.depart-crash.ambS)>5){check(!t.patient&&!crash.crowd.some(m=>m.medic),'boarding incomplete');return}}
   throw Error('no ride away')
  });
  await shot('ride');
  await page.evaluate(()=>{
   window.cleanup=()=>{
    for(let n=0;n<900&&crash;n++)tick();
    check(!crash&&!siren&&!crashGroup.children.length&&!trip.walkers.some(p=>p.temp||p.crowd)&&!$('rideControls').inert&&!ambulance.userData.doors?.some(d=>d.rotation.y),'scene cleanup');
   };
   cleanup();check(trip.camera===1&&!trip.v,'return view');onFoot();check(trip.walking,'dismount');pedal(trip,false);check(trip.park,'lost park');
   const side=Math.sign((trip.x-trip.park.x)*cos(trip.heading)+(trip.z-trip.park.z)*sin(trip.heading));
   trip.x+=side*cos(trip.heading)*1.25;trip.z+=side*sin(trip.heading)*1.25;
   strike();check(crash?.transport&&crash.route,'walking dispatch '+JSON.stringify([!!crash,!!crash?.route]));
   const seen=new Set();for(let i=0;i<850&&crash?.transport;i++){
    const t=crash.transport;seen.add(t.phase);tick();if(t.patient)check(!trip.solidAt(t.patient.x,t.patient.z,.15),'patient inside')
   }
   check(seen.has('boarding')&&seen.has('ride'),'walking phases '+[...seen]);
   check(trip.walking&&walkable(trip,trip.x,trip.z)&&hypot(trip.x-trip.park.x,trip.z-trip.park.z)<3.3,'unsafe return');
   cleanup();onFoot();check(!trip.walking,'cannot resume');
  });
  await page.evaluate(()=>{
   const r=trip,h=r.heading,at=(d,side=0)=>[r.x+sin(h)*d+cos(h)*side,r.z-cos(h)*d+sin(h)*side];
   for(const kind of ['park','foot','car','reverse','drive','walk']){
    strike();const c=crash;releasePickup(c);const a=c.amb=ambulanceModel();crashGroup.add(a);a.visible=true;
    const reverse=kind==='reverse',side=kind==='foot'||kind==='walk'?4:0;
    const lane=offset=>({pts:[at(-10,offset),at(10,offset)],dist:[0,20],length:20,start:0,stop:20});
    c.route=lane(side);c.ambStage=reverse?'out':'in';c.ambS=reverse?20:0;
    const p=routePose(c.route,c.ambS);a.position.set(p.x,0,p.z);a.rotation.y=-p.h;
    const origin={x:r.x,z:r.z,h};
    if(['park','foot','walk'].includes(kind)){const [x,z]=at(0,4);Object.assign(r,{walking:true,park:origin,x,z})}
    const miss=lane(11);check(!ambulanceObstacle(c,routePose(miss,0),routePose(miss,20)),'near miss');
    if(kind==='drive'||kind==='walk'){
     r.v=-10;const to={x:p.x-6*sin(h),z:p.z+6*cos(h),h:r.walking?0:h};
     check(r.walking?againstAmbulance(r,to):!moveVehicle(r,to.x,to.z,h),'player sweep');
    }else advanceAmbulance(c,reverse?0:20,1);
    check(c.contact===({reverse:'car',drive:'car',walk:'foot'}[kind]||kind)&&c.ambS===(reverse?20:0)&&!r.v,'van sweep '+kind);
    const damage=damageLevel();ambulanceContact(c,c.contact,20);check(damageLevel()===damage,'duplicate impact');
    endCrash();Object.assign(r,{walking:false,park:null,x:origin.x,z:origin.z})
   }
   // Put a walking player on the actual inbound lane. Let walkFrame advance the response.
   strike();releasePickup(crash);const c=crash,hit=routePose(c.route,c.route.stop-7);
   Object.assign(r,{walking:true,park:{x:r.x,z:r.z,h:r.heading},x:hit.x,z:hit.z});
   let boarded=false,departed=false;
   for(let i=0;i<900&&crash;i++){
    tick();boarded||=c.transport?.phase==='boarding';departed||=c.transport?.phase==='ride';
    if(c.amb?.visible&&!departed)check(!touches(hit.x,hit.z,0,footShape,c.amb),'108 penetrated player')
   }
   check(c.contact==='foot'&&boarded&&departed&&!crash&&r.walking,'108 impact did not resolve '+[c.contact,boarded,departed]);
   onFoot();check(!r.walking,'108 return');
   strike();crash.route=null;cleanup();check(!document.body.classList.contains('pickup'),'unmapped lock');
   strike();
   for(let n=0;n<600&&crash?.transport?.phase!=='boarding';n++)tick();
   check(crash?.transport?.phase==='boarding','skip fixture did not reach boarding');
  });
  if(mobile)await page.tap('#skipCrash');else await page.keyboard.press('k');
  await page.evaluate(()=>{
   check(!crash&&!siren&&!crashGroup.children.length&&!document.body.classList.contains('pickup')&&!$('rideControls').inert,'skip failed to restore controls');
   check(!ambulance.userData.doors.some(d=>d.rotation.y)&&!save.skipCrashes,'one-off skip left doors open or persisted');
   strike();damageVehicle(streetCar,8);tick()
  });
  await page.keyboard.press('g');
  assert.equal(await page.evaluate(()=>!crash&&!damageLevel()&&!$('rideControls').inert&&!siren),true);
  console.log(mobile?'phone':'desktop','sweeps, escort, boarding, ride, walking return, repair passed at frame',moment);
  if(capture)await run(browser,mobile,moment);
 }
 assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;try{
  if(capture)mkdirSync(out,{recursive:true});
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  for(const mobile of [false,true])await run(browser,mobile,false);
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
});
