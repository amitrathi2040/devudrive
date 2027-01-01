// node tools/context.cjs [--capture BASE_SHA | --capture-phone DIRECTORY] with Chrome and playwright-core
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture';
const phoneCapture=process.argv[2]==='--capture-phone'?process.argv[3]:null;
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(data?readFileSync('public/kachiguda.json'):req.url==='/before'?before:readFileSync('public/index.html'));
});
async function check(browser,mobile,base=false){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile});
 const errors=[];page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length);
 const road=page.locator('#road'),map=page.locator('#exploreMap'),landmark=page.locator('#landmark');
 const menu=page.getByRole('button',{name:'Ride menu'});
 const streetMap=page.getByRole('button',{name:'Street map',exact:true});
 await page.waitForFunction(()=>$('road').textContent==='Kachiguda Station Road');
 // Public unnamed lane, midway along the first segment west of the bus stop.
 await page.evaluate(()=>{
  const s=trip.mapStreets.find(s=>s.id===160458041&&s.len>50);
  Object.assign(trip,{x:s.a[0]+s.dx/2,z:s.a[1]+s.dz/2,heading:Math.atan2(s.dx,-s.dz),refresh:0});driveTrip(0);
 });
 await page.waitForTimeout(600);
 const shot=async name=>{if(capture)await page.screenshot({path:`docs/review/context/${name}.jpg`,quality:87})};
 if(!mobile)await shot(base?'before':'after');
 console.log(base?'Before':mobile?'Phone':'Desktop',await road.textContent(),await landmark.textContent(),await map.getAttribute('aria-label'));
 if(base)return page.close();
 if(mobile){
  assert.equal(await road.isVisible(),false);
  assert.equal(await map.isVisible(),false);
  await menu.tap();
  assert(await landmark.isVisible(),'phone landmark cue is visible in the Ride menu');
 }
 assert(await road.isVisible(),'street cue is visible');
 assert.match(await road.innerText(),/Kachiguda Station Road.*27 m along streets/);
 assert.match(await landmark.innerText(),/Bus Stop.*along streets/);
 assert.match(await map.getAttribute('aria-label'),/name unknown.*27 m along streets/);
 if(mobile){
  await shot('mobile');
  if(phoneCapture)await page.screenshot({path:`${phoneCapture}/ride-menu.png`});
  await streetMap.tap();
 }else{
  const labelBox=await road.boundingBox(),mapBox=await map.boundingBox();
  assert(labelBox&&mapBox&&labelBox.x+labelBox.width<=mapBox.x,'desktop road label does not overlap the mini-map');
  await map.click();
 }
 assert.equal(await map.getAttribute('aria-expanded'),'true');
 const rect=await map.boundingBox();
 const position={x:360*rect.width/720,y:250*rect.height/600};
 if(mobile)await map.tap({position});else await map.click({position});
 assert.match(await map.getAttribute('aria-label'),/Selected .*name unknown.*Inner Road.*2[5-8] m along streets.*Bus Stop.*2[0-2] m straight line/);
 if(mobile){
  if(phoneCapture)await page.screenshot({path:`${phoneCapture}/inspection.png`});
  await map.tap({position:{x:rect.width/2,y:rect.height*.9}});
 }else{
  await shot('inspection');
  await map.click();
 }
 assert.equal(await map.getAttribute('aria-expanded'),'false');
 const inspected=await page.evaluate(()=>{inspectStreet(trip.position);return $('inspectPlace').textContent});
 assert.match(inspected,/name unknown.*Station Road.*27 m along streets.*0 m straight line/);
 if(!mobile){
  const cases=await page.evaluate(()=>{
   const segment=(x,z,dx,dz,name='',properties={})=>({a:[x,z],dx,dz,len:hypot(dx,dz),w:4,name,properties});
   const lane=segment(0,0,40,0),q={x:10,z:0};
   const streets=[lane,segment(10,-20,0,40,'Crosses without junction'),segment(0,0,0,20,'Flyover',{bridge:'yes'}),
    segment(0,0,0,-50,'Private',{access:'private'}),segment(0,0,-35,0),segment(-35,0,0,10,'West'),
    segment(40,0,0,10),segment(40,10,12,0,'East'),segment(0,5,20,0,'Isolated')];
   streets[3].restricted=true;
   const places=[{name:'Across rail',x:15,z:-4},{name:'Disconnected',x:12,z:5},{name:'School',x:42,z:7}];
   const rails=[[[0,-2],[25,-2]]];
   return [streets,streets.slice(0,4)].map(list=>streetCues(contextGraph(list,places,rails),lane,q));
  });
  assert.deepEqual(cases[0],{cross:{name:'East',d:40},mark:{name:'School',d:37}});
  assert.equal(cases[1].cross,null);
 }
 if(mobile){
  await page.getByRole('button',{name:/^Walk\b/}).tap();
  await menu.tap();
 }else await page.keyboard.press('f');
 await page.waitForFunction(()=>trip.walking&&$('road').dataset.label.includes('ON FOOT'));
 assert(await road.isVisible(),'walking street cue is visible');
 if(mobile)assert(await landmark.isVisible(),'phone walking landmark cue is visible in the Ride menu');
 assert.match(await road.innerText(),/along streets/);
 assert.match(await landmark.innerText(),/Bus Stop/);
 if(mobile)await streetMap.tap();
 await page.evaluate(()=>{trip.memory=true;trip.refresh=0;walkFrame(trip,0)});
 assert.doesNotMatch(await map.getAttribute('aria-label'),/Station|Bus Stop|along streets/);
 assert.equal(await landmark.textContent(),'');
 assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  if(phoneCapture)mkdirSync(phoneCapture,{recursive:true});
  if(capture)await check(browser,false,true);
  await check(browser,false);await check(browser,true);
 }catch(error){console.error(error);process.exitCode=1}finally{await browser?.close();server.close()}
});
