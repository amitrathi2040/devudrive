// #172 pose grid for one ordinary 98 m lane. Chrome and playwright-core; run from the repository root.
// node tools/lane-alignment.cjs            checks geometry and renders in memory
// node tools/lane-alignment.cjs --capture  also writes docs/review/lane-alignment/
const {chromium}=require('playwright-core');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const data=require('../public/kachiguda.json');
const out='docs/review/lane-alignment';
const capture=process.argv.includes('--capture');
const WAY=28110959,LENGTH=98,STEP=24.5;
// Public viewer query points from docs/provider-coverage.md (#207), metres along way B from its OSM start.
const published={0:[17.389916,78.490258],25:[17.389882,78.490491],50:[17.389827,78.490719],75:[17.389723,78.490927],100:[17.389611,78.491131]};
const {hypot,atan2,PI}=Math;
const toLonLat=([x,z])=>[data.origin[0]+x/data.east,data.origin[1]-z/111195];
const toXZ=([lon,lat])=>[(lon-data.origin[0])*data.east,(data.origin[1]-lat)*111195];

function lane(){
  const roads=data.roads.filter(r=>r[0]===WAY);
  assert.equal(roads.length,1,'way B is one packed line');
  const [,line,name,,oneway,kind,restricted]=roads[0];
  assert.equal(kind,'residential');assert.equal(oneway,0);assert.equal(restricted,0);assert.equal(name,'');
  return line.map(p=>p.map(v=>v/10));
}
function along(pts,d){
  for(let i=1,run=0;i<pts.length;i++){
    const [ax,az]=pts[i-1],[bx,bz]=pts[i],len=hypot(bx-ax,bz-az);
    if(run+len>=d-1e-9){const t=(d-run)/len;return {x:ax+(bx-ax)*t,z:az+(bz-az)*t,h:atan2(bx-ax,az-bz),edge:i-1}}
    run+=len;
  }
  throw Error(`Way B shorter than ${d} m`);
}
function inside(ring,x,z){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[u,v]=ring[j];if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)c=!c}return c}
// First building wall hit on a perpendicular ray, up to 30 m; null when the side is open.
function setback(x,z,h,side,rings){
  const dx=Math.cos(h)*side,dz=Math.sin(h)*side;
  for(let r=.5;r<=30;r+=.25){const px=x+dx*r,pz=z+dz*r;for(const b of rings)if(inside(b.ring,px,pz))return {m:+r.toFixed(2),id:b.id}}
  return null;
}
function grid(){
  const pts=lane(),rings=data.buildings.map(([id,ring])=>({id,ring:ring.map(p=>p.map(v=>v/10))}))
    .filter(b=>b.ring.some(([x,z])=>pts.some(([u,v])=>hypot(x-u,z-v)<160)));
  const poses=[];
  for(let d=0;d<=LENGTH+1e-9;d+=STEP){
    const p=along(pts,d),key=Object.keys(published).map(Number).reduce((a,b)=>Math.abs(b-d)<Math.abs(a-d)?b:a);
    const [lat,lon]=published[key],[qx,qz]=toXZ([lon,lat]);
    const query={metres:key,offset:+hypot(p.x-qx,p.z-qz).toFixed(1)};
    for(const direction of ['forward','reverse']){
      const h=direction==='forward'?p.h:p.h+PI;
      const [lonP,latP]=toLonLat([p.x,p.z]);
      poses.push({id:`B${String(Math.round(d)).padStart(3,'0')}${direction[0]}`,metres:d,direction,lat:+latP.toFixed(6),lon:+lonP.toFixed(6),
        bearing:+(((h*180/PI)%360+360)%360).toFixed(1),h,x:p.x,z:p.z,query,
        left:setback(p.x,p.z,h,-1,rings),right:setback(p.x,p.z,h,1,rings)});
    }
  }
  return poses;
}

