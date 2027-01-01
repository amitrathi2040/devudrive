// node tools/photo-pins.cjs [--html FILE] [--capture DIRECTORY] with Chrome and playwright-core.
// Failed Commons thumbnails must stay hidden after a ride returns to the route map (#197).
const assert=require('node:assert/strict');
const {mkdirSync}=require('node:fs');
const {chromium}=require('playwright-core');
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]};
const html=arg('--html')||'public/index.html',capture=arg('--capture');
// 1×1 PNG used as the one photo that loads successfully.
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
const working='Kacheguda_railway_station_facade';

async function run(browser,mobile){
  const page=await browser.newPage(mobile?{viewport:{width:412,height:915},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/',r=>r.fulfill({path:html}));
  await page.route('http://localhost/kachiguda.json',r=>r.fulfill({path:'public/kachiguda.json'}));
  await page.route(/upload\.wikimedia\.org/,r=>r.request().url().includes(working)
    ?r.fulfill({status:200,contentType:'image/png',body:png})
    :r.fulfill({status:429,contentType:'text/html',body:'Too many requests'}));
  await page.goto('http://localhost/');
  const select=l=>mobile?l.tap():l.click();
  await select(page.getByText('Route practice',{exact:true}));
  await page.selectOption('#rideTo','0');
  await select(page.getByRole('button',{name:/Start ride/}));
  await page.waitForFunction(()=>state==='ride'&&trip?.loaded&&photoPins.length&&photoPins.every(m=>m.getElement().complete),null,{timeout:60000});
  const pins=()=>page.evaluate(()=>photoPins.map(m=>{const e=m.getElement();return {name:e.alt,loaded:e.naturalWidth>0,visible:!e.hidden&&getComputedStyle(e).display!=='none'}}));
  const during=await pins();
  assert.equal(during.filter(p=>p.loaded).length,1,JSON.stringify(during));
  assert(during.every(p=>!p.visible),'photo pins hide during the ride');
  if(mobile){await page.getByRole('button',{name:'Ride menu'}).tap();await page.locator('#rideMap').tap()}
  else await page.locator('#rideMap').click();
  await page.waitForFunction(()=>state==='plan');
  const after=await pins();
  if(capture){mkdirSync(capture,{recursive:true});await page.screenshot({path:`${capture}/${mobile?'phone':'desktop'}-map.png`})}
  for(const p of after)assert.equal(p.visible,p.loaded,`${p.name}: ${p.loaded?'working':'failed'} photo ${p.visible?'shown':'hidden'} on the map`);
  assert.deepEqual(errors,[]);await page.close();
  return `${mobile?'Phone emulation':'Desktop'}: ${after.filter(p=>p.visible).length} working pin shown, ${after.filter(p=>!p.loaded).length} failed pins stay hidden after the ride`;
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  try{console.log(`Photo pins / Chrome ${browser.version()} / ${html}`);for(const mobile of [false,true])console.log(await run(browser,mobile))}
  finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
