// node tools/slow-ride.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// A slow first ride keeps an honest loading screen with Cancel until streets exist (#376).
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const pinThumbs=page=>page.evaluate(()=>photoPins.map(m=>m.getElement().src).filter(src=>src.includes('upload.wikimedia.org')));
async function test(browser,phone,old){
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:720},hasTouch:phone,isMobile:phone});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let mode='hold',release;const serve=require('./game-fixture.cjs').gameRoute({'/':old&&base});
 await page.route('https://ride.invalid/**',async route=>{
  if(new URL(route.request().url()).pathname==='/kachiguda.json'){
   if(mode==='hold')await new Promise(resolve=>release=resolve);
   if(mode==='fail')return route.fulfill({status:503})
  }
  return serve(route)
 });
 // A basemap with no street source: only the bundled extract can load the streets.
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 const start=page.getByRole('button',{name:/Start ride/}),box=page.locator('#rideLoading'),shown=()=>box.evaluate(el=>!el.hidden&&!el.closest('[hidden]'));
 const name=phone?'phone':'desktop',learn=()=>page.evaluate(()=>{rideIndex=0;rideStyle='learn';beginRide()});
 // Explore, the default first ride, waits for the extract on the animated screen.
 await start.click();await box.waitFor();await page.waitForTimeout(2600);
 if(!old){
 assert.match(await page.textContent('#loadWait'),/^Loading the map · \d+ s$/);
 assert.equal(await page.textContent('#loadLeave'),'Cancel');
 await page.evaluate(()=>loadSince-=30000);await page.waitForTimeout(900);
 assert.match(await page.textContent('#loadWait'),/^Loading the map · 3\d s · Slow connection\. You can cancel\.$/);
 if(capture&&!old)await page.screenshot({path:`docs/review/slow-ride/${name}-explore.jpg`,quality:86});
 }
 await page.locator('#rideLoading button').click();await page.waitForFunction(()=>state==='home'&&$('local').hidden);
 // A Learn ride reaches the street scene; keep the screen up instead of a frozen placeholder city.
 await learn();await page.waitForFunction(()=>state==='ride',null,{timeout:20000});await page.waitForTimeout(2500);
 if(capture)await page.screenshot({path:`docs/review/slow-ride/${name}-${old?'before':'after'}.jpg`,quality:86});
 assert.equal(await shown(),true,'the loading screen stays up while the streets load');
 assert.equal(await page.locator('#cluster').evaluate(el=>getComputedStyle(el).visibility),'hidden','the gauges stay behind the loading screen');
 assert.equal(await page.textContent('#loadText'),'Loading nearby streets…');
 assert.match(await page.textContent('#loadWait'),/^\d+ s so far$/);
 assert.equal(await page.textContent('#loadLeave'),'Cancel');
 // A minute on a slow link while the extract still downloads is progress, not failure.
 await page.evaluate(()=>{trip.loadFrom-=60000;loadSince-=60000});await page.waitForTimeout(900);
 assert.equal(await box.evaluate(el=>el.classList.contains('failed')),false);
 assert.match(await page.textContent('#loadWait'),/Slow connection\. You can cancel\./);
 assert.equal(await page.textContent('#direction'),'Loading nearby streets…');
 assert.ok((await pinThumbs(page)).length===4&&(await pinThumbs(page)).every(src=>src.includes('/120px-')),'map pins use small thumbnails');
 await page.locator('#loadLeave').click();
 await page.waitForFunction(()=>state==='home'&&$('local').hidden);
 // The extract fails and the device is offline: say so, offer Menu, and recover when back online.
 mode='fail';release();
 await page.waitForFunction(()=>!localRequest);
 await learn();await page.waitForFunction(()=>state==='ride'&&!trip.loaded,null,{timeout:20000});
 await context.setOffline(true);await page.evaluate(()=>trip.loadFrom-=25000);
 await page.waitForFunction(()=>$('rideLoading').classList.contains('failed'));
 assert.equal(await page.textContent('#loadText'),'You are offline. Reconnect, then start the ride again.');
 assert.equal(await page.textContent('#loadLeave'),'Menu');
 await context.setOffline(false);
 await page.waitForFunction(()=>!$('rideLoading').classList.contains('failed')&&$('loadLeave').textContent==='Cancel');
 await page.locator('#loadLeave').click();await page.waitForFunction(()=>state==='home');
 mode='serve';await learn();
 await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});
 assert.equal(await shown(),false,'the loading screen closes once the streets exist');
 assert.equal(await page.locator('#cluster').evaluate(el=>getComputedStyle(el).visibility),'visible');
 assert.deepEqual(errors,[]);console.log(name,'slow first ride passed');await context.close()
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const phone of [false,true]){if(capture)await test(browser,phone,true).catch(e=>console.log(phone?'phone':'desktop','baseline failed as expected:',e.message.split('\n')[0]));await test(browser,phone,false)}}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
