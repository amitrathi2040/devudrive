// Run from the repo root with Chrome and playwright-core. Optional --capture BASE_SHA.
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const html=readFileSync('public/index.html','utf8');
const additions=JSON.parse(html.match(/const overturePlaces=(\[.*?\]);/s)[1]);
const capture=process.argv[2]==='--capture';
const before=capture&&execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{maxBuffer:4000000});

async function check(browser,mobile,version){
  const page=await browser.newPage({hasTouch:mobile,isMobile:mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://photon.komoot.io/**',route=>{errors.push('unexpected remote search');return route.abort()});
  await page.route('http://localhost/',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:version==='before'?before:html}));
  await page.route('http://localhost/kachiguda.json*',route=>route.fulfill({path:'public/kachiguda.json'}));
  await page.goto('http://localhost/');
  await page.evaluate(()=>enterMap(0));
  await page.getByText('Plan my own',{exact:true}).click();
  const search=async name=>{
    await page.fill('#endPlace',name);await page.press('#endPlace','Enter');
    await page.locator('#results button').last().waitFor();
  };
  await search(additions[0].name);
  const results=page.locator('#results button').filter({hasText:'Overture (unverified)'});
  const size=mobile?'phone':'desktop';
  if(capture){
    await page.locator('#endPlace').blur();
    await page.locator('#results').evaluate(el=>el.scrollIntoView({block:'center'}));
    await page.locator('#planner').screenshot({path:`docs/review/overture-places/${size}-${version}.png`,style:'#cityMap{visibility:hidden}'});
  }
  if(version==='before')assert.equal(await results.count(),0);
  else{
    for(const name of new Set(additions.map(p=>p.name))){
      const matches=additions.filter(p=>p.name===name);
      for(const [i,place] of matches.entries()){
        await search(name);
        assert.equal(await results.count(),matches.length);
        const result=results.nth(i);
        assert.match(await result.innerText(),/· \d+\.\d km from map centre/);
        if(mobile)await result.tap();else await result.click();
        assert.deepEqual(await page.evaluate(()=>pins[1]),[place.pos,name]);
        await page.waitForFunction(()=>!city.isMoving());
      }
    }
    console.log(size,additions.length,'supplement destinations selected locally');
  }
  assert.deepEqual(errors,[]);await page.close();
}

(async()=>{
  assert(additions.length,'No supplement to exercise');
  const browser=await chromium.launch({channel:'chrome'});
  try{
    for(const mobile of [false,true])for(const version of capture?['before','after']:['after'])await check(browser,mobile,version);
  }finally{await browser.close()}
})();
