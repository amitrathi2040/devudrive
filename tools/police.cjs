// node tools/police.cjs [--capture BASE_SHA] with Chrome and playwright-core.
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture';
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
async function check(browser,phone,view){
 const page=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1280,height:800},isMobile:phone,hasTouch:phone});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://localhost:8119/**',route=>{
  if(route.request().url().endsWith('kachiguda.json'))return route.fulfill({path:'public/kachiguda.json'});
  return route.fulfill({contentType:'text/html; charset=utf-8',...view?{body:before}:{path:'public/index.html'}})
 });
 await page.goto('http://localhost:8119/');
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length);
 const pose=await page.evaluate(view=>{
  const r=trip;clock=100;r.position=[78.49855,17.38985];const [x,z]=worldPoint(r.position);buildStreets(x,z);
  const {s,q}=nearestSegment(r.driveways,x,z,0),h=Math.atan2(s.dx,-s.dz),off=min(1.65,s.w*.24);
  Object.assign(r,{x:q.x+s.dz/s.len*off,z:q.z-s.dx/s.len*off,heading:h,v:0,gas:false,refresh:0,camera:0,walking:false});
  r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;
  for(const t of streetFleet){t.g.visible=false;t.edge=null}
  const t=streetFleet.find(t=>!t.g.userData.bike&&!t.g.userData.big);
  t.g.visible=true;t.g.position.set(r.x+sin(h)*4.6,0,r.z-cos(h)*4.6);t.g.rotation.y=-h;t.v=0;t.yieldUntil=clock+60;
  function hit(speed){r.impactUntil=0;r.v=speed;mappedImpact(t);r.v=0}
  if(!view){for(const speed of [1.5,5]){hit(speed);clock+=3;updateCrash(r,.1);if(crash?.post||crash?.officer||r.police)throw Error('minor response');endCrash()}}
  clock=110;hit(9);if(crash.tier!==2||!crash.route)throw Error('missing major incident');
  for(let i=0;i<35;i++){clock+=.1;driveTrip(.1)}
  if(!view&&!crash.officer)throw Error('no safe station post');
  return view||crash.post
 },view);
 const label=phone?'phone':'desktop';
 if(capture){
  // Same unobstructed review camera in the actual game scene on both revisions.
  const jpg=await page.evaluate(({x,z,yaw})=>{
   streetFrame();eye.position.set(x+sin(yaw)*5,1.55,z+cos(yaw)*5);eye.lookAt(x,1,z);eye.fov=39;eye.updateProjectionMatrix();
   renderer.render(streetScene,eye);return renderer.domElement.toDataURL('image/jpeg',.94).split(',')[1]
  },pose);
  const fs=require('node:fs');fs.mkdirSync('docs/review/police',{recursive:true});
  fs.writeFileSync(`docs/review/police/${label}-${view?'before':'after'}.jpg`,Buffer.from(jpg,'base64'))
 }
 if(!view)console.log(label,await page.evaluate(()=>{
  const r=trip,c=crash,g=c.officer,{x,z}=g.position,arm=g.userData.arm.rotation.z;
  const expect=(ok,message)=>{if(!ok)throw Error(message)};
  expect(!policePost({...c,trip:{...r,solidAt:()=>true}}),'no safe shoulder');
  const fleet=streetFleet,t=fleet.find(t=>t!==c.other),original={...t},pos=t.g.position.clone(),rot=t.g.rotation.clone(),visible=t.g.visible;
  // Straight, empty test approach starting 40 m out. Exercise the real fleet integrator.
  streetFleet=[t];t.g.visible=true;t.g.position.set(c.x,0,c.z+40);t.g.rotation.y=PI;
  expect(policeLimit(r.police,t)===Infinity,'outbound slowed');t.g.rotation.y=0;
  Object.assign(t,{speed:10,v:10,progress:0,plan:null,turn:null,yieldUntil:0,hornUntil:0,edge:{start:[c.x+1.65,c.z+40],len:100,w:8,dx:0,dz:-1}});
  const lane={...r,links:new Map(),solidAt:()=>false,signals:[]};
  for(let i=0;i<50;i++)roamingTraffic(lane,.1);
  expect(t.v===0&&t.progress>12&&t.progress<14,'approach did not brake to a standstill');
  lane.police=null;roamingTraffic(lane,.1);expect(t.v>0,'held after release');
  streetFleet=fleet;Object.assign(t,original);t.g.position.copy(pos);t.g.rotation.copy(rot);t.g.visible=visible;
  let stopped=false,out=false,moved=false;
  for(let i=0;i<850&&crash;i++){
   clock+=.1;driveTrip(.1);if(!crash)break;
   expect(c.officer===g&&g.position.x===x&&g.position.z===z,'post moved or lost');
   expect(!r.solidAt(x,z,.95)&&!r.propAt(x,z,0,1.9,1.9,.05)&&r.driveways.every(k=>closestOn(k,x,z).d>k.w/2+.9),'obstructed shoulder');
   for(const v of [streetCar,...streetFleet.map(t=>t.g),c.amb])if(v?.visible)expect(!touches(x,z,0,{w:1.8,d:1.8},v),'vehicle overlap');
   moved||=abs(g.userData.arm.rotation.z-arm)>.2;stopped||=c.ambStage==='stopped';out||=c.ambStage==='out'
  }
  expect(stopped&&out&&moved&&!crash&&!g.parent&&!r.police,'gesture, ambulance or natural cleanup');
  // The other car can rejoin traffic after cleanup. Recreate the original contact.
  for(const t of streetFleet)t.g.visible=false;
  c.other.g.visible=true;c.other.g.position.set(2*c.x-r.x,0,2*c.z-r.z);
  startCrash(r,c.other,9);clock+=3;updateCrash(r,.1);expect(crash.officer===g,'second response');
  save.repairGame=false;serviceVehicle();expect(!damageLevel()&&!crash&&!g.parent&&!r.police&&!crashGroup.children.length,'repair cleanup');
  startCrash(r,c.other,9);clock+=3;updateCrash(r,.1);expect(crash.officer===g,'obstruction fixture');
  c.other.g.position.copy(g.position);updateCrash(r,.1);
  expect(!g.parent&&!r.police&&crash,'occupied post not withdrawn');endCrash();
  return 'minor exclusion, approach, gesture, stationary clearance, ambulance, timeout and repair passed'
 }));
 assert.deepEqual(errors,[]);await page.close();return pose
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const phone of [false,true]){const pose=await check(browser,phone);if(capture)await check(browser,phone,pose)}}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
