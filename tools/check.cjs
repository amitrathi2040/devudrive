const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { gameRoute } = require('./game-fixture.cjs');
const fixture = gameRoute({'/before': '<h1>Historical game</h1>'});
const asset = pathname => fixture({request: () => ({url: () => `http://localhost${pathname}`}), fulfill: options => options});
assert.equal(asset('/before').body, '<h1>Historical game</h1>');
assert.match(asset('/pwa.js?rev=test').contentType, /^text\/javascript/);
assert.deepEqual(asset('/pwa.js?rev=test').body, fs.readFileSync('public/pwa.js'));
assert.deepEqual(asset('/missing.js'), {status:404});
assert.deepEqual(asset('/sw.js'), {status:404});
const html = fs.readFileSync('public/index.html', 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert(scripts.length && html.includes('Explore Kachiguda'));
for (const [, code] of scripts) new vm.Script(code);
require('./traffic-turns.cjs');
const game=scripts.find(([,code])=>code.includes('function reactToHorn'))[1];
const section=(start,end)=>game.slice(game.indexOf(start),game.indexOf(end,game.indexOf(start)));
const hornTest=vm.createContext({Math});
vm.runInContext(`
 const hornInputs=new Set();
 const walkerPose=p=>p;
 let clock=10,state='ride',save={sound:false},audio=null,horn={gain:{value:0}},streetFleet=[];
 let trip={x:0,z:0,loaded:true,walking:false,walkers:[]};
 const honk={setAttribute(k,v){this[k]=v}};
 const $=()=>({classList:{contains:()=>false}});
 const noise=()=>{throw Error('Muted horn should not start audio')},cycling=()=>false;
 const stopHornSound=()=>{},playHornSound=()=>{throw Error('Muted horn should not play audio')};
 ${section('function reactToHorn(', 'honk.onpointerdown=')}
`,hornTest);
vm.runInContext(`
 trip.heading=Math.PI/2;
 const carAt=(x,dx=1,visible=true)=>({edge:{dx,dz:0,w:8},g:{visible,position:{x,z:0}}});
 const near=carAt(10),far=carAt(23),hidden=carAt(2,1,false),behind=carAt(-6),oncoming=carAt(8,-1);
 streetFleet=[near,far,hidden,behind,oncoming];
 trip.walkers=[{x:0,z:5,dx:1,dz:0,seed:0,range:1},{x:30,z:0,dx:1,dz:0,seed:0,range:1}];
 soundHorn('KeyH');
`,hornTest);
assert.equal(vm.runInContext('near.hornUntil',hornTest),12.5);
assert.equal(vm.runInContext('far.hornUntil',hornTest),undefined);
assert.equal(vm.runInContext('hidden.hornUntil',hornTest),undefined);
assert(vm.runInContext('!behind.hornUntil&&!oncoming.hornUntil',hornTest));
assert.equal(vm.runInContext('trip.walkers[0].hornUntil',hornTest),12.5);
assert.equal(vm.runInContext('trip.walkers[1].hornUntil',hornTest),undefined);
assert.equal(vm.runInContext('honk["aria-pressed"]',hornTest),'true');
vm.runInContext('clock=11; soundHorn("KeyH")',hornTest);
assert.equal(vm.runInContext('near.hornUntil',hornTest),12.5,'Holding must not continually extend the reaction');
vm.runInContext('releaseHorn("KeyH"); soundHorn("KeyH")',hornTest);
assert.equal(vm.runInContext('near.hornUntil',hornTest),12.5,'Repeated taps must not extend the response');
vm.runInContext('releaseHorn("KeyH"); trip.walking=true; clock=16; soundHorn("KeyH")',hornTest);
assert.equal(vm.runInContext('near.hornUntil',hornTest),12.5,'Walking must not trigger the horn');
const trafficTest=vm.createContext({Math});
vm.runInContext(`
 const {hypot,abs,min,max,floor}=Math,clamp=(n,a,b)=>max(a,min(b,n)),rand=()=>0;
 let clock=10;
 const redLightAhead=()=>false,trafficBlocked=()=>false,crash=null,footprintClear=()=>true,touches=()=>false;
 const streetCar={position:{x:-100,z:0},userData:{w:2,d:4}};
 const edge={start:[0,0],dx:1,dz:0,len:100,w:10};
 const pos={x:10,z:-1.65,set(x,y,z){this.x=x;this.z=z}};
 const t={edge,progress:10,v:6,speed:6,hornUntil:12.5,hornEdge:edge,
  g:{position:pos,visible:true,rotation:{y:0},userData:{w:2,d:4,wheels:[],blink:[],brake:{color:{set(v){this.value=v}}}}}};
 const streetFleet=[t],r={x:0,z:-1.65,links:new Map(),edges:[edge]};
 const PI=Math.PI,mod=(a,b)=>((a%b)+b)%b,angle=a=>mod(a+PI,2*PI)-PI;
 ${section('function rollWheels(', 'function removeCar(')}
 ${section('function trafficFits(', '// Minimum separating vector')}
 roamingTraffic(r,.1);
`,trafficTest);
assert(vm.runInContext('t.v<6 && t.v>0 && pos.z< -1.65 && t.g.userData.brake.color.value===0xff1717',trafficTest),'Traffic eases left without stopping');
vm.runInContext('clock=13; const slowed=t.v; roamingTraffic(r,.1)',trafficTest);
assert(vm.runInContext('t.v>slowed && pos.z===-1.65',trafficTest),'Traffic must resume after the reaction');
const data = fs.readFileSync('public/kachiguda.json');
assert(data.length < 25_000_000, 'Map exceeds the 25 MB asset budget');
const map = JSON.parse(data);
assert.equal(map.ward.id, 7866628);
assert.equal(map.ward.name, 'Ward 80 Kachiguda');
assert(map.ward.sqKm > 1.4 && map.ward.sqKm < 2);
assert.deepEqual(map.bounds,[78.465,17.376,78.509,17.403]);
assert.deepEqual(map.origin,[78.47,17.38]);
assert(Math.abs(map.east-106112.55525429934)<1e-6);
const cells=Object.values(map.coverage.cells);
assert(cells.length>=40 && map.coverage.totals.buildings>=2400);
for(const [key,total] of Object.entries(map.coverage.totals)){
  assert.equal(cells.reduce((s,c)=>s+c[key],0),total,`coverage mismatch: ${key}`);
}
const businesses = new Map(map.places.map(p=>[p[5].id,p]));
for(const [id,ring,,,,meta] of map.buildings){
  for(const [name,,,node] of meta.occupants||[]){
    const [x,z,title,,,data]=businesses.get(node);
    assert.equal(name,title);assert.equal(data.building,id);
    let inside=false;
    for(let i=1;i<ring.length;i++){
      const [a,b]=ring[i-1],[c,d]=ring[i];
      if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))inside=!inside;
    }
    assert(inside,`POI ${node} outside ${id}`);
  }
}
const point = p => p.length === 2 && p.every(Number.isFinite);
assert(map.source.includes('OpenStreetMap') && Date.parse(map.timestamp));
assert(map.roads.length >= 3300 && map.buildings.length >= 20000 && map.places.length >= 500);
assert.equal(new Set(map.buildings.map(b=>b[0])).size,map.buildings.length);
assert.equal(businesses.size,map.places.length);
assert.equal(businesses.get(2261561636)[2],'Abids');
assert.equal(businesses.get(2460493707)[2],'Kacheguda');
assert(map.roads.some(r=>r[2]==='Abids Road' && !r[6]));
// Check actual geometry beyond all four former edges, not just declared bounds.
const outside = {
  west: ([x])=>x<2100, east: ([x])=>x>36900,
  south: ([,z])=>z>0, north: ([,z])=>z< -22000
};
for(const [side,test] of Object.entries(outside)){
  assert(map.roads.filter(r=>r[1].some(test)).length>=250,`Sparse roads: ${side}`);
  assert(map.buildings.filter(b=>b[1].some(test)).length>=1500,`Sparse buildings: ${side}`);
}
assert(map.roads.some(r => r[2] === 'Kachiguda Station Road'));
assert(map.buildings.some(b => b[0] === 238196320));
for (const [, points, , width] of map.roads) assert(points.length >= 2 && points.every(point) && width > 0);
for (const [, ring] of map.buildings) {
  assert(ring.length >= 4 && ring.every(point));
  assert.deepEqual(ring[0], ring.at(-1));
}
for (const layer of [map.edges, map.asphalt]) {
  assert(layer.length > 1000);
  for (const t of layer) assert(t.length === 3 && t.every(point));
}
console.log(`Checked game script syntax and ${map.roads.length} roads, ${map.buildings.length} buildings, ${map.asphalt.length} road triangles.`);
require('./lane-alignment.cjs');
