// node tools/nav-card.cjs [--capture BASE_SHA] with Chrome and playwright-core
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {gameServer}=require('./game-fixture.cjs');
const capture=process.argv[2]==='--capture';
const server=gameServer({'/before':capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000})});
async function check(browser,width,height,base){
 const touch=width<1000,page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const hit=async locator=>touch?locator.tap():locator.click();
  const shot=async stage=>{if(capture)await page.screenshot({path:`docs/review/map-icon/${width}-${stage}.jpg`,quality:88})};
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 if(!base)await hit(page.locator('.route-card > summary'));
 await page.selectOption('#rideTo','6');await hit(page.getByRole('button',{name:/Start ride/}));
 await page.waitForFunction(()=>trip?.loaded&&$('direction').textContent.includes('right'));
 await page.waitForTimeout(350);
 await shot(base?'before':'after');
 if(base){await page.close();return}
 const toggle=page.locator('#mapSize'),map=page.locator('#exploreMap');
 assert.equal((await toggle.innerText()).trim(),'');assert.equal(await toggle.getAttribute('aria-label'),'Expand map');
 const icon=await toggle.boundingBox();assert(icon.width>=44&&icon.height>=44&&await toggle.locator('svg').isVisible());
 assert.equal(await page.locator('#turnCue').getAttribute('data-kind'),'right');
 assert(await page.locator('#rideNav #direction').isVisible());
 assert(!(await page.locator('#road').isVisible()));
 assert.match(await page.locator('#tripInfo').innerText(),/km left$/);
 const panel=await page.locator('#rideNav').boundingBox();
 assert(panel.x+panel.width>width*.7&&panel.y<80);
 if(touch){const gas=await page.locator('#holdGas').boundingBox();assert(panel.y+panel.height<gas.y,JSON.stringify({panel,gas}))}
 const pose=()=>page.evaluate(()=>[trip.x,trip.z,trip.heading,trip.travel]);
 const initial=await pose();await hit(toggle);await shot('expanded');
 assert.equal(await toggle.innerText(),'Back to ride');
 assert.equal(await map.getAttribute('aria-expanded'),'true');
 const box=await toggle.boundingBox();assert(box.height>=44&&box.y+box.height<=height&&box.x>=0,JSON.stringify(box));
 await hit(toggle);assert.deepEqual(await pose(),initial);
 await hit(map);await page.keyboard.press('Escape');assert.equal(await map.getAttribute('aria-expanded'),'false');
 const cues=await page.evaluate(()=>{
  const r={...trip,turns:[trip.turns[0],{at:28,dir:'left',label:'Turn left · Test Road',road:'Test Road',ask:true},trip.turns.at(-1)]};
  const read=()=>{routeLabels(r,100);return [$('turnCue').dataset.kind,$('direction').innerText]};
  r.d=26;const left=read();r.deviation=25;const off=read();r.deviation=0;r.i=2;r.d=35;const last=read();
  routeLabels(r,3);return [left,off,last,$('direction').innerText];
 });
 assert.equal(cues[0][0],'left');assert.match(cues[0][1],/Turn left · now\s+Test Road/);
 assert.equal(cues[1][0],'off');assert.equal(cues[2][0],'arrive');assert.equal(cues[3],'Stop here');
 await page.evaluate(()=>{trip.deviation=0;trip.memory=true;routeLabels(trip,100)});
 assert(!(await page.locator('#turnCue').isVisible()));
 if(touch&&height<=500){
  await page.evaluate(()=>ride(false,true));
  await page.waitForFunction(()=>trip.loaded&&$('turnCue').dataset.kind==='destination');
  const home=await page.locator('#rideHome').boundingBox(),cue=await page.locator('#turnCue').boundingBox();
  assert(home&&cue&&home.x+home.width<=cue.x,JSON.stringify({home,cue}));
  await hit(page.locator('#rideHome'));await page.locator('.route-card > summary').waitFor();
 }
 assert.deepEqual(errors,[]);console.log(width,height,'turn, map controls, pose, deviation and memory passed');await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;try{
  browser=await chromium.launch({channel:'chrome'});
  for(const [w,h] of [[1440,830],[390,844],[739,430],[320,568],[568,320]]){
   if(capture&&w>=390)await check(browser,w,h,true);
   await check(browser,w,h,false);
  }
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
});
