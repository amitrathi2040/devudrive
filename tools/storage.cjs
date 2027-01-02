// node tools/storage.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// Without browser storage the game stays playable: one polite notice on menu screens, never over the pedals (#378).
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const blockers={
 full:()=>{Storage.prototype.setItem=function(){throw new DOMException('Quota exceeded','QuotaExceededError')}},
 blocked:()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('The operation is insecure.','SecurityError')}})},
 ok:()=>{}
};
async function open(browser,device,mode,old){
 const context=await browser.newContext(device);await context.addInitScript(blockers[mode]);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const serve=require('./game-fixture.cjs').gameRoute({'/':old&&base});
 await page.route('https://ride.invalid/**',serve);
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state==='home');
 return {context,page,errors};
}
const note=page=>page.locator('#storageNote').isVisible().catch(()=>false);
const errorBar=page=>page.locator('body > #error').isVisible();
// Every probe point on each pedal must reach the pedal itself.
const pedalsClear=page=>page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>b.offsetParent&&/^(Brake|Drive)/.test(b.textContent.trim())).map(b=>{
 const q=b.getBoundingClientRect();return [[.5,.5],[.2,.9],[.5,.9],[.8,.9]].every(([x,y])=>b.contains(document.elementFromPoint(q.x+q.width*x,q.y+q.height*y)))}));
// Every visible Home control scrolled into view is hit-testable past the notice.
const homeCovered=page=>page.evaluate(()=>[...document.querySelectorAll('#menu button')].filter(b=>b.checkVisibility({visibilityProperty:true,opacityProperty:true})).filter(b=>{
 b.scrollIntoView({block:'end'});const q=b.getBoundingClientRect();return [[.5,.5],[.1,.9],[.9,.9]].some(([x,y])=>!b.contains(document.elementFromPoint(q.x+q.width*x,q.y+q.height*y)))}).map(b=>b.textContent.trim()));
async function test(browser,name,device,mode,old){
 const {context,page,errors}=await open(browser,device,mode,old);
 if(capture&&old){
  await page.getByRole('button',{name:/Start ride/}).click();await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});
  await page.evaluate(()=>persist());await page.waitForTimeout(400);
  await page.screenshot({path:`docs/review/storage/${name}-before.jpg`,quality:86});await context.close();return
 }
 if(mode==='ok'){
  await page.getByRole('button',{name:/Start ride/}).click();await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});await page.evaluate(()=>persist());
  assert.equal(await note(page),false,'no notice when storage works');assert.equal(await errorBar(page),false);
  assert.deepEqual(errors,[]);console.log(name,mode,'passed');await context.close();return
 }
 // Home: the notice shows at once, announced politely, and the error bar stays for real script errors.
 assert.equal(await note(page),true,'the notice shows on Home');
 const text='Progress can’t be saved in this browser (storage is full, blocked or private). You can still play.';
 assert.equal(await page.textContent('#storageNote [aria-hidden=true]'),text);
 // The polite region is filled only after it is exposed, so screen readers announce it.
 await page.waitForFunction(t=>$('storageLive').textContent===t&&$('storageLive').getAttribute('role')==='status',text);
 assert.equal(await errorBar(page),false,'no permanent error bar');
 if(capture)await page.screenshot({path:`docs/review/storage/${name}-home.jpg`,quality:86});
 assert.deepEqual(await homeCovered(page),[],'the notice covers no Home control');
 await page.evaluate(()=>$('menu').scrollTop=0);
 // A ride saves distance as it goes; the notice stays off the ride and the pedals stay reachable.
 await page.getByRole('button',{name:/Start ride/}).click();await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});
 await page.evaluate(()=>{persist();distanceDriven(25)});await page.waitForTimeout(300);
 assert.equal(await note(page),false,'the notice is not shown over a ride');
 await page.waitForTimeout(700);assert.equal(await page.textContent('#storageLive'),'','the hidden notice is not live during a ride');
 assert.equal(await errorBar(page),false,'saving during a ride does not raise the error bar');
 const pedals=await pedalsClear(page);if(device.isMobile)assert.ok(pedals.length===2&&pedals.every(Boolean),'both pedals are fully reachable');
 if(capture)await page.screenshot({path:`docs/review/storage/${name}-after.jpg`,quality:86});
 // Back on Home the notice returns until dismissed, and stays dismissed for the session.
 await page.evaluate(()=>leaveCity());await page.waitForFunction(()=>state==='home');
 assert.equal(await note(page),true);
 // Returning Home goes empty then filled, a fresh announcement.
 await page.waitForFunction(t=>$('storageLive').textContent===t,text);
 // With the update bar also showing, Home still scrolls every control clear of both.
 await page.evaluate(()=>{$('pwaUpdate').hidden=false});await page.waitForTimeout(100);
 assert.deepEqual(await homeCovered(page),[],'no Home control is covered with both notices');
 await page.evaluate(()=>{$('pwaUpdate').hidden=true;$('menu').scrollTop=0});
 await page.getByRole('button',{name:'OK',exact:true}).click();
 await page.evaluate(()=>persist());assert.equal(await note(page),false,'dismissed for the session');
 assert.deepEqual(errors,[]);console.log(name,mode,'passed');await context.close()
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 const runs=[['phone-se',devices['iPhone SE'],'full'],['phone',devices['Pixel 7'],'blocked'],['phone-landscape',devices['Pixel 7 landscape'],'full'],['desktop',{viewport:{width:1280,height:800}},'full'],['desktop-ok',{viewport:{width:1280,height:800}},'ok']];
 try{for(const [name,device,mode] of runs){if(capture&&mode!=='ok')await test(browser,name,device,mode,true);await test(browser,name,device,mode,false)}}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
