// node tools/street-language.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// #161: street-name language setting (English, Telugu, Hindi), reload persistence and English fallback.
const {chromium}=require('playwright-core');
const {readFileSync,mkdirSync,writeFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture'&&process.argv[3];
const before=capture&&execFileSync('git',['show',`${capture}:public/index.html`],{maxBuffer:4000000});
const out='docs/review/street-language';
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(data?readFileSync('public/kachiguda.json'):req.url==='/before'?before:readFileSync('public/index.html'));
});
const phone={viewport:{width:390,height:844},hasTouch:true,isMobile:true},desktop={viewport:{width:1280,height:800}};
// Hyderguda Main Road (OSM way 316767842) carries name:te in the bundled extract.
const hyderguda=[78.483238,17.397653],telugu='హైదర్ గుడా రోడ్డు';

async function open(context,base=false){
 const page=await context.newPage();
 const errors=[];page.on('pageerror',e=>{if(!errors.length)console.error(e);errors.push(e.message)});
 await page.goto(`http://127.0.0.1:${server.address().port}/${base?'before':''}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
 return {page,errors};
}
async function rideAt(page,origin,from){
 await page.evaluate(([origin,from])=>{trip={roam:true,from,points:[origin],distances:[0],length:0,turns:[]};ride(false,true)},[origin,from]);
 await page.waitForFunction(()=>trip?.loaded&&trip.mapStreets.length,null,{timeout:60000});
 await page.waitForTimeout(1200);
}
const hud=page=>page.evaluate(()=>{trip.refresh=0;streetHud(trip);drawExploreMap(trip,trip.x,trip.z);const road=$('road');
 return {label:road.dataset.label,text:road.textContent,lang:road.firstElementChild?.lang,map:$('exploreMap').getAttribute('aria-label')}});
const choose=(page,lang,id='streetLang')=>page.evaluate(([lang,id])=>{const pick=$(id);pick.value=lang;pick.dispatchEvent(new Event('change',{bubbles:true}))},[lang,id]);

async function check(browser){
 const context=await browser.newContext(phone);
 let {page,errors}=await open(context);
 const coverage=await page.evaluate(()=>({...streetNameCoverage,lang:save.streetLang,select:$('streetLang').value}));
 assert.equal(coverage.lang,'en');assert.equal(coverage.select,'en');
 assert(coverage.names>0&&coverage.te>0,`coverage ${JSON.stringify(coverage)}`);
 console.log(`#161 coverage: ${coverage.te} of ${coverage.names} named streets have name:te, ${coverage.hi} have name:hi`);

 // The station start has no Telugu name: it stays in English with a clear note.
 await choose(page,'te');
 const station=await hud(page);
 assert(/NO TELUGU NAME/.test(station.label)&&station.lang==='en'&&station.text&&!/[\u0C00-\u0C7F]/.test(station.text),JSON.stringify(station));
 assert(/of \d+ named Kachiguda streets/.test(await page.textContent('#streetLangNote')));

 await rideAt(page,hyderguda,'Hyderguda Main Road');
 const te=await hud(page);
 assert.equal(te.text,telugu);assert.equal(te.lang,'te');assert(!/NO TELUGU/.test(te.label),te.label);
 assert(te.map.includes(telugu),`map caption ${te.map}`);
 const sign=await page.evaluate(()=>{streetModels();const boards=[];district.traverse(o=>{if(o.userData.sign&&o.name==='Street: Hyderguda Main Road')boards.push(o.material.map.image.height)});return boards});
 assert(sign.length&&sign.every(h=>h===232),`two-line Hyderguda signs ${sign}`);
 // Directions use the chosen script; speech keeps the mapped English name.
 const turn={road:'Hyderguda Main Road',label:'Turn left · Hyderguda Main Road'};
 assert.equal(await page.evaluate(t=>localTurn(t),turn),'Turn left · '+telugu);
 assert.equal(await page.evaluate(t=>localTurn(t,'en'),turn),turn.label);
 assert(/speak\(streetGuidance\(r,'en'\)\)/.test(readFileSync('public/index.html','utf8')),'spoken guidance stays English');
 assert.deepEqual(errors,[]);
 console.log(`#161 Telugu: HUD "${te.text}" (lang te), mini-map caption, ${sign.length} two-line signs, directions; station falls back: ${station.label}`);

 // Reload keeps the choice.
 await page.reload();
 await page.waitForFunction(()=>typeof save==='object'&&$('streetLang'));
 assert.equal(await page.evaluate(()=>[save.streetLang,$('streetLang').value].join()),'te,te');
 await page.close();

 ({page,errors}=await open(context));
 await rideAt(page,hyderguda,'Hyderguda Main Road');
 // Switch mid-ride from the phone's Settings & tips panel.
 assert.equal(await page.evaluate(()=>$('rideStreetLang').value),'te');
 await choose(page,'hi','rideStreetLang');
 assert.equal(await page.evaluate(()=>[$('road').textContent,$('streetLang').value].join()),'Hyderguda Main Road,hi');
 const hi=await hud(page);
 assert.equal(hi.text,'Hyderguda Main Road');assert.equal(hi.lang,'en');assert(/NO HINDI NAME/.test(hi.label),hi.label);
 await choose(page,'en');
 const en=await hud(page);
 assert.equal(en.text,'Hyderguda Main Road');assert(!/NO /.test(en.label),en.label);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(storage)).streetLang),'en');
 assert.deepEqual(errors,[]);
 console.log(`#161 in-ride switch · Hindi falls back to "${hi.text}" with ${hi.label}; English restores the default`);
 await context.close();
}

async function shoot(browser){
 mkdirSync(out,{recursive:true});
 const shots=[['before-phone-panel',phone,true,'en','panel'],['before-phone-map',phone,true,'en','map'],['after-phone-telugu-panel',phone,false,'te','panel'],['after-phone-telugu-map',phone,false,'te','map'],
  ['after-phone-hindi-fallback',phone,false,'hi','panel'],['before-desktop',desktop,true,'en'],['after-desktop-telugu',desktop,false,'te']];
 for(const [name,options,base,lang,view] of shots){
  const context=await browser.newContext(options);
  const {page,errors}=await open(context,base);
  if(!base)await choose(page,lang);
  await rideAt(page,hyderguda,'Hyderguda Main Road');
  // Face along Hyderguda Main Road and open the phone's street panel and map.
  await page.evaluate(()=>{const {s}=nearestSegment(trip.driveways,trip.x,trip.z,trip.heading);trip.heading=Math.atan2(-s.dx,s.dz)});
  await page.waitForTimeout(1500);
  if(view==='panel')await page.click('#moreControls');if(view==='map'){await page.click('#moreControls');await page.click('#phoneMap')}
  await hud(page);await page.waitForTimeout(800);
  await page.screenshot({path:`${out}/${name}.jpg`,quality:85});
  if(options===desktop){
   const sign=await page.evaluate(()=>{streetModels();let url='';district.traverse(o=>{if(!url&&o.userData.sign&&o.name.startsWith('Street: Hyderguda Main Road'))url=o.material.map.image.toDataURL('image/png')});return url});
   assert(sign,'Hyderguda sign texture');writeFileSync(`${out}/${name}-sign.png`,Buffer.from(sign.split(',')[1],'base64'));
  }
  assert.deepEqual(errors,[]);await context.close();
  console.log(`wrote ${out}/${name}.jpg`);
 }
}

(async()=>{
 let browser;
 try{
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  await check(browser);
  if(capture)await shoot(browser);
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
