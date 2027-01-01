// node tools/route-drive.cjs [--routes 0,3] [--styles learn,memory,plan] [--record] with Chrome and playwright-core.
// Deterministic route bot: seeded randomness, no traffic, the game stepped at a fixed 60 Hz,
// and pure-pursuit steering along the suggested route with a speed-dependent lookahead.
// Plan my own replays tools/route-drive-osrm.json; --record refreshes it from the public OSRM router.
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {gameRoute}=require('./game-fixture.cjs');
const arg=name=>{const i=process.argv.indexOf(name);return i>0?process.argv[i+1].split(','):null};
const styles=arg('--styles')||['learn','memory','plan'];
const osrmFile=__dirname+'/route-drive-osrm.json',record=process.argv.includes('--record');

function seedRandom(){let a=0x9e3779b9;Math.random=()=>{a|=0;a=a+0x6d2b79f5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

async function open(browser){
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(seedRandom);
 await page.route('https://ride.invalid/**',gameRoute());
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 for(const host of ['photon.komoot.io','upload.wikimedia.org','deargormint-api.azurewebsites.net'])await page.route(`https://${host}/**`,r=>r.abort());
 await page.route('https://router.project-osrm.org/**',async r=>{
  if(!record)return r.fulfill({json:JSON.parse(fs.readFileSync(osrmFile,'utf8'))});
  const res=await r.fetch();const json=await res.json();
  // Keep the replay fixture unless OSRM actually found a route.
  if(res.ok()&&json.code==='Ok'&&json.routes?.length)fs.writeFileSync(osrmFile,JSON.stringify(json)+'\n');
  else console.error('OSRM returned no route; kept',osrmFile,res.status(),json.code);
  return r.fulfill({response:res,json});
 });
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:/Start ride/}).first().waitFor();
 return {page,errors};
}

// Runs inside the page. Returns once the ride ends or the frame budget runs out.
function pilot(maxFrames){
 const r=trip,wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
 const P=r.path,D=r.distances,total=D.at(-1);
 const at=s=>{s=Math.min(Math.max(s,0),total);let i=1;while(i<D.length-1&&D[i]<s)i++;const f=(s-D[i-1])/((D[i]-D[i-1])||1);return [P[i-1][0]+(P[i][0]-P[i-1][0])*f,P[i-1][1]+(P[i][1]-P[i-1][1])*f]};
 const bearing=(a,b)=>Math.atan2(b[0]-a[0],-(b[1]-a[1]));
 const stats=window.pilotStats??={frames:0,seg:1,worstDev:0,worstGap:0,blocked:0,kerb:0};
 // Where the first blocked frame happened, with the route's clearance from the kerb around it.
 const gapAt=(x,z)=>{const n=nearestSegment(r.driveways,x,z,r.heading);return n?[+n.gap.toFixed(2),n.s.w]:[null,null]};
 const blockedAt=(s,goal)=>({s:+s.toFixed(1),x:+r.x.toFixed(1),z:+r.z.toFixed(1),heading:+r.heading.toFixed(2),drag:+r.drag.toFixed(2),surface:r.surface,goal:goal.map(n=>+n.toFixed(1)),car:gapAt(r.x,r.z),route:[-4,0,4,8].map(d=>[d,...gapAt(...at(s+d))])});
 for(let n=0;n<maxFrames&&state==='ride';n++){
  // Project onto the route, searching a short window ahead so loops and U-turns stay ordered.
  let best=Infinity,s=0;
  for(let i=Math.max(1,stats.seg-2);i<Math.min(D.length,stats.seg+12);i++){
   const [ax,az]=P[i-1],[bx,bz]=P[i],dx=bx-ax,dz=bz-az,l2=dx*dx+dz*dz||1;
   const t=Math.min(1,Math.max(0,((r.x-ax)*dx+(r.z-az)*dz)/l2)),px=ax+dx*t,pz=az+dz*t,g=Math.hypot(r.x-px,r.z-pz);
   if(g<best){best=g;s=D[i-1]+t*Math.sqrt(l2);stats.seg=i}
  }
  stats.worstGap=Math.max(stats.worstGap,best);
  const v=Math.max(r.v,0),look=Math.min(10,2.5+v*0.7),goal=at(s+look);
  const alpha=wrap(bearing([r.x,r.z],goal)-r.heading);
  // Invert the game's bicycle model so the wheel asks for exactly the pure-pursuit curvature.
  const k=2*Math.sin(alpha)/look,steer=Math.atan(k*2.55)*(1+.012*v*v)/.61;
  r.drag=Math.max(-1,Math.min(1,steer));
  // Slow for the sharpest bend still to come, measured against the car's own heading so it stays slow mid-corner.
  let turn=0;for(let d=2;d<=20;d+=2)turn=Math.max(turn,Math.abs(wrap(bearing(at(s+d-2),at(s+d))-r.heading)));
  // Pure pursuit can see the exit too late to make a sharp turn. Lead it by
  // the tangent distance of a full-lock arc, leaving 45 cm for inside clearance
  // and capping the lead so near-hairpins don't cut across the junction.
  const i=stats.seg;
  if(i+1<P.length){
   const out=bearing(P[i],P[i+1]),bend=wrap(out-bearing(P[i-1],P[i]));
   const radius=2.55/Math.tan(.61/(1+.012*v*v));
   const lead=Math.min(5.6,radius*Math.tan(Math.abs(bend)/2)-.45);
   if(Math.abs(bend)>1.4&&D[i]-s<lead&&Math.abs(wrap(out-r.heading))>.3)r.drag=Math.sign(bend);
  }
  const left=total-s,target=Math.min(Math.abs(r.drag)>.5?2:7.5,7.5-5.5*Math.min(1,turn/1.2),Math.sqrt(Math.max(0,2*1.8*(left-2.5))));
  r.gas=v<target-.3;r.brake=v>target+.6||left<2.5;
  const slides=window.kerbContacts;
  clock+=1/60;tick(1/60);stats.frames++;
  // driveTrip clears r.blocked after a successful kerb slide, so count slides as contact too.
  const slid=window.kerbContacts>slides;if(slid)stats.kerb++;
  if(r.blocked||slid){if(!stats.firstBlock)stats.firstBlock={...blockedAt(s,goal),slid};if(r.blocked)stats.blocked++}
  stats.worstDev=Math.max(stats.worstDev,r.deviation||0);
 }
 return {state,...stats,x:+r.x.toFixed(1),z:+r.z.toFixed(1),surface:r.surface};
}

