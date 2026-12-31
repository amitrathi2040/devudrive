// node tools/street-wear.cjs BASE_SHA [capture-directory] (playwright-core + Chrome)
const {chromium,devices}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const assert=require('node:assert/strict');
const [base,out]=process.argv.slice(2);
const pages={before:execFileSync('git',['show',`${base}:public/index.html`]),after:readFileSync('public/index.html')};
const server=require('node:http').createServer((req,res)=>{
 const map=req.url==='/kachiguda.json';
 res.setHeader('Content-Type',map?'application/json':'text/html; charset=utf-8');
 res.end(map?readFileSync('public/kachiguda.json'):pages[req.url.slice(1)])
});
server.listen(0,'127.0.0.1',async()=>{
 let browser;
 try{
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
  console.log(browser.version());if(out)mkdirSync(out,{recursive:true});
  for(const [device,options] of Object.entries({desktop:{viewport:{width:1280,height:800}},phone:devices['Pixel 7']}))for(const version of Object.keys(pages)){
   const page=await browser.newPage(options),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`http://127.0.0.1:${server.address().port}/${version}`);
   await page.getByRole('button',{name:/Start ride/}).click();
   await page.waitForFunction(()=>trip?.loaded&&trip.roam&&trip.mapStreets.length,null,{timeout:60000});
   for(const lane of [[28110958,5,7],[142301215,1,30]]){
    const {image,...stats}=await page.evaluate(([id,index,along])=>{
     const r=trip,line=localMap.roads.find(row=>row[0]===id)[1];
     const [ax,az]=line[index-1],[bx,bz]=line[index],heading=Math.atan2(bx-ax,az-bz);
     r.position=[localMap.origin[0]+(ax*.1+along*sin(heading))/localMap.east,localMap.origin[1]-(az*.1-along*cos(heading))/111195];
     const [x,z]=worldPoint(r.position);Object.assign(r,{x,z,heading,camera:2,v:0,tilePos:[x,z],lastBuild:clock});
     clock=12;dirtyCity=false;buildStreets(x,z);
     const layer=()=>district.children.find(m=>typeof streetWear!=='undefined'&&m.material===streetWear);
     const first=layer()?.geometry.attributes.position.array,times=[];
     for(let i=0;i<7;i++){const start=performance.now();buildStreets(x,z);times.push(performance.now()-start)}
     const mesh=layer();if(first&&!first.every((v,i)=>v===mesh.geometry.attributes.position.array[i]))throw Error('unstable placement');
     streetFrame();const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
     function pixels(){const buf=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);return buf}
     const image=renderer.domElement.toDataURL('image/jpeg',.93),on=pixels(),{calls,triangles}=renderer.info.render;
     let changed=0,extraCalls=0,extraTriangles=0;
     if(mesh){mesh.visible=false;renderer.render(streetScene,eye);const off=pixels();
      extraCalls=calls-renderer.info.render.calls;extraTriangles=triangles-renderer.info.render.triangles;
      for(let i=0;i<on.length;i+=4)if(abs(on[i]-off[i])+abs(on[i+1]-off[i+1])+abs(on[i+2]-off[i+2])>24)changed++
     }
     return {image,w,h,buildMs:times.sort((a,b)=>a-b)[3],calls,triangles,extraCalls,extraTriangles,changed}
    },lane);
    console.log(device,version,lane[0],JSON.stringify(stats));
    if(version==='after')assert(stats.changed>200&&stats.extraCalls===1&&stats.extraTriangles<4000);
    if(out)writeFileSync(`${out}/${device}-${lane[0]}-${version}.jpg`,Buffer.from(image.split(',')[1],'base64'))
   }
   assert.deepEqual(errors,[]);await page.close()
  }
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
});
