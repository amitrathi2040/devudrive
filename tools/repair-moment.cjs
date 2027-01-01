// node tools/repair-moment.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// One-tap desktop repair (#287): R restores the vehicle at once, a short skippable garage moment plays,
// driving keys keep working, reduced motion and sound off are respected, and phones stay exempt (#265).
const {chromium}=require('playwright-core');
const {mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {gameServer}=require('./game-fixture.cjs');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture';
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const out='docs/review/287-repair';
const server=gameServer(capture?{'/before':before}:{});

async function open(browser,{base=false,phone=false,calm=false}={}){
 const context=await browser.newContext({hasTouch:phone,isMobile:phone,reducedMotion:calm?'reduce':'no-preference',
  viewport:phone?{width:390,height:844}:{width:1280,height:800}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded,null,{timeout:60000});
 // Count tones instead of listening: every repair sound is an oscillator on the shared audio context.
 await page.evaluate(()=>{window.tones=0;if(audio){const make=audio.createOscillator.bind(audio);audio.createOscillator=()=>(tones++,make())}});
 return {page,errors,context};
}
// Damage the rendered vehicle the way a collision does, then return the visible scuff count.
// Switch models only when needed, so repeated wrecks reuse the scuff group a running repair is shrinking.
const wreck=(page,model,level=40)=>page.evaluate(([model,level])=>{
 if(save.model!==model)changeVehicle(model);
 if(save.model!==model||!streetScene.children.includes(streetCar))throw new Error(`vehicle ${model} is not the rendered ride vehicle`);
 save.damage[model]=level;applyDamage(streetCar);
 const m=streetCar.userData.scuffs;return m?m.children.filter(o=>o.visible).length:0},[model,level]);
const moment=page=>page.evaluate(()=>({damage:damageLevel(),shown:!repairNotice.hidden,play:repairNotice.className==='play',
 scale:streetCar.userData.scuffs?.scale.x??null,scuffs:!!streetCar.userData.scuffs?.visible,fx:!!repairFx}));

(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 try{
  if(capture){mkdirSync(out,{recursive:true});
   for(const [phone,name] of [[false,'desktop'],[true,'phone']])for(const base of [true,false]){
    const {page,context}=await open(browser,{base,phone});
    await wreck(page,0,47);await page.waitForTimeout(400);
    if(phone)await page.screenshot({path:`${out}/${name}-${base?'before':'after'}.jpg`,quality:80});
    else{const tag=`${name}-${base?'before':'after'}`;await page.screenshot({path:`${out}/${tag}-damaged.jpg`,quality:80});
     // Frames at fixed times after pressing R: pause the CSS animations and the scuff shrink, since screenshots take longer than a frame.
     await page.keyboard.press('KeyR');
     for(const [n,at] of [[1,120],[2,380],[3,560],[4,760]]){
      const on=await page.evaluate(at=>{clearTimeout(repairTimer);document.getAnimations().forEach(a=>{a.pause();a.currentTime=at});
       if(typeof repairFx!=='undefined'&&repairFx)repairFx.start=performance.now()-at;const show=at<(typeof repairFx==='undefined'?1400:900);repairNotice.hidden=!show;return show},at);
      await page.waitForTimeout(80);await page.screenshot({path:`${out}/${tag}-${n}.jpg`,quality:80})}}
    await context.close()}
   console.log(`captures in ${out}`);return}

  const {page,errors,context}=await open(browser);
  for(const [model,name] of [[0,'car'],[7,'motorcycle']]){
   assert(await wreck(page,model)>0,`${name} scuffs visible before repair`);
   await page.evaluate(()=>save.sound=true);const t0=await page.evaluate(()=>tones);
   await page.keyboard.press('KeyR');
   let m=await moment(page);
   assert.equal(m.damage,0,`${name}: repair is immediate`);assert(m.shown&&m.play&&m.fx,`${name}: garage moment plays`);
   // Keyboard-only: steering and gas work straight away, under the animation.
   await page.keyboard.down('ArrowUp');await page.keyboard.down('ArrowLeft');await page.waitForTimeout(300);
   const live=await page.evaluate(()=>({gas:trip.gas,left:trip.left,v:trip.v}));
   await page.keyboard.up('ArrowUp');await page.keyboard.up('ArrowLeft');
   assert(live.gas&&live.left,`${name}: driving keys work during the moment ${JSON.stringify(live)}`);
   m=await moment(page);assert(m.shown,`${name}: driving does not cut the moment short`);
   await page.waitForTimeout(750);m=await moment(page);
   assert(!m.shown&&!m.fx&&!m.scuffs&&m.scale===1,`${name}: moment over within about 1 s ${JSON.stringify(m)}`);
   assert.equal(await page.evaluate(()=>tones)-t0,3,`${name}: spanner clicks and chime`);
   await page.evaluate(()=>{halt(trip)});
  }
  // Repeated repairs, a new crash mid-moment, and Escape to skip.
  await wreck(page,0);await page.keyboard.press('KeyR');await page.waitForTimeout(120);
  assert(await wreck(page,0,30)>0,'new damage during the moment shows scuffs again');
  await page.waitForTimeout(60);let m=await moment(page);assert(!m.fx&&m.scuffs&&m.scale===1,'new damage cancels the shrink');
  await page.keyboard.press('KeyR');m=await moment(page);assert(m.damage===0&&m.shown&&m.play,'second repair replays');
  await page.keyboard.press('Escape');m=await moment(page);assert(!m.shown&&!m.fx&&!m.scuffs,'Escape skips');
  assert.equal(await page.evaluate(()=>state),'ride','Escape only skips the moment, the ride continues');
  await wreck(page,0);await page.keyboard.press('KeyR');await page.mouse.click(640,120);m=await moment(page);
  assert(!m.shown&&!m.fx&&m.damage===0,'a tap skips');
  // Sound off: silent.
  await wreck(page,0);await page.evaluate(()=>save.sound=false);const t1=await page.evaluate(()=>tones);
  await page.keyboard.press('KeyR');await page.waitForTimeout(600);
  assert.equal(await page.evaluate(()=>tones),t1,'sound off stays silent');await page.evaluate(()=>save.sound=true);
  // The optional workshop game is unchanged.
  await wreck(page,0);await page.evaluate(()=>{save.repairGame=true});await page.keyboard.press('KeyR');
  assert.equal(await page.evaluate(()=>state),'repair','workshop still opens');
  await page.evaluate(()=>{exitShop();save.repairGame=false});
  assert.deepEqual(errors,[]);await context.close();

  const calm=await open(browser,{calm:true});
  await wreck(calm.page,0);await calm.page.keyboard.press('KeyR');m=await moment(calm.page);
  assert(m.damage===0&&m.shown&&!m.play&&!m.fx&&!m.scuffs,`reduced motion: static check, scuffs gone at once ${JSON.stringify(m)}`);
  await calm.page.waitForTimeout(1000);assert(!(await moment(calm.page)).shown,'reduced motion notice clears');
  assert.deepEqual(calm.errors,[]);await calm.context.close();

  const phone=await open(browser,{phone:true});
  assert.equal(await wreck(phone.page,0),0,'phone: no scuffs');
  await phone.page.keyboard.press('KeyR');m=await moment(phone.page);
  assert(m.damage===0&&!m.shown&&!m.fx,'phone: repair exemption unchanged');
  assert.deepEqual(phone.errors,[]);await phone.context.close();
  console.log('#287 repair moment: car and motorcycle immediate, keys live, ~0.9 s, Escape/tap skip, repeat, new crash, sound off, reduced motion, workshop and phone exemption passed');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
