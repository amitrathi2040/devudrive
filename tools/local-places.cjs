// Chrome + playwright-core. Public examples only; --capture BASE_SHA records the planner comparison.
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture';
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});
const server=require('node:http').createServer((req,res)=>{
  const map=req.url==='/kachiguda.json';
  res.setHeader('Content-Type',map?'application/json':'text/html; charset=utf-8');
  res.end(req.url==='/before'?before:readFileSync(map?'public/kachiguda.json':'public/index.html'));
});
async function check(browser,mobile,version){
  const page=await browser.newPage({hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
  const errors=[];let online=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://photon.komoot.io/**',route=>{online++;return route.fulfill({json:{features:[]}})});
  await page.goto(`http://127.0.0.1:${server.address().port}/${version}`);
  await page.evaluate(()=>enterMap(0));
  await page.getByText('Plan my own',{exact:true}).click();
  const search=async q=>{await page.fill('#endPlace',q);await page.press('#endPlace','Enter')};
  await search('Reliance Digital');
  if(version==='before')await page.getByText(/No match/).waitFor();
  else await page.locator('#results button').first().waitFor();
  await page.locator('#results').scrollIntoViewIfNeeded();
  if(capture)await page.screenshot({path:`docs/review/local-places/${mobile?'phone':'desktop'}-${version}.jpg`,quality:86});
  if(version==='after'){
    const result=page.locator('#results button').first();
    assert.match(await result.innerText(),/Reliance Digital/);
    if(mobile)await result.tap();else await result.click();
    const pin=await page.evaluate(()=>pins[1]);
    assert(Math.abs(pin[0][0]-78.490451)<.00001&&Math.abs(pin[0][1]-17.3903582)<.00001);
    await page.waitForFunction(()=>city.getLayer('local-labels')&&!city.isMoving()&&city.queryRenderedFeatures({layers:['local-labels']}).length>0);
    if(capture)await page.screenshot({path:`docs/review/local-places/${mobile?'phone':'desktop'}-pin.jpg`,quality:86});
    for(const [q,expected] of [['Chappal Bazar','Chappal Bazaar'],['shyam mandir','Shree Shyam Baba Mandir'],['Parishram','Parishram Bhavan']]){
      await search(q);await page.locator('#results button').filter({hasText:expected}).first().waitFor();
    }
    await page.evaluate(()=>keepPlaces([{name:'Sample stop',region:0,pos:[78.49855,17.38985]}]));
    await search('sample stop');await page.getByText(/Sample stop · ★/).waitFor();
    await search('unlisted test place');await page.getByText(/No local match/).waitFor();
    assert.equal(online,0);await page.locator('#results button').click();await page.getByText(/No match/).waitFor();assert.equal(online,1);
    console.log(mobile?'phone':'desktop',await page.evaluate(()=>localDirectory(localMap).length),'local entries; label layer, place, building, saved pin and online opt-in passed');
  }
  assert.deepEqual(errors,[]);await page.close();
}
server.listen(0,'127.0.0.1',async()=>{
  let browser;
  try{browser=await chromium.launch({channel:'chrome'});for(const mobile of [false,true])for(const version of capture?['before','after']:['after'])await check(browser,mobile,version)}
  catch(e){console.error(e);process.exitCode=1}
  finally{await browser?.close();server.close()}
});
