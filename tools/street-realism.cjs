// node tools/street-realism.cjs [--capture BASE_SHA [OUT_DIR]] with Chrome and playwright-core.
// Regression cases for crowd variety (#74), building footprints (#75), explore-only open ground (#76) and street life (#93).
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture';
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const out=capture&&process.argv[4]||'docs/review/street-realism';
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(data?readFileSync('public/kachiguda.json'):req.url==='/before'?before:readFileSync('public/index.html'));
});
// Public streets around named Kachiguda landmarks. Coordinates are OSM-derived, not personal places.
const places={
 station:[78.49855,17.38985,'Kachiguda Station Road'],
 market:[78.4751,17.3913,'Jagdish Market'],
 residential:[78.4944,17.37986,'residential lane'],
 hospital:[78.48122,17.39042,'Aditya Hospital']
};
async function open(browser,base=false){
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
 return {page,errors};
}
// Rebuild the street scene at a place and park on the nearest mapped street with walkers in view.
async function visit(page,[lon,lat],aim=0){
 return page.evaluate(([lon,lat,aim])=>{
  const r=trip;r.position=[lon,lat];let [x,z]=worldPoint(r.position);buildStreets(x,z);
  const road=nearestSegment(r.driveways,x,z,0),{s,q}=road;
  const crowd=aim===null?null:(r.walkers||[]).slice().sort((a,b)=>hypot(a.x-q.x,a.z-q.z)-hypot(b.x-q.x,b.z-q.z))[aim];
  const target=crowd?nearestSegment(r.driveways,crowd.x,crowd.z,0):road;
  const h=Math.atan2(target.s.dx,-target.s.dz),back=9;
  Object.assign(r,{x:target.q.x-sin(h)*back+cos(h)*target.s.w*.2,z:target.q.z+cos(h)*back+sin(h)*target.s.w*.2,heading:h,v:0,refresh:0,camera:0,tilePos:null});
  r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];
  // Centre the scene on the parked car, as streetFrame does while driving.
  buildStreets(r.x,r.z);r.tilePos=[r.x,r.z];r.lastBuild=clock;dirtyCity=false;
  clock+=1;driveTrip(0);return {walkers:r.walkers.length}
 },[lon,lat,aim]);
}
async function shot(page,name){if(capture){mkdirSync(out,{recursive:true});await page.waitForTimeout(700);await page.screenshot({path:`${out}/${name}.jpg`,quality:84})}}

