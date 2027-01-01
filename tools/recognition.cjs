// Run from the repository root with Chrome and playwright-core available.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');

const root = 'public/recognition';
const assets = new Set(fs.readdirSync(root));
const pictures = [...assets].filter(name => name.endsWith('.jpg')).sort();
const types = {'.html':'text/html','.js':'application/javascript','.jpg':'image/jpeg'};
const server = http.createServer((req,res) => {
  const name = req.url === '/' ? 'index.html' : req.url.slice(1);
  if (!assets.has(name)) return res.writeHead(404).end();
  res.setHeader('Content-Type', types[path.extname(name)]);
  fs.createReadStream(`${root}/${name}`).pipe(res);
});
const evidence = process.env.RECOGNITION_EVIDENCE;
const photos = ['0m-out.jpg','100m-out.jpg','way-28110959.jpg'].map((name,i) => ({
  file:{name:`choice-${i}.jpg`,mimeType:'image/jpeg',buffer:fs.readFileSync(`${root}/${name}`)},
  meta:{file:`choice-${i}.jpg`,source:'Synthetic test fixture',credit:'Game renderer',rights:'Fixture only',date:'2026-12-31',pose:'Public sample test'}
}));
const fixture = (ids,answer=0) => ({
  benchmark:'station-500-v1',reviewed:true,items:Object.fromEntries(ids.map((id,i) =>
    [id,{answer:(answer+i)%3,options:photos.map(f=>f.meta)}]))
});

