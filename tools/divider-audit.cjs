// node tools/divider-audit.cjs BASE_SHA OSM_WAYS_JSON OSM_BARRIER_TILE_DIR
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {readFileSync,readdirSync,mkdirSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const data=require('../public/kachiguda.json');
const {abs,hypot,floor,cos,sin,min,max}=Math;
const size=180;
const out='docs/review/divider-audit';
const json=p=>JSON.parse(readFileSync(p,'utf8'));
const point=(x,z)=>[data.origin[0]+x/data.east,data.origin[1]-z/111195];

function runtime(html){
 const from=html.indexOf('const undividedWays='),to=html.indexOf('function footprintIndex',from);
 assert(from>=0&&to>from,'find divider implementation');
 return new Function(`const {hypot,floor,abs,min,max}=Math,clamp=(t,a,b)=>max(a,min(b,t));
 ${html.slice(from,to)}
 ${html.match(/^function closestOn.*$/m)[0]}
 return {medianPieces,undividedWays,closestOn};`)();
}
function segment(id,a,[x,z],extra){
 const dx=x-a[0],dz=z-a[1];return {id,a,dx,dz,len:hypot(dx,dz),...extra};
}
const roads=data.roads.flatMap(([id,line,name,w,oneway,kind,restricted,,,properties])=>{
 const pts=line.map(p=>p.map(n=>n/10));
 return pts.slice(1).map((p,i)=>segment(id,pts[i],p,{name,w,oneway,kind,restricted,properties,divided:oneway}));
}).filter(s=>s.len>=.1);

function inventory({medianPieces,closestOn}){
 const pieces=new Map();
 for(const s of roads.filter(s=>s.oneway&&!s.restricted&&s.len>=3)){
  const [x,z]=s.a,nearby=roads.filter(k=>hypot(k.a[0]-x,k.a[1]-z)<s.len+k.len+24);
  for(let d=0;d<s.len;d+=110){
   for(const p of medianPieces(nearby,[s],x+s.dx*d/s.len,z+s.dz*d/s.len)){
    p.key=[...p.ways].sort((a,b)=>a-b).join('/');
    const start=closestOn(s,p.x,p.z),dx=s.dx/s.len,dz=s.dz/s.len;
    const pair=nearby.find(k=>{
     if(k.id!==p.ways[1]||abs(k.dx*dx+k.dz*dz)<k.len*.97)return false;
     const q=closestOn(k,start.x,start.z),across=(q.z-start.z)*dx-(q.x-start.x)*dz;
     return abs(across-2*start.d)<.0001&&q.d-across<.15;
    });
    p.direction=pair?(pair.dx*s.dx+pair.dz*s.dz<0?'opposite':'same'):'';
    pieces.set(key(p),p);
   }
  }
 }
 return pieces;
}
const key=p=>`${p.x.toFixed(4)}/${p.z.toFixed(4)}/${p.key}`;
const tile=p=>`${floor(p.x/size)}/${floor(p.z/size)}`;
const csv=rows=>rows.map(row=>row.map(value=>`"${String(value??'').replaceAll('"','""')}"`).join(',')).join('\n')+'\n';
function group(items,getKey){
 const groups=new Map();
 for(const item of items){const k=getKey(item);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(item)}
 return groups;
}
function inWard(p){
 const contains=ring=>{
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [x,z]=ring[i],[u,v]=ring[j];
   if((z>p.z*10)!==(v>p.z*10)&&p.x*10<(u-x)*(p.z*10-z)/(v-z)+x)inside=!inside;
  }
  return inside;
 };
 return data.ward.polygons.some(([outer,...holes])=>contains(outer)&&!holes.some(contains));
}
function barrierSegments(path){
 const names=readdirSync(path).filter(n=>n.endsWith('.json'));
 assert.equal(names.length,40,'all API map tiles are required');
 const ways=new Map(),nodes=new Map();
 for(const name of names)for(const e of json(join(path,name)))(e.type==='node'?nodes:ways).set(e.id,e);
 return [...ways.values()].filter(w=>['kerb','wall','fence','guard_rail','jersey_barrier','concrete_barrier'].includes(w.tags.barrier)
  ||w.tags['area:highway']==='traffic_island'||w.tags.traffic_calming==='island').flatMap(w=>{
   const pts=w.nodes.map(id=>nodes.get(id)).map(n=>[(n.lon-data.origin[0])*data.east,(data.origin[1]-n.lat)*111195]);
   return pts.slice(1).map((p,i)=>segment(w.id,pts[i],p,{tags:w.tags})).filter(s=>s.len>=.1);
  });
}
function renderSummary(before,after,owner,wayEvidence,barriers,closestOn){
 const all=[...before.values(),...[...after.values()].filter(p=>!before.has(key(p)))];
 const tiles=[...group(all,tile)].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}));
 const sites=new Map(tiles.map(([k],i)=>[k,`S${String(i+1).padStart(3,'0')}`]));
 const tileBarriers=tiles.map(([k])=>{
  const [x,z]=k.split('/').map(n=>n*size);
  return [k,barriers.filter(s=>s.a[0]>=x-s.len-2&&s.a[0]<=x+size+s.len+2&&s.a[1]>=z-s.len-2&&s.a[1]<=z+size+s.len+2)];
 });
 const siteBarriers=new Map(tileBarriers);
 const pairs=[...group(all,p=>p.key)].sort(([a],[b])=>a.localeCompare(b,'en',{numeric:true}));
 const rows=[['OSM way A','OSM way B','Name or class A','Name or class B','OSM oneway A','OSM oneway B','Sampled relative direction','Owner #116 excludes',
  'Baseline samples (without owner exclusions)','Candidate samples','Changed samples','Review sites','Standalone OSM way candidates (geometry only)','Explicit road tags']];
 const confirmed=[];
 for(const [id,ps] of pairs){
  const [a,b]=id.split('/').map(Number),wa=wayEvidence.get(a),wb=wayEvidence.get(b);
  assert(wa&&wb,`current OSM metadata is missing way ${!wa?a:b}`);
  const verified=new Map();
  for(const p of ps)for(const s of siteBarriers.get(tile(p))){
   if(abs(s.dx*cos(p.rot)-s.dz*sin(p.rot))<s.len*.9||closestOn(s,p.x,p.z).d>1.6)continue;
   if(!verified.has(s.id))verified.set(s.id,new Set());
   verified.get(s.id).add(p);
  }
  const matches=[...verified].filter(([,hits])=>hits.size>=3);
  for(const [way,hits] of matches)confirmed.push({id,way,total:hits.size,lost:[...hits].filter(p=>!after.has(key(p))).length});
  const raw=ps.filter(p=>before.has(key(p))),candidate=ps.filter(p=>after.has(key(p)));
  rows.push([a,b,wa.tags.name||wa.tags.highway,wb.tags.name||wb.tags.highway,wa.tags.oneway,wb.tags.oneway,
   [...new Set(ps.map(p=>p.direction||'undetermined'))].sort().join(' '),
   owner.has(a)||owner.has(b)?'yes':'',raw.length,candidate.length,ps.filter(p=>before.has(key(p))!==after.has(key(p))).length,
   [...new Set(ps.map(p=>sites.get(tile(p))))].sort().join(' '),matches.map(([w])=>w).join(' '),
   [wa,wb].flatMap(w=>Object.entries(w.tags).filter(([k])=>/divider|dual_carriageway|separation|median/.test(k))
    .map(([k,v])=>`${w.id}:${k}=${v}`)).join(' ')]);
 }
 writeFileSync(join(out,'inventory.csv'),csv(rows));
 writeFileSync(join(out,'sites.csv'),csv([['Site','Tile centre longitude','Tile centre latitude','Sheet','Includes Ward 80 samples','Before samples (after #116)','After samples','Mark OK or wrong','Observed divider or legal movement'],...tiles.map(([k,ps],i)=>{
  const [x,z]=k.split('/').map(n=>(Number(n)+.5)*size);
  const old=ps.filter(p=>before.has(key(p))&&!p.ways.some(w=>owner.has(w)));
  return [sites.get(k),...point(x,z).map(n=>n.toFixed(6)),floor(i/8)+1,ps.some(inWard)?'yes':'',old.length,ps.filter(p=>after.has(key(p))).length,'',''];
 })]));
 return {tiles,sites,pairs,confirmed};
}
function topDown(x,z,local,shown,focus){
 const line=(a,b,style)=>`<path d="M${a[0]-x} ${a[1]-z}L${b[0]-x} ${b[1]-z}" ${style}/>`;
 const endpoints=s=>[s.a,[s.a[0]+s.dx,s.a[1]+s.dz]];
 return `<svg viewBox="0 0 ${size} ${size}" aria-label="Top-down, north up">
 <rect width="${size}" height="${size}" fill="#17212d"/>
 <defs><marker id="arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="3" markerHeight="3" orient="auto"><path fill="#a4dfff" d="M0 0 8 4 0 8Z"/></marker></defs>
 ${local.map(s=>line(...endpoints(s),`stroke="${s.restricted?'#835e90':s.oneway?'#2c6895':'#4d6471'}" stroke-width="${s.w}"`)).join('')}
 ${local.filter(s=>s.oneway&&s.len>=9).map(s=>{
  const p=f=>[s.a[0]+s.dx*f,s.a[1]+s.dz*f];
  return line(p(.4),p(.56),'stroke="#a4dfff" stroke-width="1" marker-end="url(#arrow)"');
 }).join('')}
 ${shown.map(p=>`<circle cx="${p.x-x}" cy="${p.z-z}" r="1.55" fill="#ffd64d"/>`).join('')}
 <circle cx="${focus.x-x}" cy="${focus.z-z}" r="5" stroke="#fff" stroke-width="1" fill="none"/>
 <path d="M7 169h20" stroke="#fff"/><text x="7" y="165" fill="#fff" font-size="5">20 m</text>
 <text x="7" y="11" fill="#fff" font-size="7">N ↑</text></svg>`;
}
async function capture({tiles,sites},before,after,owner,range){
 const {chromium}=require('playwright-core');
 const server=require('node:http').createServer((req,res)=>{
  const data=req.url==='/kachiguda.json';
  res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
  res.end(readFileSync(data?'public/kachiguda.json':'public/index.html'));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',headless:true});
  const game=await browser.newPage({viewport:{width:600,height:340}}),paper=await browser.newPage({viewport:{width:1100,height:800}});
  const errors=[];game.on('pageerror',e=>errors.push(e.message));
  await game.goto(`http://127.0.0.1:${server.address().port}/`);
  await game.getByRole('button',{name:/Start ride/}).click();
  await game.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
  await game.evaluate(()=>{state='plan';medianPieces=()=>[];roughAreas=[];});
  const perSheet=8;
  for(let i=0;i<tiles.length;i+=perSheet){
   const sheet=1+i/perSheet;
   if(range&&(sheet<range[0]||sheet>range[1]))continue;
   const rows=[];
   for(const [id,ps] of tiles.slice(i,i+perSheet)){
    const [x,z]=id.split('/').map(n=>n*size),site=sites.get(id);
    const old=ps.filter(p=>before.has(key(p))&&!p.ways.some(w=>owner.has(w)));
    const current=ps.filter(p=>after.has(key(p)));
    const changed=old.filter(p=>!after.has(key(p)));
    const options=changed.length?changed:old.length?old:ps;
    const focus=options.reduce((a,b)=>hypot(a.x-x-size/2,a.z-z-size/2)<hypot(b.x-x-size/2,b.z-z-size/2)?a:b);
    const dir=[cos(focus.rot),-sin(focus.rot)],eyePoint=[focus.x+dir[1]*5-dir[0]*19,focus.z-dir[0]*5-dir[1]*19];
    const box=(s,pad)=>s.a[0]>=x-s.len-pad&&s.a[0]<=x+size+s.len+pad&&s.a[1]>=z-s.len-pad&&s.a[1]<=z+size+s.len+pad;
    const local=roads.filter(s=>box(s,6));
    const near=p=>hypot(p.x-focus.x,p.z-focus.z)<115;
    const scenes=[[...before.values()].filter(p=>near(p)&&!p.ways.some(w=>owner.has(w))),[...after.values()].filter(near)]
      .map(list=>list.map(p=>[...point(p.x,p.z),p.rot,p.stripe]));
    const drivers=await game.evaluate(({location,approach,scenes})=>{
     const [cx,cz]=worldPoint(location),[px,pz]=worldPoint(approach);
     trip.position=location;buildStreets(cx,cz);
     streetCar.visible=false;footTraffic.visible=false;
     roadSun.target.position.set(cx,0,cz);roadSun.position.set(cx+26,55,cz+32);
     eye.position.set(px,1.53,pz);eye.lookAt(cx,.58,cz);eye.fov=63;
     eye.aspect=innerWidth/innerHeight;eye.updateProjectionMatrix();
     return scenes.map(list=>{
      const group=new T.Group();
      for(const stripe of [0,1]){
       const matching=list.filter(p=>p[3]===stripe);
       const mesh=new T.InstancedMesh(cube,mat(stripe?0xe8a520:0x292b30),matching.length);
       matching.forEach(([lon,lat,rot],i)=>{
        const [x,z]=worldPoint([lon,lat]);
        dummy.position.set(x,.23,z);dummy.rotation.set(0,rot,0);dummy.scale.set(1.51,.44,.38);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
       });
       group.add(mesh);
      }
      streetScene.add(group);renderer.render(streetScene,eye);const img=renderer.domElement.toDataURL('image/jpeg',.82);
      streetScene.remove(group);group.children.forEach(m=>m.dispose());
      return img;
     });
    },{location:point(focus.x,focus.z),approach:point(...eyePoint),scenes});
    assert(drivers.every(image=>image.startsWith('data:image/jpeg')&&image.length>2000),`driver images at ${site}`);
    const where=point(focus.x,focus.z).map(n=>n.toFixed(6)).join(', ');
    rows.push(`<section><h2>${site} • ${where} • ${old.length} → ${current.length} samples <span>Owner: OK / Wrong __________</span></h2><div class="columns">${
     [old,current].map((shown,j)=>`<article>${topDown(x,z,local,shown,focus)}<img src="${drivers[j]}"/></article>`).join('')
    }</div></section>`);
   }
   await paper.setContent(`<html><style>
    *{box-sizing:border-box}body{font:15px Arial;margin:10px;background:#152130;color:#f6f7f9}h1,h2,p{margin:5px 0}
    h2{font-size:15px}span{float:right;font-weight:normal}.columns{display:flex;gap:8px}
    article{width:50%;display:flex;gap:5px}svg{width:182px;height:182px}img{width:350px;height:182px;object-fit:cover}
    section{border-top:1px solid #8196a5;padding:6px 0}header .columns b{width:50%}</style>
    <header><h1>Divider audit · sheet ${sheet} of ${Math.ceil(tiles.length/perSheet)}</h1>
    <p>Yellow: game divider · arrows: baked OSM direction · circle: camera target · purple: restricted · © OpenStreetMap contributors</p>
    <div class="columns"><b>Parent #125 · top-down / driver's view</b><b>Candidate · top-down / driver's view</b></div></header>
    ${rows.join('')}</html>`);
   await paper.screenshot({path:join(out,`sheet-${String(sheet).padStart(2,'0')}.jpg`),quality:83,fullPage:true});
   if(sheet===1)await paper.screenshot({path:join(out,'example.jpg'),quality:89,clip:{x:0,y:0,width:1100,height:305}});
   console.log(`Rendered sheet ${sheet}: ${rows.length} sites`);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close()}
}
async function main(){
 const [base,wayFile,barrierDir,mode,range]=process.argv.slice(2);
 assert(base&&wayFile&&barrierDir,'Usage: node tools/divider-audit.cjs BASE_SHA OSM_WAYS_JSON OSM_BARRIER_TILE_DIR [--capture [FIRST:LAST]]');
 const prior=runtime(execFileSync('git',['show',`${base}:public/index.html`],{encoding:'utf8'}));
 const owner=new Set(prior.undividedWays);prior.undividedWays.clear();
 const current=runtime(readFileSync('public/index.html','utf8'));
 const before=inventory(prior),after=inventory(current);
 const tags=new Map(json(wayFile).elements.map(w=>[w.id,w]));
 mkdirSync(out,{recursive:true});
 const summary=renderSummary(before,after,owner,tags,barrierSegments(barrierDir),current.closestOn);
 const {tiles,pairs,confirmed}=summary;
 console.log(`${pairs.length} union pairs, ${tiles.length} sites; ${before.size} historical samples, ${after.size} candidate samples`);
 console.log('Standalone barrier candidates:',JSON.stringify(confirmed));
 if(mode==='--capture')await capture(summary,before,after,owner,range?.split(':').map(Number));
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1});
