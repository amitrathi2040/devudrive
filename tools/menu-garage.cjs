// Chrome + playwright-core, three@0.160.0 and maplibre-gl@5.6.2.
// node tools/menu-garage.cjs [--capture] [--baseline SHA]
const assert=require('node:assert/strict');
const {chromium,devices}=require('playwright-core');
const {mkdirSync}=require('node:fs');
const {dirname,join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {gameServer}=require('./game-fixture.cjs');
const capture=process.argv.includes('--capture'),baseline=process.argv.indexOf('--baseline');
const before=baseline<0?null:execFileSync('git',['show',`${process.argv[baseline+1]}:public/index.html`],{maxBuffer:4000000});
const server=gameServer({'/before':before}),out='docs/review/playful-garage';
const phone={...devices['Pixel 7'],deviceScaleFactor:1,viewport:{width:390,height:844}};

async function pauseRendering(page){
 await page.waitForFunction(()=>typeof frame==='function');
 await page.evaluate(()=>{window.gameFrame=frame;window.frame=()=>{};window.renderScene=renderer.render.bind(renderer);renderer.render=()=>{}});
}
async function open(browser,options={},old=false){
 const page=await browser.newPage({viewport:{width:1280,height:800},...options}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{if(!localStorage.getItem('coast-drive-v1'))localStorage.setItem('coast-drive-v1',JSON.stringify({quality:false,sound:false,voice:false}))});
 await page.route('https://**',route=>route.abort());
 await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
  const url=route.request().url();
  if(url.endsWith('/three@0.160.0/build/three.min.js'))return route.fulfill({path:join(dirname(require.resolve('three')),'three.min.js')});
  if(url.includes('/maplibre-gl@5.6.2/dist/maplibre-gl.'))return route.fulfill({path:join(dirname(require.resolve('maplibre-gl')),url.endsWith('.css')?'maplibre-gl.css':'maplibre-gl.js')});
  return route.abort();
 });
 await page.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{
  version:8,sources:{openmaptiles:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},
  layers:[{id:'building',type:'fill',source:'openmaptiles'}]
 }}));
 await page.goto(`http://127.0.0.1:${server.address().port}/${old?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).waitFor();
 await page.waitForTimeout(400);
 await pauseRendering(page);
 return {page,errors};
}
async function photo(page,name){
 if(capture){
  await page.evaluate(()=>{renderer.render=window.renderScene;window.gameFrame(performance.now());renderer.render=()=>{}});
  await page.screenshot({path:`${out}/${name}.jpg`,quality:87});
 }
}
async function start(page){
 await page.getByRole('button',{name:/Start ride|Go explore/}).click({noWaitAfter:true});
 try{await page.waitForFunction(()=>{if(trip&&!trip.loaded)driveTrip(0);return trip?.loaded},null,{timeout:60000})}
 catch(error){console.error(await page.evaluate(()=>({state,cityReady,map:!!localMap,trip:!!trip,loading:$('loadText').textContent})));throw error}
 await page.evaluate(()=>window.gameFrame(performance.now()));
}
async function checkLayout(page){
 const overflow=await page.locator('#menu').evaluate(menu=>menu.scrollWidth-menu.clientWidth);
 assert(overflow<=1,`menu overflows horizontally by ${overflow}px`);
 for(const target of ['.world-switch','.home-story>.primary','.studio>.primary','.paint-chip input','.ride-families button','.preview-turns button']){
  for(const element of await page.locator(target).all()){
   const box=await element.boundingBox();
   assert(box.width>=44&&box.height>=44,`${target} must have a 44px target: ${JSON.stringify(box)}`);
  }
 }
 const box=await page.locator('.vehicle-stage').boundingBox();
 assert(box.width>=200&&box.height>=180,`live preview keeps a useful viewport: ${JSON.stringify(box)}`);
 if(await page.locator('.studio').count()){
  assert.deepEqual(await page.locator('.ride-shelf, .ride-shelf button:first-child').evaluateAll(nodes=>nodes.map(e=>getComputedStyle(e).touchAction)),['pan-x','pan-x']);
  const studio=await page.locator('.studio').boundingBox(),footer=await page.locator('#menu footer').boundingBox();
  assert(footer.y>=studio.y+studio.height,'garage footer must not overlap paint or play controls');
 }
}
async function check(browser,name,options){
 const {page,errors}=await open(browser,options);
 assert.equal(await page.getByRole('button',{name:/Start ride/}).count(),1);
 assert.equal(await page.locator('input[name="vehicle"]').count(),0,'home has no repeated vehicle picker');
 assert.equal(await page.getByRole('button',{name:/160 missions|Free drive/}).count(),0);
 await photo(page,`after-${name}-home`);await checkLayout(page);
 const world=page.getByRole('switch',{name:'Night mode'});
 await world.press('Space');
 assert.equal(await world.getAttribute('aria-checked'),'true');
 assert.equal(await page.evaluate(()=>scene.environment===null),true,'world preview follows the switch');
 await page.reload();
 await pauseRendering(page);
 assert.equal(await world.getAttribute('aria-checked'),'true','lighting persists');
 await world.click({noWaitAfter:true});
 console.log(`${name}: home layout and saved lighting passed.`);
 await page.locator('.route-card > summary').press('Enter');
 await page.locator('#gearLabel').press('Enter');
 for(const element of await page.locator('#gearLabel, #gearChoice button').all()){
  const box=await element.boundingBox();
  assert(box.height>=44,`route practice gear control must have a 44px target: ${JSON.stringify(box)}`);
 }
 for(const mode of ['Stick shift','Automatic']){
  await page.locator('#gearChoice').getByRole('button',{name:mode}).click();
  assert.equal(await page.locator('#gearChoice .on:focus').textContent(),mode);
  assert.ok((await page.locator('#gearLabel').textContent()).endsWith(mode));
 }
 await page.locator('.route-card > summary').press('Enter');
 await start(page);
 assert.equal(await page.evaluate(()=>trip.roam),true,'default play explores mapped streets');
 await page.keyboard.down('ArrowUp');
 await page.waitForFunction(()=>trip.gas);
 if(options.hasTouch){
  await page.locator('#roadWheel').hover();
  await page.mouse.down();
 }
 await page.locator('#rideHome').press('Enter',{noWaitAfter:true});
 if(options.hasTouch){await page.mouse.move(100,100);await page.mouse.up()}
 console.log(`${name}: returned home from a held accelerator.`);
 await page.keyboard.up('ArrowUp');
 assert.deepEqual(await page.evaluate(()=>[state,trip,gesture,$('local').hidden,Object.keys(keys)]),['home',null,null,true,[]]);
 await page.getByRole('button',{name:'Choose map'}).click();
 await page.getByRole('button',{name:/Bengaluru/}).click();
 assert.equal(await page.locator('#cityName').textContent(),'Bengaluru');
 assert(await page.locator('#cityMap canvas').isVisible(),'Home must restore the city map');
 assert.deepEqual(await page.evaluate(()=>[state,trip,city.dragPan.isEnabled(),$('local').classList.contains('riding')]),['plan',null,true,false]);
 for(const id of ['guidance','rideControls','roadWheel','cockpit'])assert(!(await page.locator('#'+id).isVisible()),`${id} leaked into planner`);
 await page.locator('#planner').getByRole('button',{name:'Menu',exact:true}).click();
 await start(page);
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#roamPanel').isVisible(),true,'Esc still opens the street map');
 assert.deepEqual(await page.evaluate(()=>{resumeRoam();const loaded=trip.loaded;trip.loaded=false;trip.gas=true;trip.left=true;editTrip();trip.loaded=loaded;return [state,trip.gas,trip.left]}),['plan',false,false],'pausing Explore while streets load releases held controls');
 await page.getByRole('button',{name:'Menu',exact:true}).click({noWaitAfter:true});
 await page.getByRole('button',{name:/Garage/}).click({noWaitAfter:true});
 await checkLayout(page);
 for(const [family,model] of [['Cars','Nexon-class SUV'],['Scooters','Electric Scooter'],['Motorbikes','Pulsar 150-class'],['Bicycle','Hero Stonefang']]){
  await page.getByRole('button',{name:family,exact:true}).click({noWaitAfter:true});
  await page.getByRole('button',{name:model,exact:true}).click({noWaitAfter:true});
  assert.equal(await page.locator('#studioModel').textContent(),model);
  assert.equal(await page.getByRole('button',{name:model,exact:true}).getAttribute('aria-pressed'),'true');
 }
 await page.getByRole('button',{name:'Scooters',exact:true}).press('Enter',{noWaitAfter:true});
 await page.getByRole('button',{name:'Honda Activa',exact:true}).press('Enter',{noWaitAfter:true});
 await page.getByRole('radio',{name:'Mint paint',exact:true}).check({noWaitAfter:true});
 assert.deepEqual(await page.evaluate(()=>{const stored=JSON.parse(localStorage.getItem(storage));return [stored.model,stored.paint]}),[5,7]);
 assert.equal(await page.evaluate(()=>{let painted=false;car.traverse(mesh=>{if(mesh.material?.color?.getHexString()==='43d9aa')painted=true});return painted}),true,'paint changes the actual 3D vehicle');
 assert.match(await page.locator('#studioStatus').textContent(),/Mint.*Saved/);
 const angle=await page.evaluate(()=>garageAngle);
 await page.getByRole('button',{name:'Turn preview right'}).click({noWaitAfter:true});
 assert.equal(await page.evaluate(()=>garageAngle),angle+.5);
 await photo(page,`after-${name}-garage`);
 if(options.hasTouch){
  await page.locator('#menu').evaluate(menu=>menu.scrollTop=menu.scrollHeight);
  await photo(page,`after-${name}-garage-paint`);
 }
 await page.getByRole('button',{name:'← Home',exact:true}).click({noWaitAfter:true});
 await page.reload();
 await pauseRendering(page);
 assert.match(await page.locator('.ride-caption').textContent(),/Honda Activa.*Mint/);
 await page.getByRole('button',{name:/Garage/}).click({noWaitAfter:true});
 assert(await page.getByRole('radio',{name:'Mint paint',exact:true}).isChecked());
 await start(page);
 assert.equal(await page.evaluate(()=>save.model),5);
 assert.equal(await page.locator('#swap').inputValue(),'5','mapped exploration uses the customized ride');
 assert.deepEqual(await page.evaluate(()=>rideFamilies.flatMap(f=>f.ids).filter(id=>![...$('swap').options].some(o=>+o.value===id))),[],'every garage vehicle can be chosen mid-ride (#364)');
 await page.locator('#rideHome').click({noWaitAfter:true});
 await page.getByText('Route practice',{exact:true}).click({noWaitAfter:true});
 await page.selectOption('#rideTo','0');
 await page.getByRole('radio',{name:'Memory',exact:true}).check({noWaitAfter:true});
 assert.match(await page.locator('#startNote').textContent(),/Practice.*Memory/);
 await start(page);
 assert.equal(await page.evaluate(()=>trip.memory),true,'route practice remains distinct from exploration');
 // A reload mid-ride (e.g. a discarded phone tab) keeps the practice route and offers Resume from its start (#329).
 const practiceTo=await page.evaluate(()=>trip.to);
 await page.reload();
 await pauseRendering(page);
 const resume=page.getByRole('button',{name:/^Resume /});
 assert.match(await resume.textContent(),new RegExp(`^Resume ${practiceTo}( from .+)? · Memory$`),'Home offers the interrupted ride');
 assert.equal(await page.locator('#rideTo').inputValue(),'0','the practice route stays selected after reload');
 assert.equal(await page.locator('input[name=style]:checked').inputValue(),'memory');
 const box=await resume.boundingBox();assert.ok(box.height>=44,`Resume is ${box.height}px tall`);
 await resume.click({noWaitAfter:true});
 await page.waitForFunction(()=>{if(trip&&!trip.loaded)driveTrip(0);return trip?.loaded},null,{timeout:60000});
 assert.deepEqual(await page.evaluate(()=>[trip.to,trip.memory,Math.round(trip.d||0)]),[practiceTo,true,0],'Resume restarts the same route from its start');
 // #352: Map/Esc pauses a guided route ride on the planner; Back to ride returns to the same spot.
 const paused=await page.evaluate(()=>{Object.assign(trip,{x:trip.x+4,travel:25,v:9,gas:true});return {x:+trip.x.toFixed(2),z:+trip.z.toFixed(2),travel:25}});
 if(options.hasTouch){await page.locator('#moreControls').click({noWaitAfter:true});await page.locator('#rideMap').click({noWaitAfter:true})}else await page.keyboard.press('Escape');
 assert.deepEqual(await page.evaluate(()=>({state,back:!$('backToRide').hidden,v:trip.v,gas:trip.gas})),{state:'plan',back:true,v:0,gas:false},'the planner offers Back to ride with the vehicle stopped');
 if(!options.hasTouch)assert.equal(await page.evaluate(()=>document.activeElement.id),'backToRide','keyboard focus lands on Back to ride');
 const box2=await page.locator('#backToRide').boundingBox();if(options.hasTouch)assert.ok(box2.height>=44,`Back to ride is ${box2.height}px tall`);
 if(options.hasTouch)assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#planner :is(button,select,summary,input:not([type=radio]):not([type=checkbox]))')].filter(x=>x.getClientRects().length).map(x=>[x.id||x.textContent.trim().slice(0,20),Math.round(x.getBoundingClientRect().height)]).filter(([,h])=>h<44)),[],'every planner control is a 44 px touch target (#356)');
 if(!options.hasTouch){
  await page.click('#changeCity');assert.equal(await page.evaluate(()=>!$('atlas').hidden),true);
  await page.keyboard.press('KeyM');assert.deepEqual(await page.evaluate(()=>[state,!$('atlas').hidden]),['plan',true],'M in the map chooser does not resume the ride');
  await page.keyboard.press('Escape');assert.deepEqual(await page.evaluate(()=>[state,$('atlas').hidden,!$('backToRide').hidden]),['plan',true,true],'Esc closes the map chooser and stays on the planner');
  await page.evaluate(()=>showRides());await page.keyboard.press('KeyM');
  assert.deepEqual(await page.evaluate(()=>[state,!$('rides').hidden]),['plan',true],'M over the Short rides picker does not resume the ride underneath');
  await page.evaluate(()=>{$('rides').hidden=true;$('planner').hidden=false});
  await page.locator('#backToRide').focus();
 }
 assert.equal(await page.evaluate(()=>{const t=trip;trip={...t};syncBackToRide();const hidden=$('backToRide').hidden;trip=t;syncBackToRide();return hidden}),true,'planning another trip removes Back to ride');
 if(options.hasTouch)await page.locator('#backToRide').click({noWaitAfter:true});else await page.keyboard.press('Escape');
 assert.deepEqual(await page.evaluate(()=>({state,x:+trip.x.toFixed(2),z:+trip.z.toFixed(2),travel:trip.travel,back:!$('backToRide').hidden})),{state:'ride',...paused,back:false},'Back to ride keeps position and progress');
 // A planner left scrolled down (e.g. by a custom route preview) still reveals Back to ride on the next pause.
 await page.evaluate(()=>{const p=$('planner');p.hidden=false;p.scrollTop=p.scrollHeight;p.hidden=true;editTrip()});
 assert.ok(await page.evaluate(()=>{const b=$('backToRide').getBoundingClientRect(),p=$('planner').getBoundingClientRect();return !$('backToRide').hidden&&b.top>=p.top-1&&b.bottom<=p.bottom+1}),'Back to ride is scrolled into view');
 await page.evaluate(()=>backToRide());assert.equal(await page.evaluate(()=>state),'ride');
 if(options.hasTouch)await page.locator('#moreControls').click({noWaitAfter:true});
 await page.locator('#rideHome').click({noWaitAfter:true});
 assert.equal(await page.evaluate(()=>state),'home');
 assert.equal(await page.getByRole('button',{name:/^Resume /}).count(),1,'leaving mid-ride still offers Resume');
 await page.getByRole('button',{name:/^Resume /}).click({noWaitAfter:true});
 await page.waitForFunction(()=>{if(trip&&!trip.loaded)driveTrip(0);return trip?.loaded},null,{timeout:60000});
 const lastRide=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(storage)).lastRide);
 await page.evaluate(()=>{const practice=trip;trip={...practice,from:'Custom start',to:'Custom stop'};routeScreen('arrived');trip=practice});
 assert.equal((await lastRide())?.style,'memory','finishing a different route keeps Resume');
 await page.evaluate(()=>routeScreen('arrived'));
 assert.equal(await lastRide(),undefined,'finishing clears Resume');
 if(options.hasTouch){
  await page.evaluate(()=>{$('landmarkQuiz').hidden=false;$('landmarkQuiz').open=true;$('landmarkAnswers').replaceChildren(...['A','B'].map(t=>Object.assign(document.createElement('button'),{textContent:t})))});
  const sizes=await page.locator('#tripEnd button').evaluateAll(buttons=>buttons.filter(b=>b.offsetParent).map(b=>[b.textContent,Math.round(b.getBoundingClientRect().height)]));
  assert.ok(sizes.length>=7,JSON.stringify(sizes));
  for(const [name,h] of sizes)assert.ok(h>=44,`arrival ${name} is ${h}px tall, under 44 px`);
  const panelSizes=()=>page.locator('#menu.panel :is(button,summary),#gesturePanel[open] button').evaluateAll(els=>els.filter(e=>e.offsetParent).map(e=>[e.textContent.trim().slice(0,30),Math.round(e.getBoundingClientRect().height)]));
  for(const open of ['settings()','help();document.querySelector("#menu details").open=true','profile()','settings();gestureOptions()']){
   await page.evaluate(open);const found=await panelSizes();assert.ok(found.length>=2,open+' '+JSON.stringify(found));
   for(const [label,h] of found)assert.ok(h>=44,`${open} control "${label}" is ${h}px tall, under 44 px`);
  }
  await page.evaluate(()=>gesturePanel.close());
 }
 await page.evaluate(()=>ride(false));
 assert.equal((await lastRide())?.style,'learn','Learn again is remembered too');
 await page.reload();
 await pauseRendering(page);
 assert.match(await page.getByRole('button',{name:/^Resume /}).textContent(),/ · Learn$/);
 await page.evaluate(()=>{home();localStorage.setItem(storage,JSON.stringify({...JSON.parse(localStorage.getItem(storage)),lastRide:undefined}));save.lastRide=undefined;home()});
 assert.equal(await page.getByRole('button',{name:/^Resume /}).count(),0,'no Resume without an unfinished ride');
 await page.evaluate(()=>{settings();menu.scrollTop=menu.scrollHeight});
 const toggles=await page.locator('#menu.panel button[onclick^="changeSetting"],#menu.panel button[onclick^="setNight"]').evaluateAll(els=>els.map(e=>e.getAttribute('onclick')));
 assert.ok(!toggles.some(a=>a.includes("'mirror'")),'Home Settings has no rear-view mirror toggle, because rides have no mirror (#370)');
 assert.ok(toggles.length>=10,JSON.stringify(toggles));
 for(const action of [...toggles,...toggles]){
  const control=page.locator(`#menu.panel [onclick="${action}"]`);await control.scrollIntoViewIfNeeded();const scroll=await page.evaluate(()=>menu.scrollTop);
  if(options.hasTouch)await control.tap();else{await control.focus();await page.keyboard.press('Enter')}
  assert.equal(await page.evaluate(()=>menu.scrollTop),scroll,`${action} keeps the Settings scroll position`);
  if(!options.hasTouch)assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('onclick')),action,`${action} keeps keyboard focus`);
 }
 await page.evaluate(()=>profile());const tips=page.locator('#menu.panel button[onclick*="save.tips"]');
 for(let i=0;i<2;i++){await tips.focus();await page.keyboard.press('Enter');assert.match(await page.evaluate(()=>document.activeElement.getAttribute('onclick')||''),/save\.tips/,'profile tips toggle keeps keyboard focus')}
 await page.evaluate(()=>help());assert.equal(await page.evaluate(()=>menu.scrollTop),0,'a different panel opens at the top');
 await page.evaluate(()=>{start(-1);pause();settings()});
 assert.equal(await page.locator('#menu.panel button[onclick*="\'mirror\'"]').count(),1,'a paused academy drive still offers the mirror (#370)');
 // #357: a profile opened from a paused drive leads back to Controls, then Paused, and the drive resumes.
 await page.evaluate(()=>{start(-1);pause();help();profile()});
 for(const expected of ['Controls','Paused']){await page.locator('#menu.panel button',{hasText:'← Back'}).first().click({noWaitAfter:true});
  assert.deepEqual(await page.evaluate(()=>[state,menu.querySelector(':scope>h2')?.textContent]),['pause',expected==='Controls'?'Driver handbook':'Paused'],`profile Back from a paused drive returns to ${expected}`)}
 await page.evaluate(()=>resume());assert.equal(await page.evaluate(()=>state),'drive','the paused drive resumes');
 await page.evaluate(()=>home());
 // #368: from Home's handbook, profile Back returns to the handbook with Past academy progress open and View saved profile focused.
 await page.locator('#menu').getByRole('button',{name:'Controls',exact:true}).click();
 await page.locator('#menu summary',{hasText:'Past academy progress'}).click();
 await page.getByRole('button',{name:'View saved profile'}).click();
 await page.evaluate(()=>{window.focusLog=[];document.addEventListener('focusin',e=>focusLog.push(e.target.textContent.trim()))});
 await page.locator('#menu.panel button',{hasText:'← Back'}).first().click();
 assert.deepEqual(await page.evaluate(()=>focusLog),['View saved profile'],'profile Back moves focus once, straight to View saved profile');
 assert.deepEqual(await page.evaluate(()=>[state,menu.querySelector(':scope>h2')?.textContent,document.activeElement.closest('details')?.open,document.activeElement.textContent]),['home','Driver handbook',true,'View saved profile'],'profile Back from Home returns to the handbook');
 // A held Enter on profile Back stays on the handbook instead of reopening the profile.
 await page.getByRole('button',{name:'View saved profile'}).focus();await page.keyboard.press('Enter');await page.locator('#menu.panel button',{hasText:'← Back'}).first().focus();
 await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
 assert.equal(await page.evaluate(()=>menu.querySelector(':scope>h2')?.textContent),'Driver handbook','a held Enter on profile Back stays on the handbook');
 await page.locator('#menu.panel button',{hasText:'← Back'}).first().click();
 assert.equal(await page.evaluate(()=>menu.classList.contains('panel')),false,'handbook Back then reaches Home');
 // #372: keyboard focus moves into Controls, Settings and the garage, and Back returns it to the Home control that opened them.
 if(!options.hasTouch)for(const [label,opener,back] of [['Controls','help()','← Back'],['Settings','settings()','← Back'],['Garage','garage()','← Home']]){
  await page.evaluate(()=>home());await page.locator(`#menu [onclick="${opener}"]`).focus();await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),back,`${label} opens with focus on ${back}`);
  await page.keyboard.press('Enter');
  assert.deepEqual(await page.evaluate(()=>[state,document.activeElement.getAttribute('onclick')]),['home',opener],`${label} Back returns focus to its Home control`);
 }
 if(!options.hasTouch){
  // The focused Back button names the screen that opened.
  for(const [opener,title] of [['settings()','Settings'],['garage()','The colour lab']]){await page.evaluate(()=>home());await page.locator(`#menu [onclick="${opener}"]`).focus();await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>{const d=document.activeElement.getAttribute('aria-describedby');return d&&document.getElementById(d)?.textContent}),title,`the focused Back button is described by "${title}"`)}
  // A held Enter makes one transition, not open-then-back.
  await page.evaluate(()=>home());await page.locator('#menu [onclick="settings()"]').focus();await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.equal(await page.evaluate(()=>menu.querySelector(':scope>h2')?.textContent),'Settings','a held Enter on Settings stays on Settings');
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.deepEqual(await page.evaluate(()=>[state,menu.classList.contains('panel'),document.activeElement.getAttribute('onclick')]),['home',false,'settings()'],'a held Enter on Back returns Home once');
  // On a short screen, focus returned to the Garage card is scrolled into view.
  await page.setViewportSize({width:1280,height:380});await page.evaluate(()=>home());const card=page.locator('#menu [onclick="garage()"]');await card.focus();await page.keyboard.press('Enter');await page.keyboard.press('Enter');
  assert.ok(await page.evaluate(()=>{const e=document.activeElement,r=e.getBoundingClientRect(),m=menu.getBoundingClientRect();return e.getAttribute('onclick')==='garage()'&&r.top>=m.top-1&&r.bottom<=Math.min(m.bottom,innerHeight)+1}),'returned focus on Garage is scrolled fully into view');
  await page.setViewportSize({width:1280,height:800});
  // Safari doesn't focus buttons on click: an unfocused click still moves focus in, and an unfocused Back still hands it back.
  await page.evaluate(()=>{home();document.activeElement.blur();menu.querySelector('[onclick="settings()"]').click()});
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'← Back','an unfocused click on Settings focuses Back');
  await page.evaluate(()=>{document.activeElement.blur();menu.querySelector('header button').click()});
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('onclick')),'settings()','an unfocused Back returns focus to Settings');
  // Leaving a drive never restores a Home opener.
  await page.evaluate(()=>{menu.querySelector('[onclick="garage()"]').click();start(-1);home()});
  assert.notEqual(await page.evaluate(()=>document.activeElement.getAttribute('onclick')),'garage()','leaving a drive does not refocus the Garage card');
 }
 await page.evaluate(()=>{home();start(-1)});await page.keyboard.press('Escape');
 assert.deepEqual(await page.evaluate(()=>[state,document.activeElement===document.body]),['pause',true],'a panel opened mid-drive leaves focus alone');
 await page.evaluate(()=>home());
 assert.deepEqual(errors,[]);await page.close();
 console.log(`${name}: scene, 44px targets, Home/Esc/re-entry, garage families, paint persistence and route practice passed.`);
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  if(capture)mkdirSync(out,{recursive:true});
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  if(before&&capture)for(const [name,options] of [['desktop',{}],['phone',phone]]){
   const {page,errors}=await open(browser,options,true);
   await photo(page,`before-${name}-home`);
   await page.getByRole('button',{name:'Garage',exact:true}).click({noWaitAfter:true});
   await page.waitForTimeout(400);await photo(page,`before-${name}-garage`);
   assert.deepEqual(errors,[]);await page.close();
  }
  if(!process.argv.includes('--phone'))await check(browser,'desktop',{});
  if(!process.argv.includes('--desktop'))await check(browser,'phone',phone);
  if(!process.argv.includes('--phone')&&!process.argv.includes('--desktop'))await check(browser,'landscape',{...phone,viewport:{width:740,height:360}});
  const {page,errors}=await open(browser,{reducedMotion:'reduce'});
  await page.getByRole('button',{name:/Garage/}).click({noWaitAfter:true});
  const a=await page.evaluate(()=>{clock=10;window.gameFrame(performance.now());return camera.position.toArray()});
  assert.deepEqual(await page.evaluate(()=>{clock=100;window.gameFrame(performance.now());return camera.position.toArray()}),a,'reduced motion disables automatic preview orbit');
  await page.evaluate(()=>start(-1));
  assert.equal(await page.evaluate(()=>camera.view?.enabled??false),false,'legacy drives do not inherit the studio projection');
  assert.deepEqual(errors,[]);await page.close();
  console.log('Reduced-motion preview and legacy camera compatibility passed.');
 }catch(error){console.error(error);process.exitCode=1}
 finally{await browser?.close();server.close()}
});
