// Run against a local static server with Chrome and playwright-core. Never open a real camera.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const url=process.env.GAME_URL||'http://127.0.0.1:8757/';
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const errors=[],downloads=[];
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('mediapipe'))downloads.push(r.url())});
  await page.addInitScript(()=>{
   window.requests=[];
   navigator.mediaDevices.getUserMedia=async options=>{
    requests.push(options);
    if(!window.allow)throw new DOMException('denied','NotAllowedError');
    const c=document.createElement('canvas');
    const stream=c.captureStream(20);window.track=stream.getVideoTracks()[0];
    const timer=setInterval(()=>{if(track.readyState==='ended')clearInterval(timer);else c.getContext('2d').fillRect(0,0,2,2)},50);
    return stream
   }
  });
  await page.goto(url);await page.evaluate(()=>settings());
  if(process.env.EVIDENCE)await page.screenshot({path:'docs/review/gestures/after.jpg'});
  await page.getByText('Gesture driving',{exact:false}).last().click();
  assert.equal(await page.isVisible('#startCamera'),false);
  await page.click('#gesturePanel button');await page.evaluate(()=>start(-1));
  const options=()=>page.click('#gestureOptions');
  await options();assert.deepEqual(downloads,[]);assert.equal(await page.evaluate(()=>requests.length),0);
  if(process.env.EVIDENCE)await page.screenshot({path:'docs/review/gestures/options.jpg'});
  await page.click('#startCamera');await page.waitForFunction(()=>/denied/.test($('gestureStatus').textContent));
  assert.equal(await page.evaluate(()=>requests[0].audio),false);assert.deepEqual(downloads,[]);
  console.log('PASS explicit opt-in, no eager downloads, permission denied');
  if(process.env.MODEL){
   await page.evaluate(()=>{
    window.allow=true;window.samples=[];const load=cameraModel;
    cameraModel=async()=>{
     const m=await load();let frames=0;
     requestAnimationFrame(function count(){frames++;if(gesture)requestAnimationFrame(count)});
     return {close:()=>m.close(),recognizeForVideo(video,t){
      const result=m.recognizeForVideo(video,t);
      samples.push({t,ms:performance.now()-t,frames,hands:result.landmarks.length,speed:player.v});return result
     }}
    }
   });
   await page.click('#quickCamera');await page.waitForFunction(()=>samples.length>=20);
   const data=await page.evaluate(()=>samples);await page.click('#gestureStop');
   assert(data.every(s=>s.hands===0&&s.speed===0));
   const seconds=(data.at(-1).t-data[0].t)/1000;
   console.log('PASS blank canvas, real model', {meanMs:data.reduce((n,s)=>n+s.ms,0)/data.length,Hz:(data.length-1)/seconds,renderFPS:(data.at(-1).frames-data[0].frames)/seconds});
  }
  await page.evaluate(()=>{
   window.allow=true;
   window.signal=(categoryName,x=.5,count=1,score=.95)=>({landmarks:Array.from({length:count},()=>Array(21).fill({x})),gestures:[[{categoryName,score}]]});
   cameraModel=async()=>({recognizeForVideo:()=>signal('Open_Palm'),close(){}})
  });
  async function camera(){await page.click('#quickCamera');await page.waitForFunction(()=>gesture?.armed,null,{timeout:12000})}
  await camera();
  assert.deepEqual(await page.evaluate(()=>{
   const g=gesture,t=g.last,values=[];
   const sample=(dt,pose,x,count,score)=>handSignal(g,signal(pose,x,count,score),t+dt);
   sample(80,'Closed_Fist',.51);values.push(g.gas,g.steer);
   sample(180,'Closed_Fist',.3);values.push(g.steer>0&&g.steer<1);
   sample(340,'Closed_Fist',.3);values.push(g.gas);step(.08);values.push(player.v>0,player.steer>0);
   sample(420,'None',.7);values.push(g.gas,g.brake,g.steer<0);
   sample(520,'Open_Palm');step(.1);values.push(player.v,player.gear,g.brake);
   sample(600,'Closed_Fist',.5,1,.3);sample(900,'Closed_Fist',.5,1,.3);values.push(g.gas);
    player.v=5;sample(1000,'Closed_Fist',.5,2);values.push(player.v,g.recovering,track.readyState);stopGesture();return values
  }),[false,0,true,true,true,true,false,false,true,0,1,true,false,0,true,'live']);
  console.log('PASS synthetic calibration, jitter, mirrored steering, held fist, coast, brake, weak pose and extra hand');
  await camera();
  assert.deepEqual(await page.evaluate(()=>{
    const g=gesture,t=g.last;
    handSignal(g,signal('Thumb_Up'),t+50);handSignal(g,signal('Thumb_Up'),t+310);step(.09);
    const accelerated=g.gas&&player.v>0;
    handSignal(g,signal('Open_Palm'),t+370);step(.1);
    const stopped=g.brake&&player.v===0;
    const curled=signal('None');curled.landmarks[0]=Array.from({length:21},(_,i)=>({x:.5,y:i===0?.72:[8,12,16,20].includes(i)?.63:.54}));
    handSignal(g,curled,t+450);handSignal(g,curled,t+710);step(.09);
    const regained=g.gas&&player.v>0;stopGesture('',true);return [accelerated,stopped,regained];
  }),[true,true,true]);
  console.log('PASS synthetic thumbs-up, open-palm brake and curled-hand recovery');
  for(const reason of ['missing','stale','ended','hidden','keyboard','pause']){
   await camera();
   await page.evaluate(reason=>{
    gesture.gas=true;player.v=4;
    if(reason==='missing')handSignal(gesture,signal('None',.5,0),performance.now());
    if(reason==='stale'){gesture.last=performance.now()-401;gestureFrame()}
    if(reason==='ended')track.dispatchEvent(new Event('ended'));
    if(reason==='hidden'){Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden}
    if(reason==='pause')pause()
   },reason);
   if(reason==='keyboard'){await page.keyboard.down('a');assert.equal(await page.evaluate(()=>keys.KeyA),true);await page.keyboard.up('a')}
   if(['missing','stale'].includes(reason)){
    await page.waitForFunction(()=>gesture?.armed&&!gesture.gas&&track.readyState==='live');
    assert.equal(await page.evaluate(()=>player.v),0);await page.click('#gestureStop');console.log('PASS hands-free reacquisition:',reason)
   }
   await page.waitForFunction(()=>!gesture&&track.readyState==='ended');
   if(reason!=='keyboard')assert.equal(await page.evaluate(()=>player.v),0);
   console.log('PASS camera shutdown:',reason)
  }
  await page.close();
  const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  phone.on('pageerror',e=>errors.push(e.message));
  await phone.goto(url);await phone.selectOption('#rideTo','-1');await phone.getByText(/Start ride/).click();
  await phone.waitForFunction(()=>state==='ride'&&trip.roam&&trip.loaded);
  // Starting drag closes the phone menu without the control losing focus stopping drag.
  await phone.tap('#moreControls');await phone.tap('#quickDrag');
  assert.equal(await phone.locator('#moreControls').getAttribute('aria-expanded'),'false');
  assert.equal(await phone.evaluate(()=>gesture?.mode),'drag');
  const session=await phone.context().newCDPSession(phone);
  const touch=(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
  await touch('touchStart',170,490);await touch('touchMove',230,405);
  await phone.waitForFunction(()=>trip.steer>0&&trip.v>0);
  if(process.env.EVIDENCE)await phone.screenshot({path:'docs/review/gestures/mobile.jpg'});
  await touch('touchMove',130,550);await phone.waitForFunction(()=>trip.v===0&&trip.steer<0);
  await touch('touchEnd');assert.deepEqual(await phone.evaluate(()=>[gesture.steer,gesture.brake,trip.gear]),[0,false,1]);
  const pad=await phone.locator('#drivePad').boundingBox();
  await touch('touchStart',pad.x+pad.width*.5,pad.y+pad.height*.17);
  await phone.waitForFunction(()=>trip.v>.3&&gesture.gas);
  await touch('touchMove',pad.x+pad.width*.25,pad.y+pad.height*.17);
  await phone.waitForFunction(()=>trip.steer<-.1&&gesture.gas);
  await touch('touchMove',pad.x+pad.width*.5,pad.y+pad.height*.88);
  await phone.waitForFunction(()=>gesture.brake&&trip.v===0);
  await touch('touchEnd');
  await phone.tap('#holdGas');assert.equal(await phone.evaluate(()=>gesture),null);
  console.log('PASS Kachiguda touch steer, drive, brake, release and pedal override');
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
