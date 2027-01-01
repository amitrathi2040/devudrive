// Chrome + playwright-core. LOCAL_ASSETS=1 uses installed matching three/maplibre-gl packages when CDNs are unavailable.
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync,writeFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {gameServer}=require('./game-fixture.cjs');
const assert=require('node:assert/strict');
const capture=process.argv.includes('--capture'),out='docs/review/vehicle-horns';
const html=readFileSync('public/index.html','utf8');
const before=capture?execFileSync('git',['show','HEAD:public/index.html'],{maxBuffer:4000000}):null;
const source=html.slice(html.indexOf('const hornProfiles='),html.indexOf('function hornFrame('));
const server=gameServer({'/before':before,'/':html});
async function open(browser,phone=false,base=false){
 const page=await browser.newPage({viewport:phone?{width:412,height:915}:{width:1280,height:800},hasTouch:phone,isMobile:phone});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(process.env.LOCAL_ASSETS){
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js',r=>r.fulfill({path:require.resolve('three').replace('three.cjs','three.min.js'),contentType:'application/javascript'}));
  for(const ext of ['js','css'])await page.route(`https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.2/dist/maplibre-gl.${ext}`,r=>r.fulfill({path:require.resolve('maplibre-gl').replace('maplibre-gl.js',`maplibre-gl.${ext}`),contentType:ext==='js'?'application/javascript':'text/css'}));
  // Only the planner basemap is offline; the ride still uses the repository's actual street data and scene.
  await page.route('https://tiles.openfreemap.org/styles/liberty',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background',paint:{'background-color':'#102132'}}]}}));
 }
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).first().click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam,null,{timeout:60000});
 return {page,errors};
}
async function check(browser){
 for(const phone of [false,true]){
  const {page,errors}=await open(browser,phone);
  assert.equal(await page.locator('#honk').isVisible(),phone,'Phone horn is directly accessible without a menu');
  if(!phone)await page.click('#moreControls');
  assert.equal(await page.locator('#honk').textContent(),'Horn');
  if(capture)await page.screenshot({path:`${out}/after-${phone?'phone':'desktop'}.jpg`,quality:85});
  if(phone){
   const box=await page.locator('#honk').boundingBox(),cdp=await page.context().newCDPSession(page);
   assert(box.width>=44&&box.height>=44,'Touch horn target');
   const gas=await page.locator('#holdGas').boundingBox(),drive={x:gas.x+gas.width/2,y:gas.y+gas.height/2,id:1},hornTouch={x:box.x+box.width/2,y:box.y+box.height/2,id:2};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[drive]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[drive,hornTouch]});
   await page.waitForFunction(()=>hornVoice?.nodes.length>0);
   assert(await page.evaluate(()=>trip.gas),'Horn does not interrupt the held drive pedal');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[hornTouch]});
   await page.waitForFunction(()=>hornVoice===null);
   assert(await page.evaluate(()=>trip.gas),'Drive stays held after horn release');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
   await page.waitForFunction(()=>!trip.gas);
   await page.evaluate(()=>{trip.v=0;changeVehicle(10)});
   assert.equal(await page.locator('#honk').textContent(),'Bell');
   await page.locator('#honk').tap();
   await page.waitForFunction(()=>hornVoice===null);
   await page.evaluate(()=>onFoot());
   assert.equal(await page.locator('#honk').isVisible(),false,'Walking hides the vehicle bell');
   await page.evaluate(()=>onFoot());
   assert.equal(await page.locator('#honk').isVisible(),true,'Getting back in restores the bell');
   await page.evaluate(()=>{leaveCity();start(-1)});
   const academyHorn=page.locator('#touch [data-key="KeyH"]');
   assert(await academyHorn.isVisible(),'Academy horn is directly accessible without a menu');
   const academyBox=await academyHorn.boundingBox();
   assert(academyBox.width>=44&&academyBox.height>=44,'Academy horn touch target');
   await academyHorn.tap();
   await page.waitForFunction(()=>hornVoice===null);
   assert.equal(await page.locator('#quickDrag').isVisible(),false,'Optional gesture controls stay out of the phone HUD');
   await page.locator('#tools summary').tap();
   await page.getByRole('button',{name:'Gestures',exact:true}).tap();
   assert(await page.locator('#gesturePanel').isVisible(),'Gestures remain available from More');
   await page.locator('#gesturePanel').getByRole('button',{name:'Close',exact:true}).tap();
  }else{
   await page.keyboard.down('h');await page.waitForFunction(()=>hornVoice?.nodes.length>0);
   const held=await page.evaluate(()=>{window.voice=hornVoice;return hornVoice.model});
   await page.waitForTimeout(100);assert(await page.evaluate(()=>hornVoice===window.voice),'Holding reuses one voice');
   await page.keyboard.up('h');assert.equal(await page.evaluate(()=>hornVoice),null);
   await page.keyboard.down('h');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
   assert.equal(await page.evaluate(()=>hornVoice),null);await page.keyboard.up('h');
   await page.evaluate(()=>save.sound=false);await page.keyboard.down('h');
   assert.equal(await page.evaluate(()=>hornVoice),null);
   assert.equal(await page.evaluate(()=>honk.getAttribute('aria-pressed')),'true','Muted input still reacts');
   await page.keyboard.up('h');await page.evaluate(()=>save.sound=true);
   await page.keyboard.down('h');await page.evaluate(()=>changeVehicle(5));
   assert.equal(await page.evaluate(()=>hornVoice),null,'Vehicle switch stops old sound');await page.keyboard.up('h');
   await page.keyboard.down('h');await page.waitForFunction(()=>hornVoice?.model===5);
   assert.notEqual(held,await page.evaluate(()=>hornVoice.model));await page.keyboard.up('h');
   await page.evaluate(()=>changeVehicle(10));await page.keyboard.down('h');
   await page.waitForFunction(()=>hornVoice?.model===10);await page.keyboard.up('h');
   assert.equal(await page.evaluate(()=>hornVoice),null,'Bell release cancels its tail');
   for(const memory of [false,true]){
    await page.evaluate(memory=>{trip.memory=memory;trip.explore=false},memory);
    await page.keyboard.down('h');await page.waitForFunction(()=>hornVoice?.model===10);
    await page.keyboard.up('h');assert.equal(await page.evaluate(()=>hornVoice),null,'Mapped Learn/Memory input flags preserve release')
   }
   await page.evaluate(()=>{trip.memory=false;trip.explore=true;save.model=0;soundHorn('a');soundHorn('b');releaseHorn('a')});
   assert(await page.evaluate(()=>hornVoice!==null),'Second held input retains voice');
   await page.evaluate(()=>releaseHorn('b'));assert.equal(await page.evaluate(()=>hornVoice),null);
   await page.evaluate(()=>{save.tips=false;trip.tipAt=clock-1;rideTips(trip)});
   assert.equal(await page.locator('#rideTip').isVisible(),false);
   await page.evaluate(()=>{leaveCity();start(-1)});
   await page.keyboard.press('KeyR');
   assert.equal(await page.evaluate(()=>player.gear),-1,'Academy R still selects reverse');
   await page.keyboard.down('h');await page.waitForFunction(()=>hornVoice!==null);
   await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>hornVoice),null,'Academy pause stops sound');
  }
  await page.waitForFunction(()=>hornVoice===null);
  assert.deepEqual(errors,[]);await page.close();
  console.log(`PASS ${phone?'touch':'keyboard'} horn, release, compact HUD${phone?'':', mute, focus loss, switch, bell and academy pause'}`);
 }
 const {page,errors}=await open(browser);
 const result=await page.evaluate(async source=>{
  const renders=[];
  for(const model of [0,5,9,10]){
   const ctx=new OfflineAudioContext(1,44100,44100),master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
   const render=new Function('audio','horn','save','noise','fail',source+'playHornSound(); return hornVoice;');
   const voice=render(ctx,master,{model,sound:true},()=>{},message=>{throw Error(message)});
   if(model!==10){master.gain.setValueAtTime(master.gain.value,.65);master.gain.linearRampToValueAtTime(0,.68)}
   voice.nodes.forEach(n=>n.stop(.9));
   const buffer=await ctx.startRendering(),samples=buffer.getChannelData(0);
   const rms=(a,b)=>Math.sqrt(samples.slice(a,b).reduce((v,s)=>v+s*s,0)/(b-a));
   renders.push({model,samples:Array.from(samples),rms:rms(5000,18000),tail:rms(40000,44000)});
  }
  return renders
 },source);
 for(const r of result){assert(r.rms>.003,'Audible output');assert(r.tail<.001,'Silent tail')}
 assert.notDeepEqual(result[0].samples,result[1].samples,'Car and scooter waveforms differ');
 assert.notDeepEqual(result[1].samples,result[2].samples,'Scooter and motorcycle waveforms differ');
 assert.deepEqual(errors,[]);
 if(capture){
  const samples=result.flatMap(r=>r.samples.concat(Array(11025).fill(0))),wav=Buffer.alloc(44+samples.length*2);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(44100,24);wav.writeUInt32LE(88200,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples.length*2,40);
  samples.forEach((s,i)=>wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,s))*32767),44+i*2));writeFileSync(`${out}/comparison.wav`,wav);
 }
 await page.close();console.log('PASS rendered car, scooter, motorcycle and bell audio, distinct waveforms and silent tails');
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  if(capture)mkdirSync(out,{recursive:true});
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  if(capture)for(const phone of [false,true]){const {page,errors}=await open(browser,phone,true);await page.click('#moreControls');await page.screenshot({path:`${out}/before-${phone?'phone':'desktop'}.jpg`,quality:85});assert.deepEqual(errors,[]);await page.close()}
  await check(browser);
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