async function drive(browser,index,style){
 const {page,errors}=await open(browser);
 const routes=await page.$$eval('#rideTo option',o=>o.map(x=>x.textContent));
 const label=typeof index==='string'?index:routes.filter(t=>!/Explore/.test(t))[index];
 await page.evaluate(()=>{$('pickerTraffic').value='0';save.sound=false;save.voice=false;save.model=0});
 if(style==='plan'){
  // The player's path: Choose map → Hyderabad → Plan my own → two local places → Guided.
  await page.getByRole('button',{name:'Choose map'}).click();
  await page.getByRole('button',{name:/Hyderabad/}).click();
  await page.waitForFunction(()=>cityReady&&!$('rides').hidden,null,{timeout:60000});
  await page.getByRole('button',{name:'Plan my own'}).click();
  for(const [field,text] of [['#startPlace','Kacheguda Railway Station'],['#endPlace',label]]){
   await page.locator(field).fill(text);await page.locator('#searchPlace').click();
   await page.waitForFunction(()=>$('results').children.length);await page.locator('#results > *').first().click();
  }
  await page.locator('#plan').click();
  await page.getByRole('button',{name:'Guided',exact:true}).click();
 }else{
  const summary=page.locator('.route-card:not([open]) > summary');
  if(await summary.count())await summary.press('Enter');
  await page.selectOption('#rideTo',{label});
  await page.locator(`input[name=style][value=${style}]`).check({force:true});
  await page.getByRole('button',{name:/Start ride/}).first().click();
 }
 await page.waitForFunction(()=>state==='ride'&&trip?.loaded&&trip.mapStreets?.length,null,{timeout:60000});
 await page.evaluate(src=>{window.tick=driveTrip;driveTrip=()=>{};window.pilot=(0,eval)('('+src+')');
  // Only fixed pilot steps advance the simulation clock; animation frames still render and deliver input.
  const render=frame;frame=now=>{const c=clock;try{render(now)}finally{clock=c}};
  const slide=slideKerb;window.kerbContacts=0;slideKerb=(...a)=>{window.kerbContacts++;return slide(...a)};
  // Set the stationary fixture's left-lane start from the road width. The default
  // 1.5 m offset puts the car outside the legal driving strip on a 3.2 m road.
  const r=trip,road=nearestSegment(r.driveways,0,0,r.heading);
  if(road&&-r.offset>road.s.w/4){
   r.offset=-road.s.w/4;r.x=Math.cos(r.heading)*r.offset;r.z=Math.sin(r.heading)*r.offset;
  }},pilot.toString());
 const len=await page.evaluate(()=>trip.length);let res;
 // 600 frames = 10 simulated seconds per round trip; budget at least 2.5 m/s plus a minute.
 for(let i=0,rounds=Math.ceil((len/2.5+60)/10);i<rounds;i++){res=await page.evaluate(n=>pilot(n),600);if(res.state!=='ride')break}
 await page.close();
 return {label,style,len:Math.round(len),secs:+(res.frames/60).toFixed(1),...res,errors};
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const probe=await open(browser);
  const count=await probe.page.$$eval('#rideTo option',o=>o.filter(x=>!/Explore/.test(x.textContent)).length);await probe.page.close();
  const indexes=arg('--routes')?.map(Number)??[...Array(count).keys()];
  const failures=[],jobs=[];for(const i of indexes)for(const style of styles.filter(s=>s!=='plan'))jobs.push([i,style]);
  // One Plan my own trip from the station, routed by the recorded OSRM response.
  if(styles.includes('plan'))jobs.push(['Sundarayya Park','plan']);
  for(const [i,style] of jobs){
   const r=await drive(browser,i,style);
   console.log(JSON.stringify({route:r.label,style,len:r.len,state:r.state,secs:r.secs,worstDev:+r.worstDev.toFixed(1),worstGap:+r.worstGap.toFixed(2),blocked:r.blocked,kerb:r.kerb,end:[r.x,r.z,r.surface],firstBlock:r.firstBlock}));
   if(r.state!=='arrived'||r.blocked||r.kerb||r.errors.length)failures.push(`${r.label} (${style}): ${r.state}, ${r.blocked} blocked frames, ${r.kerb} kerb slides${r.errors.length?', '+r.errors.join('; '):''}`);
  }
  assert.deepEqual(failures,[],'every route is driven to its destination without touching a kerb');
  console.log(`${jobs.length} drives (${styles.join(', ')}) arrived`);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
