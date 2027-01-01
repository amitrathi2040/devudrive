// Run from the repo root with Chrome and playwright-core. See docs/signals.md.
const {chromium}=require('playwright-core');
const {mkdirSync,writeFileSync}=require('node:fs');
const assert=require('node:assert/strict');

async function audit({moving,capture,focus}){
  $('local').hidden=true;
  const data=await loadNeighborhood();
  const origin=[78.498936,17.38936];
  city={on(){},jumpTo(){},querySourceFeatures:()=>[]};
  const r=trip={roam:true,points:[origin],distances:[0],length:0,turns:[],position:origin,
    east:111195*Math.cos(origin[1]*Math.PI/180),d:0,camera:1,steer:0,v:0,travel:0,loaded:true};
  streetModels();
  const car=streetFleet[0];
  streetFleet=[car];
  const project=nearbyData(r).project;
  const nodes=data.places.filter(p=>p[4]==='traffic_signals');
  const key=([x,z])=>`${Math.round(x*10)}:${Math.round(z*10)}`;
  const mapped=new Set(nodes.map(p=>key(project(p))));
  const rows=[];
  const photos=[];
  if(moving){
    streetFleet=[];car.g.visible=false;
    Object.assign(r,{explore:true,gear:1,left:false,right:false,history:[],refresh:Infinity});
  }
  function check(ok,reason){if(!ok)throw Error(`${rows.length+1}: ${reason}`)}

  // Count pixels attributable to this lens alone, including depth testing.
  function visiblePixels(lens){
    const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    const p=lens.position.clone().project(eye);
    const x=Math.max(0,Math.min(w-64,Math.round((1+p.x)*w/2)-32));
    const y=Math.max(0,Math.min(h-64,Math.round((1+p.y)*h/2)-32));
    function sample(){
      const bytes=new Uint8Array(64*64*4);
      gl.readPixels(x,y,64,64,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      return bytes;
    }
    const on=sample();
    const trim=moving&&$('cockpit').getContext('2d').getImageData(0,0,innerWidth,innerHeight).data;
    lens.visible=false;
    renderer.render(streetScene,eye);
    const off=sample();
    lens.visible=true;
    let pixels=0;
    for(let i=0;i<on.length;i+=4){
      if(on[i]>200&&on[i+1]<90&&on[i+2]<90&&on[i]-off[i]>50){
        const u=(x+i/4%64+.5)*innerWidth/w,v=(h-y-Math.floor(i/256)-.5)*innerHeight/h;
        if(!moving||!trim[(Math.floor(v)*innerWidth+Math.floor(u))*4+3])pixels++;
      }
    }
    return pixels;
  }

  function stop(edge,x,z,shift){
    if(!edge)return 'no edge';
    r.x=x+60;r.z=z+60;
    streetCar.position.set(r.x,0,r.z);
    const distance=Math.min(15,edge.len),off=Math.min(1.65,edge.w*.24);
    Object.assign(car,{edge,progress:edge.len-distance,v:5,speed:5,yieldUntil:0});
    car.g.position.set(x-edge.dx*distance+edge.dz*off,.05,z-edge.dz*distance-edge.dx*off);
    car.g.rotation.y=-Math.atan2(edge.dx,-edge.dz);
    car.g.visible=true;
    clock=31-shift;
    let held;
    for(let i=0;i<150;i++){
      clock+=1/30;roamingTraffic(r,1/30);
      check(car.edge===edge&&car.g.visible&&car.progress<edge.len,'crossed or lost on red');
      if(i===119)held=car.progress;
    }
    const gap=edge.len-car.progress;
    const stopLine=Math.min(distance,car.plan?.signal?Math.max(3,car.plan.radius):3);
    check(car.v===0&&car.progress===held&&gap>=stopLine-.1&&gap<=stopLine+.5,'red stop gap '+gap);
    clock=47-shift;
    for(let i=0;i<15;i++){clock+=1/30;roamingTraffic(r,1/30)}
    check(car.edge===edge&&car.v>0&&edge.len-car.progress<gap,'no green restart');
    return gap.toFixed(2);
  }
  // #216: OSM node 3158856616 (Chaderghat Rotary) is tagged traffic_signals=yes on no way, so its approaches are unknown.
  // Render no head or phase for it and don't snap it to the junction 10.6 m away.
  {
    const rotary=worldPoint([78.4916175,17.3777566]);
    check(!nodes.some(p=>p[5].id===3158856616||Math.hypot(...project(p).map((v,i)=>v-rotary[i]))<60),'signal fabricated at Chaderghat Rotary');
    r.position=[78.4916175,17.3777566];buildStreets(...rotary);
    check(!(streetLights.get(r.placeNodes)||[]).some(l=>l.lenses.some(m=>Math.hypot(m.position.x-rotary[0],m.position.z-rotary[1])<60)),'head rendered at Chaderghat Rotary');
  }

  for(const node of nodes){
    const id=node[5].id,[x,z]=project(node),k=key([x,z]);
    if(focus&&id!==10727855887)continue;
    r.position=[r.points[0][0]+x/r.east,r.points[0][1]-z/111195];
    buildStreets(x,z);
    const lights=streetLights.get(r.placeNodes)||[];
    check(lights.every(l=>mapped.has(l.key)),'unmapped head');
    const remaining=lights.filter(l=>l.key===k);
    check(remaining.length,`no head at ${id}`);
    // Derive incoming directions from packed way vertices, independently of the scene graph.
    for(const [way,line,,width,oneway] of data.roads){
      if(focus&&way!==280699549)continue;
      for(let i=0;i<line.length;i++){
        if(line[i][0]!==node[0]||line[i][1]!==node[1])continue;
        for(const j of oneway?[i-1]:[i-1,i+1]){
          if(!line[j])continue;
          const [a,b]=project(line[j]),len=Math.hypot(x-a,z-b);
          if(len<.1)continue;
          const dx=(x-a)/len,dz=(z-b)/len;
          const matches=l=>Math.hypot(l.dx-dx,l.dz-dz)<1e-6;
          const index=remaining.findIndex(matches);
          check(index>=0,`missing ${id}/${way}`);
          const [light]=remaining.splice(index,1);
          const distance=Math.min(15,len),off=Math.min(1.65,width*.24);
          check(light.lenses.length===3&&light.lenses.every(l=>l.parent===district&&l.visible&&
            Math.hypot(l.position.x-x,l.position.z-z)<9),'detached or displaced lenses');
          const shift=Math.abs(dx)>Math.abs(dz)?15:0;
          for(const [time,lit] of [[47,2],[58,1],[61,0]]){
            clock=time-shift;animateFootTraffic(r);
            check(light.lenses.every((l,n)=>l.material===(n===lit?litLenses[n]:mat(0x292f34))),'wrong aspect');
          }
          if(moving){
            // Start from the driver's lane; if a mapped footprint covers it, the nearest clear pose on the same carriageway.
            const {w:carW,d:carD}=streetCar.userData,h=Math.atan2(dx,-dz),start=Math.min(5,len),edgeOff=width/2-carW/2;
            const clear=o=>[0,.6,1.2].every(t=>footprintClear(r.solidAt,x-dx*(start-t)+dz*o,z-dz*(start-t)-dx*o,h,carW+.3,carD+.3,.2));
            let lane=null;for(let o=off;o>=-edgeOff-1e-9;o-=.05)if(clear(o)){lane=+o.toFixed(2);break}
            check(lane!==null,`no clear pose on the carriageway ${id}/${way}`);
            for(const night of [false,true]){
              save.night=night;clock=61-shift;
              r.x=x-dx*start+dz*lane;r.z=z-dz*start-dx*lane;
              r.heading=Math.atan2(dx,-dz);r.tilePos=[r.x,r.z];r.v=4;r.travel=0;
              const samples=[];
              for(let frame=0;frame<3;frame++){
                clock+=.1;driveTrip(.1);
                check(r.v>0&&r.travel>frame*.3,`blocked ${id}/${way}`);
                if(capture&&way===(focus?280699549:313336425)&&frame===2){
                  const canvas=document.createElement('canvas');canvas.width=innerWidth;canvas.height=innerHeight;
                  for(const name of ['world','cockpit'])canvas.getContext('2d').drawImage($(name),0,0,innerWidth,innerHeight);
                  photos.push(canvas.toDataURL('image/jpeg',.93).split(',')[1]);
                }
                samples.push(visiblePixels(light.lenses[0]));
              }
              rows.push({id,way,night,pixels:Math.min(...samples),lane,off:+off.toFixed(2)});
            }
            continue;
          }
          r.x=x-dx*distance+dz*off;r.z=z-dz*distance-dx*off;
          r.position=[origin[0]+r.x/r.east,origin[1]-r.z/111195];
          r.heading=Math.atan2(dx,-dz);r.tilePos=[r.x,r.z];car.g.visible=false;
          streetFrame();
          const pixels=visiblePixels(light.lenses[0]);
          const edge=r.edges.find(e=>e.next===k&&matches(e)&&Math.abs(e.len-len)<.01);
          if(id===10727855887&&way===280699549){
            const segment=r.mapStreets.find(s=>s.id===way&&Math.abs(s.len-len)<.01);
            const building=data.buildings.find(b=>b[0]===357141045);
            check(i===0&&j===1,'unexpected incoming direction');
            check(segment&&!segment.oneway&&!segment.restricted&&segment.w>=4,'unexpected approach eligibility');
            check(building&&laneThroughBuilding(footprintIndex([building[1].map(project)]),segment,[a,b],dx,dz,off),'mapped overlap changed');
            check(!edge&&laneThroughBuilding(r.solidAt,segment,[a,b],dx,dz,off),'approach collision or AI edge changed');
          }
          rows.push({id,way,metres:distance.toFixed(1),pixels,stop:stop(edge,x,z,shift)});
        }
      }
    }
    if(!focus)check(!remaining.length,`extra heads at ${id}`);
  }
  return {nodes:nodes.length,rows,photos};
}

async function main(){
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{
    const moving=process.argv.includes('--moving'),capture=process.argv.includes('--capture'),focus=process.argv.includes('--approach-228');
    const arg=process.argv.indexOf('--baseline'),baseline=arg!==-1;
    const html=baseline&&require('node:child_process').execFileSync('git',['show',`${process.argv[arg+1]}:public/index.html`]);
    async function run(phone){
    const page=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1280,height:800},isMobile:phone,hasTouch:phone});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('http://localhost/**',require('./game-fixture.cjs').gameRoute({'/':html}));
    await page.goto('http://localhost/');
    const {nodes,rows,photos}=await page.evaluate(audit,{moving,capture,focus});
    assert.deepEqual(errors,[]);
    await page.close();
    if(moving){
      const device=phone?'phone':'desktop';
      assert(nodes>=20&&(focus?rows.length===2:rows.length>=64));
      const out=focus?'docs/review/signal-228':'docs/review/signal-views';
      if(capture)mkdirSync(out,{recursive:true});
      for(const [i,time] of ['day','night'].entries()){
        const views=rows.filter(r=>r.night===!!i);
        console.log(device,time,views.filter(r=>r.pixels>=10).length,'/',views.length,'visible throughout'+(focus?` from ${views[0].lane} m (lane ${views[0].off} m)`:''));
        if(capture)writeFileSync(`${out}/${device}-${time}${focus?'-after':baseline?'-before':'-after'}.jpg`,Buffer.from(photos[i],'base64'));
      }
      if(!baseline)assert.deepEqual(rows.filter(r=>r.pixels<10),[]);
      // #228: the mapped facade of building 357141045 covers the left lane, so this approach starts on the clear side.
      for(const r of rows.filter(r=>r.id===10727855887&&r.way===280699549))assert(r.lane<r.off&&r.lane>=-2.7,`#228 pose ${r.lane}`);
      assert(rows.filter(r=>r.lane!==r.off).every(r=>r.id===10727855887&&r.way===280699549),'only #228 needed a clear pose');
      return;
    }
    console.table(rows);
    const summary=`${nodes} nodes | ${rows.length} phase cycles | ${rows.filter(r=>r.pixels>=10).length} red visible | ${rows.filter(r=>r.stop!=='no edge').length} AI stops + restarts`;
    console.log(summary);
    if(process.argv.includes('--capture')){
      const out='docs/review/signals';
      mkdirSync(out,{recursive:true});
      const report=await browser.newPage({viewport:{width:850,height:1000}});
      await report.setContent(`<style>body{background:#102035;color:white;font:18px monospace;margin:28px}
        table{width:100%;font:17px monospace;text-align:right;border-collapse:collapse}
        th,td{padding:3px 8px}tr:nth-child(even){background:#1c344f}th,b{color:#88f7d7}.gap{color:#ffc56b}</style>
        <b>Explore / signal audit · Chrome ${browser.version()} · 1280 × 800</b>
        <p>${summary}</p><table><tr><th>OSM node</th><th>Incoming way</th><th>View m</th><th>Red px</th><th>Stop m</th></tr>
        ${rows.map(r=>`<tr><td>${r.id}</td><td>${r.way}</td><td>${r.metres}</td>
          <td class="${r.pixels<10?'gap':''}">${r.pixels}</td><td class="${Number(r.stop)>=3?'':'gap'}">${r.stop}</td></tr>`).join('')}</table>
        <p>© OpenStreetMap contributors · Simulated heads, timing and traffic</p>`);
      await report.screenshot({path:`${out}/output.png`,fullPage:true});
    }
    assert(nodes>=20&&(focus?rows.length===1:rows.length>=32));
    for(const r of rows){
      assert(r.pixels>=10,`visibility gap: ${r.id}/${r.way}`);
      assert(r.stop!=='no edge'||(r.id===10727855887&&r.way===280699549),`new AI gap: ${r.id}/${r.way}`);
    }
    }
    await run(false);
    if(moving)await run(true);
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
