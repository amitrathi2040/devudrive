// node tools/gates.cjs [--capture] with Chrome and playwright-core (#138).
// Audits gates and access-restricted ways on every preset route, checks that OSM access=yes/permissive gates
// stay open, and with --capture writes driver views to docs/review/138-gates/ for owner confirmation.
const {chromium}=require('playwright-core');
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const capture=process.argv.includes('--capture'),out='docs/review/138-gates';
// Pending owner answer on #138: the school preset follows the Fever Hospital campus road, tagged access=private.
const schoolCampus=[696324103,1283575220,1283575221];
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(readFileSync(data?'public/kachiguda.json':'public/index.html'));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:960,height:600}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.getByRole('button',{name:/Start ride/}).click();
  await page.waitForFunction(()=>trip?.loaded,null,{timeout:60000});
  await page.evaluate(()=>loadMapLibrary());
  const data=await page.evaluate(()=>({open:localMap.openGates.map(String),closed:localMap.gates.map(String)}));
  const listed=await page.evaluate(()=>openGates.map(([id,at])=>[id,String(at)]));
  for(const [id,at] of listed){assert(data.open.includes(at),`open gate ${id} found in the extract`);assert(!data.closed.includes(at),`open gate ${id} not closed`)}

  const routes=[];
  for(const id of await page.evaluate(()=>localRides.map(s=>s[0]))){
   await page.evaluate(id=>startSnapshot(routeSnapshot(localRides.find(s=>s[0]===id)),false),id);
   await page.waitForFunction(()=>trip?.loaded,null,{timeout:60000});
   routes.push(await page.evaluate(id=>{
    const r=trip,res={id,length:round(r.length),closed:[],off:[]};
    const centre=(x,z)=>{r.position=[r.points[0][0]+x/r.east,r.points[0][1]-z/111195];buildStreets(x,z);r.tilePos=[x,z];r.lastBuild=clock;dirtyCity=false};
    let last=null;
    for(let d=0;d<r.length;d+=3){const [x,z]=worldPoint(locationAt(d));if(!last||hypot(x-last[0],z-last[1])>60){centre(x,z);last=[x,z]}
     const road=nearestSegment(r.driveways,x,z,0);
     if(!road||road.gap>-.35){const any=nearestSegment(r.mapStreets,x,z,0);res.off.push({d,way:any?.s.id,restricted:!!any?.s.restricted})}
     for(const g of r.gates)if(closestOn(g,x,z).d<1.2&&!res.closed.some(c=>abs(c-d)<10))res.closed.push(d)
    }
    return res},id));
  }
  for(const r of routes){
   assert.deepEqual(r.closed,[],`${r.id}: no closed gate across the preset route`);
   if(r.id==='school'){
    assert(r.off.length,'school: campus stretch still reported for the owner');
    for(const o of r.off)assert(o.restricted&&schoolCampus.includes(o.way),`school: only the campus road is off-limits ${JSON.stringify(o)}`);
   }else assert.deepEqual(r.off,[],`${r.id}: every metre is drivable`);
  }

  // Drive the parks preset through Municipal Park's permissive lift gate (node 11142873787), then
  // restore the old closed gate as a control.
  const drive=async closed=>page.evaluate(async closed=>{
   const at='25577,-18920';
   if(closed){localMap.openGates=localMap.openGates.filter(g=>String(g)!==at);localMap.gates.push(at.split(',').map(Number));for(const c of localMap.cells.values())for(const e of c)if(e.key==='openGates'&&String(e.item)===at)e.key='gates'}
   startSnapshot(routeSnapshot(localRides.find(s=>s[0]==='parks')),false);
   const r=trip;r.camera=1;
   for(let i=0;i<300&&!r.loaded;i++){clock+=1/30;driveTrip(1/30)}
   const [sx,sz]=worldPoint(locationAt(25)),[ax,az]=worldPoint(locationAt(28));
   Object.assign(r,{x:sx,z:sz,heading:Math.atan2(ax-sx,-(az-sz)),v:0,steer:0,drag:0,gas:true,brake:false,auto:false,refresh:0,tilePos:null,history:[]});
   let gated=false,far=0;
   for(let i=0;i<360;i++){clock+=1/30;driveTrip(1/30);gated||=r.gated;
    let best=1e9,d=0;for(let s=20;s<90;s+=.5){const [x,z]=worldPoint(locationAt(s)),q=hypot(r.x-x,r.z-z);if(q<best){best=q;d=s}}
    far=Math.max(far,d);const [u,v]=worldPoint(locationAt(d+4));r.heading=Math.atan2(u-r.x,-(v-r.z));if(far>65)break}
   r.gas=false;return {gated,far:round(far),gates:r.gates.length}
  },closed);
  const parks=await drive(false);
  assert(!parks.gated&&parks.far>65,`parks: car passes the open lift gate ${JSON.stringify(parks)}`);
  if(capture){mkdirSync(out,{recursive:true})}
  const shot=async(name,pos)=>{
   const jpeg=await page.evaluate(({pos})=>{
    Object.assign(trip,{position:pos.ll,heading:pos.h,camera:1,v:0,steer:0,look:0,loaded:false,lastBuild:-100,tilePos:null});streetFrame();
    return renderer.domElement.toDataURL('image/jpeg',.86).split(',')[1]},{pos});
   if(capture&&name)writeFileSync(`${out}/${name}.jpg`,Buffer.from(jpeg,'base64'));return jpeg};
  const viewAt=(id,d)=>page.evaluate(({id,d})=>{const r=routeSnapshot(localRides.find(s=>s[0]===id));trip.points=r.points;trip.distances=r.distances;
   const a=worldPoint(locationAt(d)),b=worldPoint(locationAt(d+4));return {ll:locationAt(d),h:Math.atan2(b[0]-a[0],-(b[1]-a[1]))}},{id,d});
  if(capture)await shot('parks-lift-gate-after',await viewAt('parks',30));
  const control=await drive(true);
  assert(control.gated&&control.far<50,`control: the closed bar stops the same drive ${JSON.stringify(control)}`);
  if(capture)await shot('parks-lift-gate-before',await viewAt('parks',30));
  assert.deepEqual(errors,[]);

  for(const r of routes)console.log(`${r.id.padEnd(13)} ${String(r.length).padStart(5)} m · closed gates on route ${r.closed.length} · off-limits ${r.off.length*3} m${r.off.length?` on ways ${[...new Set(r.off.map(o=>o.way))].join(', ')}`:''}`);
  console.log(`#138 open gates: ${listed.length} OSM access=yes/permissive gates stay open; parks drive reaches ${parks.far} m (closed-bar control stops at ${control.far} m)`);
  console.log('#138 school preset: campus road (access=private) still blocks the car — owner question on #138');

  if(capture){
   // Driver views (seat camera, 18 m before each site along the preset) for owner confirmation.
   const sites=JSON.parse(readFileSync(`${out}/sites.json`,'utf8'));
   for(const s of sites)s.jpeg=await shot(null,await viewAt(s.route,Math.max(0,s.at-18)));
   await page.setViewportSize({width:1500,height:Math.ceil(sites.length/3)*330+60});
   await page.setContent(`<body style="margin:0;background:#0b1622;color:#e8eef4;font:15px system-ui">
    <h1 style="font-size:20px;margin:14px 18px">#138 gates and private lanes on preset routes · driver view 18 m before each site · OSM 2026-12-31</h1>
    <div style="display:grid;grid-template-columns:repeat(3,490px);gap:10px;padding:0 10px">${sites.map((s,i)=>`<figure style="margin:0"><img src="data:image/jpeg;base64,${s.jpeg}" style="width:490px;height:245px;object-fit:cover;display:block">
    <figcaption style="padding:4px 2px;height:60px"><b>${i+1}. ${s.route} @ ${s.at} m</b> · ${s.caption}<br><span style="color:#ffb27a">In game: ${s.game}</span></figcaption></figure>`).join('')}</div></body>`);
   await page.screenshot({path:`${out}/contact-sheet.jpg`,type:'jpeg',quality:82,fullPage:true});
   console.log(`wrote ${sites.length} driver views and ${out}/contact-sheet.jpg`);
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
