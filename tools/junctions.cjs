// Run from the repo root: node tools/junctions.cjs [--capture] (Chrome + playwright-core).
const {chromium}=require('playwright-core');
const {mkdirSync}=require('node:fs');
const assert=require('node:assert/strict');

async function mappedJunction(){
  const check=(ok,label)=>{if(!ok)throw Error(label)};
  const data=await loadNeighborhood();
  // Barkat Pura 1 Street and a side road, about 272 m from the station.
  const packed=[29452,-12826],origin=[78.498936,17.38936];
  city={on(){},jumpTo(){},querySourceFeatures:()=>[]};
  const r=trip={roam:true,points:[origin],distances:[0],length:0,turns:[],position:origin,
    east:111195*Math.cos(origin[1]*Math.PI/180),d:0,camera:0,steer:0,v:0,travel:0,loaded:true};
  streetModels();
  const [x,z]=nearbyData(r).project(packed);
  r.position=[origin[0]+x/r.east,origin[1]-z/111195];
  buildStreets(x,z);
  const key=(x,z)=>`${Math.round(x*10)}:${Math.round(z*10)}`,node=key(x,z),dot=(a,b)=>a.dx*b.dx+a.dz*b.dz;
  check(!data.places.some(p=>p[0]===packed[0]&&p[1]===packed[1]&&p[4]==='traffic_signals'),'fixture unexpectedly signalized');
  const incoming=r.edges.filter(e=>e.next===node),exit=r.links.get(node);
  const approach=incoming.find(e=>e.dx>.9&&e.len>30);
  check(approach&&exit,'missing approach or exit links');
  const opposite=incoming.find(e=>dot(e,approach)<-.94);
  check(opposite,'missing opposing approach');
  const right=exit.find(e=>trafficTurn(approach,e)?.signal===1),straight=exit.find(e=>dot(opposite,e)>.94);
  check(right&&straight,'missing right turn or through exit');
  const [turn,through]=streetFleet;
  streetFleet=[turn,through];
  Object.assign(r,{x:x+65,z:z+65,heading:0});streetCar.position.set(r.x,0,r.z);
  function place(t,edge,next,remaining,v){
    const progress=edge.len-remaining,off=Math.min(1.65,edge.w*.24);
    Object.assign(t,{edge,progress,v,speed:v,plan:trafficTurn(edge,next)});
    t.g.position.set(edge.start[0]+edge.dx*progress+edge.dz*off,.05,edge.start[1]+edge.dz*progress-edge.dx*off);
    t.g.rotation.y=-Math.atan2(edge.dx,-edge.dz);t.g.visible=true;
  }
  place(turn,approach,right,12,4);
  place(through,opposite,straight,16,4);
  let stoppedAt,passed=false,enteredAt;
  for(let i=0;i<340;i++){
    clock+=.05;roamingTraffic(r,.05);
    if(turn.turn||turn.edge===approach&&turn.progress>approach.len-turn.plan.radius)enteredAt??=clock;
    check(turn.g.visible&&through.g.visible,'traffic disappeared during the junction movement');
    check(!touches(turn.g.position.x,turn.g.position.z,-turn.g.rotation.y,turn.g.userData,through.g),'vehicle overlap');
    if(through.edge===opposite){
      check(turn.edge===approach&&turn.progress<=approach.len-turn.plan.radius+.001,'right turn entered the curve before oncoming traffic passed');
      if(!turn.v)stoppedAt=approach.len-turn.progress;
    }
    if(turn.edge===right&&turn.progress>=8){passed=through.edge===straight;break}
  }
  check(passed&&stoppedAt>0&&turn.progress>0,'right turn must stop, then finish once clear');
  const offset=(e,p)=>(p.x-e.start[0])*e.dz-(p.z-e.start[1])*e.dx;
  check(offset(right,turn.g.position)>0&&offset(straight,through.g.position)>0,'both exits must use their left side');
  const oneWay=r.driveways.find(s=>s.oneway&&s.len>8&&r.edges.some(e=>hypot(s.a[0]-e.start[0],s.a[1]-e.start[1])<.01&&e.next===key(s.a[0]+s.dx,s.a[1]+s.dz)&&e.dx*s.dx+e.dz*s.dz>0));
  check(oneWay,'no admitted one-way control');
  const [a,b]=oneWay.a;
  check(!r.edges.some(e=>hypot(a+oneWay.dx-e.start[0],b+oneWay.dz-e.start[1])<.01&&e.next===key(a,b)&&e.dx*oneWay.dx+e.dz*oneWay.dz<0),'admitted a wrong-way edge');
  const picker=$('pickerTraffic');
  check(picker.labels[0].textContent.includes('Simulated traffic'),'traffic is not labeled simulated');
  const presets=['0','1','2'].map(n=>{picker.value=n;spawnStreetTraffic();return streetFleet.length});
  check(presets[0]===0&&presets[1]>0&&presets[2]>presets[1],'simulated traffic presets');
  return [`Barkat Pura 1 Street: right turn held ${stoppedAt.toFixed(1)} m before node; oncoming passed; both exits keep left; curve entry to 8 m out: ${(clock-enteredAt).toFixed(2)} s`,
    `Mapped one-way ${oneWay.id}: forward edge only; synthetic fleet slots Quiet / Normal / Busy: ${presets.join(' / ')}`];
}

