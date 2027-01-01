// node tools/ride-start.cjs [--capture BASE_SHA] with Chrome and playwright-core.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
async function test(browser,phone,old,reduce=false){
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:720},hasTouch:phone,reducedMotion:reduce?'reduce':'no-preference'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const start=page.getByRole('button',{name:/Start ride/});let requests=0,release;
 const gate=new Promise(resolve=>release=resolve);
 await page.route('https://ride.invalid/**',async route=>{
  const {pathname}=new URL(route.request().url());
  if(pathname==='/kachiguda.json'){requests++;await gate;return route.fulfill({path:'public/kachiguda.json'})}
  if(pathname==='/')return route.fulfill(old?{body:base,contentType:'text/html'}:{path:'public/index.html'});
  if(pathname==='/pwa.js'||pathname==='/street-names.json')return route.fulfill({path:`public${pathname}`});
  return route.fulfill({status:404})
 });
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await start.waitFor();await page.waitForTimeout(300);
 assert.equal(requests,old?0:1);
 await start.click();await page.locator('#rideLoading').waitFor();
 await page.waitForFunction(()=>cityReady);
 if(!old)assert.equal(await page.locator('#rideLoading').evaluate(el=>el.getAnimations({subtree:true}).length),reduce?0:3);
 if(capture&&!reduce)await page.screenshot({path:`docs/review/ride-start/${phone?'phone':'desktop'}-${old?'before':'after'}.jpg`,quality:88});
 if(reduce){await page.locator('#rideLoading button').click();release();await page.waitForFunction(()=>!!localMap);assert.equal(await page.evaluate(()=>state),'home');await start.click()}
 else release();
 await page.waitForFunction(()=>trip?.loaded);assert.equal(requests,1);assert.deepEqual(errors,[]);
 console.log(phone?'phone':'desktop',old?'baseline':reduce?'reduce + exit/retry':'animated','single request and ride passed');await page.close();
}
(async()=>{const browser=await chromium.launch({channel:'chrome'});
 try{for(const phone of [false,true]){if(capture)await test(browser,phone,true);await test(browser,phone,false)}await test(browser,true,false,true)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