async function prepare(){
  $('local').hidden=false;photoPanel=()=>{};
  await loadMapLibrary();await loadNeighborhood();
  city={on(){},jumpTo(){},querySourceFeatures:()=>[]};
  trip=routeSnapshot(localRides.find(r=>r[0]==='stationMarket'));
  const start=trip.points[0];
  Object.assign(trip,{east:111195*Math.cos(start[1]*Math.PI/180),position:start,walking:true,camera:1,look:0,stride:0,steer:0,travel:0,v:0,park:{x:-10000,z:-10000,h:0}});
  streetModels();streetFleet.forEach(t=>t.g.visible=false);clock=1;
}
function render({lon,lat,h}){
  Object.assign(trip,{position:[lon,lat],d:0,heading:h,loaded:false,lastBuild:-100});
  streetFrame();
  const canvas=renderer.domElement,probe=document.createElement('canvas').getContext('2d');
  probe.drawImage(canvas,0,0,32,32);
  const colors=new Set(new Uint32Array(probe.getImageData(0,0,32,32).data.buffer));
  const [x,z]=worldPoint([lon,lat]);
  if(!trip.loaded||!window.omittedText||colors.size<32||renderer.getContext().isContextLost()||
     eye.position.distanceTo(new T.Vector3(x,1.62,z))>.001||eye.rotation.y!==-h)throw Error('Invalid view');
  return canvas.toDataURL('image/jpeg',.88);
}
function sheet(poses,images){
  const xs=poses.map(p=>p.x),zs=poses.map(p=>p.z),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2,S=150;
  const local=data.buildings.map(([,ring])=>ring.map(p=>p.map(v=>v/10))).filter(r=>r.some(([x,z])=>hypot(x-cx,z-cz)<S*.8));
  const roads=data.roads.map(r=>r[1].map(p=>p.map(v=>v/10))).filter(l=>l.some(([x,z])=>hypot(x-cx,z-cz)<S));
  const P=([x,z])=>`${(x-cx+S/2).toFixed(1)},${(z-cz+S/2).toFixed(1)}`;
  const map=`<svg viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="#17212d"/>
    ${local.map(r=>`<polygon points="${r.map(P).join(' ')}" fill="#59636e"/>`).join('')}
    ${roads.map(l=>`<polyline points="${l.map(P).join(' ')}" fill="none" stroke="#2c6895" stroke-width="4"/>`).join('')}
    ${poses.filter(p=>p.direction==='forward').map(p=>`<circle cx="${(p.x-cx+S/2).toFixed(1)}" cy="${(p.z-cz+S/2).toFixed(1)}" r="2.6" fill="#ffd64d"/><text x="${(p.x-cx+S/2+3).toFixed(1)}" y="${(p.z-cz+S/2-3).toFixed(1)}" fill="#fff" font-size="6">${p.metres}</text>`).join('')}
    <path d="M6 ${S-6}h20" stroke="#fff"/><text x="6" y="${S-9}" fill="#fff" font-size="5">20 m</text><text x="6" y="10" fill="#fff" font-size="7">N ↑</text></svg>`;
  const cell=p=>`<figure><img src="${images.get(p.id)}"/><figcaption>${p.id} · ${p.metres} m · ${p.bearing}° · L ${p.left?p.left.m+' m':'open'} / R ${p.right?p.right.m+' m':'open'}</figcaption></figure>`;
  return `<html><style>*{box-sizing:border-box}body{margin:10px;background:#152130;color:#f6f7f9;font:14px Arial}h1{font-size:20px;margin:4px 0}p{margin:4px 0}
    .top{display:flex;gap:12px;align-items:flex-start}svg{width:300px;height:300px;flex:none}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
    figure{margin:0}img{width:100%;display:block}figcaption{font-size:12px;padding:2px 0}</style>
    <h1>#172 lane alignment · way 28110959, 0–98 m · game renders only</h1>
    <p>Walking height 1.62 m, label-free, no traffic. Left column: forward (OSM way order); right column: reverse, same spot. L/R = game wall setback from the centreline. Real views go beside these only once cleared. © OpenStreetMap contributors.</p>
    <div class="top">${map}<div class="grid">${poses.map(cell).join('')}</div></div></html>`;
}

