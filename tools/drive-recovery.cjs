// node tools/drive-recovery.cjs [standalone.html] — Chrome and playwright-core
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');

function drive() {
  const r = trip, turn = r.turns[1], held = new Set();
  const direction = () => document.getElementById('direction').textContent;
  // Like a physical keyboard, target the focused element and bubble to window.
  const send = (type,code) => (document.activeElement||document.body).dispatchEvent(new KeyboardEvent(type,{code,bubbles:true}));
  function keys(...codes) {
    for (const code of held) if (!codes.includes(code)) {
      send('keyup', code);
      held.delete(code);
    }
    for (const code of codes) if (!held.has(code)) {
      send('keydown', code);
      held.add(code);
    }
  }
  // Run synchronously so the browser animation loop cannot add extra frames.
  // Only the game's input handlers and physics change the ride.
  function until(stage, done, controls) {
    for (let i=0; i<900; i++) {
      controls();
      const {x,z} = r;
      driveTrip(1/60);
      const step = Math.hypot(r.x-x,r.z-z);
      if (state!=='ride' || r!==trip || r.waiting || r.blocked || step>.15 ||
          Math.abs(step-Math.abs(r.v)/60)>1e-6 || (stage!=='stop' && !step))
        throw Error(`${stage} interrupted at ${r.travel} m, speed ${r.v}, step ${step}`);
      if (done()) { keys(); return; }
    }
    throw Error(`${stage} timed out at ${r.travel} m`);
  }
  // Follow the slight approach bend, then continue straight down the side street.
  // Headings are radians; release a little early to allow for wheel centering.
  function steer(start,target) {
    const codes = [];
    if (r.v<4) codes.push('ArrowUp');
    if (r.travel>=start && r.heading<target-.06*r.steer) codes.push('ArrowRight');
    keys(...codes);
  }
  until('miss',()=>r.travel>=32,()=>steer(8,2.61));
  const missed = {gap:r.deviation,hud:direction(),recorded:r.missed.includes(turn),speed:r.v};
  until('stop',()=>r.v===0,()=>keys('ArrowDown'));
  // Release and press again for reverse. Brake about a metre before the turn-in point.
  until('reverse',()=>r.d<turn.at-1.9 && r.v<0,()=>keys('ArrowDown'));
  until('stop',()=>r.v===0,()=>keys('ArrowUp'));
  until('return',()=>r.d>35,()=>steer(0,4.23));
  return {missed,score:r.score,retained:r.missed.length===1 && r.missed[0]===turn && r.results.has(turn),
    gap:r.deviation,progress:r.d,travel:r.travel,hud:direction()};
}

async function run(browser,mobile,memory) {
  const page = await browser.newPage({isMobile:mobile,hasTouch:mobile,
    viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  if (process.argv[2]) {
    await page.goto(pathToFileURL(process.argv[2]).href);
  } else {
    await page.route('http://localhost/', route=>route.fulfill({path:'public/index.html'}));
    await page.route('http://localhost/kachiguda.json', route=>route.fulfill({path:'public/kachiguda.json'}));
    await page.goto('http://localhost/');
  }
  const select = locator => mobile?locator.tap():locator.click();
  await select(page.getByRole('button',{name:/Garage/}));
  await select(page.getByRole('button',{name:'Scooters',exact:true}));
  await select(page.getByRole('button',{name:'Honda Activa 110 H-Smart',exact:true}));
  await select(page.getByRole('button',{name:'← Home',exact:true}));
  await select(page.getByText('Route practice',{exact:true}));
  await page.selectOption('#rideTo','6');
  await select(page.getByLabel(memory?'Memory':'Learn',{exact:true}));
  await page.evaluate(()=>document.getElementById('pickerTraffic').value='0');
  await select(page.getByRole('button',{name:/Start ride/}));
  await page.waitForFunction(()=>trip?.loaded && trip.heading!==null && trip.driveways.length);
  assert.deepEqual(await page.evaluate(()=>[save.model,trip.id,trip.memory,trip.explore,
    trip.turns[1].dir,trip.travel,streetFleet.length]),[5,'mall',memory,false,'right',0,0]);
  const result = await page.evaluate(drive);
  const {missed,gap,progress,travel,hud} = result;
  assert.ok(missed.recorded && missed.gap>12 && missed.speed>3, JSON.stringify(missed));
  assert.ok(result.retained && result.score===0 && gap<2 && travel>65, JSON.stringify(result));
  if (memory) {
    assert.equal(missed.hud,'Memory run');
    assert.equal(hud,'Memory run');
  } else {
    assert.match(missed.hud,/m from the suggested route/);
    assert.match(hud,/Continue.*Kachiguda Station Road/);
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS ${mobile?'phone emu':'desktop  '} ${memory?'Memory':'Learn '} | ${travel.toFixed(1)} m driven | ${missed.gap.toFixed(1)} m off -> ${gap.toFixed(1)} m | route ${progress.toFixed(1)} m | score ${result.score}`);
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try {
    console.log(`Chrome ${browser.version()} | ${process.argv[2]?'standalone HTML':'checkout'} | Activa | quiet roads`);
    for (const mobile of [false,true]) for (const memory of [false,true]) await run(browser,mobile,memory);
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
