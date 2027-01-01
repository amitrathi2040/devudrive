// Run with Chrome and playwright-core. Optional --capture writes public example views only.
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const file=process.env.GAME_FILE;
const server=createServer((req,res)=>{
 const json=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',json?'application/json':'text/html; charset=utf-8');
 res.end(readFileSync(json?'public/kachiguda.json':'public/index.html'));
});
async function check(browser,mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 await page.goto(file?pathToFileURL(file).href:`http://127.0.0.1:${server.address().port}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam);
 const shot=async name=>{if(process.argv.includes('--capture'))await page.screenshot({path:`docs/review/dashboard/${name}.jpg`,quality:84})};
 if(process.argv.includes('--before')){await page.waitForTimeout(500);await shot('before');return}
 await page.waitForFunction(()=>dashboardMap.getAttribute('aria-label').includes('Kachiguda Station Road'));
 const map=page.locator('#exploreMap');assert.match(await map.getAttribute('aria-label'),/Kacheguda (railway|bus) station/i);
 const rect=await map.boundingBox();
 if(mobile)assert.equal(rect,null,'phone map stays behind the menu');else assert.ok(rect.y<16&&rect.x+rect.width>page.viewportSize().width-16);
 await page.evaluate(()=>{noise();window.meter=audio.createAnalyser();meter.fftSize=1024;horn.connect(meter);window.peak=()=>{const samples=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(samples);return Math.max(...samples.map(Math.abs))}});
 // Walk, horn and gesture controls live behind the ⋯ button (#95).
 if(mobile)await page.locator('#moreControls').tap();
 const btn=page.locator('#honk');const session=await page.context().newCDPSession(page);
 if(mobile){const box=await btn.boundingBox();await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+8,y:box.y+8}]})}else await page.keyboard.down('h');
 await page.waitForFunction(()=>peak()>.01);await shot(mobile?'phone':'after');
 if(mobile)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('h');
 await page.waitForFunction(()=>peak()<.001);
 await page.keyboard.down('h');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.keyboard.up('h');assert.equal(await page.evaluate(()=>horn.gain.value),0);
 await page.evaluate(()=>save.sound=false);await page.keyboard.down('h');assert.equal(await page.evaluate(()=>horn.gain.value),0);await page.keyboard.up('h');
  if(mobile)await page.locator('#phoneMap').tap();else await map.click();
  assert.equal(await map.getAttribute('aria-expanded'),'true');await shot(mobile?'phone-large':'large');
  const target=await page.evaluate(()=>{
    const r=trip;
    for(const s of r.mapStreets){if(s.name||s.len<10)continue;
      const dx=s.a[0]+s.dx/2-r.x,dz=s.a[1]+s.dz/2-r.z,u=360+2.05*(dx*cos(r.heading)+dz*sin(r.heading)),v=295+2.05*(dz*cos(r.heading)-dx*sin(r.heading));
      if(u>30&&u<690&&v>30&&v<446&&hypot(u-360,v-295)>60)return [u,v]
    }
  });
  const expanded=await map.boundingBox();
  await map.click({position:{x:target[0]*expanded.width/720,y:target[1]*expanded.height/600}});
  assert.match(await map.getAttribute('aria-label'),/Selected .*name unknown · near /);
  await map.click();
  assert.equal(await map.getAttribute('aria-expanded'),'false');await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>trip.travel>1);await page.keyboard.up('ArrowUp');
  await page.evaluate(()=>{trip.v=0;trip.contactUntil=clock+5;driveTrip(0)});
  const pose=()=>page.evaluate(()=>[trip.x,trip.z,trip.travel,damageLevel()]);
  const before=await pose();
  if(mobile){await page.locator('#moreControls').tap();await page.getByRole('button',{name:/Unstick/}).tap()}else await page.keyboard.press('u');
  const after=await pose();assert.ok(Math.hypot(before[0]-after[0],before[1]-after[1])>.3);
  assert.deepEqual(before.slice(2),after.slice(2));
 console.log(mobile?'Phone':'Laptop',await map.getAttribute('aria-label'),'Horn signal, release, mute and map resume passed');assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{let b;try{b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});await check(b,false);if(!process.argv.includes('--before'))await check(b,true)}catch(e){console.error(e);process.exitCode=1}finally{await b?.close();server.close()}});
