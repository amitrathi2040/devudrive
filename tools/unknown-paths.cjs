// node tools/unknown-paths.cjs [--capture] with Chrome and playwright-core.
// Unknown page paths such as /plan open the game at /, as Azure's navigationFallback in
// public/staticwebapp.config.json serves it; missing files still return 404 (#383).
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gameAsset}=require('./game-fixture.cjs');
const capture=process.argv[2]==='--capture';
const now={config:JSON.parse(readFileSync(`${__dirname}/../public/staticwebapp.config.json`,'utf8'))};
const azure404='<!doctype html><title>Azure Static Web Apps - 404: Not found</title><h1>404: Not found</h1>';
// Azure globs: {a,b} alternatives, and * matches across / (the PR preview returns 404 for /a/b/kachiguda.json).
const glob=p=>new RegExp('^'+p.replace(/[.+?^$()|[\]\\]/g,'\\$&').replace(/\{([^}]*)\}/g,(_,a)=>'('+a.split(',').join('|')+')').replace(/\*/g,'.*')+'$');
function azure(site){return route=>{
 const request=route.request(),{pathname}=new URL(request.url());
 const found=gameAsset(request.url());if(found.status===200)return route.fulfill(found);
 const fallback=site.config.navigationFallback;
 if(fallback&&!(fallback.exclude||[]).some(p=>glob(p).test(pathname)))return route.fulfill(gameAsset('https://ride.invalid'+fallback.rewrite));
 return route.fulfill({status:404,contentType:'text/html',body:azure404})}}
async function open(browser,device,site,path){
 const context=await browser.newContext(device);const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://ride.invalid/**',azure(site));
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 const response=await page.goto('https://ride.invalid'+path,{waitUntil:'domcontentloaded'});
 return {context,page,errors,status:response.status()};
}
const game=page=>page.waitForFunction(()=>typeof state!=='undefined'&&state==='home'&&localMap?.cells.size,null,{timeout:30000});
async function test(browser,phone){
 const name=phone?'phone':'desktop',device=phone?devices['Pixel 7']:{viewport:{width:1280,height:800}};
 // The before images are live production's real Azure 404 for /plan; this writes the after images.
 if(capture){const {context,page}=await open(browser,device,now,'/plan');await game(page);
  await page.screenshot({path:`docs/review/unknown-paths/${name}-after.jpg`,quality:80});await context.close()}
 // A single-segment path and a nested one keep their query and hash, load the street map, and show as /.
 for(const [path,shown] of [['/plan','/'],['/a/b/?ride=1#top','/?ride=1#top']]){
  const {context,page,errors,status}=await open(browser,device,now,path);
  assert.equal(status,200,path+' serves the game');await game(page);
  assert.equal(await page.evaluate(()=>location.pathname+location.search+location.hash),shown,path+' shows as '+shown);
  assert.deepEqual(errors,[]);await context.close()}
 const {context,page}=await open(browser,device,now,'/index.html');await game(page);
 assert.equal(await page.evaluate(()=>location.pathname),'/index.html','/index.html is left alone');
 // Missing files are never answered with the game.
 for(const file of ['/missing.json','/missing.js','/icons/missing.png','/a/missing.json','/a/b/kachiguda.json','/missing.gif','/a/missing.avif'])
  assert.equal(await page.evaluate(f=>fetch(f).then(r=>r.status),file),404,file+' stays 404');
 await context.close();console.log(name,'unknown paths passed')
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const phone of [false,true])await test(browser,phone)}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
