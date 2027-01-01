// Chrome + playwright-core. --capture includes the matching origin/main view.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {createServer}=require('node:http');
const capture=process.argv.includes('--capture');
const server=createServer((req,res)=>{
 const data=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',data?'application/json':'text/html; charset=utf-8');
 res.end(req.url==='/before'?execFileSync('git',['show','origin/main:public/index.html'],{maxBuffer:1e7}):readFileSync(data?'public/kachiguda.json':'public/index.html'));
});
async function check(browser,mobile,before=false){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const press=target=>mobile?target.tap():target.click();
 const button=name=>page.getByRole('button',{name,exact:true});
 const shot=async name=>{if(capture)await page.screenshot({path:`docs/review/corrections/${name}.jpg`,quality:86})};
 await page.goto(`http://127.0.0.1:${server.address().port}/${before?'before':''}`);
 async function pause(){
  await press(page.getByRole('button',{name:/Start ride/}));
  await page.waitForFunction(()=>trip?.loaded&&trip.roam);
  if(mobile)await press(page.locator('#moreControls'));
  await press(button('Map'));
  await page.waitForFunction(()=>city.loaded());
 }
 await pause();
 // Midpoint of the first segment of public OSM way 746578046 near the station.
 const point=await page.evaluate(()=>{
  const {origin,east}=localMap;
  const {x,y}=city.project([origin[0]+3051.45/east,origin[1]+1023.35/111195]);return [x,y];
 });
 if(mobile)await page.touchscreen.tap(...point);else await page.mouse.click(...point);
  await page.waitForFunction(()=>/Residential lane · name unknown/i.test(document.querySelector('#inspectPlace').textContent));
 await shot(before?'before':mobile?'phone-map':'after');
 if(before)return page.close();
 const parents=page.locator('#streetParents'),name=page.locator('#streetProposal'),save=button('Save draft');
 const key='devudrive.streetDrafts.v1';
 await press(parents);await name.pressSequentially('Maple');
 assert.equal(await name.inputValue(),'Maple');
 await page.keyboard.press('Escape');assert.ok(await parents.isVisible());
 await press(parents);
 await page.locator('#streetEvidence').selectOption({index:1});
 await page.locator('#streetChecked').fill('2025-01-15');
 await name.fill('123 Test Lane');await press(save);assert.ok(await name.isVisible());
 await name.fill('Example Lane');await shot(mobile?'phone':'editor');await press(save);
 const draft={way:746578046,name:'Example Lane',evidence:'Public street sign',date:'2025-01-15'};
 const stored=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
 assert.deepEqual(await stored(),[draft]);
 await press(button('Close'));await press(button('Find me'));await press(parents);
 const tick=page.getByRole('checkbox',{name:'Example Lane'}),download=page.locator('#streetDownload');
 assert.ok(await download.isDisabled());await press(tick);await press(button('Edit'));
 draft.name='Example Road';await name.fill(draft.name);await press(save);
 assert.deepEqual(await stored(),[draft]);assert.ok(await download.isDisabled());
 // Simulate a second public draft and extra data from another version of storage.
 await page.evaluate(({key,draft})=>localStorage.setItem(key,JSON.stringify([{...draft,extra:'ignored'},
  {...draft,way:160458041,name:'Sample Lane'},{...draft,way:-1,name:'Unknown Way'}])),{key,draft});
 await page.reload();await pause();await press(parents);
 assert.equal(await page.locator('#streetDrafts input').count(),2);
 await press(page.getByRole('checkbox',{name:'Example Road'}));await shot(mobile?'phone-review':'review');
 const file=page.waitForEvent('download');await press(download);
 const exported=JSON.parse(readFileSync(await (await file).path(),'utf8'));
 assert.deepEqual(exported,{status:'unverified',map:'© OpenStreetMap contributors (ODbL)',suggestions:[draft]});
 page.once('dialog',d=>d.accept());await press(button('Delete').first());assert.equal((await stored()).length,1);
 await press(button('Close'));
 await page.evaluate(()=>inspectStreet(trip.position));assert.match(await parents.textContent(),/Street suggestions/);
 await page.evaluate(()=>inspectStreet([0,0]));assert.match(await parents.textContent(),/Street suggestions/);
 assert.equal(await page.evaluate(()=>localMap.roads.find(r=>r[0]===746578046)[2]),'');
 await press(button('Resume'));await page.waitForFunction(()=>state==='ride');
 console.log(mobile?'Touch':'Desktop','draft, edit, reload, selected export, delete and resume passed');
 assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  if(capture)await check(browser,false,true);
  await check(browser,false);await check(browser,true);
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
});
