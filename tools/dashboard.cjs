// Run with Chrome and playwright-core. Optional --capture writes public example views only.
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const {readFileSync}=require('node:fs');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const file=process.env.GAME_FILE;
const server=createServer((req,res)=>{
 const json=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',json?'application/json':'text/html; charset=utf-8');
 res.end(readFileSync(json?'public/kachiguda.json':'public/index.html'));
});
async function check(browser,mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
 await page.goto(file?pathToFileURL(file).href:`http://127.0.0.1:${server.address().port}`);
 await page.getByRole('button',{name:/Start ride/}).click();
 await page.waitForFunction(()=>trip?.loaded&&trip.roam);
 const shot=async name=>{if(process.argv.includes('--capture'))await page.screenshot({path:`docs/review/dashboard/${name}.jpg`,quality:84})};
 if(process.argv.includes('--before')){await page.waitForTimeout(500);await shot('before');return}
 await page.waitForFunction(()=>dashboardMap.getAttribute('aria-label').includes('Kachiguda Station Road'));
 const map=page.locator('#exploreMap');assert.match(await map.getAttribute('aria-label'),/Kacheguda (railway|bus) station/i);
 const rect=await map.boundingBox();assert.ok(rect.y<16&&rect.x+rect.width>page.viewportSize().width-16);
 await page.evaluate(()=>{noise();window.meter=audio.createAnalyser();meter.fftSize=1024;horn.connect(meter);window.peak=()=>{const samples=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(samples);return Math.max(...samples.map(Math.abs))}});
 const btn=page.locator('#honk');const session=await page.context().newCDPSession(page);
 if(mobile){const box=await btn.boundingBox();await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+8,y:box.y+8}]})}else await page.keyboard.down('h');
 await page.waitForFunction(()=>peak()>.01);await shot(mobile?'phone':'after');
 if(mobile)await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.keyboard.up('h');
 await page.waitForFunction(()=>peak()<.001);
 await page.keyboard.down('h');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.keyboard.up('h');assert.equal(await page.evaluate(()=>horn.gain.value),0);
 await page.evaluate(()=>save.sound=false);await page.keyboard.down('h');assert.equal(await page.evaluate(()=>horn.gain.value),0);await page.keyboard.up('h');
 await map.click();assert.equal(await map.getAttribute('aria-expanded'),'true');await shot(mobile?'phone-large':'large');await map.click();
 assert.equal(await map.getAttribute('aria-expanded'),'false');await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>trip.travel>1);await page.keyboard.up('ArrowUp');
 console.log(mobile?'Phone':'Laptop',await map.getAttribute('aria-label'),'Horn signal, release, mute and map resume passed');assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{let b;try{b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});await check(b,false);if(!process.argv.includes('--before'))await check(b,true)}catch(e){console.error(e);process.exitCode=1}finally{await b?.close();server.close()}});
