// node tools/vehicle-models.cjs [--capture --baseline SHA]
// Uses installed playwright-core, three@0.160.0 and maplibre-gl@5.6.2; no external assets.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const {dirname,join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {gameServer}=require('./game-fixture.cjs');
const capture=process.argv.includes('--capture'),at=process.argv.indexOf('--baseline');
const baseline=at<0?null:execFileSync('git',['show',`${process.argv[at+1]}:public/index.html`],{maxBuffer:4000000});
const out='docs/review/vehicles-275',server=gameServer({'/before':baseline});
async function open(browser,phone=false,before=false,missing=false){
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:800},hasTouch:phone});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('https://**',route=>route.abort());
 if(missing)await page.route('**/models/*.glb',route=>route.fulfill({status:404,body:''}));
 await page.route('https://cdn.jsdelivr.net/npm/**',route=>{
  const url=route.request().url();
  if(url.endsWith('/three@0.160.0/build/three.min.js'))return route.fulfill({path:join(dirname(require.resolve('three')),'three.min.js')});
  if(url.includes('/maplibre-gl@5.6.2/dist/maplibre-gl.'))return route.fulfill({path:join(dirname(require.resolve('maplibre-gl')),url.endsWith('.css')?'maplibre-gl.css':'maplibre-gl.js')});
  return route.abort();
 });
 await page.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{version:8,sources:{openmaptiles:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},layers:[{id:'building',type:'fill',source:'openmaptiles'}]}}));
 await page.goto(`http://127.0.0.1:${server.address().port}/${before?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).waitFor();
 await quiet(page);
 return {page,errors};
}
async function quiet(page){
 // Stop only the expensive game loop, not MapLibre's loading or browser input.
 await page.evaluate(()=>{window.previewFrame=frame;frame=()=>{}});
}
async function geometry(page){
 return page.evaluate(()=>{
  const result=[];
  for(const id of [4,5,11,12]){
   const g=selectedVehicle(id);rollWheels(g,0);
   const u=g.userData,axles=u.wheels.map(w=>w.position.z);
   const wheels=u.wheels.map(w=>{
    const tyre=w.children.find(m=>m.isMesh&&m.material.color.getHex()===rubber),b=new T.Box3().setFromObject(tyre),size=b.getSize(new V());
    return {radius:size.y/2,width:size.x,ground:b.min.y};
   });
   const spin=u.wheels.map(w=>w.rotation.x);rollWheels(g,1);
   const tread=u.wheels.map((w,i)=>(spin[i]-w.rotation.x)*w.userData.r);
   for(let i=0;i<30;i++)rollWheels(g,0,.25);
   const steering=u.wheels.filter(w=>w.position.z<0).map(w=>w.rotation.y);
   const seat=u.contact?u.contact.hip-u.seatTop:null;
   const lamps=[];g.traverse(m=>{if(m.isMesh&&m.material===u.lamp)lamps.push(new T.Box3().setFromObject(m))});
   const bounds=lamps.reduce((box,b)=>box.union(b),new T.Box3());
   const triangles=[];g.traverse(m=>{if(m.isMesh)triangles.push(m.geometry.index?m.geometry.index.count/3:m.geometry.attributes.position.count/3)});
   result.push({id,type:u.type,electric:u.electric,wheelbase:Math.max(...axles)-Math.min(...axles),wheels,tread,steering,seat,lamps:lamps.length,lampFront:bounds.min.z,triangles:triangles.reduce((a,b)=>a+b,0)});
   removeCar(g);
  }
  return result;
 });
}
async function sheet(page,name,ids=[5,4]){
 await page.evaluate(async ids=>{
  window.requestAnimationFrame=()=>0;
  const sheet=document.createElement('div');sheet.id='vehicleReview';
  sheet.style.cssText='position:fixed;inset:0;z-index:99999;background:#eef1f4;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:12px;color:#1c2937';
  document.body.append(sheet);
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(410,340);r.setPixelRatio(1);
  for(const id of ids)for(const [label,position] of [['Front',[0,1.4,-6]],['Side',[6,1.4,0]],['Rear',[0,1.4,6]]]){
   const s=new T.Scene();s.background=new T.Color(0xeef1f4);s.add(new T.HemisphereLight(0xffffff,0x8c919a,2.4));
   const sun=new T.DirectionalLight(0xffffff,3);sun.position.set(-3,7,-4);s.add(sun);
   const g=selectedVehicle(id);s.add(g);
   for(let i=0;i<200&&g.userData.realModel==='loading';i++)await new Promise(ok=>setTimeout(ok,50));
   const camera=new T.PerspectiveCamera(g.userData.bike?29:42,410/340,.1,40);camera.position.set(...position);camera.lookAt(0,g.userData.bike?.85:.77,0);
   r.render(s,camera);
   const tile=document.createElement('figure');tile.style.cssText='margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center';
   const img=document.createElement('img');img.src=r.domElement.toDataURL();img.style.width='100%';
   const caption=document.createElement('figcaption');caption.textContent=label;tile.append(img,caption);sheet.append(tile);removeCar(g);
  }
  r.dispose();
 },ids);
 await page.locator('#vehicleReview').screenshot({path:`${out}/${name}.jpg`,type:'jpeg',quality:90});
 await page.locator('#vehicleReview').evaluate(el=>el.remove());
}
const realIds=[0,6];
async function realGeometry(page){
 return page.evaluate(async ids=>{
  const out=[];
  for(const id of ids){
   const g=selectedVehicle(id),u=g.userData;
   for(let i=0;i<300&&u.realModel==='loading';i++)await new Promise(ok=>setTimeout(ok,50));
   const model=g.children.find(c=>c.isObject3D&&c.visible&&c!==u.plates&&c!==u.contact?.group);
   const box=new T.Box3().setFromObject(model);
   rollWheels(g,0);const spin=u.wheels.map(w=>w.rotation.x);rollWheels(g,1);
   const tread=u.wheels.map((w,i)=>(spin[i]-w.rotation.x)*w.userData.r);
   for(let i=0;i<30;i++)rollWheels(g,0,.25);
   const steering=u.wheels.filter(w=>w.position.z<0).map(w=>Math.abs(w.rotation.y));
   const centre=m=>new T.Box3().setFromObject(m).getCenter(new V());
   const lit=k=>{const a=[];model.traverse(m=>{if(m.isMesh&&(Array.isArray(k)?k.includes(m.material):m.material===k))a.push(centre(m).z)});return a};
   out.push({id,state:u.realModel,wheels:u.wheels.length,tread,steering,length:box.max.z-box.min.z,
    proceduralHidden:g.children.filter(c=>c!==model&&c!==u.plates&&c!==u.contact?.group).every(c=>!c.visible),modelVisible:!!model,
    lampFront:Math.max(...lit(u.lamp)),brakeRear:Math.min(...lit(u.brake)),blinks:lit(u.blink).length,plates:!!u.plates?.visible,
    rider:u.contact?u.contact.group.visible:null,seat:u.contact?u.contact.hip-u.seatTop:null});
   removeCar(g);
  }
  return out;
 },realIds);
}
async function fallback(browser){
 const {page,errors}=await open(browser,false,false,true);
 const rows=await page.evaluate(async ids=>{const out=[];
  for(const id of ids){const g=selectedVehicle(id),u=g.userData;for(let i=0;i<200&&u.realModel==='loading';i++)await new Promise(ok=>setTimeout(ok,50));
   out.push({id,state:u.realModel,visible:g.children.filter(c=>c.visible).length,wheels:u.wheels.length});removeCar(g)}
  return out},realIds);
 for(const r of rows){assert.equal(r.state,'failed');assert(r.visible>3&&r.wheels>=2,`model ${r.id} falls back to its procedural ride`)}
 assert.deepEqual(errors,[]);await page.close();console.log('Missing licensed files fall back to procedural rides:',JSON.stringify(rows));
}
async function check(browser,phone){
 const {page,errors}=await open(browser,phone);
 const shelf=()=>page.locator('#rideShelf button'),pick=name=>page.locator('#rideShelf').getByRole('button',{name,exact:true}).click();
 const caption=()=>page.locator('.vehicle-stage .ride-caption').textContent();
 assert.equal(await page.evaluate(()=>save.model),0,'new players start with the licensed Swift');
 assert.equal(await page.locator('.ride-caption h3').textContent(),'Maruti Suzuki Swift');
 await page.getByRole('button',{name:/Garage/}).click();
 assert.equal(await page.locator('[data-family="0"]').textContent(),'Hyderabad favourites');
 assert.equal(await page.locator('[data-family="0"]').getAttribute('aria-pressed'),'true','the garage opens on the featured family');
 assert.deepEqual(await shelf().allTextContents(),['Maruti Suzuki Swift','TVS Jupiter Grande','Maruti Suzuki Dzire ZXi+','Tata Nexon EV Creative 45','Honda Activa 110 H-Smart','Ather 450X Gen 3.1'],'one petrol and one EV per category plus the licensed models');
 await pick('Tata Nexon EV Creative 45');
 assert.deepEqual(await page.evaluate(()=>[car.userData.type,car.userData.electric,manualMode()]),[17,true,false]);
 await pick('Ather 450X Gen 3.1');
 assert.deepEqual(errors,[]);
 assert.deepEqual(await page.evaluate(()=>[car.userData.type,car.userData.electric,manualMode()]),[6,true,false]);
 await pick('Honda Activa 110 H-Smart');
 assert.equal(await page.evaluate(()=>car.userData.type),5);
 await page.reload();
 await quiet(page);
 await page.getByRole('button',{name:/Garage/}).click();
 assert.equal(await page.locator('#rideShelf [aria-pressed=true]').textContent(),'Honda Activa 110 H-Smart','saved selection survives reload');
 await page.locator('[data-family="4"]').click();
 await pick('Hero Stonefang');
 assert.equal(await page.evaluate(()=>save.model),10,'legacy bicycle is still playable');
 await page.locator('[data-family="0"]').click();
 await pick('Honda Activa 110 H-Smart');
 assert.match(await caption(),/2025 update.*Original unbadged model.*1260 mm wheelbase/);
 await pick('Ather 450X Gen 3.1');
 assert.match(await caption(),/Gen 3.1.*1295 mm wheelbase.*780 mm seat/);
 await pick('Tata Nexon EV Creative 45');
 assert.match(await caption(),/Creative 45 kWh.*3995 × 1802 mm.*2498 mm wheelbase.*215\/60 R16/);
 await pick('TVS Jupiter Grande');
 assert.match(await caption(),/Grande · 2019 scan · Licensed artist model.*Shyam Barange, CC BY 4\.0/);
 assert.equal(await page.locator('#studioCredit a').getAttribute('href'),'https://github.com/amitrathi2040/devudrive/blob/main/public/models/LICENSE.md');
 await pick('Maruti Suzuki Swift');
 assert.match(await caption(),/Fourth generation \(2024\) · Licensed artist model.*ShreyanshChaurasia_13, CC BY 4\.0/);
 if(capture){
  await page.waitForFunction(()=>car.userData.realModel==='ready',null,{timeout:30000});
  await page.evaluate(()=>window.previewFrame(performance.now()));
  await page.screenshot({path:`${out}/${phone?'phone':'desktop'}-selection.jpg`,quality:88});
 }
 await pick('Maruti Suzuki Dzire ZXi+');
 assert.match(await caption(),/Fourth generation.*3995 × 1735 mm.*2450 mm wheelbase.*185\/65 R15/);
 await page.getByRole('button',{name:'← Home',exact:true}).click();
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.mapStreets.length,null,{timeout:60000});
 await page.evaluate(()=>{window.requestAnimationFrame=()=>0;renderer.render=()=>{}});
 assert.equal(await page.evaluate(()=>streetCar.userData.type),4);
 assert.equal(await page.locator('#swap option:checked').textContent(),'Maruti Suzuki Dzire ZXi+');
 const rows=await geometry(page);
 const roofGap=await page.evaluate(()=>{
  const height=ev=>{const g=vehicle(17,'#eeeeea',true,undefined,701,ev),box=new T.Box3();
   g.traverse(m=>{if(m.isMesh&&m.material===g.userData.body)box.union(new T.Box3().setFromObject(m))});
   const h=box.max.y;removeCar(g);return h};
  const ice=height(false),ev=height(true);
  return [ice-ev,height(false)-height(true)];
 });
 assert(roofGap.every(gap=>gap>.03),'ICE and EV retain different measured bodies regardless of construction order');
 for(const row of rows){
  const expected={4:2.45,5:1.26,11:2.498,12:1.295};
  assert(Math.abs(row.wheelbase-expected[row.id])<1e-6);
  assert.equal(row.electric,row.id===11||row.id===12,'EV IDs retain electric registration and powertrain');
  row.wheels.forEach((w,i)=>{
   const radius=row.id===5?(i===0?.2334:.217):row.id===12?(i===0?.2334:.2324):row.id===11?.3322:.31075;
   assert(Math.abs(w.radius-radius)<.001,`type ${row.type} tyre radius ${w.radius} vs ${radius}`);
   const width=row.id===5?.09:row.id===12?(i===0?.09:.1):row.id===11?.215:.185;
   assert(Math.abs(w.width-width)<.001,`type ${row.type} tyre width ${w.width}`);
   assert(Math.abs(w.ground)<.001,`type ${row.type} tyre rests on ground`);
  });
  row.tread.forEach(d=>assert(Math.abs(d-1)<1e-6,'one metre of actual tread roll'));
  assert(row.steering.every(a=>a>.24),'front wheels still steer');
  assert(row.lamps>0&&row.lampFront<0,'working headlamps face the front');
  if(row.seat!==null)assert(row.seat<=.01&&row.seat>=-.06,'rider still sits on the cushion');
 }
 for(const id of [5,4,11,12,0,6]){
  await page.evaluate(id=>{streetFleet.forEach(t=>t.g.visible=false);trip.v=0;changeVehicle(id);streetFrame()},id);
  assert.equal(await page.evaluate(()=>save.model),id,'switch selects the same saved model ID');
  assert.equal(await page.evaluate(()=>streetCar.userData.type),id===11?17:id===12?6:id);
  if(realIds.includes(id))await page.waitForFunction(()=>streetCar.userData.realModel==='ready',null,{timeout:30000});
  await page.evaluate(()=>{setNight(true);streetFrame()});
  assert.equal(await page.evaluate(()=>roadBeam.intensity),180,'featured ride retains night headlights');
  const moved=await page.evaluate(()=>{
   const t=trip.travel;trip.gas=true;
   for(let i=0;i<6;i++){clock+=.05;driveTrip(.05)}
   trip.gas=false;trip.v=0;return trip.travel-t;
  });
  assert(moved>.02,`model ${id} drives on the mapped road (${moved} m)`);
 }
 await page.evaluate(()=>{save.model=0;persist();home()});
 assert.equal(await page.locator('.ride-caption h3').textContent(),'Maruti Suzuki Swift','saved slot 0 keeps its ID as the licensed Swift');
 await page.reload();
 await quiet(page);
 assert.equal(await page.evaluate(()=>save.model),0,'legacy saved ID is not migrated to Dzire');
 const real=await realGeometry(page);
 for(const row of real){
  assert.equal(row.state,'ready',`licensed model ${row.id} loads`);
  assert.equal(row.wheels,row.id===0?4:2,`model ${row.id} keeps separate wheels`);
  assert(row.proceduralHidden&&row.modelVisible,'the licensed body replaces the procedural one');
  row.tread.forEach(d=>assert(Math.abs(d-1)<1e-6,`model ${row.id} rolls one metre of tread`));
  assert(row.steering.length&&row.steering.every(a=>a>.2),`model ${row.id} steers its front wheels`);
  assert(row.lampFront<0&&row.brakeRear>0&&row.blinks>=4,`model ${row.id} keeps headlamps, brake lamps and indicators`);
  assert(row.plates,'TG plates stay');
  if(row.id===6)assert(row.rider&&row.seat<=.01&&row.seat>=-.06,'Jupiter rider stays on the seat');
  assert(Math.abs(row.length-(row.id===0?3.86:1.834))<.01,`model ${row.id} matches the published length (${row.length})`);
 }
 await page.getByRole('button',{name:'Menu'}).first().click().catch(()=>{});
 await page.evaluate(()=>{save.model=6;persist();garage()});
 assert.match(await page.locator('.vehicle-stage').textContent(),/Licensed artist model.*Shyam Barange, CC BY 4\.0/);
 if(capture&&!phone){await sheet(page,'after');await sheet(page,'ev-after',[12,11]);await sheet(page,'real-after',[0,6])}
 assert.deepEqual(errors,[]);
 console.log(`${phone?'Phone':'Desktop'}: featured selection, persistence, garage, mapped switch, night lamps and legacy selection passed; geometry ${JSON.stringify(rows)}`);
 await page.close();
}
(async()=>{
 if(capture)mkdirSync(out,{recursive:true});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  if(capture&&baseline){const {page,errors}=await open(browser,false,true);await sheet(page,'before');await sheet(page,'ev-before',[12,11]);await sheet(page,'real-before',[0,6]);assert.deepEqual(errors,[]);await page.close()}
  await check(browser,false);await check(browser,true);await fallback(browser);
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
