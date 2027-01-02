// node tools/ride-label.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// The planner's 3D start button uses the current vehicle's wording: Ride for a bicycle, Drive for a car (#386).
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
async function test(browser,phone,old){
 const name=phone?'phone':'desktop',context=await browser.newContext(phone?devices['Pixel 7']:{viewport:{width:1280,height:800}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://ride.invalid/**',require('./game-fixture.cjs').gameRoute({'/':old&&base}));
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state==='home');
 // The Bicycle from the Garage, then a local bicycle route on Street No 21.
 await page.evaluate(()=>{save.model=10;save.tips=false;persist()});
 await page.getByRole('button',{name:'Choose map'}).click();await page.getByRole('button',{name:/Hyderabad/}).click();
 await page.getByRole('button',{name:'Plan my own'}).click();await page.waitForFunction(()=>cityReady);
 await page.selectOption('#routeMode','bicycle');
 await page.locator('#startPlace').fill('17.397584, 78.50014');await page.locator('#endPlace').fill('17.397164, 78.502354');
 await page.evaluate(()=>{coordinatePin(0);coordinatePin(1)});await page.locator('#plan').click();
 await page.locator('#practiceActions').waitFor();const start=page.locator('#practiceActions .primary');
 if(capture){await start.scrollIntoViewIfNeeded();await page.screenshot({path:`docs/review/ride-label/${name}-${old?'before':'after'}.jpg`,quality:80})}
 if(old){await context.close();return}
 assert.equal(await start.textContent(),'Ride in 3D','a bicycle route rides');
 // Back in a car, the same planner says Drive again.
 await page.evaluate(()=>{save.model=0;$('routeMode').value='car';reviewPlan(trip)});
 assert.equal(await start.textContent(),'Drive in 3D','a car route drives');
 await page.evaluate(()=>{save.model=10;$('routeMode').value='bicycle';reviewPlan(trip)});
 assert.equal(await start.textContent(),'Ride in 3D','switching back to the bicycle rides again');
 // The button still starts the bicycle ride.
 await start.click();await page.waitForFunction(()=>state==='ride'&&trip?.loaded&&trip.mode==='bicycle',null,{timeout:30000});
 assert.deepEqual(errors,[]);await context.close();console.log(name,'ride label passed')
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const phone of [false,true]){if(capture)await test(browser,phone,true);await test(browser,phone,false)}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
