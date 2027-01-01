// node tools/explore.cjs [--capture] with playwright-core and Chrome.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const output=[];
function report(line){console.log(line);output.push(line)}

async function explore(browser,width,height,touch){
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
 const shot=async name=>{
  if(process.argv.includes('--capture')&&width!==1024)await page.screenshot({path:`docs/review/explore/${touch?'mobile':'desktop'}-${name}.jpg`,quality:85});
 };
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://localhost/',route=>route.fulfill({path:resolve('public/index.html')}));
 await page.route('http://localhost/kachiguda.json*',route=>route.fulfill({path:resolve('public/kachiguda.json')}));
 await page.goto('http://localhost/');
 // Keep a passing vehicle from changing the available dismount/swap space.
 await page.locator('#pickerTraffic').selectOption('0',{force:true});
 const button=name=>page.getByRole('button',{name});
 const press=key=>page.keyboard.press(key);
 const action=(key,locator)=>touch?locator.tap():press(key);
 if(touch)await button(/Start ride/).tap();else await button(/Start ride/).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam);
 assert.deepEqual(await page.evaluate(()=>[trip.from,trip.explore,trip.memory,trip.turns.length,$('direction').textContent]),['Kacheguda Railway Station',true,false,0,'']);
 const pose=()=>page.evaluate(()=>{
  const {x,z,heading,position,park,walking,camera,look,travel}=trip;
  return {x,z,heading,position,park,walking,camera,look,travel,model:save.model};
 });
 const dismount=page.locator('#dismount');
 const walk=()=>action('f',dismount);
 const swap=page.locator('#swap'),map=page.locator('#exploreMap');
 const more=page.locator('#moreControls'),compactPhone=touch&&width<=767;
 async function openMore(){if(await more.getAttribute('aria-expanded')==='false')await more.tap()}
 assert.equal(await dismount.innerText(),touch?'Walk':'Walk · F');
 assert.ok(await dismount.isVisible());
 assert.equal(await page.locator('#moreControls').getAttribute('aria-expanded'),'false');
 await shot('walk');
 let start=await pose();
 if(!touch){
  await dismount.focus();await press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.innerText),'Map');
  await press('Shift+Tab');await press('Enter');assert.ok((await pose()).walking);
  await press('Space');assert.deepEqual(await pose(),start);
 }
 await walk();
 assert.equal(await dismount.innerText(),touch?'Get in':'Get in · F');
 assert.match(await page.locator('#vehicleStatus').innerText(),touch?/Hold Walk/:/Hold W or/);
 const origin=await pose();
 const parked={x:start.x,z:start.z,h:start.heading};
 assert.deepEqual((await pose()).park,parked);
 assert.ok(await swap.isDisabled());
 if(!touch)await press('v');
 assert.equal((await pose()).model,start.model);
 const session=await page.context().newCDPSession(page);
 async function move(back){
  const key=back?'ArrowDown':'w';
  if(touch){
   const {x,y,width,height}=await page.locator(back?'#holdBrake':'#holdGas').boundingBox();
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x+width/2,y:y+height/2}]});
  }else await page.keyboard.down(key);
  try{
   await page.waitForFunction(back=>!trip.park||(back?Math.hypot(trip.x-trip.park.x,trip.z-trip.park.z)<2.4:Math.hypot(trip.x-trip.park.x,trip.z-trip.park.z)>4.5),back,{timeout:20000});
  }finally{
   if(touch)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up(key);
  }
  assert.deepEqual((await pose()).park,parked,`Lost parked vehicle: ${errors[0]||key}`);
 }
 await move(false);
 const far=await pose(),metres=Math.hypot(far.x-origin.x,far.z-origin.z);
 assert.ok(metres>4,`Only walked ${metres} m`);
 await walk();assert.deepEqual(await pose(),far);
 assert.ok(await dismount.evaluate(el=>getComputedStyle(el).color!==getComputedStyle(el).backgroundColor),'Get in must remain readable after a tap');
 assert.match(await page.locator('#vehicleStatus').textContent(),/parked/i);
 async function maps(){
  const before=await pose();
  if(compactPhone)await openMore();
  await action('m',button(/^Map$/));
  await page.locator('#roamPanel').waitFor();
  assert.deepEqual(await page.evaluate(()=>positionMarker.getLngLat().toArray()),before.position);
  if(touch)await button(/^Find me$/).tap();else await button(/^Find me$/).click();
  await action('m',button(/^Resume$/));assert.deepEqual(await pose(),before);
  if(!touch)await map.focus();
  if(compactPhone){await openMore();await page.locator('#phoneMap').tap()}else await action('Enter',map);
  assert.equal(await map.getAttribute('aria-expanded'),'true');
  await action('Escape',map);assert.equal(await map.getAttribute('aria-expanded'),'false');
  assert.deepEqual(await pose(),before);
 }
 await shot('walking');
 await maps();await move(true);await walk();assert.deepEqual(await pose(),start);
 report(`${width}x${height} ${touch?'touch':'keyboard'} | compact Walk ${metres.toFixed(2)} m, far refusal, return + reentry PASS`);
 if(touch)await openMore();
 else{
  await page.locator('#moreControls').click();
  await page.locator('#guideView').focus();await press('Shift+F');
  assert.ok((await pose()).walking);assert.equal(await page.evaluate(()=>document.activeElement.tagName),'BODY');
  await walk();assert.deepEqual(await pose(),start);
 }
 const view=page.locator('#guideView');
 for(const index of [1,2,3,4,0]){
  if(touch)await view.selectOption({index});else await press('c');
  await page.waitForFunction(i=>trip.camera===i&&Math.abs(eye.position.y-[3,1.5,1.2,26,2.6][i])<.6,index);
  assert.deepEqual(await pose(),{...start,camera:index});
  if(index===3){
   if(!touch||width>820){
    for(const side of [-1,1]){
     await action(side<0?'q':'e',page.locator('#glance button').nth(side<0?0:1));
     await page.waitForFunction(s=>trip.look===s&&eye.position.y<4,side);
    }
   }
   await maps();
   if(compactPhone)await openMore();
   if((await pose()).look)await action('e',page.locator('#glance button').last());
   const next=await page.evaluate(()=>options[(options.indexOf(save.model)+1)%options.length]);
   if(touch)await swap.selectOption(String(next));else await press('v');
   assert.deepEqual(await pose(),{...start,camera:index,model:next});
   assert.equal(await swap.inputValue(),String(next));start={...start,model:next};
  }
 }
 assert.deepEqual(errors,[]);
 report(`  Both maps, five cameras, ${width>820?'left/right, ':''}switch in place PASS`);
 await page.close();
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  for(const size of [[1280,800,false],[390,844,true],[1024,768,true]])await explore(browser,...size);
  if(process.argv.includes('--capture')){
   const page=await browser.newPage({viewport:{width:920,height:310}});
   await page.setContent('<style>body{background:#102336;color:#efffef;padding:18px}pre{font:18px/1.7 monospace}</style><h2>Explore · Chrome / emulated touch</h2><pre></pre>');
   await page.locator('pre').evaluate((el,text)=>el.textContent=text,output.join('\n'));
   await page.screenshot({path:'docs/review/explore/output.png',fullPage:true});
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