async function check(browser){
 const {page,errors}=await open(browser);
 // #75: no walker, lane or spawn inside a footprint around known Kachiguda buildings.
 for(const [name,place] of Object.entries(places)){
  const result=await visit(page,place);
  const audit=await page.evaluate(()=>{const r=trip,raw=nearbyData(r),rings=[...raw.buildings].map(b=>b[1].map(raw.project));
   const inside=footprintIndex(rings.concat(r.solid));
   // Sample each walker's whole stretch of footpath, not only its ends (#93 walks run up to 32 m).
   const walkers=r.walkers.filter(p=>{for(let t=-p.range;t<=p.range+1e-6;t+=.5)if(inside(p.x+t*p.dx,p.z+t*p.dz)||r.propAt(p.x+t*p.dx,p.z+t*p.dz,0,.3,.3,0))return true;return false});
   // Lanes are audited against the footprints the scene renders as solid. Unrendered footprints centred on a mapped road stay open.
   const lanes=r.edges.filter(e=>{const off=min(1.65,e.w*.24);for(let d=0;d<=e.len;d+=.75)if(r.solidAt(e.start[0]+e.dx*d+e.dz*off,e.start[1]+e.dz*d-e.dx*off))return true;return false});
   for(let n=0;n<40;n++){clock+=.1;roamingTraffic(r,.1)}
   const cars=streetFleet.filter(t=>t.g.visible&&r.solidAt(t.g.position.x,t.g.position.z));
   return {walkers:walkers.length,lanes:lanes.length,cars:cars.length,edges:r.edges.length,closed:r.closedEdges}});
  assert.deepEqual([audit.walkers,audit.lanes,audit.cars],[0,0,0],`${name}: ${JSON.stringify(audit)}`);
  assert(audit.edges>audit.closed,`${name}: graph mostly closed`);
  if(name==='market'||name==='hospital'){
   // #93: shopfronts with generic trade boards and people tied to places.
   const life=await page.evaluate(()=>{const r=trip,tasks={};for(const p of r.walkers)tasks[p.task]=(tasks[p.task]||0)+1;
    const purposeful=r.walkers.filter(p=>['keeper','browse','errand','wait','chat','commute'].includes(p.task)).length;
    const pacing=r.walkers.filter(p=>p.range>0&&(p.range<2||p.task!=='errand'&&p.range<3)).length,generic=new Set(streetTrades.map(t=>t.en));
    return {n:r.walkers.length,tasks,purposeful,pacing,fronts:r.fronts.length,trades:new Set(r.fronts.map(f=>f.trade.key)).size,named:r.fronts.filter(f=>!generic.has(f.trade.en)).length}});
   assert(life.fronts>=15&&life.trades>=5&&!life.named&&life.tasks.keeper>=3&&life.tasks.browse>=3&&life.tasks.errand>=1&&life.purposeful>=life.n/2&&!life.pacing,`${name}: ${JSON.stringify(life)}`);
   console.log(`#93 ${name}: ${life.fronts} estimated shopfronts in ${life.trades} trades, ${life.purposeful}/${life.n} people with a task (${Object.entries(life.tasks).map(([k,v])=>v+' '+k).join(', ')}), none pacing`);
  }
  console.log(`#75 ${name}: ${result.walkers} walkers, ${audit.edges} open lanes, ${audit.closed} lanes closed by footprints, none inside buildings`);
 }
 const unit=await page.evaluate(()=>{
  const at=footprintIndex([[[-3,-3],[3,-3],[3,3],[-3,3],[-3,-3]]]),s={len:20,properties:{}};
  return {through:laneThroughBuilding(at,s,[-10,0],1,0,0),passage:laneThroughBuilding(at,{...s,properties:{tunnel:'building_passage'}},[-10,0],1,0,0),
   clear:footprintClear(at,0,10,0,1.8,4.4),blocked:footprintClear(at,0,4.5,0,1.8,4.4)}});
 assert.deepEqual(unit,{through:true,passage:false,clear:true,blocked:false});

 // #74: adjacent pedestrians differ and no three neighbours share a silhouette and palette.
 await visit(page,places.market);
 const crowd=await page.evaluate(()=>{const w=trip.walkers.map(p=>p.look);
  const kinds=new Set(w.map(l=>l.kind)),skins=new Set(w.map(l=>l.skin)),heights=w.map(l=>l.height),rates=w.map(l=>l.rate);
  let runs=0,clones=0;
  for(let i=0;i<trip.walkers.length;i++){const p=trip.walkers[i];
   const near=trip.walkers.filter(o=>o!==p&&hypot(o.x-p.x,o.z-p.z)<14);
   if(near.filter(o=>o.look.key===p.look.key).length>=2)runs++;
   for(const o of near)if(o.look.key===p.look.key&&abs(o.look.height-p.look.height)<.02&&abs(o.look.rate-p.look.rate)<.02)clones++}
  return {n:w.length,kinds:kinds.size,skins:skins.size,height:max(...heights)-min(...heights),rate:max(...rates)-min(...rates),runs,clones}});
 assert(crowd.n>=30&&crowd.kinds>=6&&crowd.skins>=5&&crowd.height>.2&&crowd.rate>.2&&!crowd.runs&&!crowd.clones,JSON.stringify(crowd));
 console.log(`#74 market street: ${crowd.n} people, ${crowd.kinds} attire types, ${crowd.skins} skin tones, ${crowd.height.toFixed(2)} height spread, no clone runs`);

 // #76: Explore reaches open ground at reduced speed; buildings stay solid; Learn and Test stay on roads.
 await visit(page,places.station);
 const roam=await page.evaluate(()=>{const r=trip,{w,d}=streetCar.userData;
  // Find a nearby kerb that faces open ground, and another that faces a building, re-checked after centring the scene there.
  const centre=(x,z)=>{r.position=[r.points[0][0]+x/r.east,r.points[0][1]-z/111195];buildStreets(x,z);r.tilePos=[x,z];r.lastBuild=clock;dirtyCity=false};
  const home={x:r.x,z:r.z};
  function candidates(){const list=[];
   for(const s of r.driveways){if(s.w<5||s.len<12||closestOn(s,home.x,home.z).d>90)continue;
    for(const side of [-1,1])for(let f=.2;f<.85;f+=.15){const nx=-s.dz/s.len*side,nz=s.dx/s.len*side;list.push({qx:s.a[0]+s.dx*f,qz:s.a[1]+s.dz*f,nx,nz,h:Math.atan2(nx,-nz),w:s.w})}}
   return list}
  const isOpen=c=>nearestSegment(r.driveways,c.qx+c.nx*(c.w/2+5),c.qz+c.nz*(c.w/2+5),c.h).gap>1&&[...Array(19)].every((_,i)=>{const k=i*.5-1.4,x=c.qx+c.nx*(c.w/2+k),z=c.qz+c.nz*(c.w/2+k),near=nearestSegment(r.driveways,x,z,c.h);
   return near.gap<=-.35?footprintClear(r.solidAt,x,z,c.h,w+.3,d+.3,.2)&&!r.propAt(x,z,c.h,w,d,.3):openGround(r,x,z,c.h,near)==='open'});
  const isWall=c=>{for(let k=-1;k<9;k+=.5){const x=c.qx+c.nx*(c.w/2+k),z=c.qz+c.nz*(c.w/2+k);if(r.solidAt(x,z))return k>=1&&nearestSegment(r.driveways,x,z,c.h).gap>0;if(r.walkers.some(p=>hypot(p.x-x,p.z-z)<4)||r.propAt(x,z,c.h,w,d,.3)||(r.rails||[]).some(s=>closestOn(s,x,z).d<s.w/2+3))return false}return false};
  function find(test){for(const c of candidates()){if(!test(c))continue;centre(c.qx,c.qz);if(test(c))return c;centre(home.x,home.z)}return null}
  const open=find(isOpen);centre(home.x,home.z);const wall=find(isWall);
  function drive(spot,mode){
   centre(spot.qx,spot.qz);
   Object.assign(r,{explore:mode==='explore',memory:mode==='test',x:spot.qx+sin(spot.h)*(spot.w/2-1.4),z:spot.qz-cos(spot.h)*(spot.w/2-1.4),heading:spot.h,v:0,gas:true,steer:0,drag:0,offroad:false,blocked:false,gear:1});
   let top=0,entered=false,note='';
   for(let n=0;n<160;n++){clock+=1/30;driveTrip(1/30);top=max(top,abs(r.v));if(r.offroad&&!note)note=$('vehicleStatus').textContent;
    const c=cos(r.heading),s=sin(r.heading);for(const [a,b] of [[-w/2,d/2],[w/2,d/2],[0,0],[-w/2,-d/2],[w/2,-d/2]])if(r.solidAt(r.x+a*c+b*s,r.z+a*s-b*c))entered=true;
    if(r.surface==='open'&&r.propAt(r.x,r.z,r.heading,w,d,0))entered=true}
   const gap=nearestSegment(r.driveways,r.x,r.z,r.heading).gap;r.gas=false;
   return {gap:+gap.toFixed(2),offroad:r.offroad,top:+top.toFixed(2),entered,note,status:$('vehicleStatus').textContent,label:$('road').dataset.label}
  }
  const result={found:!!open&&!!wall,explore:drive(open,'explore'),learn:drive(open,'learn'),test:drive(open,'test'),wall:drive(wall,'explore')};
  Object.assign(r,{explore:true,memory:false});return result});
 assert(roam.found,'No kerb beside open ground and a building near the station');
 assert(roam.explore.gap>2&&roam.explore.offroad&&roam.explore.top<=15/3.6+.01&&/Open ground/.test(roam.explore.note),JSON.stringify(roam.explore));
 for(const mode of ['learn','test'])assert(roam[mode].gap<=0&&!roam[mode].offroad&&/stay on real roads/.test(roam[mode].status),JSON.stringify(roam[mode]));
 assert(!roam.wall.entered&&/Building/.test(roam.wall.status),JSON.stringify(roam.wall));
 console.log(`#76 explore: ${roam.explore.gap} m beyond the kerb at ≤15 km/h · Learn/Test held at the kerb · building blocked: "${roam.wall.status}"`);
 if(capture){
  await page.evaluate(()=>{trip.v=0;trip.camera=0;trip.refresh=0;clock+=1;driveTrip(0)});await shot(page,'after-building-blocked');
 }
 assert.deepEqual(errors,[]);await page.close();
}

