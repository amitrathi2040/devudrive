// node tools/street-note.cjs [--capture BASE_SHA] with Chrome and playwright-core.
// The planner's street-name note is never blank for Telugu or Hindi: it says the count is loading,
// shows it once the street map arrives, and is honest when the map can't load (#382).
const {chromium,devices}=require('playwright-core');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const capture=process.argv[2]==='--capture';
const base=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
async function open(browser,device,extract,old){
 const context=await browser.newContext(device);const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://ride.invalid/**',require('./game-fixture.cjs').gameRoute({'/':old&&base}));
 // Later routes win: hold or fail the street map extract, as on a slow or broken first visit.
 await page.route('https://ride.invalid/kachiguda.json',extract);
 await page.route('https://tiles.openfreemap.org/**',r=>r.fulfill({json:{version:8,sources:{},layers:[{id:'building',type:'background'}]}}));
 await page.route('https://upload.wikimedia.org/**',r=>r.fulfill({status:204}));
 await page.goto('https://ride.invalid/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof state!=='undefined'&&state==='home');
 await page.getByRole('button',{name:'Choose map'}).click();await page.getByRole('button',{name:/Hyderabad/}).click();
 await page.getByRole('button',{name:'Plan my own'}).click();await page.locator('#streetLang').waitFor();
 return {context,page,errors};
}
const note=page=>page.locator('#streetLangNote').textContent();
async function test(browser,phone,old){
 const name=phone?'phone':'desktop',device=phone?devices['Pixel 7']:{viewport:{width:1280,height:800}};
 // A slow first visit: the extract is still downloading when Telugu is chosen.
 let release;const held=new Promise(r=>release=r);
 const slow=await open(browser,device,async route=>{await held;await route.fallback()},old);
 await slow.page.selectOption('#streetLang','te');await slow.page.waitForTimeout(300);
 const waiting=await note(slow.page);
 if(capture){await slow.page.locator('#plan').scrollIntoViewIfNeeded();await slow.page.screenshot({path:`docs/review/street-note/${name}-${old?'before':'after'}.jpg`,quality:80})}
 release();
 if(old){await slow.context.close();return}
 assert.match(waiting,/^Telugu: counting the Kachiguda streets that have Telugu names…$/,'the note says the count is loading');
 await slow.page.waitForFunction(()=>/named Kachiguda streets mapped/.test($('streetLangNote').textContent),null,{timeout:30000});
 assert.match(await note(slow.page),/^Telugu: \d+ of \d+ named Kachiguda streets mapped/);
 await slow.page.selectOption('#streetLang','en');assert.equal(await note(slow.page),'','English needs no note');
 assert.deepEqual(slow.errors,[]);await slow.context.close();
 // A broken extract: the note stays honest instead of blank, and the load is retried when Hindi is chosen.
 let asked=0;const broken=await open(browser,device,r=>{asked++;r.fulfill({status:503,body:''})});
 await broken.page.waitForFunction(()=>!localRequest);const before=asked;
 await broken.page.selectOption('#streetLang','hi');
 await broken.page.waitForFunction(()=>/couldn't load/.test($('streetLangNote').textContent));
 assert.ok(asked>before,'choosing a language retries the street map');
 assert.match(await note(broken.page),/^Hindi: the street map couldn't load, so the count isn't known\./);
 await broken.context.close();console.log(name,'street-name note passed')
}
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{for(const phone of [false,true]){if(capture)await test(browser,phone,true);await test(browser,phone,false)}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
