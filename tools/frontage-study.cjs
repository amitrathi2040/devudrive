// Chrome, playwright-core. Capture a public Station Road view without provider pixels.
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const capture=process.argv.includes('--capture');
async function inspect(){
  $('local').hidden=false;photoPanel=()=>{};
  await loadMapLibrary();const pack=await loadNeighborhood();
  city={on(){},jumpTo(){},querySourceFeatures:()=>[]};
  trip=routeSnapshot(localRides.find(r=>r[0]==='stationMarket'));
  const position=[pack.origin[0]+2678.6/pack.east,pack.origin[1]+1091.6/111195];
  Object.assign(trip,{east:111195*Math.cos(trip.points[0][1]*Math.PI/180),position,
    walking:true,camera:1,look:0,stride:0,steer:0,travel:0,v:0,heading:Math.atan2(-6.1,15.3),
    park:{x:-10000,z:-10000,h:0}});
  streetModels();streetFleet.forEach(t=>t.g.visible=false);clock=1;
  const id=353822563,study=frontageStudies.get(id);
  function frame(){
    trip.loaded=false;trip.lastBuild=-100;streetFrame();
    const board=district.children.find(o=>o.userData.osmBuilding===id);
    if(!trip.loaded||!board)throw Error('Mapped hospital missing');
    return {height:board.position.y,solid:trip.solid.length,props:trip.boardPosts.length,
      jpg:renderer.domElement.toDataURL('image/jpeg',.9).split(',')[1]};
  }
  frontageStudies.delete(id);const before=frame();
  frontageStudies.set(id,{...study,occupant:-1});const stale=frame();
  frontageStudies.set(id,{...study,edge:[0,0,1,1]});const moved=frame();
  frontageStudies.set(id,study);const after=frame();
  return {before,after,stale:stale.height,moved:moved.height};
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const [name,width,height] of [['desktop',1280,720],['phone',390,844]]){
      const page=await browser.newPage({viewport:{width,height}}),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>{
        const req=route.request();
        if(req.url()==='http://localhost/')return route.fulfill({path:'public/index.html'});
        if(req.url()==='http://localhost/kachiguda.json')return route.fulfill({path:'public/kachiguda.json'});
        return ['script','stylesheet'].includes(req.resourceType())?route.continue():route.abort();
      });
      await page.goto('http://localhost/');
      const {before,after,stale,moved}=await page.evaluate(inspect);
      assert.equal(before.height,2.72);assert.equal(stale,before.height);assert.equal(moved,before.height);
      assert(after.height>before.height);assert.equal(after.solid,before.solid);assert.equal(after.props,before.props);
      assert(after.jpg!==before.jpg);assert.deepEqual(errors,[]);
      if(capture){
        const out='docs/review/frontage-study';fs.mkdirSync(out,{recursive:true});
        for(const [stage,frame] of Object.entries({before,after}))fs.writeFileSync(`${out}/${name}-${stage}.jpg`,Buffer.from(frame.jpg,'base64'));
      }
      console.log(name,'matched frontage; stale occupant / edge fallback passed');await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
