// node tools/ride-hud.cjs [--capture BASE_SHA [DIRECTORY] | --capture-phone DIRECTORY | --capture-notices BASE_SHA] with Chrome and playwright-core.
// Regression cases for the compact ride panel, optional tips and mini-map (#95).
const {chromium}=require('playwright-core');
const {mkdirSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {gameServer}=require('./game-fixture.cjs');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture';
const captureNotices=process.argv[2]==='--capture-notices';
const before=(capture||captureNotices)&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const out=process.argv[4]||'docs/review/ride-hud';
const server=gameServer({'/before':before});
const desktop={viewport:{width:1280,height:800}},phone={viewport:{width:412,height:915},hasTouch:true,isMobile:true};
const phoneSizes=[['small-portrait',320,568],['small-landscape',568,320],['large-portrait',430,739],['large-landscape',739,430],['reference-portrait',360,780],['reference-landscape',915,412]];
async function open(browser,options,base=false){
 const page=await browser.newPage(options);
 const errors=[];page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 // Kachiguda Station Road, a public street beside the railway station.
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
 await page.waitForTimeout(900);
 return {page,errors};
}
const visible=page=>page.evaluate(()=>[...document.querySelectorAll('#guidance button,#guidance select')].filter(e=>e.offsetParent&&getComputedStyle(e).visibility!=='hidden').map(e=>e.id||e.textContent.trim()));
async function check(browser){
 let {page,errors}=await open(browser,desktop);
 assert(await page.locator('#cluster').isVisible());
 assert(!(await page.locator('#phoneSpeed').isVisible()));
 const panel=await page.evaluate(()=>{const g=$('guidance').getBoundingClientRect();return {h:g.height,map:$('exploreMap').getAttribute('aria-label')}});
 // #345: Wrong here? is the one deliberate exception to #95 and stays in the compact desktop row; everything else waits for ⋯.
 const compact=['dismount','rideMap','rideHome','wrongHere','moreControls'];
 assert.deepEqual(await visible(page),compact);
 const row=await page.evaluate(()=>['rideHome','wrongHere','moreControls'].map(id=>{const r=$(id).getBoundingClientRect();return {id,parent:$(id).parentElement.tagName,top:Math.round(r.top),h:Math.round(r.height)}}));
 for(const b of row)assert.deepEqual([b.parent,b.top],[row[0].parent,row[0].top],`${b.id} sits in the compact header row: ${JSON.stringify(row)}`);
 assert.equal(row[1].h,row[0].h,'Wrong here? matches the Home button');
 assert(panel.h<150,`panel ${panel.h}px`);
 const labels=panel.map.split('. ').at(-1).split(', ').filter(Boolean);
 assert(labels.length<=4,`small map labels: ${labels}`);
 console.log(`#95/#345 desktop panel ${round(panel.h)} px with Walk, Map, Home, Wrong here? and ⋯ · small map ${labels.length} labels`);

 // #374: the desktop ⋯ button is announced by name, not as a bare symbol.
 assert.equal(await page.getByRole('button',{name:'More controls',exact:true}).count(),1,'desktop ⋯ has the accessible name More controls');
 await page.click('#moreControls');
 const expanded=await visible(page);
 for(const id of ['dismount','swap','honk','guideView','menuRestart'])assert(expanded.includes(id),`expanded controls missing ${id}: ${expanded}`);
 await page.click('#moreControls');assert.deepEqual(await visible(page),compact);

 // Shortcuts keep working while their buttons are hidden.
 const model=await page.evaluate(()=>save.model);await page.keyboard.press('KeyV');
 assert.notEqual(await page.evaluate(()=>save.model),model,'V switches vehicle');
 await page.keyboard.press('KeyF');assert(await page.evaluate(()=>trip.walking),'F walks');
 // #1: opted-in captions for traffic nudging the parked car survive walking HUD refreshes.
 const walkCaption=await page.evaluate(()=>{const mode=save.dialogue;save.dialogue='captions';trip.impactUntil=-1;
  mappedImpact({v:1,g:{rotation:{y:0}}});trip.refresh=0;walkFrame(trip,0);save.dialogue=mode;return [trip.exchange,$('feedback').textContent]});
 assert(walkCaption[0]&&walkCaption[1]===walkCaption[0],`walking caption ${JSON.stringify(walkCaption)}`);
 await page.keyboard.press('KeyF');assert(!(await page.evaluate(()=>trip.walking)),'F gets back in');

 // R must not restart or relocate any mapped driving mode.
 const original=await page.evaluate(()=>({travel:trip.travel,memory:trip.memory,explore:trip.explore}));
 for(const [memory,explore] of [[false,false],[true,false],[false,true]]){
  const pose=await page.evaluate(([memory,explore])=>{
   halt(trip);trip.memory=memory;trip.explore=explore;trip.travel=12;
   window.beforeR=trip;return {x:trip.x,z:trip.z,heading:trip.heading,travel:trip.travel,started:trip.started};
  },[memory,explore]);
  await page.keyboard.press('KeyR');
  assert(await page.evaluate(()=>trip===window.beforeR),'R retains the mapped trip');
  assert.deepEqual(await page.evaluate(()=>({x:trip.x,z:trip.z,heading:trip.heading,travel:trip.travel,started:trip.started})),pose,'R leaves position and progress unchanged');
 }
 await page.evaluate(original=>Object.assign(trip,original),original);
 console.log('#250 R leaves Learn, Memory and Explore position and progress unchanged');
 // #339: keyboard layouts hide the touch Restart row, so ⋯ offers Restart; it keeps the style and starts from the route start.
 for(const [memory,explore] of [[true,false],[false,true]]){
  await page.evaluate(([memory,explore])=>{trip.memory=memory;trip.explore=explore;trip.travel=40},[memory,explore]);
  if(!(await page.locator('#menuRestart').isVisible()))await page.click('#moreControls');
  await page.click('#menuRestart');
  await page.waitForFunction(()=>{if(!trip.loaded)driveTrip(0);return trip.loaded&&trip.travel<40},null,{timeout:60000});
  assert.deepEqual(await page.evaluate(()=>({memory:trip.memory,explore:!!trip.explore,travel:Math.round(trip.travel||0),state})),{memory,explore,travel:0,state:'ride'},'⋯ Restart starts the same route again');
  assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'menuRestart','Restart releases focus so Space brakes');
  await page.evaluate(()=>{trip.travel=7});await page.keyboard.down('Space');
  assert.deepEqual(await page.evaluate(()=>({handbrake:trip.handbrake,travel:trip.travel})),{handbrake:true,travel:7},'Space brakes instead of restarting again');
  await page.keyboard.up('Space');
 }
 console.log('#339 desktop ⋯ Restart restarts Memory and Explore rides from the start');
 // #345: desktop opens Wrong here? without ⋯, adds no shortcut, and releases focus so Space brakes after the dialog closes.
 assert.equal(await page.locator('#wrongHere').getAttribute('aria-keyshortcuts'),null,'Wrong here? has no keyboard shortcut');
 if(await page.evaluate(()=>$('guidance').classList.contains('more')))await page.click('#moreControls');
 await page.evaluate(()=>{beginGesture('drag');gesture.gas=true});
 assert(await page.evaluate(()=>gesture?.gas===true),'drag gesture is driving');
 await page.click('#wrongHere');
 assert(await page.locator('#wrongDialog').isVisible(),'Wrong here? opens from the compact panel');
 assert.deepEqual(await page.evaluate(()=>({gesture:!!gesture,gas:trip.gas})),{gesture:false,gas:false},'Wrong here? stops gesture driving behind the dialog');
 await page.keyboard.press('Escape');
 assert(!(await page.locator('#wrongDialog').isVisible()),'Escape closes Wrong here?');
 assert.notEqual(await page.evaluate(()=>document.activeElement?.id),'wrongHere','Wrong here? releases focus so Space brakes');
 // The gesture check above may leave the car coasting; start from rest so only Space is measured.
 await page.evaluate(()=>{trip.v=0;trip.travel=7});await page.keyboard.down('Space');
 assert.deepEqual(await page.evaluate(()=>({handbrake:trip.handbrake,travel:trip.travel,open:$('wrongDialog').open})),{handbrake:true,travel:7,open:false},'Space brakes instead of reopening Wrong here?');
 await page.keyboard.up('Space');
 console.log('#345 desktop Wrong here? opens from the compact panel and Space still brakes after it closes');
 // #354 review: narrow desktops keep the responsive width, so the panel wraps rather than running under the map.
 {const narrow=await open(browser,{viewport:{width:600,height:800}});
  const fit=await narrow.page.evaluate(()=>{const g=$('guidance').getBoundingClientRect(),n=$('rideNav').getBoundingClientRect(),m=$('moreControls').getBoundingClientRect(),top=document.elementFromPoint(m.x+m.width/2,m.y+m.height/2);return {right:g.right,map:$('rideNav').hidden?Infinity:n.left,more:$('moreControls').contains(top),wrong:!!$('wrongHere').offsetParent}});
  assert(fit.right<=fit.map&&fit.more&&fit.wrong,`600×800 panel clears the map with ⋯ and Wrong here? reachable: ${JSON.stringify(fit)}`);
  assert.deepEqual(narrow.errors,[]);await narrow.page.close();
  console.log('#354 600×800 desktop panel wraps inside its responsive width and clears the map')}
 // #354 review: mapped rides use the navigating panel, whose later cap must still allow the one-row 380 px layout.
 {const mapped=await browser.newPage(desktop),errors=[];mapped.on('pageerror',e=>errors.push(e.message));
  await mapped.goto(`http://127.0.0.1:${server.address().port}/`);
  await mapped.getByText('Route practice',{exact:true}).click();await mapped.selectOption('#rideTo','0');
  await mapped.getByLabel('Explore',{exact:true}).check();await mapped.getByRole('button',{name:/Start ride/}).click();
  await mapped.waitForFunction(()=>trip?.loaded&&!trip.roam&&state==='ride',null,{timeout:60000});await mapped.waitForTimeout(900);
  const row=await mapped.evaluate(()=>({navigating:$('local').classList.contains('navigating'),buttons:[...$('guidance').querySelector('header').children].filter(e=>e.tagName==='BUTTON'&&e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [e.id,r.top+r.height/2]})}));
  assert(row.navigating,'Explore preset uses the navigating panel');
  assert.deepEqual(row.buttons.map(b=>b[0]),compact);
  for(const [id,mid] of row.buttons)assert(Math.abs(mid-row.buttons[0][1])<6,`${id} wraps in the mapped Explore panel: ${JSON.stringify(row.buttons)}`);
  assert.deepEqual(errors,[]);await mapped.close();
  console.log('#354 mapped Explore ride keeps Walk, Map, Home, Wrong here? and ⋯ on one row')}

 // #362: a new keyboard player sees the basic driving keys until they first move; later rides skip them.
 {const fresh=await open(browser,desktop),f=fresh.page,basicsText='Tip · Hold ↑ or W to drive · ← → to steer · ↓ or Space to brake';
  const step=()=>f.evaluate(()=>{trip.refresh=0;driveTrip(0);return {shown:!$('rideTip').hidden,text:$('rideTip').firstChild.textContent,drove:save.drove}});
  await f.evaluate(()=>{trip.v=0;trip.basicsAt=clock-1});
  assert.deepEqual(await step(),{shown:true,text:basicsText,drove:false},'a first ride teaches the driving keys');
  assert.deepEqual(await f.evaluate(()=>{onFoot();return {walking:trip.walking,hidden:$('rideTip').hidden}}),{walking:true,hidden:true},'walking hides the driving tip');
  await f.evaluate(()=>onFoot());
  await f.evaluate(()=>{trip.v=1});
  assert.deepEqual(await step(),{shown:false,text:basicsText,drove:true},'moving clears the driving tip');
  assert.equal(await f.evaluate(()=>JSON.parse(localStorage.getItem(storage)).drove),true);
  await f.reload();await f.getByRole('button',{name:/Start ride/}).click();
  await f.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
  await f.evaluate(()=>{trip.v=0;trip.basicsAt=clock-1;trip.tipAt=clock+60});
  assert.equal((await step()).shown,false,'a later ride does not repeat the driving tip');
  assert.deepEqual(fresh.errors,[]);await f.close();
  const quiet=await open(browser,desktop),q=quiet.page;
  await q.evaluate(()=>{save.tips=false;trip.v=1;trip.refresh=0;driveTrip(0);save.tips=true;trip.v=0;trip.basicsAt=clock-1;trip.tipAt=clock+60;trip.refresh=0;driveTrip(0)});
  assert.deepEqual(await q.evaluate(()=>({drove:save.drove,hidden:$('rideTip').hidden})),{drove:true,hidden:true},'driving with tips off still counts as the first drive');
  await q.close();
  const touch=await open(browser,phone);
  assert.equal(await touch.page.evaluate(()=>{trip.v=0;trip.basicsAt=clock-1;trip.refresh=0;driveTrip(0);return $('rideTip').hidden}),true,'phones keep their pedals and no driving tip');
  await touch.page.close();
  console.log('#362 first desktop ride shows the driving keys until the player moves; later rides and phones skip it')}
 // A tip appears on schedule, rotates, and Hide tips turns them off for good.
 const tip=await page.evaluate(()=>{save.drove=true;trip.tipAt=clock-1;trip.refresh=0;driveTrip(0);return {shown:!$('rideTip').hidden,text:$('rideTip').textContent}});
 assert(tip.shown&&/Tip · /.test(tip.text),JSON.stringify(tip));
 const next=await page.evaluate(()=>{trip.tipAt=clock-1;trip.refresh=0;driveTrip(0);return $('rideTip').textContent});
 assert.notEqual(next,tip.text,'tips rotate');
 await page.click('#rideTip button');
 const off=await page.evaluate(()=>{trip.tipAt=clock-1;trip.refresh=0;driveTrip(0);return {tips:save.tips,hidden:$('rideTip').hidden,stored:JSON.parse(localStorage.getItem(storage)).tips}});
 assert.deepEqual(off,{tips:false,hidden:true,stored:false});
 const profileText=await page.evaluate(()=>{profile();return menu.textContent});
 assert(/Show tips about controls\s*Off/.test(profileText),'Profile shows the tips toggle');
 const settingsText=await page.evaluate(()=>{settings();return menu.textContent});
 assert(/Driving tips\s*Off/.test(settingsText),'Settings shows the tips toggle');
 console.log(`#95 tips: "${tip.text.replace('Hide tips','')}" then "${next.replace('Hide tips','')}" · Hide tips persists · Profile and Settings toggles`);
 assert.deepEqual(errors,[]);

 const screenshots=process.argv[2]==='--capture-phone'&&process.argv[3];
 await page.close();
 if(screenshots){
  mkdirSync(screenshots,{recursive:true});
  ({page,errors}=await open(browser,desktop));
  await page.screenshot({path:`${screenshots}/after-desktop.jpg`,quality:87});
  assert.deepEqual(errors,[]);await page.close();
 }

 for(const [name,w,h] of phoneSizes){
  ({page,errors}=await open(browser,{viewport:{width:w,height:h},hasTouch:true,isMobile:true,deviceScaleFactor:1}));
  const hits=await page.evaluate(()=>['dismount','rideHome','moreControls','holdBrake','holdGas','roadWheel','honk'].map(id=>{const e=$(id),r=e.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [id,r.width>=44&&r.height>=44,top===e||e.contains(top),r.width*r.height]}));
  for(const [id,size,reach] of hits)assert(size&&reach,`${w}×${h} ${id}: size ${size}, reachable ${reach}`);
  const speed=page.locator('#phoneSpeed');
  assert(await speed.isVisible());
   await checkSurfaceNotice(page,h);
  const box=await speed.boundingBox(),coverage=(hits.reduce((area,hit)=>area+hit[3],0)+box.width*box.height)/(w*h);
  assert(coverage<.16,`HUD hit boxes cover ${(100*coverage).toFixed(1)}% of ${w}×${h}`);
  const secondary=['cluster','exploreMap','road','rideMap','cruise','rideRestart','guideView','repair','swap','wrongHere','rideTip'];
  for(const id of secondary)assert(!(await page.locator(`#${id}`).isVisible()),`${id} visible with the menu closed`);
  if(screenshots&&!name.startsWith('reference'))await page.screenshot({path:`${screenshots}/after-${name}.jpg`,quality:87});
  const more=page.locator('#moreControls');
  if(name==='small-landscape'){
   await page.evaluate(()=>{trip.v=5;trip.refresh=0});
   await page.waitForFunction(()=>$('phoneSpeed').firstElementChild.textContent!=='0');
   assert(!(await page.locator('#dismount').isVisible()),'Walk is contextual, not a moving control');
  }
  await more.tap();
  for(const id of ['phoneMap','rideMap','cruise','rideRestart','guideView','swap','wrongHere']){
   const item=await page.locator(`#${id}`).boundingBox();assert(item&&item.width>=44&&item.height>=44,`${id} menu hit area`);
  }
  assert(!(await page.locator('#menuRestart').isVisible()),'phones keep their own Restart, not the desktop one');
  assert(!(await page.locator('#holdGas').isVisible()),'pedals inactive behind menu');
  assert(!(await page.locator('#honk').isVisible()),'horn inactive behind the paused menu');
  if(name==='small-landscape'){
   const spot=await page.evaluate(()=>[trip.x,trip.z]);await page.waitForTimeout(250);
   assert.deepEqual(await page.evaluate(()=>[trip.x,trip.z]),spot,'menu pauses driving');
   if(screenshots)await page.screenshot({path:`${screenshots}/after-menu-landscape.jpg`,quality:87});
   await page.evaluate(()=>{save.manual=true;controlMode()});
   // #388: gears sit beside the pedals, not in the ⋯ menu; the menu still reports the gear.
   assert.equal(await page.locator('#phoneRideActions .shift').count(),0,'no gear buttons in the ride menu');
   await more.tap();await page.getByRole('button',{name:'Gear +',exact:true}).tap();await more.tap();
   await page.waitForFunction(()=>$('phoneTripStats').textContent.startsWith('Gear M2'));
   await page.getByText('Settings & tips',{exact:true}).tap();
   const sound=page.getByText('Engine & road audio',{exact:true});
   await sound.tap();assert.equal(await page.evaluate(()=>save.sound),false);
   await sound.tap();assert.equal(await page.evaluate(()=>save.sound),true);
  }
  await page.locator('#phoneMap').tap();
  assert.equal(await page.locator('#exploreMap').getAttribute('aria-expanded'),'true');
  await page.locator('#exploreMap').press('Escape');
  assert.equal(await more.getAttribute('aria-expanded'),'false');
  assert(await page.locator('#holdGas').isVisible());
  assert(await page.locator('#honk').isVisible(),'Closing the map restores the direct horn');
  if(name==='reference-landscape'){
   await page.setViewportSize({width:1280,height:800});
   await page.waitForFunction(()=>!phoneRideActive());
   assert(await page.evaluate(()=>honk.parentElement===$('mobility')),'Larger screens restore the secondary horn');
   await page.setViewportSize({width:w,height:h});
   await page.waitForFunction(()=>phoneRideActive());
   assert(await page.locator('#honk').isVisible(),'Resizing back restores the phone horn');
  }
  assert.deepEqual(errors,[]);await page.close();
  console.log(`#152 ${w}×${h}: 44px targets, ${(coverage*100).toFixed(1)}% hit-box coverage, menu and map reachability`);
 }
 page=await browser.newPage({...phone,viewport:{width:739,height:430}});
 errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.getByText('Route practice',{exact:true}).click();
 await page.selectOption('#rideTo',{label:'Jagdish Market, Abids'});
 await page.getByRole('button',{name:/Start ride/}).tap();
 await page.waitForFunction(()=>trip?.loaded&&/· \d+ m/.test($('direction').textContent));
 const cue=page.locator('#direction');
 assert(await cue.isVisible());assert.match(await cue.innerText(),/· \d+ m/);
 await setSurface(page,'kerb');
 await checkNoticeLayout(page,430,'Road edge ahead');
 if(screenshots)await page.screenshot({path:`${screenshots}/after-learn-landscape.jpg`,quality:87});
 // Exercise the same transition an arriving Learn driver uses.
 await page.evaluate(()=>finishRoute(trip));
 await page.getByRole('button',{name:'Test my memory'}).tap();
 await page.waitForFunction(()=>trip?.loaded&&trip.memory&&$('direction').textContent==='Memory run');
 assert(!(await cue.isVisible()),'Memory hides turn directions');
 assert(await page.locator('#holdGas').isVisible());
 await setSurface(page,'kerb');
 await checkNoticeLayout(page,430,'Road edge ahead');
 assert.deepEqual(errors,[]);await page.close();
 console.log('#152 phone Learn shows a compact distance cue; Test my memory starts without it');
}
const setSurface=(page,surface)=>page.evaluate(surface=>{
 Object.assign(trip,{blocked:surface!=='road'&&surface!=='open',offroad:surface==='open',surface});surfaceNotice(trip)
},surface);
async function checkNoticeLayout(page,height,text){
 const pill=page.locator('#phoneSurfaceNotice span');
 assert.equal(await pill.innerText(),text);
 const layout=await pill.evaluate(node=>{
  const box=node.getBoundingClientRect();
  const overlaps=['phoneSpeed','direction','incident','moreControls','dismount','holdBrake','holdGas','roadWheel'].filter(id=>{
   const r=$(id).getBoundingClientRect();
   return r.width&&r.height&&r.left<box.right&&box.left<r.right&&r.top<box.bottom&&box.top<r.bottom
  });
  return {bottom:box.bottom,height:box.height,fits:node.scrollWidth<=node.clientWidth,overlaps}
 });
 assert(layout.height<=24&&layout.bottom<height/3&&layout.fits,JSON.stringify(layout));
 assert.deepEqual(layout.overlaps,[]);
}
async function checkSurfaceNotice(page,height){
 const pill=page.locator('#phoneSurfaceNotice span');
 assert.equal(await pill.count(),0,'idle HUD has no notice');
 await setSurface(page,'open');
 await checkNoticeLayout(page,height,'Off road · 15 km/h limit');
 await setSurface(page,'building');
 assert.equal(await pill.innerText(),'Off road · 15 km/h limit','a different reason is rate-limited');
 if(height===568){
  await pill.waitFor({state:'detached',timeout:4000});
  await setSurface(page,'prop');
  assert.equal(await pill.count(),0,'cooldown continues after the notice dismisses');
  await page.waitForTimeout(2100);
  await setSurface(page,'prop');
  await checkNoticeLayout(page,height,'Something in the way');
  await pill.waitFor({state:'detached',timeout:4000});
  await setSurface(page,'prop');
  assert.equal(await pill.count(),0,'an unchanged obstruction does not replay');
 }
 await setSurface(page,'road');
}
async function noticeViews(browser){
 const path='docs/review/phone-surface-notices';mkdirSync(path,{recursive:true});
 for(const [name,width,height] of [['portrait',320,568],['landscape',839,412]]){
  for(const base of [true,false]){
   const page=await browser.newPage({...phone,viewport:{width,height}});
   try{
    await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
    if(await page.getByText('Route practice',{exact:true}).count())await page.getByText('Route practice',{exact:true}).click();
    await page.selectOption('#rideTo',{label:'Govt. Junior College'});
    await page.getByRole('button',{name:/Start ride/}).tap();
    await page.waitForFunction(()=>trip?.loaded&&$('direction').textContent.includes(' m'));
    await setSurface(page,'kerb');
    assert.equal(await page.locator('#phoneSurfaceNotice span').count(),base?0:1);
    assert(!(await page.locator('#vehicleStatus').isVisible()),'desktop status is not shown on the compact HUD');
    if(!base)await checkNoticeLayout(page,height,'Road edge ahead');
    await page.screenshot({path:`${path}/${base?'before':'after'}-${name}.jpg`,quality:86});
   }finally{await page.close()}
  }
 }
}
const round=Math.round;
async function views(browser,base){
 for(const [name,options] of [['desktop',desktop],['phone',phone],['landscape',{...phone,viewport:{width:568,height:320}}]]){
  const {page,errors}=await open(browser,options,base);
  if(!base)await page.evaluate(()=>{trip.tipAt=clock-1;trip.refresh=0;driveTrip(0)});
  await page.waitForTimeout(500);mkdirSync(out,{recursive:true});
  await page.screenshot({path:`${out}/${base?'before':'after'}-${name}.jpg`,quality:84});
  if(!base){await page.click('#moreControls');await page.waitForTimeout(300);await page.screenshot({path:`${out}/after-${name}-more.jpg`,quality:84})}
  assert.deepEqual(errors,[]);await page.close();
 }
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  await check(browser);
  if(capture){await views(browser,false);await views(browser,true)}
  if(captureNotices)await noticeViews(browser);
 }catch(error){console.error(error);process.exitCode=1}finally{await browser?.close();server.close()}
});