async function main(){
  const poses=grid();
  assert.equal(poses.length,10,'five stations, two directions');
  for(const p of poses){
    assert(p.query.offset<6,`${p.id} is ${p.query.offset} m from the #207 query point for ${p.query.metres} m`);
    const twin=poses.find(q=>q.metres===p.metres&&q!==p);
    assert(Math.abs(((p.bearing-twin.bearing)%360+360)%360-180)<.2,`${p.id} reverse is 180° apart`);
  }
  for(let i=2;i<poses.length;i+=2)assert(Math.abs(hypot(poses[i].x-poses[i-2].x,poses[i].z-poses[i-2].z)-STEP)<.5,'even spacing on a near-straight lane');
  const browser=await chromium.launch({channel:'chrome'});
  const images=new Map();
  try{
    const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const req=route.request();
      if(req.url()==='http://localhost/')return route.fulfill({path:'public/index.html'});
      if(req.url()==='http://localhost/kachiguda.json')return route.fulfill({path:'public/kachiguda.json'});
      return ['script','stylesheet'].includes(req.resourceType())?route.continue():route.abort();
    });
    await page.addInitScript(()=>{
      window.omittedText=0;
      for(const m of ['fillText','strokeText'])CanvasRenderingContext2D.prototype[m]=()=>window.omittedText++;
      let seed=172;Math.random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32;
    });
    await page.goto('http://localhost/');
    await page.evaluate(prepare);
    for(const p of poses){
      const jpg=await page.evaluate(render,{lon:p.lon,lat:p.lat,h:p.h});
      assert(![...images.values()].includes(jpg),`${p.id} duplicates another view`);
      images.set(p.id,jpg);
    }
    assert.deepEqual(errors,[]);
    const open=poses.filter(p=>!p.left&&!p.right).length;
    console.table(poses.map(({id,bearing,lat,lon,query,left,right})=>({id,bearing,lat,lon,'query m':query.metres,'query offset m':query.offset,left:left?.m??'open',right:right?.m??'open'})));
    console.log(`#172 way ${WAY} 0–${LENGTH} m: ${poses.length} label-free poses rendered; ${open} with both sides open`);
    if(capture){
      fs.mkdirSync(out,{recursive:true});
      for(const [id,jpg] of images)fs.writeFileSync(`${out}/${id}.jpg`,Buffer.from(jpg.split(',')[1],'base64'));
      const ledger=poses.map(({id,metres,direction,lat,lon,bearing,query,left,right})=>({id,metres,direction,lat,lon,bearing,
        game:{file:`${id}.jpg`,eyeHeight:1.62,leftSetback:left,rightSetback:right},
        publicCoverage:{query:`${query.metres} m`,queryOffset:query.offset,googleStreetView:'official, Apr 2026 (viewed 2027-01-01, #207)',terms:'view only; no derivatives'},
        reference:{source:null,capturedOn:null,creator:null,licence:null,cameraOffsetM:null,bearingErrorDeg:null,heightM:null,heldOut:null,
          corners:null,wallSetbackLeftM:null,wallSetbackRightM:null,roofline:null,openings:null,uncertainty:null,verdict:'no cleared source'}}));
      fs.writeFileSync(`${out}/ledger.json`,JSON.stringify({way:WAY,segment:`0–${LENGTH} m`,pack:data.timestamp,poses:ledger},null,2)+'\n');
      const paper=await browser.newPage({viewport:{width:1100,height:800}});
      await paper.setContent(sheet(poses,images));
      await paper.screenshot({path:`${out}/sheet.jpg`,quality:85,fullPage:true});
    }
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
