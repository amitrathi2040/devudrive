// #172 acquisition and camera-pose plan for one ordinary 98 m lane: map geometry only, no imagery.
// node tools/lane-alignment.cjs          check the pose grid, ledger and README against the pack
// node tools/lane-alignment.cjs --write  rewrite docs/review/lane-alignment/ledger.json
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const data=JSON.parse(read('public/kachiguda.json'));
const WAY=28110959,JUNCTION_WAY=281764070,START=100,END=198,STATIONS=[100,125,150,175,198];
const {hypot,atan2,PI}=Math;
const toLonLat=([x,z])=>[data.origin[0]+x/data.east,data.origin[1]-z/111195];
const toXZ=([lon,lat])=>[(lon-data.origin[0])*data.east,(data.origin[1]-lat)*111195];
const road=id=>{const r=data.roads.filter(r=>r[0]===id);assert.equal(r.length,1,`way ${id} is one packed line`);return r[0]};

function lane(){
  const [,line,name,,oneway,kind,restricted]=road(WAY);
  assert.equal(kind,'residential');assert.equal(oneway,0);assert.equal(restricted,0);assert.equal(name,'');
  const pts=line.map(p=>p.map(v=>v/10)),run=[0];
  for(let i=1;i<pts.length;i++)run.push(run[i-1]+hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  return {pts,run};
}
function along({pts,run},d){
  const i=run.findIndex((r,k)=>k>0&&r>=d-1e-9);
  assert(i>0,`way ${WAY} shorter than ${d} m`);
  const [ax,az]=pts[i-1],[bx,bz]=pts[i],t=(d-run[i-1])/(run[i]-run[i-1]);
  return {x:ax+(bx-ax)*t,z:az+(bz-az)*t,h:atan2(bx-ax,az-bz)};
}
// Chainage of the closest point on the way to (x,z), and its distance from the centreline.
function project({pts,run},x,z){
  let best={d:Infinity};
  for(let i=1;i<pts.length;i++){
    const [ax,az]=pts[i-1],[bx,bz]=pts[i],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    const d=hypot(x-ax-dx*t,z-az-dz*t);
    if(d<best.d)best={d,chainage:run[i-1]+t*(run[i]-run[i-1])};
  }
  return best;
}
function inside(ring,x,z){let c=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[u,v]=ring[j];if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)c=!c}return c}
// First mapped footprint hit on a perpendicular ray, up to 30 m; null when the side is open.
function setback(x,z,h,side,rings){
  const dx=Math.cos(h)*side,dz=Math.sin(h)*side;
  for(let r=.5;r<=30;r+=.25){const px=x+dx*r,pz=z+dz*r;for(const b of rings)if(inside(b.ring,px,pz))return {m:+r.toFixed(2),building:b.id}}
  return null;
}
// #207 Google Street View query points and capture months for way B.
function published(){
  const rows=[...read('docs/provider-coverage.md').matchAll(/^\| B (\d+) \| \[([\d.]+),([\d.]+)\]\([^)]*\) \| (\w+) \| (\w+ \d{4}) \| (\d+) \|$/gm)];
  assert(rows.length>=14,'way B rows in docs/provider-coverage.md');
  return rows.map(([,m,lat,lon,result,month,dist])=>({metres:+m,lat:+lat,lon:+lon,result,month,panoToWayM:+dist}));
}

