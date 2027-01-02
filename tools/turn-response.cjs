// Chrome + playwright-core. Hold real controls, stepping the loaded station ride at 60 Hz.
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
async function replay(browser,phone){
  const page=await browser.newPage(phone?devices['Pixel 7']:{viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/**',require('./game-fixture.cjs').gameRoute());
  await page.goto('http://localhost/');
  await page.getByRole('button',{name:/Garage/}).click();
  await page.getByRole('button',{name:'Scooters',exact:true}).click();
  await page.getByRole('button',{name:'Honda Activa 110 H-Smart',exact:true}).click();
  await page.getByRole('button',{name:'← Home',exact:true}).click();
  await page.evaluate(()=>{$('pickerTraffic').value='0';save.sound=false;save.voice=false});
  await page.getByRole('button',{name:/Start ride/}).first().click();
  await page.waitForFunction(()=>trip?.loaded&&trip.mapStreets?.length);
  await page.evaluate(()=>{
    window.tick=driveTrip;driveTrip=()=>{};
    window.advance=n=>{for(let i=0;i<n;i++){clock+=1/60;tick(1/60)}};
  });
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const centre=(selector,id)=>page.locator(selector).evaluate((el,id)=>{const b=el.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,id}},id);
  const gas=await centre('#holdGas',1),wheel=await centre('#roadWheel',2);
  if(phone)await touch('touchStart',gas);else await page.keyboard.down('ArrowUp');
  await page.evaluate(()=>{advance(90);window.initial=trip.heading});
  if(phone){await touch('touchStart',gas,wheel);await touch('touchMove',gas,{...wheel,x:wheel.x+48})}
  else await page.keyboard.down('ArrowRight');
  await page.waitForFunction(()=>trip.drag===1||trip.right);
  const measure=([start,end])=>{
    const times=window.times??={};
    for(let i=start;i<=end;i++){
      advance(1);
      if(trip.blocked)throw Error('blocked at frame '+i);
      if(trip.steer>=.9)times.lock??=i;
      if(trip.heading-initial>=Math.PI/4)times.half??=i;
      if(trip.heading-initial>=Math.PI/2){times.quarterTurn=i;break}
    }
    return {...times,degrees:(trip.heading-initial)*180/Math.PI};
  };
  const at600=await page.evaluate(measure,[1,36]);
  if(process.argv[2])await page.screenshot({path:`docs/review/turn-response/${process.argv[2]}-${phone?'phone':'desktop'}.jpg`,quality:87});
  const result=await page.evaluate(measure,[37,120]);
  console.log(phone?'Pixel 7 touch':'Desktop keyboard','degrees at 600 ms',at600.degrees,'frames at 60 Hz',result);
  assert(result.lock>=9&&result.lock<=14&&result.half<=36&&result.quarterTurn<=64,'smooth pickup and prompt 45°/90° turns');
  if(phone)await touch('touchEnd');else{await page.keyboard.up('ArrowRight');await page.keyboard.up('ArrowUp')}
  await page.waitForFunction(()=>!trip.gas&&!trip.right&&!trip.drag);
  assert(await page.evaluate(()=>{advance(15);return trip.steer<.1}));
  assert.deepEqual(errors,[]);await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{for(const phone of [false,true])await replay(browser,phone)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
