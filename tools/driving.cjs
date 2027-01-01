// From the repo root: node tools/driving.cjs [--capture] (Chrome + playwright-core).
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');

async function drive({reduce,phone}){
  await loadNeighborhood();
  const check=(ok,msg)=>{if(!ok)throw Error(msg)};
  const rows=[],dt=1/30,origin=[78.498936,17.38936];
  const edge={start:[0,0],dx:0,dz:-1,len:100,w:8,next:'end'};
  city={on(){},jumpTo(){},querySourceFeatures:()=>[]};
  save.manual=false;save.dialogue='off';save.sound=true;
  noise();
  let impacts=0,squeals=0;
  const bufferStart=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){impacts++;return bufferStart.apply(this,args)};
  const toneStart=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){if(this.type==='triangle')squeals++;return toneStart.apply(this,args)};

  // Keep the driving loop and collision meshes; skip painting long straight runs.
  const frame=streetFrame;
  streetFrame=()=>streetCar.position.set(trip.x,0,trip.z);
  instruments=()=>{};
  function reset(id=0,x=-1.65){
    clock+=10;save.model=id;save.damage[id]=0;
    if(streetCar){streetScene.remove(streetCar);removeCar(streetCar)}
    else{streetScene=new T.Scene();streetScene.fog=new T.Fog(0xd6dfdf,45,205)}
    streetCar=selectedVehicle();streetScene.add(streetCar);streetFleet=[];
    streetCar.position.set(x,0,0);
    return trip={roam:true,explore:true,loaded:true,points:[origin],position:origin,east:106000,
      path:[[0,0],[0,-700]],distances:[0,700],driveways:[{a:[0,0],dx:0,dz:-700,len:700,w:8}],
      links:new Map(),placeNodes:[],gates:[],holes:[],history:[],walkers:[],turns:[],
      solidAt:()=>false,propAt:()=>false,
      lastBuild:Infinity,refresh:Infinity,bumpAt:0,bumpSize:0,camera:0,gear:1,
      x,z:0,heading:0,steer:0,left:false,right:false,v:0,travel:0,gas:true};
  }
  function traffic(progress){
    const g=vehicle(0,paints[1]);g.position.set(-1.65,0,-progress);
    const t={g,edge,progress,speed:5,v:5};streetFleet.push(t);return t;
  }
  function tick(n=1){for(let i=0;i<n;i++){clock+=dt;driveTrip(dt);check(!trip.blocked,'left test road')}}
  function feedback(label){
    frame();
    const pitch=Math.abs(eye.rotation.x+.215);
    check(reduce?pitch<1e-8:pitch>.001,label+' pitch '+pitch);
    return pitch.toFixed(4);
  }
  if(!reduce){
    const limits=[120,120,120,120,120,85,90,100,120,120,27,120,80,120,120,110],launches=[];
    check(limits.length===models.length,'missing vehicle benchmark');
    for(const [id,limit] of limits.entries()){
      const r=reset(id);tick(60);const launch=r.v*3.6;
      launches.push(launch);tick(390);const peak=r.v*3.6;
      check(launch>0&&launch<peak&&Math.abs(peak-limit)<.1&&r.travel>80,models[id]+' peak '+peak);
      rows.push(`${models[id].padEnd(21)} ${launch.toFixed(1).padStart(5)} at 2 s    ${peak.toFixed(0).padStart(3)} km/h at 15 s`);
    }
    check(launches[4]>launches[0]+10&&launches[0]>launches[5]+4&&launches[5]>launches[10]+6,'launch separation');
    check(launches[11]>launches[0]+8&&launches[12]>launches[6]+6,'EV launch');
    for(const sign of [-1,1]){
      const r=reset();r.left=sign<0;r.right=sign>0;tick(14);
      check(r.heading*sign>.02&&(r.x+1.65)*sign>0,'steering '+sign);
    }
  }
  const clear=reset(0,1.65);clear.v=10;tick(90);
  const pass=reset(0,1.65),leader=traffic(15);pass.v=10;
  for(let i=0;i<90;i++){
    tick();check(leader.g.visible&&leader.v>0&&pass.v>0&&!damageLevel(),'pass interrupted');
  }
  check(leader.progress>29&&-pass.z>leader.progress+5&&Math.abs(pass.travel-clear.travel)<.001&&
    pass.v===clear.v&&!impacts,'following limit or false contact');
  rows.push(`Pass: ${pass.travel.toFixed(1)} m (clear ${clear.travel.toFixed(1)}), leader at ${leader.progress.toFixed(1)} m`);

  const coast=reset();coast.v=12;coast.gas=false;tick(45);
  const brake=reset();brake.v=12;brake.brake=true;tick(2);
  const pitch=feedback('brake');
  check(streetCar.userData.brake.color.getHex()===0xff1717,'brake lamp');
  tick(44);
  check(brake.v===0&&brake.travel>8&&brake.travel<10&&coast.v>10&&coast.v<12&&squeals===1,'brake/coast/audio');
  rows.push(`Brake: ${brake.travel.toFixed(1)} m vs coast ${coast.travel.toFixed(1)} m / pitch ${pitch} rad / 1 tone`);

  if(phone){
    const fast=reset();save.damage[0]=100;fast.v=32;tick();
    check(fast.v>=32&&save.damage[0]===100,'desktop wear slowed phone');
  }
  const hit=reset(),target=traffic(15);hit.v=10;
  for(let i=0;i<90&&hit.v;i++)tick();
  check(hit.v===0&&target.v===0&&target.progress>16&&target.contactCar===streetCar&&
    -hit.z<target.progress,'direct hit');
  check(phone?!damageLevel()&&!streetCar.userData.scuffs:damageLevel()>0&&streetCar.userData.scuffs.visible,'impact wear');
  tick();const kick=feedback('impact');
  check(impacts===1,'expected one impact burst');
  rows.push(`Contact: both stopped / damage ${damageLevel()} / pitch ${kick} rad / 1 burst`);

  if(!reduce){
    const r=reset(0,20),front=traffic(85),rear=traffic(74);
    const exit={...edge,start:[0,-100],next:'exit'};
    r.links.set(edge.next,[exit]);
    const light={key:edge.next,dx:0,dz:-1,offset:0};streetLights.set(r.placeNodes,[light]);
    function advance(n){for(let i=0;i<n;i++){
      clock+=dt;roamingTraffic(r,dt);
      check(front.g.visible&&rear.g.visible&&rear.g.position.z-front.g.position.z>front.g.userData.d,'queue overlap or despawn');
    }}
    clock=31;advance(210);
    const a=front.progress,b=rear.progress;advance(60);
    check(lightPhase(light)===0&&a>96&&a<=97.1&&b>80&&front.progress===a&&rear.progress===b&&
      !front.v&&!rear.v,'red queue did not hold');
    clock=46;advance(150);
    check(lightPhase(light)===2&&front.edge===exit&&rear.edge===exit&&front.v>0&&rear.v>0,'green stall');
    rows.push(`Red held: ${a.toFixed(1)} / ${b.toFixed(1)} m; green: ${(-front.g.position.z).toFixed(1)} / ${(-rear.g.position.z).toFixed(1)} m`);
  }
  return rows;
}

async function main(){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const lines=[`Explore driving / Chrome ${browser.version()} / 30 Hz`];
    const profiles=process.argv.includes('--capture')?[['Desktop',{}]]:[['Desktop',{}],['Pixel 7',devices['Pixel 7']]];
    for(const [profile,options] of profiles)for(const reduce of [false,true]){
      const page=await browser.newPage({...options,reducedMotion:reduce?'reduce':'no-preference'});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.route('http://localhost/**',require('./game-fixture.cjs').gameRoute());
      await page.goto('http://localhost/');
      lines.push('',`${profile} · ${reduce?'Reduced motion':'Standard motion'}`,...await page.evaluate(drive,{reduce,phone:!!options.hasTouch}));
      assert.deepEqual(errors,[]);await page.close();
    }
    console.log(lines.join('\n'));
    if(process.argv.includes('--capture')){
      const report=await browser.newPage({viewport:{width:850,height:700}});
      await report.setContent('<style>body{background:#122034;color:#bcffe0;margin:24px}pre{font:18px/1.45 monospace}</style><pre></pre>');
      await report.locator('pre').evaluate((p,text)=>p.textContent=text,lines.join('\n'));
      await report.screenshot({path:'docs/review/driving/output.png',fullPage:true});
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
