// node tools/night-driving.cjs [--offline] [--capture] [--baseline SHA], with Chrome and playwright-core.
// Offline checks use the installed Three.js 0.160.0 and MapLibre 5.6.2, not external tiles.
const {chromium,devices}=require('playwright-core');
const {mkdirSync}=require('node:fs');
const {gameServer}=require('./game-fixture.cjs');
const {execFileSync}=require('node:child_process');
const {dirname,join}=require('node:path');
const assert=require('node:assert/strict');
const offline=process.argv.includes('--offline'),capture=process.argv.includes('--capture');
const baseline=process.argv.indexOf('--baseline');
const baselineHtml=baseline!==-1&&execFileSync('git',['show',`${process.argv[baseline+1]}:public/index.html`],{maxBuffer:4000000});
const pixel={...devices['Pixel 7'],deviceScaleFactor:1};
const out='docs/review/night-driving';
const server=gameServer({'/before':baselineHtml});
async function open(browser,options={},base=false){
 const page=await browser.newPage({viewport:{width:1280,height:800},...options}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 if(offline){
  await page.route('https://**',route=>route.abort());
  await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
   const url=route.request().url();
   if(url.endsWith('/three@0.160.0/build/three.min.js'))return route.fulfill({path:join(dirname(require.resolve('three')),'three.min.js')});
   if(url.includes('/maplibre-gl@5.6.2/dist/maplibre-gl.'))return route.fulfill({path:join(dirname(require.resolve('maplibre-gl')),url.endsWith('.css')?'maplibre-gl.css':'maplibre-gl.js')});
   return route.abort();
  });
  await page.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{version:8,sources:{openmaptiles:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},layers:[{id:'building',type:'fill',source:'openmaptiles'}]}}));
  await page.route('https://upload.wikimedia.org/**',route=>route.abort());
  await page.route('https://deargormint-api.azurewebsites.net/**',route=>route.abort());
 }
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).waitFor();
 await page.evaluate(()=>{window.gameFrame=frame;window.frame=()=>{}});
 return {page,errors};
}
async function startRide(page){
 const start=page.getByRole('button',{name:/Start ride/});
 if(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches))await start.tap();
 else await start.click();
 try{await page.waitForFunction(()=>{if(trip&&!trip.loaded)driveTrip(0);return trip?.loaded&&trip.mapStreets.length},null,{timeout:60000})}
 catch(error){console.error(await page.evaluate(()=>({state,cityReady,map:!!localMap,trip:!!trip,loading:$('loadText').textContent})));throw error}
 await page.waitForTimeout(400);
 // Keep software WebGL from continuously redrawing the full neighborhood during assertions.
 await page.evaluate(()=>window.gameFrame(performance.now()));
}
const lights=page=>page.evaluate(()=>({
 night:save.night,beam:roadBeam.intensity,ambient:roadSky.intensity,
 environment:streetScene.environment===backdrop,
 from:roadBeam.position.toArray(),to:roadBeam.target.position.toArray(),
 pose:[trip.x,trip.z,trip.heading],walking:trip.walking
}));
const pixels=page=>page.evaluate(()=>{
 renderer.render(streetScene,eye);
 const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const patch=(x,y,width,height)=>{
  const a=Math.floor(x*w),b=Math.floor(y*h),c=Math.floor(width*w),d=Math.floor(height*h),data=new Uint8Array(c*d*4);
  gl.readPixels(a,b,c,d,gl.RGBA,gl.UNSIGNED_BYTE,data);
  let brightness=0;
  for(let i=0;i<data.length;i+=4)brightness+=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
  return brightness/(c*d);
 };
 return {road:patch(.35,.25,.3,.2),sky:patch(.4,.87,.2,.1)};
});
async function photo(page,name){
 if(capture)await page.screenshot({path:`${out}/${name}.jpg`,quality:87});
}
async function check(browser){
 if(baselineHtml&&capture)for(const [name,options] of [['desktop',{}],['phone',pixel]]){
  const {page,errors}=await open(browser,options,true);
  await startRide(page);await photo(page,`before-${name}`);
  assert.deepEqual(errors,[]);await page.close();
 }
 let {page,errors}=await open(browser);
 assert.equal(await page.getByRole('switch',{name:'Night mode'}).getAttribute('aria-checked'),'false');
 await page.getByRole('switch',{name:'Night mode'}).click({noWaitAfter:true});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(storage)).night),true);
 await page.reload();
 await page.evaluate(()=>{window.gameFrame=frame;window.frame=()=>{}});
 assert.equal(await page.getByRole('switch',{name:'Night mode'}).getAttribute('aria-checked'),'true','night selection survives reload');
 await startRide(page);
 assert.equal((await lights(page)).beam,180);
 assert.equal((await lights(page)).environment,false);
 await photo(page,'after-desktop');
 const nightPixels=await pixels(page);
 assert(nightPixels.road>=35,`night road is too dark: ${JSON.stringify(nightPixels)}`);
 assert(nightPixels.road>nightPixels.sky+15,`road must stand out against night sky: ${JSON.stringify(nightPixels)}`);
 assert(!(await page.locator('#rideNight').isVisible()),'compact HUD stays compact');
 await page.click('#moreControls',{noWaitAfter:true});
 assert.equal(await page.locator('#rideNight').getAttribute('aria-pressed'),'true');
 await photo(page,'after-desktop-menu');
 const pose=(await lights(page)).pose;
 await page.click('#rideNight',{noWaitAfter:true});
 assert.equal((await lights(page)).beam,0);
 assert.equal((await lights(page)).environment,true);
 assert.deepEqual((await lights(page)).pose,pose,'lighting switch must not restart or move the ride');
 await page.click('#moreControls',{noWaitAfter:true});
 await photo(page,'after-desktop-day');
 const dayPixels=await pixels(page);
 assert(nightPixels.sky<dayPixels.sky*.65,`night sky must be darker than day: ${JSON.stringify({nightPixels,dayPixels})}`);
 await page.click('#moreControls',{noWaitAfter:true});await page.click('#rideNight',{noWaitAfter:true});await page.click('#moreControls',{noWaitAfter:true});
 await page.evaluate(()=>{trip.heading+=Math.PI/2;streetFrame()});
 const turned=await lights(page);
 assert(Math.abs(turned.to[0]-turned.from[0])>5&&Math.abs(turned.to[2]-turned.from[2])>1,'headlight follows vehicle heading');
 await page.evaluate(()=>{save.quality=false;slowShadows=true;renderScale=.64;resize();streetFrame()});
 assert.equal(await page.evaluate(()=>renderer.shadowMap.enabled),false);
 for(let camera=0;camera<5;camera++){
  await page.evaluate(camera=>{trip.camera=camera;streetFrame()},camera);
  assert.equal((await lights(page)).beam,180,`camera ${camera} retains headlights at low quality`);
 }
 await page.evaluate(()=>{trip.camera=0;trip.heading-=Math.PI/2;streetFrame()});
 assert((await pixels(page)).road>=35,'low-quality night road stays readable without shadows');
 await page.keyboard.press('KeyF');
 assert.equal((await lights(page)).walking,true);
 const parked=await lights(page);
 await page.evaluate(()=>{trip.heading+=.5;streetFrame()});
 assert.deepEqual((await lights(page)).from,parked.from,'headlights stay at the parked vehicle while walking');
 assert.deepEqual((await lights(page)).to,parked.to,'headlights do not follow the walker');
 await page.keyboard.press('KeyF');
 assert.equal((await lights(page)).walking,false);
 for(const id of [5,10,13,14,15]){
  await page.evaluate(id=>{streetFleet.forEach(t=>t.g.visible=false);changeVehicle(id);streetFrame()},id);
  assert.equal(await page.evaluate(()=>save.model),id);
  assert.equal((await lights(page)).beam,180,`vehicle ${id} retains night lighting`);
 }
 assert.deepEqual(errors,[]);await page.close();
 console.log(`Night road ${nightPixels.road.toFixed(1)}/255, sky ${nightPixels.sky.toFixed(1)}/255; day sky ${dayPixels.sky.toFixed(1)}/255. Persistence, switching, low quality, cameras, walking and vehicle change passed.`);

 const {width:pixelWidth,height:pixelHeight}=pixel.viewport;
 for(const [name,width,height] of [['phone',pixelWidth,pixelHeight],['phone-landscape',568,320],['pixel-landscape',pixelHeight,pixelWidth]]){
  ({page,errors}=await open(browser,{...pixel,viewport:{width,height},screen:{width,height}}));
  await page.getByRole('switch',{name:'Night mode'}).click({noWaitAfter:true});
  await startRide(page);await photo(page,`after-${name}`);
  assert((await pixels(page)).road>=35,`${name}: night road stays readable`);
  await page.locator('#moreControls').tap({noWaitAfter:true});
  const target=await page.locator('#rideNight').boundingBox();
  assert(target.width>=44&&target.height>=44,'night mode has a 44px touch target');
  await page.locator('#rideNight').tap({noWaitAfter:true});assert.equal((await lights(page)).beam,0);
  await page.locator('#moreControls').tap();
  await photo(page,`after-${name}-day`);
  await page.locator('#moreControls').tap();
  await page.locator('#rideNight').tap({noWaitAfter:true});assert.equal((await lights(page)).beam,180);
  await photo(page,`after-${name}-menu`);
  await page.locator('#moreControls').tap({noWaitAfter:true});
  assert(await page.locator('#holdGas').isVisible(),'driving controls return after closing the menu');
  assert.deepEqual(errors,[]);await page.close();
  console.log(`${width}x${height}: night selection and in-ride touch switching passed.`);
 }

 for(const style of ['learn','memory']){
  ({page,errors}=await open(browser));
  await page.getByRole('switch',{name:'Night mode'}).click({noWaitAfter:true});
  await page.getByText('Route practice',{exact:true}).click();
  await page.selectOption('#rideTo','0');
  await page.locator(`input[name="style"][value="${style}"]`).check();
  await startRide(page);
  const progress=await page.evaluate(()=>[trip.score,trip.i,trip.travel]);
  await page.evaluate(()=>setNight(false));
  assert.deepEqual(await page.evaluate(()=>[trip.score,trip.i,trip.travel]),progress,`${style}: switching preserves route progress`);
  await page.evaluate(()=>setNight(true));assert.equal((await lights(page)).beam,180);
  assert.equal(await page.evaluate(()=>trip.memory),style==='memory');
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('Learn and Memory retain route progress and mode while switching lighting.');

 ({page,errors}=await open(browser));
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:/^Night mode/}).click();
 assert.equal(await page.getByRole('button',{name:/^Night mode/}).getAttribute('aria-pressed'),'true');
 await page.getByRole('button',{name:'Back',exact:false}).click();
 await page.evaluate(()=>start(-1));
 assert.equal(await page.evaluate(()=>state),'drive');
 assert.equal(await page.evaluate(()=>beam.intensity),180);
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;renderer.render(scene,camera)});
 await photo(page,'after-academy');
 await page.keyboard.press('Escape');await page.getByRole('button',{name:'Settings',exact:true}).click();
 const before=await page.evaluate(()=>[player.x,player.z,time]);
 await page.getByRole('button',{name:/^Night mode/}).click();
 assert.equal(await page.evaluate(()=>beam.intensity),0);
 assert.deepEqual(await page.evaluate(()=>[player.x,player.z,time]),before,'paused lighting change does not advance simulation');
 await page.evaluate(()=>{
  player.x=mission.goal.x;player.z=mission.goal.z;player.v=0;travel=20;
  const mode=state;setNight(true);
  if(state!==mode)throw Error('Lighting change ran arrival physics while paused');
  start(missions.find(m=>m.night).i);
  if(!academyNight()||beam.intensity!==180)throw Error('Night academy mission lost its lighting');
  start(missions.find(m=>m.wet).i);setNight(true);
  if(scene.fog.density!==.007||!mission.wet)throw Error('Night override lost the rain condition');
  start(missions.find(m=>m.fog).i);
  if(scene.fog.density!==.017||!mission.fog)throw Error('Night override lost the fog condition');
  setNight(false);home();
  if(scene.environment!==backdrop||scene.background!==backdrop)throw Error('Returning home did not restore daylight');
 });
 assert.deepEqual(errors,[]);await page.close();
 console.log('Settings, free drive, paused switching, academy night/rain/fog and daylight restoration passed.');
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  if(capture)mkdirSync(out,{recursive:true});
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  await check(browser);
 }catch(error){console.error(error);process.exitCode=1}finally{await browser?.close();server.close()}
});
