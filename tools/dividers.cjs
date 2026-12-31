// node tools/dividers.cjs with Chrome and playwright-core.
// Exercise the DMart owner correction (#116) and the junction inference rules (#137).
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(readFileSync(data?'public/kachiguda.json':'public/index.html'));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.getByRole('button',{name:/Start ride/}).click();
  await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
  const result=await page.evaluate(async()=>{
   const data=await (await fetch('/kachiguda.json')).json();
   const r=trip,saved=[...undividedWays];
   const centre=(x,z)=>{r.position=[r.points[0][0]+x/r.east,r.points[0][1]-z/111195];buildStreets(x,z);r.tilePos=[x,z];r.lastBuild=clock;dirtyCity=false};
   const pieces=(x,z)=>{const near=new Set(r.mapStreets.filter(s=>!s.restricted&&hypot(x-s.a[0],z-s.a[1])<140+s.len).map(s=>({...s,divided:s.oneway})));return medianPieces(r.mapStreets,near,x,z)};
   const [cx,cz]=worldPoint([78.4969248,17.3885624]);
   // Drive from the diagonal road into public side street 281764146, opposite the store.
   function drive(){
    centre(cx,cz);
    const side=r.mapStreets.filter(s=>s.id===281764146),main=r.mapStreets.filter(s=>s.id===312540653);
    let end=null;for(const s of side)for(const p of [s.a,[s.a[0]+s.dx,s.a[1]+s.dz]])for(const m of main){const q=closestOn(m,...p);if(q.d<m.w/2+1.5&&(!end||q.d<end.d))end={p,q,s,d:q.d}}
    const far=[end.s.a,[end.s.a[0]+end.s.dx,end.s.a[1]+end.s.dz]].sort((a,b)=>hypot(b[0]-end.q.x,b[1]-end.q.z)-hypot(a[0]-end.q.x,a[1]-end.q.z))[0];
    // Start 9 m back on the far carriageway, facing the side street.
    const other=r.mapStreets.filter(s=>s.id===312540654).map(s=>closestOn(s,end.q.x,end.q.z)).sort((a,b)=>a.d-b.d)[0];
    const h=Math.atan2(end.q.x-other.x,-(end.q.z-other.z));
    Object.assign(r,{x:other.x,z:other.z,heading:h,v:0,steer:0,drag:0,gas:true,brake:false,walking:false,auto:false,refresh:0,tilePos:null,history:[]});
    centre(r.x,r.z);r.walkers=[];
    let inside=false,passed=false;for(let i=0;i<220&&!inside;i++){clock+=1/30;driveTrip(1/30);const aim=hypot(r.x-end.q.x,r.z-end.q.z)>2.5&&!passed?[end.q.x,end.q.z]:far;if(aim===far)passed=true;r.heading=Math.atan2(aim[0]-r.x,-(aim[1]-r.z));inside=r.mapStreets.some(s=>s.id===281764146&&closestOn(s,r.x,r.z).d<s.w/2&&hypot(r.x-end.q.x,r.z-end.q.z)>6)}
    const trace={v:+r.v.toFixed(2),surface:r.surface};r.gas=false;return {inside,gap:+hypot(r.x-end.q.x,r.z-end.q.z).toFixed(1),trace};
   }
   const after=drive();
   undividedWays.clear();const inferred=pieces(cx,cz);const blocked=drive();saved.forEach(w=>undividedWays.add(w));
   // The former divider spots are not solid once corrected.
   centre(cx,cz);const now=pieces(cx,cz),solid=inferred.filter(p=>r.propAt?.(p.x,p.z)).length;
   // Elsewhere: the DMart override itself must not change unrelated corridors.
   const elsewhere=[];
   const ways=data.roads.filter(w=>w[4]&&!undividedWays.has(w[0]));
   for(const w of ways){if(elsewhere.length>=3)break;const [x,z]=w[1][Math.floor(w[1].length/2)].map(v=>v/10);
    const [px,pz]=worldPoint([data.origin[0]+x/data.east,data.origin[1]-z/111195]);
    centre(px,pz);const p=pieces(px,pz);if(!p.length)continue;
    const kept=p.length;undividedWays.clear();const raw=pieces(px,pz).length;saved.forEach(v=>undividedWays.add(v));
    elsewhere.push({way:w[0],kept,raw})}
   const street=(id,a,dx,dz,extras={})=>({id,a,dx,dz,len:hypot(dx,dz),w:5.5,...extras});
   const near=street(1,[0,0],65,0,{oneway:true}),far=street(2,[65,10],-65,0,{oneway:true});
   const side=street(3,[30,10],0,20);
   const scan=(second,crossing)=>{
    const pair=[near,second];
    return medianPieces(crossing?[...pair,crossing]:pair,pair,30,5);
   };
   const midCount=ps=>ps.filter(p=>abs(p.x-30)<4.5).length;
   const plain=scan(far),open=scan(far,side);
   const junction={
    plain:midCount(plain),gap:midCount(open),
    approachRetained:open.filter(p=>abs(p.x-30)>6).length===plain.filter(p=>abs(p.x-30)>6).length,
    restricted:midCount(scan(far,{...side,restricted:true})),
    overpass:midCount(scan(far,{...side,properties:{layer:'1',bridge:'yes'}})),
    disconnected:midCount(scan(far,{...side,a:[30,11.5]})),
    parallel:scan({...far,a:[0,10],dx:65}).length,
    sameWay:scan({...far,id:near.id}).length,
    differentLevel:scan({...far,properties:{bridge:'yes'}}).length,
    noFarFallback:medianPieces([near,street(4,[0,8],65,0,{oneway:true}),far],[near],30,5).length
   };
   centre(cx,cz);
   const guidedWay=r.mapStreets.find(s=>s.id===312540653&&s.len>12);
   let guided;
   const actual=medianPieces;
   medianPieces=(streets,near,...rest)=>{
    const result=actual(streets,near,...rest);guided={mapped:[...near].some(s=>s.id===guidedWay.id),pieces:result.length};return result;
   };
   try{
    r.roam=false;r.d=0;r.distances=[0,guidedWay.len];r.roadInfo=[];
    r.path=[guidedWay.a,[guidedWay.a[0]+guidedWay.dx,guidedWay.a[1]+guidedWay.dz]];
    centre(cx,cz);
   }finally{medianPieces=actual}
   return {inferred:inferred.length,now:now.length,solid,after,blocked,elsewhere,junction,guided};
  });
  assert(result.inferred>100,`baseline inference near DMart ${result.inferred}`);
  assert.equal(result.now,0,'no divider pieces near DMart');
  assert.equal(result.solid,0,'former divider spots are not solid');
  assert(result.after.inside,`car reaches side street 281764146: ${JSON.stringify(result.after)}`);
  assert(!result.blocked.inside,`control: inferred divider blocks the same drive ${JSON.stringify(result.blocked)}`);
  assert(result.elsewhere.length>=3,'found dividers elsewhere');
  for(const e of result.elsewhere)assert.equal(e.kept,e.raw,`divider unchanged at way ${e.way}`);
  const {junction:j}=result;
  assert(j.plain>0,'opposed same-level carriageways still get a median away from junctions');
  assert.equal(j.gap,0,'public side street at the far carriageway has a clear median crossing');
  assert(j.approachRetained,'the new gap does not remove median pieces along the approaches');
  for(const label of ['restricted','overpass','disconnected'])assert.equal(j[label],j.plain,`${label} side street must not cut an inferred median`);
  assert.equal(j.parallel,0,'same-direction one-ways do not imply a centre divider');
  assert.equal(j.sameWay,0,'disjoint segments of one OSM way do not imply a centre divider');
  assert.equal(j.differentLevel,0,'a bridge and an at-grade carriageway are not a median pair');
  assert.equal(j.noFarFallback,0,'an ambiguous closest pair must not be replaced by a farther pair');
  assert.deepEqual(result.guided,{mapped:true,pieces:0},'guided rides retain OSM IDs and respect the DMart correction');
  assert.deepEqual(errors,[]);
  console.log(`#116 DMart Kachiguda X Roads: ${result.inferred} inferred divider pieces → ${result.now}; former spots solid ${result.solid}`);
  console.log(`#116 drive into side street 281764146: reached (${result.after.gap} m past the kerb); with inference restored the divider stops it at ${result.blocked.gap} m`);
  console.log(`#116 elsewhere unchanged: ${result.elsewhere.map(e=>`way ${e.way} ${e.kept} pieces`).join(', ')}`);
  console.log('#137 public junction clearance, grade and direction guards, and guided DMart correction passed');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
