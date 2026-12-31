// Run from repo root with Chrome and playwright-core installed: node tools/dialogue.cjs
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const http=require('node:http');
const html=require('node:fs').readFileSync('public/index.html');
const server=http.createServer((req,res)=>{
 if(req.url!=='/')return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(html);
});

async function check(browser,mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:768},isMobile:mobile,hasTouch:mobile});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const voice=(name,lang='hi-IN',localService=true)=>({name,lang,localService,voiceURI:name});
  const synth=window.fake={calls:[],reads:0,cancels:0,
   voices:[voice('Remote Natural','hi-IN',false),voice('English','en-IN'),voice('Basic'),voice('A Natural'),voice('B Enhanced')],
   getVoices(){this.reads++;return this.voices},
   speak(line){this.calls.push(line);this.speaking=true;line.onstart?.()},
   cancel(){this.cancels++;this.speaking=false},
   finish(){this.speaking=false;this.calls.at(-1).onend?.()}
  };
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:synth});
  window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
 });
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 const button=name=>page.getByRole('button',{name,exact:true});
 async function reload(mode){
  await button(mode).click();await page.reload();await button('Settings').click();
  assert.equal(await button(mode).getAttribute('aria-pressed'),'true');
 }
 const hit=(speed=1,advance=6)=>page.evaluate(([speed,advance])=>{
  trip??={heading:0,position:[78.49,17.4],impactUntil:-1};
  clock+=advance;trip.v=speed;mappedImpact({v:0,g:{rotation:{y:0}}});
  return $('feedback').textContent;
 },[speed,advance]);
 const stats=()=>page.evaluate(()=>[fake.reads,fake.calls.length,fake.cancels]);
 await button('Settings').click();
 assert.equal(await button('Off').getAttribute('aria-pressed'),'true');
 await hit();await hit();assert.deepEqual(await stats(),[0,0,0]);
 await page.evaluate(()=>speak('Turn left'));await hit();
 assert.deepEqual(await stats(),[1,1,1]);
 await reload('Captions only');
 const all=new Set();
 for(const speed of [1,4,10]){
  const first=await hit(speed);assert.equal(first.split('\n').length,2);
  assert.equal(await hit(speed,0),first);
  all.add(first);all.add(await hit(speed));all.add(await hit(speed));
  assert.equal(await hit(speed),first);
 }
 assert.equal(all.size,9);assert.deepEqual(await stats(),[0,0,0]);
 await reload('Voice + captions');
 const first=await hit();assert.equal(await hit(1,0),first);
 assert.deepEqual(await stats(),[1,1,0]);
 await page.evaluate(()=>fake.finish());
 const reply=await page.locator('#feedback').textContent();assert(all.has(first+'\n'+reply));
 assert.deepEqual(await page.evaluate(()=>fake.calls.map(l=>l.voice.name)),['A Natural','B Enhanced']);
 await page.evaluate(()=>fake.finish());await hit(4);
 await page.evaluate(()=>speak('Turn right'));await hit();
 assert.deepEqual(await stats(),[3,4,1]);
 assert.equal(await page.evaluate(()=>fake.calls.at(-1).voice.name),'English');
 await page.evaluate(()=>fake.finish());
 await page.getByRole('button',{name:/Voice navigation/}).click();await hit();
 await page.evaluate(()=>speak('Turn left'));assert.deepEqual(await stats(),[4,5,1]);
 await page.getByRole('button',{name:/Engine & road/}).click();
 assert(all.has(await hit()));assert.deepEqual(await stats(),[4,5,2]);
 await page.getByRole('button',{name:/Engine & road/}).click();await hit();
 await page.evaluate(()=>fake.calls.at(-1).onerror());assert(all.has(await page.locator('#feedback').textContent()));
 await hit();await button('Off').click();await page.evaluate(()=>fake.finish());
 assert.equal(await page.locator('#feedback').textContent(),'');assert.deepEqual(await stats(),[6,7,4]);
 await reload('Off');await hit();await hit();assert.deepEqual(await stats(),[0,0,0]);
 await button('Voice + captions').click();await page.evaluate(()=>fake.voices.length=3);
 assert(all.has(await hit()));assert.deepEqual(await stats(),[1,0,0]);
 await page.evaluate(()=>{delete window.speechSynthesis;Object.defineProperty(window,'speechSynthesis',{value:undefined})});
 assert(all.has(await hit()));await page.evaluate(()=>trip.position=[72.88,19.08]);
 const elsewhere=await hit();assert(elsewhere&&!all.has(elsewhere));
 assert.deepEqual(errors,[]);await page.close();console.log(mobile?'Mobile emulation passed':'Desktop passed');
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  for(const mobile of [false,true])await check(browser,mobile);
 }finally{server.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