async function check(browser,mobile){
  const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/**',route=>route.fulfill({path:route.request().url().endsWith('/kachiguda.json')?'public/kachiguda.json':'public/index.html'}));
  await page.addInitScript(()=>{
    const voice={lang:'en-IN',name:'Test navigation',localService:true,voiceURI:'fixture'};
    window.navigationCalls=0;
    Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[voice],cancel(){},speak(){window.navigationCalls++}}});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  });
  await page.goto('http://localhost/');
  const rows=await page.evaluate(mappedJunction);
  await page.evaluate(()=>brief(0));
  assert.match(await page.locator('#menu').innerText(),/keep left/i);
  await page.getByRole('button',{name:/Start drive/}).click();
  const eastbound=await page.evaluate(()=>[Math.cos(player.h),player.z-Math.round(player.z/S)*S]);
  assert.deepEqual(eastbound,[1,-3]);
  await page.evaluate(()=>start(9));
  const westbound=await page.evaluate(()=>[Math.cos(player.h),player.z-Math.round(player.z/S)*S]);
  assert.deepEqual(westbound,[-1,3]);
  rows.push('Academy: keep-left instructions, eastbound and westbound starts in the left lane');
  await page.evaluate(()=>home());
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  const toggle=text=>page.getByRole('button',{name:text}).click();
  // Sample synchronous gains before the home loop can clear the ride mix.
  const sample=()=>page.evaluate(()=>{
    noise();updateDriveSound({v:10,gear:2},0);speak('Turn left');
    return [volume.gain.value>0,wind.gain.value>0,navigationCalls];
  });
  assert.deepEqual(await sample(),[true,true,1]);
  await toggle(/Voice navigation/);
  assert.deepEqual(await sample(),[true,true,1]);
  await toggle(/Voice navigation/);
  await toggle(/Engine & road audio/);
  assert.deepEqual(await sample(),[false,false,2]);
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>[save.voice,save.sound]),[true,false]);
  rows.push('Audio: engine/wind and voice navigation mute independently; settings survive reload');
  assert.deepEqual(errors,[]);await page.close();
  return [mobile?'Phone emulation':'Desktop',...rows];
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const lines=[`Junction behavior / Chrome ${browser.version()}`,''];
    for(const mobile of [false,true])lines.push(...await check(browser,mobile),'');
    console.log(lines.join('\n'));
    if(process.argv.includes('--capture')){
      const dir='docs/review/junctions';
      mkdirSync(dir,{recursive:true});
      const report=await browser.newPage({viewport:{width:1170,height:320}});
      await report.setContent('<style>body{background:#122034;color:#bcffe0;margin:26px}pre{font:17px/1.55 monospace}</style><pre></pre>');
      await report.locator('pre').evaluate((p,text)=>p.textContent=text,lines.join('\n'));
      await report.screenshot({path:`${dir}/output.png`,fullPage:true});
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
