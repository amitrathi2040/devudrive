// Run from the repository root with Chrome and playwright-core installed.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');

async function check(browser, mobile) {
  const page = await browser.newPage({isMobile: mobile, hasTouch: mobile,
    viewport: mobile ? {width: 844, height: 390} : {width: 1280, height: 800}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  assert.deepEqual(errors, []);
  const count = await page.evaluate(mobile => {
    const check = (ok, label) => { if (!ok) throw Error(label); };
    save.dialogue = 'off';
    // This synthetic trip has no route. Don't tick it between leaving and reopening the workshop.
    frame=()=>{};
    noise();
    let bursts = 0;
    const source = audio.createBufferSource.bind(audio);
    audio.createBufferSource = () => { bursts++; return source(); };
    const t = {g:vehicle(5, paints[0]), v:0, flow:1, speed:6, span:180, placed:true};
    streetFleet = [t];
    for (let id=0; id<models.length; id++) {
      save.model=id;
      streetCar=selectedVehicle();
      const r=trip={points:[[0,0],[0,100/111195]],distances:[0,100],roadInfo:[null,{w:6}],east:111195,
        length:100,d:10,position:[-1.5/111195,10/111195],heading:0,offset:-1.5,steer:0,left:false,right:false,v:12};
      streetCar.position.set(-1.5,0,-10);
      for (const [name,h,v] of [['head-on',PI,6],['crossing',PI/2,4],['rear-end',0,3],['parked',0,0]]) {
        t.g.position.set(-1.5,0,-16);t.g.rotation.y=-h;t.v=v;t.contactCar=null;
        clock+=2;r.v=12;save.damage[id]=0;
        const previous=bursts;
        r.x=-1.5;r.z=-10;
        check(!moveVehicle(r,-1.5,-22,0),'Both endpoints clear; the interval crosses the scooter.');
        check(r.d===10 && r.v===0 && t.g.visible && t.g.position.z===-16, `${id} ${name} pass-through`);
        const n=damageLevel();
        check(mobile?n===0&&!streetCar.userData.scuffs:n===round(4+2.4*hypot(v*sin(h),12-v*cos(h))) && streetCar.userData.scuffs.visible, `${id} ${name} damage`);
        check(bursts===previous+1, 'impact source');
        clock+=6;r.v=12;releaseContacts(streetCar,vehiclePose(streetCar),streetFleet);moveVehicle(r,-1.5,-22,0);
        check(damageLevel()===n && bursts===previous+1, 'repeat impact');
        releaseContacts(streetCar,{x:-1.5,z:-8,h:0},streetFleet);
        r.v=3;moveVehicle(r,-1.5,-22,0);
        check(damageLevel()===(mobile?0:n+11), 'new impact after separation');
      }
      r.x=1.8;r.z=-10;
      check(moveVehicle(r,1.8,-22,0),'Clear adjacent lane must allow passing');
      r.x=-1.5;
      const other={g:vehicle(10,paints[1])};other.g.position.set(2,0,-16);
      streetFleet.push(other);
      t.g.position.set(5,0,-16);
      check(trafficBlocked(t,r,{visible:true,x:-4,z:-16,h:0}), 'AI crossed bus');
      streetFleet.pop();removeCar(other.g);
      t.g.position.set(-1.5,0,-16);t.d=16;t.v=3;
      streetTraffic(.05);check(t.g.position.x<0,'forward keeps left');
      t.flow=-1;streetTraffic(.05);check(t.g.position.x>0,'opposing keeps left');
      r.roadInfo[1].oneway=true;streetTraffic(.05);check(!t.g.visible,'one-way');
      t.g.visible=true;t.flow=1;
      // An existing shallow overlap may separate, but must never deepen or tunnel through.
      const clearance=(t.g.userData.d+streetCar.userData.d)/2+.075;
      t.g.rotation.y=0;t.g.position.set(r.x,0,r.z-clearance+.05);
      check(!moveVehicle(r,r.x,r.z-.01,0),'pushing into contact');
      check(moveVehicle(r,r.x,r.z+.01,0),'reverse out of shallow contact');
      check(moveVehicle(r,r.x,r.z+1,0),'reverse away from contact');
      check(!moveVehicle(r,r.x,r.z-10,0),'no pass-through from overlap');
      t.g.position.set(r.x,0,r.z+clearance-.05);
      check(moveVehicle(r,r.x,r.z-.01,0),'pull forward after rear impact');
      removeCar(streetCar);
    }
    // Two scooters can both fall inside one long frame. Fleet array order is not road order.
    const repairModel=save.model,repairCar=streetCar;
    save.model=0;streetCar=selectedVehicle();save.damage[0]=0;
    const r=trip,near={g:vehicle(5,paints[1]),v:3},far={g:vehicle(5,paints[2]),v:15};
    const reach=(streetCar.userData.d+near.g.userData.d)/2+.075;
    r.x=0;r.z=0;r.heading=0;r.v=30;r.impactUntil=clock+5;
    near.g.position.set(.45,0,-reach-.3);far.g.position.set(-.45,0,-reach-2.7);
    streetFleet=[far,near];clock+=1;
    const before=bursts;
    check(streetFleet.every(({g})=>sweptContact(streetCar.userData,{x:0,z:0,h:0},{x:0,z:-3,h:0},g)),'fixture crosses both scooters');
    check(!moveVehicle(r,0,-3,0),'long frame crosses both scooters');
    check(near.contactCar===streetCar && !far.contactCar && far.v===15,'first scooter gets the contact, regardless of fleet order');
    check(r.z===0 && near.g.position.z===-reach-.3 && far.g.position.z===-reach-2.7,'impact must not relocate either scooter');
    r.v=30;moveVehicle(r,0,-3,0);
    check(bursts===before+1 && damageLevel()===(mobile?0:round(4+2.4*27)),'repeated push does not damage the car twice');
    removeCar(streetCar);removeCar(near.g);removeCar(far.g);
    save.model=repairModel;streetCar=repairCar;applyDamage(streetCar);
    streetFleet=[t];
    player={x:S*2,z:S*2};
    for(const t of traffic.slice(0,4)){
      spawn(t);check(t.s*(t.vertical?t.x-player.x:player.z-t.z)>0,'grid lane');
    }
    // Exercise the three-spoke bicycle repair independently of garage order.
    save.model=10;streetCar=selectedVehicle();applyDamage(streetCar);
    // The contact fixture has no renderable district when the workshop returns to the ride.
    driveTrip=()=>{};
    save.repairGame=true;state='ride';serviceVehicle();finishRepair();check(state===(mobile?'ride':'repair'),'workshop access');
    return models.length;
  },mobile);
  if(mobile){
    assert.deepEqual(errors,[]);await page.close();
    return `Phone: ${count} models, contact order and audio without scuffs or workshop`;
  }
  const press=selector=>page.click(selector);
  const damage=await page.evaluate(()=>damageLevel());
  await press('[data-bolt="2"]');assert.equal(await page.evaluate(()=>job.errors),1);
  // Reopen in the same click: this synthetic contact fixture has no route for a ride frame.
  await page.evaluate(()=>$('leaveShop').addEventListener('click',()=>{
    if(state!=='ride')throw Error('Leave did not resume ride');
    serviceVehicle();
  },{once:true}));
  await press('#leaveShop');assert.equal(await page.evaluate(()=>damageLevel()),damage);
  for(let n=1;n<=3;n++)await page.keyboard.press(String(n));
  await press('#bench button:text("Lock")');assert.equal(await page.evaluate(()=>job.stage),1);
  for(let n=0;n<6;n++)await page.keyboard.press('ArrowUp');
  await press('#bench button:text("Lock")');
  while(await page.locator('#patches button:enabled').count())await press('#patches button:enabled');
  await page.waitForFunction(() => !$('repairDone').disabled);
  assert.equal(await page.evaluate(() => {
    const stored=JSON.parse(localStorage.getItem(storage)).damage;
    const ok=stored[0]>0 && stored[save.model]===0 && !streetCar.userData.scuffs.visible;
    finishRepair();const resumed=state==='ride' && trip.v===0;state='home';return ok && resumed;
  }),true);
  assert.deepEqual(errors, []);
  await page.close();
  return `Desktop: ${count} models, moving two-target sweep, contact order, scuffs, audio and saved workshop repair`;
}

async function quickRepair(browser,mobile){
  const page=await browser.newPage({hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  if(mobile){
    await page.evaluate(()=>{save.damage={0:81,5:17,7:46};save.repairGame=true;persist();settings()});
    assert.equal(await page.getByRole('button',{name:/repair/i}).count(),0);
    await page.reload();
  }
  const start=page.getByRole('button',{name:/Start ride/});
  if(mobile)await start.tap();else await start.click();
  await page.waitForFunction(()=>trip?.loaded&&trip.mapStreets.length);
  for(const model of [7,0]){
    await page.evaluate(id=>{
      halt(trip);changeVehicle(id);
      if(save.model!==id)throw Error('vehicle switch failed');
      save.damage[5]=17;
      const t=streetFleet[0];t.v=0;trip.impactUntil=0;trip.v=10;mappedImpact(t);
    },model);
    await page.waitForFunction(()=>crash?.smoke.some(m=>m.material.opacity>0));
    const pose=()=>page.evaluate(()=>[trip.started,trip.x,trip.z,trip.heading,trip.travel]);
    const before=await pose();
    await page.keyboard.press(model===7?'r':'g');
    if(!mobile)assert(await page.evaluate(()=>!damageLevel()&&!crash));
    await page.keyboard.press('r');
    assert.deepEqual(await pose(),before);
    if(mobile){
      assert(await page.evaluate(()=>!!crash&&!trip.v&&!damageLevel()&&!streetCar.userData.scuffs&&$('repair').hidden&&$('workshop').hidden));
      await page.tap('#skipCrash');
      const menu=page.getByRole('button',{name:'Ride menu'});
      await menu.tap();
      assert.equal(await page.getByRole('button',{name:/repair/i}).count(),0);
      await menu.tap();
      continue;
    }
    await page.waitForFunction(()=>!$('repairNotice').hidden,null,{timeout:3000});
    assert.deepEqual(await page.evaluate(()=>{
      const saved=JSON.parse(localStorage.getItem(storage)).damage;
      // #287 shrinks the scuffs away during the repair moment; they must not stay outside it.
      return [state,trip.v,saved[save.model],saved[5],streetCar.userData.scuffs.visible&&!repairFx,!!crash,crashGroup.children.length,!!siren,$('workshop').hidden,$('repair').hidden];
    }),['ride',0,0,17,false,false,0,false,true,true]);
    await page.waitForFunction(()=>$('repairNotice').hidden);
    assert.equal(await page.evaluate(()=>crashGroup.children.length+streetCar.userData.scuffs.visible),0);
  }
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>[save.damage[7],save.damage[0],save.damage[5]]),mobile?[46,81,17]:[0,0,17]);
  assert.deepEqual(errors,[]);await page.close();
  return mobile?'Touch: skip, hidden repair and desktop wear preserved after reload':'Keyboard R/G: mapped repair in place, smoke cleared and saved';
}

async function slowGrid(browser,mobile){
  const page=await browser.newPage({hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(id=>{
    save.model=id;save.damage[id]=0;save.damage[5]=17;save.repairGame=false;start(-1);
    const [lead,rear]=traffic;
    traffic.splice(2).forEach(({g})=>g.visible=false);
    Object.assign(player,{x:S*2+27,z:S*2-3,h:0,v:7});
    for(const [i,t] of [lead,rear].entries()){
      Object.assign(t,{x:player.x+9+i*10,z:player.z,vertical:false,s:-1,v:8,contactCar:null});
      orient(t.g,t,PI);t.g.visible=true;
    }
    orient(car,player,0);
    window.slowRun={frames:0,firstHit:0,firstGap:0,damaged:0};
    const schedule=requestAnimationFrame;
    requestAnimationFrame=cb=>cb===frame?setTimeout(()=>{
      cb(performance.now());
      const stats=slowRun;
      stats.frames++;
      if(stats.done||state!=='drive'||(!stats.firstHit&&lead.contactCar!==car))return;
      const gap=lead.x-player.x;
      const obstacle=[lead,rear].find(t=>t.g.visible&&touches(car.position.x,car.position.z,-car.rotation.y,car.userData,t.g));
      if(obstacle||gap<=0)throw Error('slow grid: vehicle overlap');
      if(!stats.firstHit)Object.assign(stats,{firstHit:stats.frames,firstGap:gap,damaged:damageLevel()});
      else if(stats.damaged!==damageLevel()||stats.firstGap!==gap)throw Error('slow grid: repeat damage or snap');
    },125):schedule(cb);
  },mobile?10:0);
  await page.waitForFunction(()=>slowRun.firstHit&&slowRun.frames>=slowRun.firstHit+8);
  const hit=await page.evaluate(()=>{slowRun.done=true;return slowRun.damaged});
  assert(mobile?hit===0:hit>0);
  await page.keyboard.press('r');
  assert(await page.evaluate(()=>state==='drive'&&player.v===0&&!damageLevel()&&!(car.userData.scuffs?.visible&&!repairFx)));
  await page.waitForFunction(()=>!repairFx&&!car.userData.scuffs?.visible,null,{timeout:2000});
  await page.getByRole('button',{name:/repair/i}).waitFor({state:'hidden'});
  await page.evaluate(()=>{start(0);damageVehicle(car,10)});
  assert.equal(await page.evaluate(()=>damageLevel()),mobile?0:28);
  await page.keyboard.press('r');
  assert.deepEqual(await page.evaluate(()=>[player.gear,damageLevel()]),[1,0]);
  await page.keyboard.press('b');assert.equal(await page.evaluate(()=>player.gear),-1);
  await page.keyboard.press('f');assert.equal(await page.evaluate(()=>player.gear),1);
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>[save.damage[save.model],save.damage[5]]),[0,17]);
  assert.deepEqual(errors,[]);await page.close();
  return `${mobile?'Touch bicycle':'Keyboard car'}: 125 ms grid callbacks, head-on stop (${hit}% damage), hold and reload`;
}

const server=require('./game-fixture.cjs').gameServer();
server.listen(0,'127.0.0.1',async()=>{
  let browser;
  try {
    browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
    const lines=[`Vehicle contact and repair / Chrome ${browser.version()}`];
    for(const mobile of [false,true])lines.push(await check(browser,mobile),await quickRepair(browser,mobile),await slowGrid(browser,mobile));
    console.log(lines.join('\n'));
    const capture=process.argv.indexOf('--capture');
    if(capture!==-1){
      const dir=process.argv[capture+1]||'docs/review/vehicle-contact';
      fs.mkdirSync(dir,{recursive:true});
      const report=await browser.newPage({viewport:{width:1080,height:240}});
      await report.setContent('<style>body{background:#122034;color:#bcffe0;margin:26px}pre{font:17px/1.55 monospace}</style><pre></pre>');
      await report.locator('pre').evaluate((p,text)=>p.textContent=text,lines.join('\n'));
      await report.screenshot({path:`${dir}/output.png`,fullPage:true});
    }
  } catch(e) { console.error(e); process.exitCode=1; }
  finally { await browser?.close(); server.close(); }
});