async function views(browser,base,spots={}){
 const {page,errors}=await open(browser,base),tag=base?'before':'after';
 for(const [name,place] of Object.entries(places)){if(name==='hospital')continue;
  await visit(page,place,null);await shot(page,`${tag}-${name}`);
  // Third-person on foot behind a footpath group; the pose found on the new build is reused for the old one.
  spots[name]=await page.evaluate(spot=>{const r=trip;
   if(!spot){let best=-1;for(const p of r.walkers){if(hypot(p.x-r.tilePos[0],p.z-r.tilePos[1])>30)continue;
     for(const dir of [-1,1]){const ux=p.dx*dir,uz=p.dz*dir,n=r.walkers.filter(o=>{const dx=o.x-p.x,dz=o.z-p.z,a=dx*ux+dz*uz;return a>-.5&&a<26&&abs(dx*uz-dz*ux)<9}).length;
      if(n<=best)continue;best=n;const q=nearestSegment(r.driveways,p.x,p.z,0).q,ox=q.x-p.x,oz=q.z-p.z,o=hypot(ox,oz)||1;
      spot={x:p.x-ux*5+ox/o*1.1,z:p.z-uz*5+oz/o*1.1,h:Math.atan2(ux,-uz)-Math.sign(ox*uz-oz*ux)*.12}}}}
   Object.assign(r,{park:{x:r.x,z:r.z,h:r.heading},walking:true,x:spot.x,z:spot.z,heading:spot.h,v:0,stride:0,camera:1,look:0,refresh:0});
   r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];driveTrip(0);return spot},spots[name]);
  await shot(page,`${tag}-${name}-footpath`);
  // #93: stand across the street from the busiest estimated shopfront; the old build is shown from the same spot.
  spots[name+'-shops']=await page.evaluate(spot=>{const r=trip;
   if(!spot&&r.fronts){let best=-1;for(const f of r.fronts){const n=r.walkers.filter(p=>/keeper|browse|errand/.test(p.task)&&hypot(p.x-f.x,p.z-f.z)<9).length+r.fronts.filter(o=>hypot(o.x-f.x,o.z-f.z)<12).length*.5;
     const x=f.x+f.nx*8,z=f.z+f.nz*8;if(n>best&&!r.solidAt(x,z,.4)){best=n;spot={x,z,h:Math.atan2(-f.nx,f.nz)}}}}
   if(!spot)return null;if(typeof crash!=='undefined'&&crash)endCrash();Object.assign(r,{walking:true,x:spot.x,z:spot.z,heading:spot.h,v:0,stride:0,camera:1,look:0,refresh:0});
   r.position=[r.points[0][0]+r.x/r.east,r.points[0][1]-r.z/111195];driveTrip(0);return spot},spots[name+'-shops']);
  if(spots[name+'-shops'])await shot(page,`${tag}-${name}-shops`);
  await page.evaluate(()=>{Object.assign(trip,{walking:false,camera:0,x:trip.park.x,z:trip.park.z,heading:trip.park.h,park:null})});
 }
 if(!base){
  // Explore off-road onto the open ground beside the station approach.
  await visit(page,places.station);
  await page.evaluate(()=>{const r=trip;
   for(const s of r.driveways){if(s.w<5||s.len<12||closestOn(s,r.x,r.z).d>70)continue;for(const side of [-1,1]){const nx=-s.dz/s.len*side,nz=s.dx/s.len*side,qx=s.a[0]+s.dx*.5,qz=s.a[1]+s.dz*.5,h=Math.atan2(nx,-nz);
    const {w,d}=streetCar.userData;
    if([...Array(19)].every((_,i)=>{const k=i*.5-1.4,x=qx+nx*(s.w/2+k),z=qz+nz*(s.w/2+k),near=nearestSegment(r.driveways,x,z,h);return near.gap<=-.35?footprintClear(r.solidAt,x,z,h,w+.3,d+.3,.2)&&!r.propAt(x,z,h,w,d,.3):openGround(r,x,z,h,near)==='open'})){
     Object.assign(r,{x:qx+nx*(s.w/2-1.4),z:qz+nz*(s.w/2-1.4),heading:h,v:0,gas:true,offroad:false});for(let n=0;n<70;n++){clock+=1/30;driveTrip(1/30)}r.gas=false;r.v=0;r.heading+=.9;r.refresh=0;driveTrip(0);return}}}
  });
  await shot(page,'after-open-ground');
 }
 assert.deepEqual(errors,[]);await page.close();return spots
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  await check(browser);
  if(capture){const spots=await views(browser,false);await views(browser,true,spots)}
 }catch(error){console.error(error);process.exitCode=1}finally{await browser?.close();server.close()}
});
