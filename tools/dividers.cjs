// node tools/dividers.cjs with Chrome and playwright-core.
// Owner divider corrections (#116): no inferred divider opposite DMart at Kachiguda X Roads; inference elsewhere unchanged.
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
    centre(r.x,r.z);
    let inside=false,passed=false;for(let i=0;i<220&&!inside;i++){clock+=1/30;driveTrip(1/30);const aim=hypot(r.x-end.q.x,r.z-end.q.z)>2.5&&!passed?[end.q.x,end.q.z]:far;if(aim===far)passed=true;r.heading=Math.atan2(aim[0]-r.x,-(aim[1]-r.z));inside=r.mapStreets.some(s=>s.id===281764146&&closestOn(s,r.x,r.z).d<s.w/2&&hypot(r.x-end.q.x,r.z-end.q.z)>6)}
    const trace={v:+r.v.toFixed(2),surface:r.surface};r.gas=false;return {inside,gap:+hypot(r.x-end.q.x,r.z-end.q.z).toFixed(1),trace};
   }
   const after=drive();
   undividedWays.clear();const inferred=pieces(cx,cz);const blocked=drive();saved.forEach(w=>undividedWays.add(w));
   // The former divider spots are not solid once corrected.
   centre(cx,cz);const now=pieces(cx,cz),solid=inferred.filter(p=>r.propAt?.(p.x,p.z)).length;
   // Elsewhere: every one-way pair outside the correction keeps its divider.
   const elsewhere=[];
   const ways=data.roads.filter(w=>w[4]&&!undividedWays.has(w[0]));
   for(const w of ways){if(elsewhere.length>=3)break;const [x,z]=w[1][Math.floor(w[1].length/2)].map(v=>v/10);
    const [px,pz]=worldPoint([data.origin[0]+x/data.east,data.origin[1]-z/111195]);
    centre(px,pz);const p=pieces(px,pz);if(!p.length)continue;
    const kept=p.length;undividedWays.clear();const raw=pieces(px,pz).length;saved.forEach(v=>undividedWays.add(v));
    elsewhere.push({way:w[0],kept,raw})}
   return {inferred:inferred.length,now:now.length,solid,after,blocked,elsewhere};
  });
  assert(result.inferred>100,`baseline inference near DMart ${result.inferred}`);
  assert.equal(result.now,0,'no divider pieces near DMart');
  assert.equal(result.solid,0,'former divider spots are not solid');
  assert(result.after.inside,`car reaches side street 281764146: ${JSON.stringify(result.after)}`);
  assert(!result.blocked.inside,`control: inferred divider blocks the same drive ${JSON.stringify(result.blocked)}`);
  assert(result.elsewhere.length>=3,'found dividers elsewhere');
  for(const e of result.elsewhere)assert.equal(e.kept,e.raw,`divider unchanged at way ${e.way}`);
  assert.deepEqual(errors,[]);
  console.log(`#116 DMart Kachiguda X Roads: ${result.inferred} inferred divider pieces → ${result.now}; former spots solid ${result.solid}`);
  console.log(`#116 drive into side street 281764146: reached (${result.after.gap} m past the kerb); with inference restored the divider stops it at ${result.blocked.gap} m`);
  console.log(`#116 elsewhere unchanged: ${result.elsewhere.map(e=>`way ${e.way} ${e.kept} pieces`).join(', ')}`);
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
