// node tools/registrations.cjs [--capture BASE_SHA] with Chrome and playwright-core
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {mkdirSync}=require('node:fs');
const capture=process.argv[2]==='--capture',out='docs/review/plates';
const baseline=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:5000000});

function fleetCheck(){
 const check=(ok,msg)=>{if(!ok)throw Error(msg)},ids=new Set();
 function inspect(g){
  const {plates,registration:id}=g.userData;
  check(/^TG\d{4}$/.test(id)&&!ids.has(id),'duplicate or absent '+id);ids.add(id);
  // Probe each printed character from both ends, including the front fork and grille.
  g.updateMatrixWorld(true);
  const p=plates.geometry.attributes.position;
  for(const side of [0,1])for(let i=1;i<=6;i++){
   const k=(side*8+i)*4,center=new V().fromBufferAttribute(p,k).lerp(new V().fromBufferAttribute(p,k+3),.5);
   const eye=g.localToWorld(center.clone().add(new V(0,.2,side?-2:2)));
   const ray=new T.Raycaster(eye,g.localToWorld(center).sub(eye).normalize());
   check(ray.intersectObject(g,true)[0]?.object===plates,`${id} side ${side} glyph ${i} obstructed`)
  }
 }
 noise();save.manual=true;
 for(let i=0;i<models.length;i++){
  save.model=i;const g=selectedVehicle();
  if(i===10)check(!g.userData.plates&&cycling()&&g.userData.legs,'bicycle');else inspect(g);
  if(i===11||i===12)check(g.userData.electric&&!manualMode()&&g.userData.bike===(i===12),'EV mesh');
  motorSound({v:8,gear:1},true,.055,42);
  if(i===10)check(volume.gain.value===0,'pedals');
  if(i===11||i===12){check(engine.type==='sine'&&volume.gain.value>0&&volume.gain.value<.02,'EV sound');
   motorSound({v:0},true,.055,42);check(!volume.gain.value,'EV idle')}
  else if(i>12)check(engine.type==='triangle'&&volume.gain.value>.05,'combustion sound');
  removeCar(g)
 }
 save.model=0;motorSound({v:8,gear:1},true,.055,42);check(engine.type==='triangle'&&volume.gain.value>.05,'combustion restored');
 for(const fleet of [traffic,streetFleet]){
  check(fleet.some(t=>t.g.userData.electric)&&fleet.some(t=>!t.g.userData.electric),'mixed fleet');
  for(const {g} of fleet)inspect(g)
 }
 const parked=district.children.filter(o=>o.material===plateInk);
 check(parked.length===1&&parked[0].geometry.attributes.position.count%64===0,'parked batch');
 return {unique:ids.size,parked:parked[0].geometry.attributes.position.count/64}
}

async function run(browser,mobile,before){
 const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1200,height:720}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://localhost/**',require('./game-fixture.cjs').gameRoute({'/':before&&baseline}));
 await page.goto('http://localhost/');
 if(!before){
  // #270 moved vehicle choice from home into the garage's family shelves.
  await page.getByRole('button',{name:/Garage/}).click();
  for(const [id,family] of [[11,'Cars'],[12,'Scooters']]){
   await page.getByRole('button',{name:family,exact:true}).click();
   await page.locator(`[data-model="${id}"]`).click();
   assert.deepEqual(await page.evaluate(()=>[save.model,car.userData.electric]),[id,true]);
  }
  await page.getByRole('button',{name:'← Home',exact:true}).click();
 }
 if(capture){
  await page.evaluate(([mobile,before])=>{
   // Matched rear inspection of the same underlying body in the game's preview scene.
   save.model=before?(mobile?6:0):(mobile?12:11);preview();menu.hidden=true;
   window.requestAnimationFrame=()=>0;mission={};
   const p=car.position;
   camera.position.copy(car.localToWorld(new V(0,mobile?.92:1.03,mobile?2.55:4.22)));
   camera.lookAt(p.x,p.y+(mobile?.93:.79),p.z);renderer.render(scene,camera)
  },[mobile,before]);
  await page.screenshot({path:`${out}/${mobile?'phone':'desktop'}-${before?'before':'after'}.jpg`,quality:95});
  await page.reload()
 }
 if(!before){
  await page.getByRole('button',{name:/Start ride/}).click();
  await page.waitForFunction(()=>trip?.loaded&&trip.mapStreets.length);
  console.log(mobile?'phone':'desktop',await page.evaluate(()=>{
   for(const id of [11,12,10,0]){changeVehicle(id);if(save.model!==id||streetCar.userData.electric!==(id>10)&&id!==10)throw Error('swap '+id)}
   $('pickerTraffic').value='2';spawnStreetTraffic();return streetFleet.length
  }),await page.evaluate(fleetCheck))
 }
 assert.deepEqual(errors,[]);await page.close()
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{if(capture)mkdirSync(out,{recursive:true});for(const mobile of [false,true]){
  if(capture)await run(browser,mobile,true);await run(browser,mobile,false)
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
