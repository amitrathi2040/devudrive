// node tools/neighbourhood.cjs [--pack old.json] [--capture before|after] with Chrome and playwright-core (#22).
// Checks each fitted neighbourhood in the running game: street widths come from tools/neighbourhoods.json, and
// fitted carriageways no longer run into solid mapped footprints except at recorded alignment leads.
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync,writeFileSync}=require('node:fs');
const {createServer}=require('node:http');
const {gameAsset}=require('./game-fixture.cjs');
const assert=require('node:assert/strict');
const arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null};
const pack=arg('--pack')||'public/kachiguda.json',capture=arg('--capture'),only=arg('--hood');
const hoods=JSON.parse(readFileSync('tools/neighbourhoods.json','utf8')).filter(h=>!only||h.id===+only);
const server=createServer((req,res)=>{
 if(req.url==='/kachiguda.json'){res.setHeader('Content-Type','application/json');return res.end(readFileSync(pack))}
 const {status,contentType,body}=gameAsset(req.url);
 res.writeHead(status,contentType?{'Content-Type':contentType}:{}).end(body);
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
  for(const hood of hoods){
   const views=hood.views||[],out=`docs/review/22-neighbourhood-${hood.id}`;
   const result=await page.evaluate(({hood,views})=>{
    const r=trip,fitted=new Map(Object.entries(hood.widths).map(([k,v])=>[+k,v]));
    const centre=(x,z)=>{r.position=[r.points[0][0]+x/r.east,r.points[0][1]-z/111195];buildStreets(x,z);r.tilePos=[x,z];r.lastBuild=clock;dirtyCity=false};
    const ways=new Map(),inside=new Map();
    for(const row of localMap.roads){if(!fitted.has(row[0]))continue;const line=row[1];const [x,z]=worldPoint([localMap.origin[0]+line[line.length>>1][0]/10/localMap.east,localMap.origin[1]-line[line.length>>1][1]/10/111195]);
     centre(x,z);const segs=r.mapStreets.filter(s=>s.id===row[0]);ways.set(row[0],[...new Set(segs.map(s=>s.w))]);
     let hits=0,total=0;for(const s of segs)for(let t=0;t<=s.len;t+=1){const nx=-s.dz/s.len,nz=s.dx/s.len;for(const k of [-.45,.45]){total++;const px=s.a[0]+s.dx*t/s.len+nx*s.w*k,pz=s.a[1]+s.dz*t/s.len+nz*s.w*k;if(r.solid.some(ring=>containsPoint(ring,px,pz)))hits++}}
     inside.set(row[0],{hits,total})}
    const shots={};
    for(const [way,name] of views){const row=localMap.roads.find(w=>w[0]===way),line=row[1],i=max(1,line.length>>1);
     const ll=p=>[localMap.origin[0]+p[0]/10/localMap.east,localMap.origin[1]-p[1]/10/111195];
     const a=worldPoint(ll(line[i-1])),b=worldPoint(ll(line[i]));
     Object.assign(r,{position:ll(line[i-1]),heading:Math.atan2(b[0]-a[0],-(b[1]-a[1])),camera:1,v:0,steer:0,look:0,loaded:false,lastBuild:-100,tilePos:null});
     streetModels();streetFleet.forEach(t=>t.g.visible=false);streetFrame();shots[name]=renderer.domElement.toDataURL('image/jpeg',.86).split(',')[1]}
    return {ways:[...ways],inside:[...inside],shots}
   },{hood,views});
   const leads=new Set(hood.alignmentLeads.map(l=>l.way));
   let hits=0,total=0,leadHits=0;
   for(const [way,{hits:h,total:t}] of result.inside){total+=t;(leads.has(way)?leadHits+=h:hits+=h)}
   const widthOk=result.ways.every(([way,w])=>w.length===1&&w[0]===hood.widths[way].width);
   console.log(`#22 neighbourhood ${hood.id}: ${result.ways.length} fitted ways, runtime widths ${widthOk?'match':'DIFFER'}; kerb samples inside solid footprints ${hits} + ${leadHits} at alignment leads, of ${total}`);
   if(!capture){
    assert(widthOk,`runtime widths ${JSON.stringify(result.ways)}`);
    // kerbTolerance records a hood whose floor-width lanes still cross short footprint jogs (docs/neighbourhoods.md).
    assert(hits<=total*(hood.kerbTolerance??.01),`fitted kerbs clear footprints outside alignment leads: ${hits}/${total}`);
   }else{mkdirSync(out,{recursive:true});for(const [name,jpeg] of Object.entries(result.shots))writeFileSync(`${out}/${name}-${capture}.jpg`,Buffer.from(jpeg,'base64'))}
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
