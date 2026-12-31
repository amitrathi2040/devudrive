// node tools/ride-hud.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// Regression cases for the compact ride panel, optional tips and mini-map (#95).
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture';
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const out='docs/review/ride-hud';
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(data?readFileSync('public/kachiguda.json'):req.url==='/before'?before:readFileSync('public/index.html'));
});
const desktop={viewport:{width:1280,height:800}},phone={viewport:{width:412,height:915},hasTouch:true,isMobile:true};
async function open(browser,options,base=false){
 const page=await browser.newPage(options);
 const errors=[];page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 // Kachiguda Station Road, a public street beside the railway station.
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
 await page.waitForTimeout(900);
 return {page,errors};
}
const visible=page=>page.evaluate(()=>[...document.querySelectorAll('#guidance button,#guidance select')].filter(e=>e.offsetParent&&getComputedStyle(e).visibility!=='hidden').map(e=>e.id||e.textContent.trim()));
async function check(browser){
 let {page,errors}=await open(browser,desktop);
 const panel=await page.evaluate(()=>{const g=$('guidance').getBoundingClientRect();return {h:g.height,map:$('exploreMap').getAttribute('aria-label')}});
 const compact=['dismount','Map','moreControls'];
 assert.deepEqual(await visible(page),compact);
 assert(panel.h<150,`panel ${panel.h}px`);
 const labels=panel.map.split('. ').at(-1).split(', ').filter(Boolean);
 assert(labels.length<=4,`small map labels: ${labels}`);
 console.log(`#95 desktop panel ${round(panel.h)} px with Walk, Map and ⋯ · small map ${labels.length} labels`);

 await page.click('#moreControls');
 const expanded=await visible(page);
 for(const id of ['dismount','swap','honk','guideView'])assert(expanded.includes(id),`expanded controls missing ${id}: ${expanded}`);
 await page.click('#moreControls');assert.deepEqual(await visible(page),compact);

 // Shortcuts keep working while their buttons are hidden.
 const model=await page.evaluate(()=>save.model);await page.keyboard.press('KeyV');
 assert.notEqual(await page.evaluate(()=>save.model),model,'V switches vehicle');
 await page.keyboard.press('KeyF');assert(await page.evaluate(()=>trip.walking),'F walks');
 // #1: opted-in captions for traffic nudging the parked car survive walking HUD refreshes.
 const walkCaption=await page.evaluate(()=>{const mode=save.dialogue;save.dialogue='captions';trip.impactUntil=-1;
  mappedImpact({v:1,g:{rotation:{y:0}}});trip.refresh=0;walkFrame(trip,0);save.dialogue=mode;return [trip.exchange,$('feedback').textContent]});
 assert(walkCaption[0]&&walkCaption[1]===walkCaption[0],`walking caption ${JSON.stringify(walkCaption)}`);
 await page.keyboard.press('KeyF');assert(!(await page.evaluate(()=>trip.walking)),'F gets back in');

 // A tip appears on schedule, rotates, and Hide tips turns them off for good.
 const tip=await page.evaluate(()=>{trip.tipAt=clock-1;trip.refresh=0;driveTrip(0);return {shown:!$('rideTip').hidden,text:$('rideTip').textContent}});
 assert(tip.shown&&/Tip · /.test(tip.text),JSON.stringify(tip));
 const next=await page.evaluate(()=>{trip.tipAt=clock-1;trip.refresh=0;driveTrip(0);return $('rideTip').textContent});
 assert.notEqual(next,tip.text,'tips rotate');
 await page.click('#rideTip button');
 const off=await page.evaluate(()=>{trip.tipAt=clock-1;trip.refresh=0;driveTrip(0);return {tips:save.tips,hidden:$('rideTip').hidden,stored:JSON.parse(localStorage.getItem(storage)).tips}});
 assert.deepEqual(off,{tips:false,hidden:true,stored:false});
 const profileText=await page.evaluate(()=>{profile();return menu.textContent});
 assert(/Show tips about controls\s*Off/.test(profileText),'Profile shows the tips toggle');
 const settingsText=await page.evaluate(()=>{settings();return menu.textContent});
 assert(/Driving tips\s*Off/.test(settingsText),'Settings shows the tips toggle');
 console.log(`#95 tips: "${tip.text.replace('Hide tips','')}" then "${next.replace('Hide tips','')}" · Hide tips persists · Profile and Settings toggles`);
 assert.deepEqual(errors,[]);await page.close();

 // Touch: ⋯ is a full-size target and the dashboard never covers the pedals.
 for(const [w,h] of [[412,915],[360,780],[915,412],[1024,768]]){
  ({page,errors}=await open(browser,{viewport:{width:w,height:h},hasTouch:true,isMobile:true}));
   const hits=await page.evaluate(()=>['dismount','moreControls','holdBrake','holdGas','cruise'].map(id=>{const e=$(id),r=e.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [id,r.width>=44&&r.height>=(id==='dismount'?44:40),top===e||e.contains(top)]}));
  for(const [id,size,reach] of hits)assert(size&&reach,`${w}×${h} ${id}: size ${size}, reachable ${reach}`);
  assert.deepEqual(errors,[]);await page.close();
 }
  console.log('#95 touch: Walk, ⋯, Brake, Drive and Cruise reachable at 412×915, 360×780, 915×412 and 1024×768');
}
const round=Math.round;
async function views(browser,base){
 for(const [name,options] of [['desktop',desktop],['phone',phone]]){
  const {page,errors}=await open(browser,options,base);
  if(!base)await page.evaluate(()=>{trip.tipAt=clock-1;trip.refresh=0;driveTrip(0)});
  await page.waitForTimeout(500);mkdirSync(out,{recursive:true});
  await page.screenshot({path:`${out}/${base?'before':'after'}-${name}.jpg`,quality:84});
  if(!base){await page.click('#moreControls');await page.waitForTimeout(300);await page.screenshot({path:`${out}/after-${name}-more.jpg`,quality:84})}
  assert.deepEqual(errors,[]);await page.close();
 }
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  await check(browser);
  if(capture){await views(browser,false);await views(browser,true)}
 }catch(error){console.error(error);process.exitCode=1}finally{await browser?.close();server.close()}
});