function plan(){
  const way=lane(),rings=data.buildings.map(([id,ring])=>({id,ring:ring.map(p=>p.map(v=>v/10))}))
    .filter(b=>b.ring.some(([x,z])=>way.pts.some(([u,v])=>hypot(x-u,z-v)<160)));
  assert.equal(END-START,98,'one 98 m section');
  // Way A ends on way B; its shared node is the section's alignment landmark.
  const a=road(JUNCTION_WAY)[1].map(p=>p.map(v=>v/10)),node=a.find(p=>way.pts.some(q=>q[0]===p[0]&&q[1]===p[1]));
  assert(node,'way 281764070 shares a node with way B');
  const junction=+way.run[way.pts.findIndex(q=>q[0]===node[0]&&q[1]===node[1])].toFixed(2);
  assert(junction>START&&junction<END,'junction lies inside the section');
  // Pilot recognition views on or next to this lane (docs/review/street-pilot).
  const key=JSON.parse(read('docs/review/street-pilot/key.json')).rows;
  const pilot=key.filter(r=>/way (28110959|281764070) /.test(r.segment)).map(r=>{
    const [x,z]=toXZ([r.lon,r.lat]);
    if(r.segment.includes(String(WAY))){
      const p=project(way,x,z);
      assert(p.chainage>=START&&p.chainage<=END&&p.d<2,`pilot view ${r.file} lies on this section`);
      return {file:r.file,segment:r.segment,wayM:+p.chainage.toFixed(1),sectionM:+(p.chainage-START).toFixed(1)};
    }
    return {file:r.file,segment:r.segment,fromJunctionM:+hypot(x-node[0],z-node[1]).toFixed(1)};
  });
  assert.equal(pilot.filter(p=>'sectionM' in p).length,2,'one pilot pair on this section');
  const coverage=published(),poses=[];
  for(const [i,d] of STATIONS.entries()){
    if(i)assert(Math.abs(d-STATIONS[i-1]-25)<=2,'roughly 25 m spacing');
    const p=along(way,d),q=coverage.reduce((a,b)=>Math.abs(b.metres-d)<Math.abs(a.metres-d)?b:a),[qx,qz]=toXZ([q.lon,q.lat]);
    const offset=+hypot(p.x-qx,p.z-qz).toFixed(1);
    assert(offset<3,`P${i} is ${offset} m from the #207 query point B ${q.metres}`);
    assert.equal(q.result,'official');assert.equal(q.month,'Apr 2026');
    const [lon,lat]=toLonLat([p.x,p.z]);
    for(const direction of ['forward','reverse']){
      const h=direction==='forward'?p.h:p.h+PI;
      poses.push({id:`P${i}${direction==='forward'?'+':'-'}`,station:`P${i}`,sectionM:d-START,wayM:d,direction,
        lat:+lat.toFixed(6),lon:+lon.toFixed(6),bearing:+(((h*180/PI)%360+360)%360).toFixed(1),
        scoreFrontage:!(i===0&&direction==='reverse')&&!(i===STATIONS.length-1&&direction==='forward'),
        game:{leftSetback:setback(p.x,p.z,h,-1,rings),rightSetback:setback(p.x,p.z,h,1,rings)},
        publicCoverage:{query:`B ${q.metres}`,queryOffsetM:offset,googleStreetView:`${q.result}, ${q.month}, pano ${q.panoToWayM} m from way (viewed 2027-01-01, #207)`,terms:'view only; no copies, tracing or derivatives'},
        reference:{source:null,capturedOn:null,creator:null,licence:null,cameraOffsetAlongM:null,cameraOffsetLateralM:null,bearingErrorDeg:null,
          heightM:null,pitchDeg:null,horizontalFovDeg:null,heldOut:null,corners:null,wallSetbackLeftM:null,wallSetbackRightM:null,
          roofline:null,openings:null,uncertainty:null,verdict:'no cleared source'}});
    }
  }
  for(let i=0;i<poses.length;i+=2)assert(Math.abs(((poses[i].bearing-poses[i+1].bearing)%360+360)%360-180)<.2,'reverse is 180° from forward');
  return {way:WAY,section:`${START}–${END} m from the west end, stored node order`,pack:data.timestamp,
    junction:{way:JUNCTION_WAY,wayM:junction,sectionM:+(junction-START).toFixed(2)},pilot,poses};
}

const ledger=plan(),file='docs/review/lane-alignment/ledger.json',text=JSON.stringify(ledger,null,2)+'\n';
if(require.main===module&&process.argv.includes('--write'))fs.writeFileSync(path.join(root,file),text);
assert.equal(read(file),text,`${file} is stale; run node tools/lane-alignment.cjs --write`);
const doc=read('docs/review/lane-alignment/README.md');
for(let i=0;i<ledger.poses.length;i+=2){
  const f=ledger.poses[i],r=ledger.poses[i+1];
  assert(doc.includes(`| ${f.station} | ${f.sectionM} / ${f.wayM} | ${f.lat}, ${f.lon} | ${f.bearing}° / ${r.bearing}° |`),`README row for ${f.station}`);
}
assert(!fs.readdirSync(path.join(root,'docs/review/lane-alignment')).some(f=>/\.(jpe?g|webp)$/i.test(f)),'plan only: no photographs or renders');
console.log(`#172 lane plan: way ${WAY} ${ledger.section}, ${ledger.poses.length} poses, junction at ${ledger.junction.sectionM} m, pilot ${ledger.pilot.filter(p=>'sectionM' in p).map(p=>p.file).join('/')} inside; no cleared source at any pose.`);
