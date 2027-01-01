// Chrome + playwright-core. --capture BASE_SHA compares the same controlled straight-road fixture.
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const {gameServer}=require('./game-fixture.cjs');
const capture=process.argv[2]==='--capture';
const server=gameServer({'/before':capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000})});
async function test(browser,phone,old){
 const page=await browser.newPage({hasTouch:phone,isMobile:phone,viewport:phone?{width:390,height:844}:{width:1280,height:720}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/${old?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).click();await page.waitForFunction(()=>trip?.loaded);
 await page.evaluate(phone=>{
  const raf=requestAnimationFrame;window.requestAnimationFrame=f=>f===frame?0:raf(f);
  if(phone)changeVehicle(10);save.sound=false;
 },phone);
 await page.waitForTimeout(150);
 await page.evaluate(()=>{
  const r=trip,t=streetFleet.find(o=>o.g.userData.type===5);
  streetFleet.forEach(o=>o.g.visible=false);streetFleet=[t];
  const h=r.heading,dx=sin(h),dz=-cos(h);
  const edge={start:[r.x-10*dx-dz*1.65,r.z-10*dz+dx*1.65],dx,dz,w:10,len:100,next:'end'};
  const lane={x:r.x,z:r.z,heading:h,edges:[edge],links:new Map(),gates:[],walkers:[],placeNodes:[]};
  window.resetLane=()=>{
   Object.assign(t,{edge,turn:null,plan:null,v:4,speed:4,progress:15,courtesy:0,hornUntil:0,hornCooldown:0,yieldUntil:0});
   t.g.visible=true;t.g.position.set(r.x+5*dx,.05,r.z+5*dz);t.g.rotation.y=-h;
   lane.propAt=null;lane.walkers=[];edge.w=10;clock=12;
  };
  window.stepLane=n=>{for(let i=0;i<n;i++){clock+=1/30;roamingTraffic(lane,1/30)}};
  window.setup={t,lane,edge};resetLane();r.camera=1;streetFrame();
 });
 if(phone){if(!await page.isVisible('#honk'))await page.tap('#moreControls');await page.tap('#honk');if(await page.locator('#guidance.more').count())await page.tap('#moreControls')}
 else await page.keyboard.press('h');
 const stats=await page.evaluate(()=>{
  const {t}=setup;stepLane(20);streetFrame();return [t.courtesy,t.v,t.g.userData.contact?.helmet?.rotation.y,!!hornVoice];
 });
 if(capture)await page.screenshot({path:`docs/review/map-icon/horn-${phone?'phone':'desktop'}-${old?'before':'after'}.jpg`,quality:88});
 if(!old){
  assert(stats[0]>.35&&stats[1]>0&&stats[1]<4&&stats[2]<-.8&&!stats[3],JSON.stringify(stats));
  await page.evaluate(()=>{
   const {t,lane,edge}=setup;stepLane(110);
   if(t.courtesy!==0||t.v!==4||t.g.userData.contact.helmet.rotation.y!==0)throw Error('did not resume');
   for(const reason of ['narrow','prop','walker','red','junction']){
    resetLane();if(reason==='narrow')edge.w=4;
    if(reason==='prop')lane.propAt=()=>true;
    if(reason==='walker')lane.walkers=[{x:t.g.position.x,z:t.g.position.z,range:0,dx:1,dz:0}];
    if(reason==='junction')edge.len=25;
    if(reason==='red'){edge.len=18;t.v=0;streetLights.set(lane.placeNodes,[{key:edge.next,dx:edge.dx,dz:edge.dz,offset:19}])}
    reactToHorn(trip,[t],clock);stepLane(3);
    if(t.courtesy||reason==='red'&&t.progress!==15)throw Error('unsafe reaction: '+reason);
    edge.len=100;streetLights.delete(lane.placeNodes);
   }
  });
  console.log(phone?'phone bell':'desktop horn',stats,'clearance and recovery passed');
 }
 assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;try{browser=await chromium.launch({channel:'chrome'});for(const phone of [false,true]){if(capture)await test(browser,phone,true);await test(browser,phone,false)}}
 catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
});
