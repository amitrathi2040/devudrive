// node tools/vehicle-model-review.cjs [--capture]
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const {dirname,join}=require('node:path');
const {readFileSync,writeFileSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const {gameServer}=require('./game-fixture.cjs');
const capture=process.argv.includes('--capture'),codeChannel=process.argv.includes('--code-channel');
const sha=execFileSync('git',['rev-parse','HEAD']).toString().trim(),raw=`https://raw.githubusercontent.com/amitrathi2040/devudrive/${sha}/public`;
const html=readFileSync('public/model-review.html','utf8')
 .replace('<script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>\n<script src="./vendor/gltf-loader.js"></script>\n<script>',
 `<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js"}}</script>\n<script type="module">\nimport * as THREE from 'three';\nimport {GLTFLoader} from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';\nwindow.THREE=THREE;window.DevuGLTF={GLTFLoader};`)
 .replace("'./models/'",`'${raw}/models/'`)
 .replace('href="./models/LICENSE.md"',`href="https://github.com/amitrathi2040/devudrive/blob/${sha}/public/models/LICENSE.md"`);
const server=gameServer(codeChannel?{'/model-review.html':html}:undefined);
async function open(browser,phone=false,failAsset=false){
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:1000},hasTouch:phone});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('https://**',route=>route.abort());
 await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js',route=>route.fulfill({path:join(dirname(require.resolve('three')),'three.min.js')}));
 if(codeChannel){
  for(const file of ['build/three.module.js','examples/jsm/loaders/GLTFLoader.js','examples/jsm/utils/BufferGeometryUtils.js']){
   await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/'+file,route=>route.fulfill({path:join(dirname(require.resolve('three')),'..',file),contentType:'text/javascript'}));
  }
  for(const file of ['swift','ola'])await page.route(raw+'/models/'+file+'.glb',route=>route.fulfill({path:'public/models/'+file+'.glb',contentType:'model/gltf-binary'}));
 }
 if(failAsset)await page.route('**/models/swift.glb',route=>route.abort());
 await page.goto(`http://127.0.0.1:${server.address().port}/model-review.html`);
 return {page,errors};
}
async function check(browser,phone){
 const {page,errors}=await open(browser,phone);
 for(const id of ['swift','ola','swift']){
  await page.getByLabel('Candidate',{exact:true}).selectOption(id);
  assert.match(await page.locator('#model option:checked').textContent(),/unverified/,'candidate selections disclose unresolved generation or trim');
  await page.waitForFunction(()=>window.vehicleReview?.source&&!vehicleReview.loading,null,{timeout:60000});
  const source=await page.evaluate(()=>{
   const r=vehicleReview;let triangles=0,textured=0;
   r.active.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;if(o.material.map)textured++}});
   return {metadata:r.source,triangles,textured};
  });
  assert.match(source.metadata.source,id==='swift'?/swift-2024-07cf082/:/ola-electric-activa-e1f193/,'selection loads the correct original artwork');
  assert(source.triangles>30000&&source.textured>0,'real source geometry and embedded textures are displayed, not a primitive substitute');
  const views=[];
  for(const view of ['Front','Side','Rear']){
   await page.getByRole('button',{name:view,exact:true}).click();
   const extent=await page.evaluate(()=>{
    const {active,camera}=vehicleReview,b=new THREE.Box3().setFromObject(active),v=new THREE.Vector3();let extent=0;
    for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
     v.set(x,y,z).project(camera);extent=Math.max(extent,Math.abs(v.x),Math.abs(v.y));
    }
    return extent;
   });
   assert(extent<=.95,`${id} ${view}: full model fits the camera (${extent})`);
   views.push(await page.locator('canvas').evaluate(canvas=>canvas.toDataURL()));
  }
  assert.equal(new Set(views).size,3,'front/side/rear produce distinct actual renders');
  await page.getByRole('button',{name:'Front',exact:true}).click();
  if(capture&&id==='ola')await page.screenshot({path:`docs/review/vehicles-275/real-model-${phone?'phone':'desktop'}.jpg`,type:'jpeg',quality:91,fullPage:true});
 }
 const canvas=page.locator('canvas'),box=await canvas.boundingBox(),before=await canvas.evaluate(c=>c.toDataURL());
 await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);
 await page.mouse.down();await page.mouse.move(box.x+box.width*.7,box.y+box.height*.5,{steps:4});await page.mouse.up();
 assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),before,'pointer dragging rotates the actual model');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'review controls fit the viewport');
 assert.deepEqual(errors,[]);
 await page.close();console.log(`${phone?'Phone':'Desktop'}: real asset switching, three views, drag rotation and layout passed`);
}
(async()=>{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  await check(browser,false);await check(browser,true);
  const {page,errors}=await open(browser,false,true);
  await page.getByRole('alert').filter({hasText:'Could not load Suzuki Swift (generation unverified)'}).waitFor();
  assert.equal(await page.evaluate(()=>vehicleReview.active),null,'failed assets never show a success-shaped replacement');
  await page.getByLabel('Candidate',{exact:true}).selectOption('ola');
  await page.waitForFunction(()=>vehicleReview.source&&!vehicleReview.loading,null,{timeout:60000});
  assert.deepEqual(errors,[]);await page.close();
  console.log('Asset failure: visible error, no fallback and recovery by switching passed');
  const output=process.argv.indexOf('--html');
  if(codeChannel&&output>=0){
   if(!process.argv[output+1])throw new Error('--html requires an output filename');
   writeFileSync(process.argv[output+1],html);
  }
 }finally{await browser.close();server.close()}
})().catch(error=>{console.error(error);server.close();process.exitCode=1});
