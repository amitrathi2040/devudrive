// node tools/phone-touch.cjs with Chrome, WebKit and playwright-core.
// Phone playability (#108): real touch input, WebKit selection guards, phone render load.
const pw=require('playwright-core');
const {gameServer}=require('./game-fixture.cjs');
const assert=require('node:assert/strict');
const server=gameServer();
async function open(engine,options){
 const browser=await pw[engine].launch(engine==='chromium'?{channel:'chrome',headless:true}:{headless:true});
 const ctx=await browser.newContext(options),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 const start=page.getByRole('button',{name:/Start ride/}).first();
 if(options.hasTouch)await start.tap();else await start.click();
 await page.waitForFunction(()=>typeof trip!=='undefined'&&trip?.loaded&&trip.mapStreets?.length,null,{timeout:60000});
 await page.waitForTimeout(1200);
 return {browser,ctx,page,errors};
}
const centre=(page,id)=>page.evaluate(id=>{const b=$(id).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}},id);
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  // Android Chrome: hold Drive and steer with a second finger, using real touch events.
  let {browser,ctx,page,errors}=await open('chromium',pw.devices['Pixel 7']);
  const cdp=await ctx.newCDPSession(page),gas=await centre(page,'holdGas'),wheel=await centre(page,'roadWheel');
  // Touch events stay real, but the ride only advances when stepped, and each wait is for the game to have
  // seen the input (Chrome delivers touch pointer events on animation frames). Load changes neither (#288).
  await page.evaluate(()=>{window.tick=driveTrip;driveTrip=()=>{};window.advance=n=>{for(let i=0;i<n;i++){clock+=1/60;tick(1/60)}};
   roadWheel.addEventListener('pointermove',e=>window.wheelX=e.clientX,true)});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x,y:gas.y,id:1}]});
  await page.waitForFunction(()=>trip.gas,null,{timeout:10000}).catch(()=>{});
  await page.evaluate(()=>advance(30));
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gas.x,y:gas.y,id:1},{x:wheel.x,y:wheel.y,id:2}]});
  for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:gas.x,y:gas.y,id:1},{x:wheel.x-8*i,y:wheel.y,id:2}]});
  await page.waitForFunction(x=>Math.abs(window.wheelX-x)<.5,wheel.x-48,{timeout:10000}).catch(()=>{});
  // Both fingers down: the remaining frames must keep the car moving while it steers.
  const held=await page.evaluate(()=>{const x=trip.x,z=trip.z,h=trip.heading;advance(12);return {gas:trip.gas,drag:trip.drag,kmh:trip.v*3.6,moved:Math.hypot(trip.x-x,trip.z-z),turned:trip.heading-h}});
  // 48 px left of where the finger landed is past the 45 px full-lock travel.
  assert(held.gas&&held.drag===-1&&held.kmh>3&&held.moved>.3&&held.turned<0,`touch drive and steer ${JSON.stringify(held)}`);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>!trip.gas&&trip.drag===0,null,{timeout:10000}).catch(()=>{});
  const released=await page.evaluate(()=>{driveTrip=window.tick;return {gas:trip.gas,drag:trip.drag}});
  assert(!released.gas&&released.drag===0,`touch release ${JSON.stringify(released)}`);
  // A long press opens no menu on ride controls.
  const menus=await page.evaluate(()=>['holdGas','holdBrake','roadWheel','cruise','moreControls'].map(id=>{const e=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});$(id).dispatchEvent(e);return e.defaultPrevented}));
  assert(menus.every(Boolean),`contextmenu blocked: ${menus}`);
  // Keyboard letters are hidden on touch screens.
  await page.locator('#dismount').waitFor();
  await page.click('#moreControls');
  const hint=await page.evaluate(()=>({walk:$('dismount').innerText.trim(),shown:[...document.querySelectorAll('.keyhint')].some(e=>e.offsetParent)}));
  assert.equal(hint.walk,'Walk');assert(!hint.shown,'no visible key hints on touch');
  // Phones render lighter, and slow frames step resolution then shadows down.
  const load=await page.evaluate(()=>{
   // The preceding drive may already have triggered the governor on a busy GPU.
   // Start the synthetic frame sequence from the same state as a quality reset.
   renderScale=1;slowShadows=false;frameSamples=[];resize();
   const first={ratio:renderer.getPixelRatio(),shadows:renderer.shadowMap.enabled,soft:renderer.shadowMap.type===T.PCFSoftShadowMap};
   const steps=[];for(let k=0;k<4;k++){frameSamples=[];for(let i=0;i<90;i++)governFrames(40);steps.push([+renderer.getPixelRatio().toFixed(2),renderer.shadowMap.enabled])}
   frameSamples=[];for(let i=0;i<90;i++)governFrames(16);return {first,steps,after:+renderer.getPixelRatio().toFixed(2)}});
  assert(load.first.ratio<=1.25&&load.first.shadows&&!load.first.soft,`phone start ${JSON.stringify(load.first)}`);
  assert(load.steps[0][0]<load.first.ratio,'slow frames lower resolution');
  assert(load.steps.some(s=>!s[1]),'sustained slow frames drop shadows');
  assert.equal(load.after,load.steps.at(-1)[0],'fast frames never raise above the stepped level');
  assert.deepEqual(errors,[]);await browser.close();
  console.log(`#108 Chrome Pixel 7: touch hold ${held.kmh.toFixed(1)} km/h, wheel drag ${held.drag}, release clears both · long-press menus blocked on 5 controls · key hints hidden · render ${load.first.ratio}× then ${load.steps.map(s=>s[0]+(s[1]?'':' no shadows')).join(' → ')}`);

  // iPhone WebKit: held controls cannot start a selection or callout.
  ({browser,page,errors}=await open('webkit',pw.devices['iPhone 13']));
  const styles=await page.evaluate(()=>['holdGas','holdBrake','roadWheel','cruise','moreControls'].map(id=>{const s=getComputedStyle($(id));return [id,s.webkitUserSelect,s.webkitTouchCallout]}));
  for(const [id,select,callout] of styles){assert.equal(select,'none',`${id} selection`);if(callout!==undefined&&callout!==null)assert.equal(callout,'none',`${id} callout`)}
  const input=await page.evaluate(()=>{const i=document.createElement('input');$('local').append(i);const v=getComputedStyle(i).webkitUserSelect;i.remove();return v});
  assert.equal(input,'text','inputs stay selectable');
  assert.deepEqual(errors,[]);await browser.close();
  console.log(`#108 WebKit iPhone 13: ${styles.length} ride controls -webkit-user-select none, inputs stay text`);

  // Desktop keeps its sharp default and soft shadows.
  ({browser,page,errors}=await open('chromium',{viewport:{width:1280,height:800},deviceScaleFactor:2}));
  const desk=await page.evaluate(()=>({ratio:renderer.getPixelRatio(),soft:renderer.shadowMap.type===T.PCFSoftShadowMap,shadows:renderer.shadowMap.enabled,walk:$('dismount').textContent}));
  assert.deepEqual(desk,{ratio:1.6,soft:true,shadows:true,walk:'Walk · F'});
  assert.deepEqual(errors,[]);await browser.close();
  console.log('#108 desktop unchanged: 1.6× with soft shadows, Walk · F hint');
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
