const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('public/index.html','utf8');
const code=html.slice(html.indexOf('function trafficFits('),html.indexOf('// Minimum separating vector'));
const roll=html.slice(html.indexOf('function rollWheels('),html.indexOf('function removeCar('));
const ctx=vm.createContext({Math});
vm.runInContext(`
 const {min,max,hypot,abs,floor}=Math;
 const clamp=(n,a,b)=>max(a,min(b,n)),rand=()=>0;
 let clock=0,red=false,hit=false;
 const redLightAhead=()=>red,trafficBlocked=()=>hit;
 const footprintClear=()=>true;
 const PI=Math.PI,mod=(a,b)=>((a%b)+b)%b,angle=a=>mod(a+PI,2*PI)-PI;
 ${roll}
 const streetCar={position:{x:-100,z:-100},userData:{w:2,d:4}};
 let streetFleet=[];
 ${code}
 const edge=(x,z,dx,dz,len=40)=>({start:[x,z],dx,dz,len,w:8,next:'junction'});
 const start=edge(0,0,0,-1),left=edge(0,-40,-1,0),right=edge(0,-40,1,0),straight=edge(0,-40,0,-1);
`,ctx);
const run=s=>vm.runInContext(s,ctx);
for(const startClock of [.05,.65,.75,.95])for(const side of [-1,1]){
 const result=run(`(()=>{
  const lead=edge(0,0,0,-1),short=edge(0,-40,0,-1,6),exit=edge(0,-46,${side},0);
  lead.next='short';short.next='turn';exit.next='end';
  clock=${startClock};
  const lamps=[0,0],blink=lamps.map((_,i)=>({color:{set:value=>lamps[i]=value}}));
  const p={x:-1.65,z:-37,set(x,y,z){this.x=x;this.z=z}};
  const g={visible:true,position:p,rotation:{y:0},userData:{w:1.7,d:4,wheels:[],blink,brake:{color:{set(){}}}}};
  const t={edge:lead,progress:37,v:6,speed:6,g};
  const r={x:0,z:-40,edges:[lead,short,exit],links:new Map([['short',[short]],['turn',[exit]]])};
  streetFleet=[t];
  let firstFlash=null,firstSteer=null,maxYaw=0,maxMove=0,cancelled=false;
  for(let i=0;i<480;i++){
   const {x,z}=p,yaw=g.rotation.y;
   clock+=1/60;roamingTraffic(r,1/60);
   if(lamps[${side===1?1:0}]===0xffb000&&firstFlash===null)firstFlash=clock;
   if(Math.abs(g.rotation.y)>.002&&firstSteer===null)firstSteer=clock;
   maxYaw=max(maxYaw,abs(g.rotation.y-yaw));maxMove=max(maxMove,hypot(p.x-x,p.z-z));
   if(t.edge===exit&&!t.turn&&lamps.every(l=>l===0x613319)){cancelled=true;break}
   if(!g.visible||lamps[${side===1?0:1}]===0xffb000)break;
  }
  return {firstFlash,firstSteer,maxYaw,maxMove,cancelled,seconds:clock-firstSteer};
 })()`);
 if(process.argv.includes('--short-report'))console.log(JSON.stringify({startClock,side,...result}));
 assert(result.firstFlash!==null&&result.firstSteer-result.firstFlash>=.25,'Correct indicator must visibly lead steering by at least 250 ms');
 assert(result.seconds>=2.7&&result.seconds<3.6,'Short turn should take about three seconds from steering to cancellation');
 assert(result.cancelled&&result.maxYaw<.085&&result.maxMove<.2,'Turn must follow a continuous curve and cancel its indicator');
}
assert.equal(run('trafficTurn(start,left).signal'),-1);
assert.equal(run('trafficTurn(start,right).signal'),1);
assert.equal(run('trafficTurn(start,straight).signal'),0);
assert.equal(run('trafficTurn(edge(0,0,0,-1,2),right)'),null,'Reject a turn too tight for its lane offset');
run(`
 const bus={w:2.5,d:9.6,type:10},car={w:1.7,d:4};
 const wide=edge(0,0,0,-1),narrow={...right,w:6.99},tight=edge(0,-40,1,0,20);
`);
assert.equal(run('trafficFits(narrow,bus)'),false,'Bus needs at least 7 m of road clearance');
assert.equal(run('trafficFits({...narrow,w:7},bus)'),true,'Bus clearance boundary is inclusive');
assert.equal(run('trafficFits(narrow,car)'),true,'A narrow street remains usable by smaller vehicles');
assert.equal(run('trafficFits({...wide,properties:{bus:"no"}},bus)'),false,'Mapped bus restrictions are respected');
assert.equal(run('trafficFits({...wide,properties:{bus:"no"}},car)'),true,'A bus restriction does not prohibit cars');
assert.equal(run('trafficTurn(wide,narrow,bus)'),null,'Bus cannot plan a turn into a narrow lane');
assert.equal(run('trafficTurn(wide,tight,bus)'),null,'Bus cannot take a corner with less than 10 m radius');
assert.equal(run('trafficTurn(wide,right,bus).radius'),12,'Bus uses its larger turning envelope');
for(const direction of ['left','right','straight']){
 run(`
  clock=0;red=false;hit=false;
  var lamps=[0,1].map(()=>({color:{value:0,set(v){this.value=v}}}));
  var position={x:-1.65,z:-19,set(x,y,z){this.x=x;this.z=z}};
  var t={edge:start,progress:19,v:6,speed:6,g:{visible:true,position,rotation:{y:0},userData:{w:1.7,d:4,wheels:[],blink:lamps,brake:{color:{set(){}}}}}};
  var r={x:0,z:-19,edges:[start],links:new Map([['junction',[${direction}]]])};
  streetFleet=[t];
 `);
 run('roamingTraffic(r,.1);clock+=.1;roamingTraffic(r,.1)');
 assert.equal(run('t.plan.next=== '+direction),true,'Outgoing edge is selected before the junction');
 if(direction!=='straight'){
  run('clock=.2;roamingTraffic(r,.1)');
  assert.equal(run(`lamps[${direction==='left'?0:1}].color.value`),0xffb000,'Correct indicator flashes on approach');
  assert.equal(run(`lamps[${direction==='left'?1:0}].color.value`),0x613319);
  run('clock=.8;roamingTraffic(r,.1)');
  assert.equal(run(`lamps[${direction==='left'?0:1}].color.value`),0x613319,'Indicator has an off phase');
 }
 let previous=run('({x:position.x,z:position.z,h:t.g.rotation.y})'),entered=false,maxStep=0,maxRotation=0,curveSteps=0;
 for(let i=0;i<300;i++){
  run('clock+=.1;roamingTraffic(r,.1)');
  const now=run('({x:position.x,z:position.z,h:t.g.rotation.y,edge:t.edge===start,turn:!!t.turn,curve:!!t.turn||t.edge===start&&t.progress>start.len-t.plan.radius})');
  maxStep=Math.max(maxStep,Math.hypot(now.x-previous.x,now.z-previous.z));
  maxRotation=Math.max(maxRotation,Math.abs(Math.atan2(Math.sin(now.h-previous.h),Math.cos(now.h-previous.h))));
  previous=now;
  if(now.curve)curveSteps++;
  if(!now.edge)entered=true;
  if(entered&&!now.turn)break;
 }
 assert(entered,`${direction}: entered outgoing edge`);
 if(process.argv.includes('--short-report'))console.log(direction,{seconds:curveSteps/10,maxRotation});
 if(direction!=='straight')assert(curveSteps>=34&&curveSteps<=40,`${direction}: 16 m curve timing (${curveSteps/10} s)`);
 assert(maxStep<1,`${direction}: no position jump (${maxStep})`);
 assert(maxRotation<.25,`${direction}: no sudden rotation (${maxRotation})`);
 run('clock+=.1;roamingTraffic(r,0)');
 assert.equal(run('lamps[0].color.value'),0x613319);
 assert.equal(run('lamps[1].color.value'),0x613319);
}
run(`
 t.edge=start;t.progress=39.9;t.plan=trafficTurn(start,right);t.turn=null;t.v=3;
 position.set(-1.65,0,-39.9);t.g.rotation.y=0;t.g.visible=true;hit=true;
 roamingTraffic(r,.1);
`);
assert.equal(run('t.edge===start && t.progress===39.9 && t.turn===null && t.plan.next===right && t.v===0'),true,'Collision rolls back the full turn state');
run(`
 hit=false;red=true;t.edge=start;t.progress=24;t.plan=trafficTurn(start,right);t.turn=null;t.v=0;
 position.set(-1.65,0,-24);t.g.rotation.y=0;t.g.visible=true;
 for(let i=0;i<30;i++){clock+=.1;roamingTraffic(r,.1)}
`);
assert.equal(run('t.progress===24 && t.plan.next===right && t.v===0'),true,'A red light preserves the planned turn');
run(`
 red=false;const tiny=edge(0,-40,0,-1,.6),after=edge(0,-40.6,0,-1,40);
 tiny.next='tiny';start.next='first';after.next='end';
 r.links=new Map([['first',[tiny]],['tiny',[after]]]);
 t.edge=start;t.progress=39.8;t.plan=trafficTurn(start,tiny);t.turn=null;t.v=6;
 position.set(-1.65,0,-39.8);t.g.rotation.y=0;t.g.visible=true;
 for(let i=0;i<12;i++){clock+=.1;roamingTraffic(r,.1)}
`);
assert.equal(run('t.edge===after && t.g.visible'),true,'Short straight edges remain traversable');
run(`
 start.next='junction';r.links=new Map([['junction',[straight]]]);
 const stop={x:-3.5,z:-20};r.busStops=[stop];t.g.userData.type=10;
 t.edge=start;t.progress=12;t.plan=null;t.turn=null;t.v=6;t.served=null;t.yieldUntil=0;
 position.set(-1.65,0,-12);t.g.rotation.y=0;t.g.visible=true;
 var stoppedAt=null;for(let i=0;i<60&&!stoppedAt;i++){clock+=.1;roamingTraffic(r,.1);if(t.served===stop)stoppedAt={progress:t.progress,clock}}
 var parked=t.progress;for(let i=0;i<30;i++){clock+=.1;roamingTraffic(r,.1)}
 var held=t.progress===parked;for(let i=0;i<50;i++){clock+=.1;roamingTraffic(r,.1)}
`);
assert.equal(run('stoppedAt&&stoppedAt.progress>12&&stoppedAt.progress<21'),true,'A bus pulls up at a mapped stop ahead');
assert.equal(run('held'),true,'The bus waits at the stop for boarding');
assert.equal(run('t.progress>parked+1'),true,'The bus moves on after boarding and does not stop twice');
const busSpawn=run(`(()=>{
 red=false;hit=false;
 const narrow={...edge(60,0,0,-1),w:6.99},wide=edge(60,0,0,-1),exit=edge(60,-40,0,-1);
 const p={x:0,z:0,set(x,y,z){this.x=x;this.z=z}};
 const g={visible:false,position:p,rotation:{y:0},userData:{w:2.5,d:9.6,type:10,wheels:[],blink:[],brake:{color:{set(){}}}}};
 const bus={g,speed:4,v:0},r={x:0,z:0,roam:false,edges:[narrow],links:new Map([['junction',[exit]]])};
 streetFleet=[bus];roamingTraffic(r,.1);
 const excluded=!g.visible&&!bus.edge;
 r.edges=[wide];roamingTraffic(r,.1);
 const admitted=g.visible&&bus.edge===wide;
 bus.plan=trafficTurn(wide,narrow);r.links.set('junction',[narrow]);roamingTraffic(r,0);
 const noNarrowTurn=!bus.plan;
 bus.edge=narrow;g.visible=true;r.edges=[];roamingTraffic(r,0);
 return {excluded,admitted,noNarrowTurn,staleRemoved:!g.visible&&!bus.edge};
})()`);
assert.deepEqual(JSON.parse(JSON.stringify(busSpawn)),{excluded:true,admitted:true,noNarrowTurn:true,staleRemoved:true},'Bus spawn, transitions and stale edges share the clearance gate');
const lightCode=html.slice(html.indexOf('function redLightAhead('),html.indexOf('const marginDogs='));
const light=vm.createContext({Math});
vm.runInContext(`
 const max=Math.max,streetLights=new Map(),lightPhase=()=>0;
 ${lightCode}
 const edge={len:40,next:'junction',dx:0,dz:-1},nodes=[];
 streetLights.set(nodes,[{key:'junction',dx:0,dz:-1}]);
 const r={placeNodes:nodes},t={edge,progress:31,v:4,plan:{signal:1,radius:8}};
`,light);
assert.equal(vm.runInContext('redLightAhead(r,t,.1)',light),true,'Red light braking starts before the turn curve');
assert.equal(vm.runInContext('t.plan=null; redLightAhead(r,t,.1)',light),false,'Straight traffic retains its original stop line');
console.log('Traffic turns, indicators, collision rollback, bus stops and bus width/turn/spawn eligibility passed.');
