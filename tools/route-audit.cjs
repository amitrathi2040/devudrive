// node tools/route-audit.cjs [route ...] with Chrome and playwright-core.
// Driver's-eye view 22 m before every decision on public practice routes, for owner ground-truth review.
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync,writeFileSync}=require('node:fs');
const {createServer}=require('node:http');
const routes={school:[3,'Arya Bhatta Primary School'],parks:[4,'Sundarayya Park'],mall:[6,'Maheshwari Parmeshwari Mall']};
const pick=process.argv.slice(2).filter(a=>routes[a]);
const out='docs/review/route-audit';
const server=createServer((req,res)=>{const data=req.url==='/kachiguda.json';res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');res.end(readFileSync(data?'public/kachiguda.json':'public/index.html'))});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  for(const id of pick.length?pick:Object.keys(routes)){
   const [card,destination]=routes[id];mkdirSync(`${out}/${id}`,{recursive:true});
   const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`http://127.0.0.1:${server.address().port}/`);
   await page.evaluate(()=>enterMap(0));
   const cards=page.locator('.miniTrip');await cards.first().waitFor();
   await cards.nth(card).locator('.primary').click();
   await page.waitForFunction(d=>trip?.loaded&&trip.to===d,destination,{timeout:60000});
   const turns=await page.evaluate(()=>trip.turns.map((t,i)=>({i,at:t.at,label:t.label,road:t.road||'',ask:!!t.ask,where:locationAt(t.at)})).filter(t=>t.ask));
   const rows=[];
   for(const [n,t] of turns.entries()){
    const info=await page.evaluate(({at})=>{
     const r=trip,d=max(0,at-22),[x,z]=worldPoint(locationAt(d)),[a,b]=worldPoint(locationAt(d+4));
     Object.assign(r,{d,x,z,heading:Math.atan2(a-x,z-b),v:0,gas:false,brake:false,steer:0,refresh:0,tilePos:null,camera:0});
     r.position=locationAt(d);buildStreets(x,z);r.tilePos=[x,z];r.lastBuild=clock;dirtyCity=false;clock+=1;driveTrip(0);
     const here=nearestSegment(r.driveways,x,z,r.heading);
     // Flag inferred dividers within 12 m of the junction: the commonest mismatch so far (#116).
     const [tx,tz]=worldPoint(locationAt(at)),near=new Set(r.mapStreets.filter(s=>!s.restricted&&hypot(tx-s.a[0],tz-s.a[1])<140+s.len).map(s=>({...s,divided:s.oneway})));
     const divider=medianPieces(r.mapStreets,near,tx,tz).filter(p=>hypot(p.x-tx,p.z-tz)<12).length;
     return {street:here?cleanStreetName(here.s):'',divider};
    },t);
    await page.waitForTimeout(500);
    const file=`${id}/turn-${String(n+1).padStart(2,'0')}.jpg`;
    await page.screenshot({path:`${out}/${file}`,type:'jpeg',quality:70});
    rows.push({n:n+1,label:t.label,street:info.street,divider:info.divider,lat:+t.where[1].toFixed(6),lon:+t.where[0].toFixed(6),file});
   }
   writeFileSync(`${out}/${id}/turns.json`,JSON.stringify({route:id,destination,turns:rows},null,1));
   // Contact sheet: one tile per decision with its instruction and public coordinates.
   const tiles=rows.map(r=>`<figure><img src="data:image/jpeg;base64,${readFileSync(`${out}/${r.file}`).toString('base64')}"><figcaption><b>${r.n}. ${r.label}</b><br>${r.street||'unnamed street'} · ${r.lat}, ${r.lon}${r.divider?' · <span style="color:#ffd23f">⚠ inferred divider at this junction — check</span>':''}</figcaption></figure>`).join('');
   const sheet=await browser.newPage({viewport:{width:1600,height:900}});
   await sheet.setContent(`<style>body{margin:0;background:#0d1117;color:#e6edf3;font:15px system-ui;padding:14px}h1{font-size:22px;margin:0 0 10px}main{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0}img{width:100%;border-radius:8px}figcaption{padding:4px 2px}</style><h1>${id}: ${rows.length} decisions · driver's view 22 m before each turn · mark each ✓ or ✗ from local knowledge</h1><main>${tiles}</main>`,{waitUntil:'load'});
   await sheet.screenshot({path:`${out}/${id}-sheet.jpg`,type:'jpeg',quality:72,fullPage:true});
   await sheet.close();
   if(errors.length)throw Error(`${id}: ${errors[0]}`);
   console.log(`${id}: ${rows.length} decisions, ${rows.filter(r=>r.divider).length} with an inferred divider at the junction → ${out}/${id}-sheet.jpg`);
   await page.close();
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
