// node tools/ambulance-model.cjs [--capture BASE_SHA] with playwright-core and Chrome.
const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const {mkdirSync,readFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const capture=process.argv[2]==='--capture',out='docs/review/ambulance-model';
const versions={after:readFileSync('public/index.html','utf8')};
if(capture){
 versions.before=execFileSync('git',['show',`${process.argv[3]}:public/index.html`],{encoding:'utf8',maxBuffer:4000000});
 mkdirSync(out,{recursive:true});
}
async function check(browser,device,version,html){
 const phone=device==='phone',width=phone?390:1280,height=phone?844:800;
 const page=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,deviceScaleFactor:phone?2:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('http://localhost/',route=>route.fulfill({contentType:'text/html',body:html}));
 await page.goto('http://localhost/');
 const result=await page.evaluate(({width,height,phone,after})=>{
  const g=ambulanceModel(),u=g.userData;
  if(g!==ambulanceModel()||u.w!==2.04||u.d!==5.2||!u.redLight.color||!u.blueLight.color)throw Error('model API');
  const bounds=new T.Box3().setFromObject(g),size=bounds.getSize(new V());
  if(after){
   if(u.doors.length!==2)throw Error('missing leaves');
   for(const [i,d] of u.doors.entries()){
    const s=i?1:-1;
    if(d.rotation.y||d.position.distanceTo(new V(.84*s,0,2.61))>.0001)throw Error('hinge');
    let last=2.6;
    for(let n=0;n<=12;n++){
     d.rotation.y=s*n*PI/24;
     const edge=d.localToWorld(new V(-s*.835,1,0));
     if(edge.z<=last||edge.x*s<0)throw Error('inward swing');last=edge.z;
    }
    d.rotation.y=0;
   }
  }
  // Three fixed camera views of the runtime model, independent of traffic and HUD.
  const studio=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.1,60),sun=new T.DirectionalLight(0xfff4dd,1.7);
  sun.position.set(5,7,4);studio.background=new T.Color(0x455666);
  studio.add(g,sun,new T.HemisphereLight(0xffffff,0xc9d8f4,2.2));
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),ratio=devicePixelRatio;
  canvas.width=width*ratio;canvas.height=height*ratio;ctx.scale(ratio,ratio);
  canvas.style=`position:fixed;inset:0;z-index:2147483647;width:${width}px;height:${height}px`;
  document.body.append(canvas);renderer.setPixelRatio(ratio);
  const top=phone?280:450;
  function view(x,y,w,h,eye,target){
   cam.aspect=w/h;cam.updateProjectionMatrix();cam.position.set(...eye);cam.lookAt(...target);
   renderer.setSize(w,h,false);renderer.render(studio,cam);ctx.drawImage(renderer.domElement,x,y,w,h);
  }
  view(0,0,width,top,phone?[6.5,3,-4.8]:[5.3,2.9,-3.8],[0,1.27,0]);
  const rear=(open)=>view(phone||!open?0:width/2,top+(phone&&open?282:0),phone?width:width/2,phone?282:350,[.42,1.83,8],[0,1.36,2.55]);
  rear(false);
  const hits=()=>{
   g.updateMatrixWorld();return new T.Raycaster(new V(.2,1.2,4),new V(0,0,-1)).intersectObject(g,true)[0]?.point.z;
  };
  const closed=hits();if(after)u.doors.forEach((d,i)=>d.rotation.y=(i?1:-1)*PI/2);
  const open=hits();rear(true);
  if(after&&!(closed>2.58&&open<0))throw Error(`blocked bay ${closed} -> ${open}`);
  return {size:size.toArray(),closed,open};
 },{width,height,phone,after:version==='after'});
 result.size.forEach((v,i)=>assert.ok(Math.abs(v-[2.18,2.7,5.26][i])<.001,JSON.stringify(result)));
 if(capture)await page.screenshot({path:`${out}/${device}-${version}.png`});
 assert.deepEqual(errors,[]);console.log(device,version,result);await page.close();
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{for(const device of ['desktop','phone'])for(const [version,html] of Object.entries(versions))await check(browser,device,version,html)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
