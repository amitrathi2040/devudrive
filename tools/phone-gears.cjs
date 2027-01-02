// node tools/phone-gears.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// Stick shift on phones shows the gear and keeps Gear −/+ beside the pedals, outside the ⋯ menu (#388).
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
async function test(browser,device,old){
 const [name,options]=Array.isArray(device)?[device[0],{...devices['Pixel 7'],viewport:{width:device[1],height:device[2]}}]:[device.replace(/ /g,'-').toLowerCase(),devices[device]],context=await browser.newContext(options);
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://ride.invalid/**',require('./game-fixture.cjs').gameRoute({'/':old&&base}));
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state==='home');
 const start=async(manual,style='learn')=>{await page.evaluate(([m,s])=>{save.tips=false;save.sound=false;save.manual=m;save.model=0;persist();rideIndex=1;rideStyle=s;beginRide()},[manual,style]);
  await page.waitForFunction(()=>state==='ride'&&trip?.loaded,null,{timeout:30000});await page.waitForTimeout(300)};
 await start(true);
 if(capture){await page.screenshot({path:`docs/review/phone-gears/${name}-${old?'before':'after'}.jpg`,quality:80});if(old){await context.close();return}}
 // Each control is visible, at least 44 px tall and the top element at its centre.
 const box=id=>page.evaluate(sel=>{const e=document.querySelector(sel);if(!e?.checkVisibility())return null;const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return {x:r.x,y:r.y,w:r.width,h:r.height,top:e.contains(hit)}},id);
 const gears=page.locator('#rideControls button.shift');
 assert.equal(await gears.count(),2,'Gear − and Gear + are in the ride controls');
 const overlap=(a,b)=>a&&b&&a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
 // Gears are tappable, on screen, 44 px or more and clear of every other visible ride control.
 const others=['#holdGas','#holdBrake','#roadWheel','#honk','#phoneSpeed','#moreControls','#exploreMap','#mapSize','#drivePad','#gestureBar','#gestureMeter','#sourceNote','#rideNav','#dismount','#incident','#phoneSurfaceNotice span'];
 const checkGears=async(label,settle=500)=>{await page.waitForTimeout(settle);const boxes={};
  for(const [k,i] of [['down',0],['up',1]])boxes[k]=await gears.nth(i).evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {x:r.x,y:r.y,w:r.width,h:r.height,top:e.contains(hit),text:e.textContent}});
  for(const sel of others)boxes[sel]=await box(sel).then(b=>b&&page.evaluate(s=>getComputedStyle(document.querySelector(s)).visibility,sel).then(v=>v==='visible'?b:null));
  assert.ok(!await page.locator('#phoneShift').evaluate(e=>e.hasAttribute('data-crowded')),`${label}: the placer found a clear spot`);
  for(const k of ['down','up']){assert.ok(boxes[k].top,`${label}: ${k} is tappable`);assert.ok(boxes[k].h>=44,`${label}: ${k} is ${boxes[k].h}px tall`);
   assert.ok(boxes[k].x>=0&&boxes[k].y>=0&&boxes[k].x+boxes[k].w<=page.viewportSize().width&&boxes[k].y+boxes[k].h<=page.viewportSize().height,`${label}: ${k} is on screen`);
   for(const sel of others)assert.ok(!overlap(boxes[k],boxes[sel]),`${label}: ${k} overlaps ${sel}`)}
  assert.deepEqual([boxes.down.text,boxes.up.text],['Gear −','Gear +']);
  assert.ok(boxes['#holdGas'].top&&boxes['#holdBrake'].top,`${label}: pedals stay tappable`)};
 await checkGears('buttons');
 // The speed badge shows the gear, and tapping Gear + at low speed shifts up.
 const unit=page.locator('#phoneSpeed small');
 await page.waitForFunction(()=>document.querySelector('#phoneSpeed small').textContent==='km/h · M1');
 await gears.nth(1).tap();assert.equal(await page.evaluate(()=>trip.gear),2);
 await page.waitForFunction(()=>document.querySelector('#phoneSpeed small').textContent==='km/h · M2');
 await gears.nth(0).tap();assert.equal(await page.evaluate(()=>trip.gear),1);
 // A second finger on Gear + shifts while the first still holds Drive.
 const cdp=await context.newCDPSession(page),centre=async(l,id)=>{const b=await l.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id}};
 const drive=await centre(page.locator('#holdGas'),1),up=await centre(gears.nth(1),2);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[drive]});await page.waitForFunction(()=>trip.gas);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[drive,up]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[up]});
 await page.waitForFunction(()=>trip.gear===2&&document.querySelector('#phoneSpeed small').textContent==='km/h · M2',null,{timeout:3000});
 assert.ok(await page.evaluate(()=>trip.gas),'Drive is still held while shifting');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await page.waitForFunction(()=>!trip.gas);
 await gears.nth(0).tap();assert.equal(await page.evaluate(()=>trip.gear),1);
 // Sliding off Gear + before lifting cancels, and a right click doesn't shift.
 const slide=await centre(gears.nth(1),3);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[slide]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...slide,y:slide.y-120}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.mouse.click(slide.x,slide.y,{button:'right'});await page.waitForTimeout(200);
 assert.equal(await page.evaluate(()=>trip.gear),1,'a cancelled or right-button press leaves first gear');
 // A menu opening over a held gear press cancels the shift on release.
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[slide]});await page.evaluate(()=>$('moreControls').click());
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(200);
 assert.equal(await page.evaluate(()=>trip.gear),1,'releasing under the ⋯ menu leaves first gear');await page.evaluate(()=>$('moreControls').click());
 // Screen readers hear the gear: the unit and gear are a polite status, separate from the speed.
 assert.deepEqual(await page.evaluate(()=>{const u=$('phoneSpeed').lastElementChild;return [u.getAttribute('role'),u.getAttribute('aria-live'),u.contains($('phoneSpeed').firstElementChild)]}),['status','polite',false]);
 // Drag steering keeps the gears clear of the drive pad from its first frame, and shifting by touch or Space doesn't end Drag.
 const frames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const drag=async label=>{await page.locator('#moreControls').tap();await page.locator('#quickDrag').tap();await frames();
  assert.equal(await page.evaluate(()=>gesture?.mode),'drag');await checkGears(label+' (first frames)',0);await checkGears(label)};
 await drag('Drag');
 if(capture)await page.screenshot({path:`docs/review/phone-gears/${name}-drag.jpg`,quality:80});
 await gears.nth(1).tap();assert.equal(await page.evaluate(()=>[trip.gear,gesture?.mode].join()),'2,drag');
 await gears.nth(0).focus();await page.keyboard.press('Space');assert.equal(await page.evaluate(()=>[trip.gear,gesture?.mode].join()),'1,drag','Space shifts in Drag');
 // A surface notice ("Road edge ahead") during Drag stays clear of the gears.
 await page.evaluate(()=>{const t=document.createElement('span');t.textContent='Road edge ahead';$('phoneSurfaceNotice').replaceChildren(t)});
 await checkGears('Drag with surface notice');await page.evaluate(()=>$('phoneSurfaceNotice').replaceChildren());
 // Expanding the map pauses the ride and hides the gears, even in Drag.
 await page.evaluate(()=>$('mapSize').click());await page.waitForFunction(()=>$('exploreMap').classList.contains('large'));
 assert.equal(await page.locator('#phoneShift').isVisible(),false,'gears hidden behind the expanded map');
 // Leaving Drag behind the map, then closing it, places the gears clear of the returning wheel from the first frames.
 await page.evaluate(()=>stopGesture());await frames();
 // The gears keep their last Drag spot (bottom left) while hidden; closing the map must re-place them.
 await page.evaluate(()=>{$('phoneShift').dataset.place='left';$('mapSize').click()});await frames();
 assert.equal(await page.evaluate(()=>$('exploreMap').classList.contains('large')),false);await checkGears('Map closed after Drag',0);await drag('Drag again');
 // A crash banner during Drag stays clear of the gears.
 await page.evaluate(()=>crashNews('Test bump · check your mirrors'));await checkGears('Drag with crash banner');
 await page.evaluate(()=>{crashNews('');stopGesture()});
 // The ⋯ menu no longer carries gear buttons.
 assert.equal(await page.locator('#phoneRideActions .shift').count(),0);
 // Stopped in Explore, the Walk button and the gears share the screen without overlapping.
 await page.evaluate(()=>{state='home'});await start(true,'explore');await page.waitForFunction(()=>$('local').classList.contains('foot-access'));
 const walk=await box('#dismount'),shifts=await page.locator('#rideControls button.shift').evaluateAll(l=>l.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}}));
 assert.ok(walk?.top,'Walk is tappable');for(const g of shifts)assert.ok(!overlap(g,walk),'gears overlap Walk');
 await checkGears('Explore stopped');await drag('Drag with Walk');await page.evaluate(()=>stopGesture());
 // A real Memory ride: near the end the stop card shows in its Memory layout, clear of the gears.
 await page.evaluate(()=>{state='home'});await start(true,'memory');assert.ok(await page.evaluate(()=>trip.memory&&$('local').classList.contains('memory-ride')));
 await page.evaluate(()=>{const [tx,tz]=trip.path.at(-1),[px,pz]=trip.path.at(-2),k=4/Math.hypot(px-tx,pz-tz);halt(trip);trip.travel=0;trip.x=tx+(px-tx)*k;trip.z=tz+(pz-tz)*k});
 await page.waitForFunction(()=>$('local').classList.contains('stop-zone'));await checkGears('Memory stop');
 // Automatic shows neither buttons nor a gear in the badge.
 await page.evaluate(()=>{state='home'});await start(false);
 assert.equal(await page.locator('#rideControls button.shift').count(),0);
 await page.waitForFunction(()=>document.querySelector('#phoneSpeed small').textContent==='km/h');
 assert.equal(await unit.textContent(),'km/h');
 assert.deepEqual(errors,[]);await context.close();console.log(name,'phone gears passed')
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const d of ['Pixel 7','Pixel 7 landscape','iPhone SE',['small-portrait',320,568],['small-landscape',568,320],['narrow-landscape',350,340]]){if(capture)await test(browser,d,true);await test(browser,d,false)}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