async function photograph(page, manifest, files=photos.map(f=>f.file)) {
  const adult = page.locator('#setup details');
  if (!await adult.evaluate(el=>el.open)) await adult.locator('summary').click();
  await page.locator('#manifest').setInputFiles({name:'reviewed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(manifest))});
  await page.locator('#photos').setInputFiles(files);
  await page.click('#load');
}
async function finishStudy(page, count) {
  let slowest = 0;
  for(let i=0;i<count;i++) {
    const image = page.locator('#game');
    slowest=Math.max(slowest,await image.evaluate(async img=>{
      const start=performance.now();
      await img.decode();
      return Math.round(performance.now()-start);
    }));
    assert.equal(await page.isVisible('#local'), false, 'Prior scores must stay out of the blind round');
    assert.equal(await page.locator('#choices button').count(),0);
    assert.ok(await page.locator('body').evaluate(b=>b.scrollWidth<=innerWidth));
    await page.click('#next');
  }
  return slowest;
}
async function answerRound(page, decide) {
  while(await page.isVisible('#stage')) {
    if(await page.isVisible('#unverified')) { await page.click('#next'); continue; }
    const id = (await page.getAttribute('#game','src')).slice(2,-4);
    const strategy = decide(id);
    if(strategy==='unsure') {
      await page.click('#unsure');
    } else {
      const src = await page.evaluate(({id,strategy})=>round.items.get(id).choices.find(option=>
        option.correct===(strategy==='correct')).src,{id,strategy});
      await page.locator('#choices button').filter({has:page.locator(`img[src="${src}"]`)}).click();
      await page.selectOption('#cue',{label:'Walls'});
    }
    await page.click('#next');
  }
}
async function artifact(page, name) {
  if(evidence) await page.screenshot({path:path.join(evidence,name),quality:88});
}
async function rehearsal(page, capture) {
  await page.click('#demo');
  if(capture==='phone') {
    await page.click('#next');await page.click('#next');
    await page.locator('#game').evaluate(img=>img.decode());
    await artifact(page,'phone-lane.jpg');
    await page.click('#stop');
    await page.click('#demo');
  }
  const slowest=await finishStudy(page,3);
  assert.equal(await page.isEnabled('#next'),false);
  for(const image of await page.locator('#choices img').all()) await image.evaluate(img=>img.decode());
  if(capture==='laptop') await artifact(page,'laptop-matching.jpg');
  for(let i=0;i<3;i++){await page.click('#unsure');await page.click('#next');}
  assert.match(await page.innerText('#summary'),/No recognition results were saved/);
  assert.equal(await page.isEnabled('#export'),false);
  return slowest;
}
async function scored(page) {
  const ids = pictures.map(name=>name.slice(0,-4));
  assert.equal(ids.length,14);
  await page.click('#again');
  await photograph(page,fixture(ids),photos.slice(1).map(f=>f.file));
  await page.getByText(/Select choice-0.jpg/).waitFor();
  assert.equal(await page.isVisible('#stage'),false);

  await photograph(page,fixture(['100m-out']));
  await page.locator('#stage').waitFor();
  await finishStudy(page,14);
  await answerRound(page,()=> 'unsure');
  assert.match(await page.innerText('#counts'),/Corridor: 0 \/ 1 correct; 1 unsure; 5 unverified/);
  assert.match(await page.innerText('#stored'),/1 completed photo round.*0 met/);
  await page.click('#again');
  await photograph(page,fixture(ids));
  await page.getByText(/A different pack is saved/).waitFor();
  page.on('dialog',dialog=>dialog.accept());
  await page.click('#clear');

  await photograph(page,fixture(ids));
  await page.locator('#stage').waitFor();
  await finishStudy(page,14);
  await answerRound(page,id=>id==='300m-back'||id==='way-28110959-back'?'wrong':'correct');
  assert.match(await page.innerText('#summary'),/did not meet/);
  assert.match(await page.innerText('#counts'),/Corridor: 5 \/ 6 correct/);
  assert.match(await page.innerText('#counts'),/Ordinary: 5 \/ 6 correct/);
  assert.match(await page.innerText('#counts'),/Reverse: 0 \/ 2 correct/);
  await page.click('#again');
  await page.click('#clear');

  for(let i=0;i<2;i++){
    await photograph(page,fixture(ids));
    await page.locator('#stage').waitFor();
    await finishStudy(page,14);
    await answerRound(page,id=>id==='300m-back'?'wrong':id==='way-28110954'?'unsure':'correct');
    assert.match(await page.innerText('#summary'),/met the project threshold/);
    assert.equal((await page.innerText('#stored')).includes('Pass for this pack only'),i===1);
    if(i===0) await page.click('#again');
  }
  await page.reload();
  assert.match(await page.innerText('#stored'),/2 completed photo round.*2 met/);
  const download = page.waitForEvent('download');
  await page.click('#export');
  const stream = await (await download).createReadStream();
  let json='';
  for await(const chunk of stream) json+=chunk;
  const data=JSON.parse(json);
  assert.deepEqual(Object.keys(data).sort(),['cueNames','pack','passingRounds','rounds','segments','version']);
  assert.match(data.pack,/^[a-f0-9]{64}$/);
  assert.equal(data.rounds,2);assert.equal(data.passingRounds,2);
  assert.equal(data.segments['300m-back'].incorrect,2);
  assert.equal(data.segments['way-28110954'].unsure,2);
  const lane = data.segments['way-28110959-back'];
  assert.equal(lane.correct,2);assert.equal(lane.choices.reduce((a,b)=>a+b),2);
  assert.equal(lane.cues[data.cueNames.indexOf('Walls')],2);
  assert.doesNotMatch(json,/blob:|choice-\d|Synthetic test fixture/);
  await page.click('#clear');
  assert.equal(await page.isEnabled('#export'),false);
}
async function main() {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome'});
    if(evidence) fs.mkdirSync(evidence,{recursive:true});
    for(const [type,width,height] of [['laptop',1280,900],['phone',390,844],['tablet',820,1180]]) {
      const page=await browser.newPage({viewport:{width,height},hasTouch:type!=='laptop'});
      const errors=[],external=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',request=>{
        if(/^https?:/.test(request.url())&&!request.url().startsWith(url))external.push(request.url());
      });
      await page.goto(url);
      const slowest=await rehearsal(page,type);
      if(type==='laptop') await scored(page);
      assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
      await page.close();
      console.log(`${type} ${width}x${height}: rehearsal passed; longest image decode wait ${slowest} ms${type==='laptop'?'; blocking, scoring and private aggregate export passed':''}`);
    }
  } finally {
    await browser?.close();
    server.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
