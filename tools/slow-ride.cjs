// node tools/slow-ride.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// A slow first ride keeps an honest loading screen with Cancel until streets exist (#376).
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const pinThumbs=page=>page.evaluate(()=>photoPins.map(m=>m.getElement().src).filter(src=>new URL(src,location.href).hostname==='upload.wikimedia.org'));
async function test(browser,phone,old){
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:720},hasTouch:phone,isMobile:phone});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let mode='hold',release,styleGo;const styleHeld=new Promise(resolve=>styleGo=resolve);const serve=require('./game-fixture.cjs').gameRoute({'/':old&&base});
 await page.route('https://ride.invalid/**',async route=>{
  if(new URL(route.request().url()).pathname==='/kachiguda.json'){
   if(mode==='hold')await new Promise(resolve=>release=resolve);
   if(mode==='fail')return route.fulfill({status:503})
  }
  return serve(route)
 });
 // A basemap with no street source: only the bundled extract can load the streets.
 // The style is held at first, so the Explore wait below happens before the map is ready.
 await page.route('https://tiles.openfreemap.org/**',async r=>{await styleHeld;return r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}})});
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 const start=page.getByRole('button',{name:/Start ride/}),box=page.locator('#rideLoading'),shown=()=>box.evaluate(el=>!el.hidden&&!el.closest('[hidden]'));
 const name=phone?'phone':'desktop',learn=()=>page.evaluate(()=>{rideIndex=0;rideStyle='learn';beginRide()});
 // Explore, the default first ride, waits for the extract on the animated screen.
 await start.click();await box.waitFor();await page.waitForTimeout(2600);
 if(!old){
 assert.match(await page.textContent('#loadWait'),/^Loading the map · \d+ s$/);
 assert.equal(await page.textContent('#loadLeave'),'Cancel');
 // Screen readers hear the stage and the slow note once, not the seconds counter.
 assert.equal(await page.getAttribute('#loadNote','role'),'status');
 assert.equal(await page.textContent('#loadNote'),'Loading the map');
 assert.equal(await page.locator('#loadWait').evaluate(el=>!!el.closest('[role=status],[aria-live]')),false);
 await page.evaluate(()=>loadSince-=30000);await page.waitForTimeout(900);
 assert.match(await page.textContent('#loadWait'),/^Loading the map · 3\d s · Slow connection\. You can cancel\.$/);
 assert.equal(await page.textContent('#loadNote'),'Slow connection. You can cancel.');
 if(capture&&!old)await page.screenshot({path:`docs/review/slow-ride/${name}-explore.jpg`,quality:86});
 // A map error while the extract still downloads is not a failure; once the extract fails, it is.
 await page.waitForFunction(()=>typeof city!=='undefined'&&city&&!cityReady);
 await page.evaluate(()=>city.fire('error',{error:new Error('tile 503')}));await page.waitForTimeout(900);
 assert.equal(await box.evaluate(el=>el.classList.contains('failed')),false,'a map error during a healthy download keeps waiting');
 assert.match(await page.textContent('#loadText'),/^(?!Map unavailable)/);
 assert.equal(await page.textContent('#loadLeave'),'Cancel');
 mode='fail';release();await page.waitForFunction(()=>!localRequest);
 await page.waitForFunction(()=>$('rideLoading').classList.contains('failed'),null,{timeout:3000});
 assert.equal(await page.textContent('#loadText'),'Map unavailable. Try reloading.');
 assert.equal(await page.textContent('#loadLeave'),'Menu');
 mode='hold';
 }
 styleGo();
 await page.locator('#rideLoading button').click();await page.waitForFunction(()=>state==='home'&&$('local').hidden);
 if(!old){
 // With the map ready, Explore still has a deadline while the extract stalls before the ride starts.
 await start.click();await page.waitForFunction(()=>cityReady&&!$('rideLoading').hidden&&!localMap&&!!localRequest);
 await page.evaluate(()=>loadSince-=121000);
 await page.waitForFunction(()=>$('rideLoading').classList.contains('failed'),null,{timeout:3000});
 assert.equal(await page.textContent('#loadText'),'Map unavailable. Check your connection and try again.');
 assert.equal(await page.textContent('#loadLeave'),'Menu');
 await page.locator('#loadLeave').click();await page.waitForFunction(()=>state==='home'&&$('local').hidden);
 }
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
 // Esc during the download opens the planner without the loading screen covering it.
 await page.keyboard.press('Escape');await page.waitForFunction(()=>state==='plan');
 assert.equal(await shown(),false,'the planner is not covered by the loading screen');
 assert.equal(await page.evaluate(()=>!$('planner').hidden),true);
 await page.evaluate(()=>leaveCity());
 await page.waitForFunction(()=>state==='home'&&$('local').hidden);
 // The extract fails and the device is offline: say so, offer Menu, and recover when back online.
 mode='fail';release();
 await page.waitForFunction(()=>!localRequest);
 await learn();await page.waitForFunction(()=>state==='ride'&&!trip.loaded,null,{timeout:20000});
 // Shifting the clock back would pull the Explore map error above into this ride, so clear it first.
 await context.setOffline(true);await page.evaluate(()=>{mapErrorAt=-Infinity;trip.loadFrom-=25000});
 await page.waitForFunction(()=>$('rideLoading').classList.contains('failed'));
 assert.equal(await page.textContent('#loadText'),'You are offline. Loading resumes when you reconnect.');
 assert.equal(await page.textContent('#loadLeave'),'Menu');
 // Reconnecting retries the download, and the same ride loads without Cancel.
 mode='serve';await context.setOffline(false);
 await page.waitForFunction(()=>state==='ride'&&trip?.loaded&&!trip.roam,null,{timeout:30000});
 assert.equal(await shown(),false,'the loading screen closes once the streets exist');
 assert.equal(await page.locator('#cluster').evaluate(el=>getComputedStyle(el).visibility),'visible');
 // An Explore that failed offline also resumes on reconnect. Forget the loaded extract first.
 // Routed responses bypass offline emulation, so the fixture fails the extract while offline.
 await page.evaluate(()=>leaveCity());await page.waitForFunction(()=>state==='home'&&$('local').hidden);
 await page.evaluate(()=>{localMap=undefined;localRequest=null});
 await context.setOffline(true);mode='fail';await start.click();
 await page.waitForFunction(()=>$('rideLoading').classList.contains('failed')||state==='ride',null,{timeout:20000});
 assert.equal(await page.evaluate(()=>state),'plan','offline Explore waits on the failed screen');
 assert.equal(await page.textContent('#loadText'),'You are offline. Loading resumes when you reconnect.');
 mode='serve';await context.setOffline(false);
 await page.waitForFunction(()=>state==='ride'&&trip?.roam&&trip.loaded,null,{timeout:30000});
 assert.equal(await shown(),false,'Explore loads after reconnecting');
 assert.deepEqual(errors,[]);console.log(name,'slow first ride passed');await context.close()
}
// The connection drops after Home loads but before the map engine arrives. Reconnecting resumes the same Explore without Cancel.
async function dropBeforeMap(browser,phone){
 const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:720},hasTouch:phone,isMobile:phone});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let offline=false;const serve=require('./game-fixture.cjs').gameRoute({});
 // Routed responses bypass offline emulation, so the fixture fails the extract and the map engine while offline.
 await page.route('https://ride.invalid/**',route=>offline&&new URL(route.request().url()).pathname==='/kachiguda.json'?route.abort('internetdisconnected'):serve(route));
 await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@*/**',route=>offline?route.abort('internetdisconnected'):route.continue());
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 offline=true;await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:/Start ride/}).waitFor();await page.waitForFunction(()=>!window.maplibregl&&!localMap&&!localRequest);
 await context.setOffline(true);await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>$('rideLoading').classList.contains('failed'),null,{timeout:30000});
 assert.equal(await page.evaluate(()=>typeof city==='undefined'||!city),true,'the failure happened before the map existed');
 assert.equal(await page.textContent('#loadLeave'),'Menu');
 offline=false;await context.setOffline(false);
 await page.waitForFunction(()=>state==='ride'&&trip?.roam&&trip.loaded,null,{timeout:60000});
 assert.equal(await page.locator('#rideLoading').evaluate(el=>el.hidden||!!el.closest('[hidden]')),true);
 assert.deepEqual(errors,[]);console.log(phone?'phone':'desktop','Explore resumed after a drop before the map engine');await context.close()
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const phone of [false,true]){if(capture)await test(browser,phone,true).catch(e=>console.log(phone?'phone':'desktop','baseline failed as expected:',e.message.split('\n')[0]));await test(browser,phone,false);await dropBeforeMap(browser,phone)}}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
