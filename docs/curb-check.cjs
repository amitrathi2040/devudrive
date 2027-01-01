// From repository root: node docs/curb-check.cjs [before|after] (Chrome + playwright-core).
const {chromium,devices}=require('playwright-core');
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict');
const mode=process.argv[2];
async function prepare(){
  menu.hidden=true;$('local').hidden=false;
  await loadMapLibrary();await loadNeighborhood();
  city={on(){},jumpTo(){},getSource(){},setPadding(){},setLayoutProperty(){},querySourceFeatures:()=>[]};
  for(const k of ['dragPan','scrollZoom','doubleClickZoom','touchZoomRotate','dragRotate','keyboard','boxZoom'])city[k]={disable(){}};
  save.model=0;save.sound=save.voice=false;
  trip=routeSnapshot(localRides.find(r=>r[0]==='stationMarket'));
  $('pickerTraffic').value='0';ride(false);clock+=1;streetFrame();
  const s=trip.driveways.find(s=>s.id===238196322&&s.segment===1);
  const h=Math.atan2(s.dx,-s.dz);
  Object.assign(trip,{x:s.a[0]+s.dx*.04-2.76*cos(h),z:s.a[1]+s.dz*.04-2.76*sin(h),heading:h-.22,v:4});
  const start={x:trip.x,z:trip.z,heading:trip.heading,v:4,travel:0,steer:0,right:false,drag:0,gas:true};
  // Repeat the first sliding step with controlled hazards on the same street.
  window.guards=()=>{
    const original={solidAt:trip.solidAt,propAt:trip.propAt,gates:trip.gates,driveways:trip.driveways};
    const {x,z}=start;
    for(const hazard of [
      {solidAt:()=>true},
      {propAt:propIndex([{x,z,w:1.51,d:.38,a:0}])},
      {gates:[{a:[x-1,z-2],dx:0,dz:4,len:4}]},
      {driveways:[]}
    ]){
      Object.assign(trip,start,original,hazard);driveTrip(.05);
      if(!trip.blocked||trip.travel||trip.v)throw Error(`Bypassed ${Object.keys(hazard)}`);
    }
    Object.assign(trip,start,original,{memory:true});driveTrip(.05);
    if(trip.blocked||trip.offroad||closestOn(s,trip.x,trip.z).d>s.w/2-.349)throw Error('Memory boundary');
    Object.assign(trip,start,{memory:false,explore:true});driveTrip(.05);
    if(!trip.offroad)throw Error('Open ground unavailable');
    Object.assign(trip,start,{explore:false,offroad:false});
    const g=vehicle(0,'#eeeeee'),other={g,v:0};
    g.rotation.y=-h;g.position.set(x+sin(h)*streetCar.userData.d,.05,z-cos(h)*streetCar.userData.d);
    streetFleet.push(other);save.skipCrashes=true;driveTrip(.05);
    if(trip.travel||trip.v||other.contactCar!==streetCar||trip.impactUntil<=clock)throw Error('Missed traffic impact');
  };
  window.advance=n=>{
    for(let i=0;i<n;i++)frame(last+50);
    const {x,z,v,travel,steer,blocked,heading}=trip;
    return {x,z,v,travel,steer,blocked,angle:heading-h,gap:nearestSegment(trip.driveways,x,z,heading).gap};
  };
  return phoneRideActive();
}
async function main(){
  const server=http.createServer((req,res)=>{
    const file=req.url==='/'?'index.html':req.url==='/kachiguda.json'?'kachiguda.json':null;
    if(!file)return res.writeHead(404).end();
    res.setHeader('Content-Type',file.endsWith('html')?'text/html; charset=utf-8':'application/json');
    if(mode==='before'&&file==='index.html')return res.end(require('node:child_process').execFileSync('git',['show','b5c44c9:public/index.html']));
    fs.createReadStream(`public/${file}`).pipe(res);
  });
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    for(const phone of [false,true]){
      const page=await browser.newPage(phone?devices['Pixel 7']:{viewport:{width:1024,height:640}});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{
        const raf=requestAnimationFrame;
        window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f);
      });
      await page.goto(`http://127.0.0.1:${server.address().port}`);
      assert.equal(await page.evaluate(prepare),phone);
      const touch=await page.context().newCDPSession(page);
      async function point(id,x=0){const b=await page.locator(id).boundingBox();return {x:b.x+b.width/2+x,y:b.y+b.height/2}}
      const send=(type,...touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
      if(phone)await send('touchStart',await point('#holdGas'));
      else await page.keyboard.down('ArrowUp');
      const trace=await page.evaluate(()=>Array.from({length:8},()=>advance(1)));
      const edge=trace.at(-1);
      if(phone){
        const gas=await point('#holdGas');
        await send('touchStart',gas,await point('#roadWheel'));
        await send('touchMove',gas,await point('#roadWheel',45));
      }else await page.keyboard.down('ArrowRight');
      const exit=await page.evaluate(()=>advance(12));
      const name=phone?'phone':'desktop';console.log(name,{edge,exit});
      if(mode){
        assert(['before','after'].includes(mode));fs.mkdirSync('docs/review/curb',{recursive:true});
        await page.screenshot({path:`docs/review/curb/${name}-${mode}.jpg`,quality:88});
      }
      assert.deepEqual(errors,[]);assert(exit.steer>.8);
      if(mode==='before')assert(edge.blocked&&edge.v===0);
      else {
        assert(trace.every((p,i)=>!p.blocked&&Math.abs(p.gap+.35)<1e-6&&p.travel>(trace[i-1]?.travel||0)));
        assert(edge.travel>1.8&&exit.gap<-.6&&exit.travel>5&&exit.angle>0);
        await page.evaluate(()=>guards());
      }
      await page.close();
    }
  }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
