// Expand a licensed GLB's meshopt views without changing its geometry or textures.
const {readFileSync,writeFileSync}=require('node:fs');
const {pathToFileURL}=require('node:url');

(async()=>{
 const [input,output]=process.argv.slice(2);
 if(!input||!output)throw new Error('Usage: node tools/unpack-vehicle.cjs source.glb output.glb');
 const bytes=readFileSync(input);
 if(bytes.readUInt32LE(0)!==0x46546c67||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw new Error('Expected a complete GLB 2.0 file');
 const length=bytes.readUInt32LE(12),json=JSON.parse(bytes.toString('utf8',20,20+length)),bin=bytes.subarray(28+length);
 const {MeshoptDecoder}=await import(pathToFileURL(require.resolve('three/examples/jsm/libs/meshopt_decoder.module.js')).href);
 await MeshoptDecoder.ready;
 const parts=[];let offset=0,count=0;
 for(const view of json.bufferViews){
  const packed=view.extensions?.EXT_meshopt_compression;
  let data;
  if(packed){
   if(packed.buffer!==0)throw new Error('Compressed data must be embedded in the GLB');
   data=new Uint8Array(packed.count*packed.byteStride);
   MeshoptDecoder.decodeGltfBuffer(data,packed.count,packed.byteStride,bin.subarray(packed.byteOffset,packed.byteOffset+packed.byteLength),packed.mode,packed.filter);
   if(data.length!==view.byteLength)throw new Error('Decoded view length differs from its declared length');
   delete view.extensions.EXT_meshopt_compression;
   if(!Object.keys(view.extensions).length)delete view.extensions;
   count++;
  }else{
   if(view.buffer!==0)throw new Error('Uncompressed data must be embedded in the GLB');
   data=bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
   if(data.length!==view.byteLength)throw new Error('Truncated embedded view');
  }
  view.buffer=0;view.byteOffset=offset;
  const padded=Buffer.alloc(Math.ceil(data.length/4)*4);padded.set(data);parts.push(padded);offset+=padded.length;
 }
 if(!count)throw new Error('No meshopt views found; refusing an unnecessary rewrite');
 json.buffers=[{byteLength:offset}];
 for(const field of ['extensionsUsed','extensionsRequired']){
  if(json[field])json[field]=json[field].filter(name=>name!=='EXT_meshopt_compression');
 }
 json.asset.generator='Devu Drive lossless meshopt expansion';
 json.asset.extras={...json.asset.extras,modifications:'Expanded EXT_meshopt_compression into embedded uncompressed buffer views. Source geometry, materials and textures retained.'};
 const encoded=Buffer.from(JSON.stringify(json)),text=Buffer.alloc(Math.ceil(encoded.length/4)*4,32);text.set(encoded);
 const result=Buffer.alloc(28+text.length+offset);
 [0x46546c67,2,result.length,text.length,0x4e4f534a].forEach((value,i)=>result.writeUInt32LE(value,i*4));
 text.copy(result,20);result.writeUInt32LE(offset,20+text.length);result.writeUInt32LE(0x004e4942,24+text.length);
 Buffer.concat(parts).copy(result,28+text.length);writeFileSync(output,result);
 console.log(`Expanded ${count} views: ${bytes.length} -> ${result.length} bytes`);
})().catch(error=>{console.error(error);process.exitCode=1});
