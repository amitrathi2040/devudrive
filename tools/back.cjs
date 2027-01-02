// node tools/back.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// Browser and Android Back step back inside the game; only Back at Home leaves it (#380).
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
async function test(browser,phone,old){
 const context=await browser.newContext({viewport:phone?{width:412,height:839}:{width:1280,height:800},hasTouch:phone,isMobile:phone});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const serve=require('./game-fixture.cjs').gameRoute({'/':old&&base});
 await page.route('https://before.invalid/**',r=>r.fulfill({contentType:'text/html',body:'<title>Before</title>'}));
 await page.route('https://ride.invalid/**',serve);
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 await page.goto('https://before.invalid/');await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state==='home');await page.evaluate(()=>{save.tips=false;save.sound=false});
 const name=phone?'phone':'desktop';
 // Back goes through the browser; give the guard a tick to settle on each screen first.
 const back=async()=>{await page.waitForTimeout(400);await page.goBack({timeout:2000}).catch(()=>{});await page.waitForTimeout(500);assert.equal(new URL(page.url()).host,'ride.invalid','Back stayed in the game')};
 const screen=()=>page.evaluate(()=>({state,panel:$('panelTitle')?.textContent||'',home:atHomeScreenCheck()}));
 await page.evaluate(()=>{window.atHomeScreenCheck=()=>state==='home'&&!menu.hidden&&menu.classList.contains('scene-menu')&&$('local').hidden&&$('atlas').hidden});
 // A Home panel: Back closes it.
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('heading',{name:'Settings'}).waitFor();
 await back();assert.deepEqual(await screen(),{state:'home',panel:'',home:true});
 // Back right after opening a screen, with no pause, still stays in the game.
 await page.getByRole('button',{name:'Controls',exact:true}).click();await page.goBack({timeout:2000}).catch(()=>{});await page.waitForTimeout(500);
 assert.equal(new URL(page.url()).host,'ride.invalid','immediate Back stayed in the game');assert.equal((await screen()).home,true);
 // The garage: Back returns Home.
 await page.evaluate(()=>garage());await page.waitForFunction(()=>state==='garage');await back();assert.equal((await screen()).home,true);
 // The map atlas: Back closes it.
 await page.getByRole('button',{name:'Choose map'}).click();await page.waitForFunction(()=>!$('atlas').hidden);await back();
 assert.equal(await page.evaluate(()=>$('atlas').hidden),true);assert.equal((await screen()).home,true);
 // A Learn ride: Back opens the street map like Esc, Back again goes Home, and the ride can be resumed from there.
 await page.evaluate(()=>{rideIndex=0;rideStyle='learn';beginRide()});await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});
 await page.evaluate(()=>{trip.travel=40});
 if(capture&&!old)await page.screenshot({path:`docs/review/back/${name}-ride.jpg`,quality:86});
 // The enlarged map shrinks first and the ride continues.
 await page.evaluate(()=>toggleMapSize());await page.waitForFunction(()=>$('exploreMap').classList.contains('large'));
 await back();assert.equal(await page.evaluate(()=>!$('exploreMap').classList.contains('large')&&state==='ride'),true,'Back shrinks the big map');
 if(phone){await page.evaluate(()=>setRideMenu(true));await page.waitForFunction(()=>$('guidance').classList.contains('more'));
  await back();assert.equal(await page.evaluate(()=>!$('guidance').classList.contains('more')&&state==='ride'),true,'Back closes the phone ride menu')}
 await back();assert.equal(await page.evaluate(()=>state),'plan','Back from a ride opens the street map');
 assert.equal(await page.evaluate(()=>!$('backToRide').hidden),true,'the map offers Back to ride');
 if(capture&&!old)await page.screenshot({path:`docs/review/back/${name}-after.jpg`,quality:86});
 await back();assert.equal((await screen()).home,true,'Back from the street map goes Home');
 // Forward never reopens a screen or loses Home.
 await page.goForward({timeout:2000}).catch(()=>{});await page.waitForTimeout(900);
 assert.equal(new URL(page.url()).host,'ride.invalid');assert.equal((await screen()).home,true);
 // An Explore ride: Back opens its paused map, then Home.
 await page.getByRole('button',{name:/Start ride/}).click();await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});
 await back();assert.notEqual(await page.evaluate(()=>state),'ride','Back pauses Explore');
 await back();assert.equal((await screen()).home,true);
 if(!phone){
  // Desktop repairs: Back dismisses the one-tap repair confirmation, and leaves the three-step workshop for the ride.
  await page.evaluate(()=>{rideIndex=0;rideStyle='learn';beginRide()});await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});
  await page.evaluate(()=>{save.repairGame=false;save.damage[save.model]=30;serviceVehicle()});await page.waitForFunction(()=>!repairNotice.hidden);
  await back();assert.deepEqual(await page.evaluate(()=>({notice:repairNotice.hidden,state})),{notice:true,state:'ride'},'Back ends the repair moment and keeps the ride');
  await page.evaluate(()=>{save.repairGame=true;save.damage[save.model]=30;serviceVehicle()});await page.waitForFunction(()=>state==='repair');
  await back();assert.deepEqual(await page.evaluate(()=>({shop:$('workshop').hidden,state})),{shop:true,state:'ride'},'Back leaves the workshop for the ride');
  await page.evaluate(()=>{save.repairGame=false});await back();await back();assert.equal((await screen()).home,true);
  // A paused academy drive: a panel opened from Paused returns to Paused, then Back goes Home.
  await page.evaluate(()=>{start(0);pause()});await page.waitForFunction(()=>state==='pause');await page.evaluate(()=>settings());await page.getByRole('heading',{name:'Settings'}).waitFor();
  await back();assert.deepEqual(await page.evaluate(()=>({state,panel:$('panelTitle')?.textContent})),{state:'pause',panel:'Paused'},'Settings from Paused returns to Paused');
  await back();assert.equal((await screen()).home,true);
 }
 // Returning Home with an in-app control leaves no extra entry: one Back then leaves.
 await page.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('heading',{name:'Settings'}).waitFor();await page.getByRole('button',{name:'← Back'}).click();await page.waitForFunction(()=>state==='home');
 // At Home, Back leaves the game as before, with no extra entries to press through.
 await page.waitForTimeout(100);await page.goBack({timeout:3000}).catch(()=>{});await page.waitForTimeout(500);
 assert.equal(new URL(page.url()).host,'before.invalid','Back at Home leaves the game');
 assert.deepEqual(errors,[]);console.log(name,'system Back passed');await context.close()
}
async function before(browser,phone){
 // Evidence only: on the base build Back mid-ride leaves the game.
 const context=await browser.newContext({viewport:phone?{width:412,height:839}:{width:1280,height:800},hasTouch:phone,isMobile:phone});
 const page=await context.newPage();const serve=require('./game-fixture.cjs').gameRoute({'/':base});
 await page.route('https://before.invalid/**',r=>r.fulfill({contentType:'text/html',body:'<body style="font:28px system-ui;padding:40px;background:#fff">The previous page: Back left Devu Drive mid-ride.</body>'}));
 await page.route('https://ride.invalid/**',serve);
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.goto('https://before.invalid/');await page.goto('https://ride.invalid/');await page.waitForFunction(()=>typeof state!=='undefined'&&state==='home');
 await page.evaluate(()=>{save.tips=false;rideIndex=0;rideStyle='learn';beginRide()});await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});
 await page.goBack();await page.waitForTimeout(600);await page.screenshot({path:`docs/review/back/${phone?'phone':'desktop'}-before.jpg`,quality:86});await context.close()
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const phone of [false,true]){if(capture)await before(browser,phone);await test(browser,phone,false)}}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
