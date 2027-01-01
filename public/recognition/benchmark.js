'use strict';

const $ = id => document.getElementById(id);
const version = 'station-500-v1';
const storageKey = `devu-recognition-${version}`;
const groups = {
  corridor: ['100m-out','200m-out','300m-out','400m-out','500m-out','300m-back'],
  ordinary: ['way-28110954','way-28110959','way-28110959-back','way-281764070','ward-28110312','ward-142301215'],
  landmark: ['0m-out','0m-back']
};
const practice = ['0m-out',...groups.corridor.slice(0,5),'0m-back','300m-back',...groups.ordinary];
const reverse = ['300m-back','way-28110959-back'];
const cueNames = Array.from($('cue').options).slice(1).map(o => o.value);
const stat = () => ({correct:0,incorrect:0,unsure:0,unverified:0});
const limits = {corridor:5,ordinary:5,reverse:1,rounds:2};
const format = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
let saved = null, round = null, busy = false;

function note(text='') { $('message').textContent=text; }
function shuffled(values) {
  const copy = [...values];
  for(let i=copy.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
    b=>b.toString(16).padStart(2,'0')).join('');
}
function addImage(src,alt) {
  const image=document.createElement('img');
  image.src=src;
  image.alt=alt;
  return image;
}
function button(text,action) {
  const b=document.createElement('button');
  b.type='button';b.textContent=text;b.onclick=action;
  return b;
}
function readiness() {
  if (!saved) return 'No rounds saved.';
  const pass = saved.rounds >= limits.rounds && saved.rounds === saved.passingRounds;
  return `${saved.rounds} completed photo round(s); ${saved.passingRounds} met the threshold. `+
    (pass?'Pass for this pack only.':'Benchmark threshold not met.');
}
function updateLocal() {
  $('stored').textContent=readiness();
  $('export').disabled=$('clear').disabled=!saved;
}
try {
  const raw=localStorage.getItem(storageKey);
  if(raw!==null) {
    const candidate=JSON.parse(raw);
    if(candidate.version!==version||typeof candidate.pack!=='string'||!Number.isInteger(candidate.rounds)||
        !Number.isInteger(candidate.passingRounds)||!practice.every(id=>candidate.segments?.[id])) throw Error();
    saved=candidate;
  }
} catch {
  note('Saved results could not be read. A completed round can still be exported.');
}
updateLocal();

function checkedReference(ref) {
  return ref && typeof ref.file==='string' && /^[A-Za-z0-9_-]+\.(jpe?g|png|webp)$/i.test(ref.file) &&
    ['source','credit','rights','pose'].every(key=>typeof ref[key]==='string'&&ref[key].trim()) &&
    typeof ref.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(ref.date) &&
    Number.isFinite(Date.parse(ref.date)) && new Date(ref.date).toISOString().slice(0,10)===ref.date;
}
async function openPack() {
  const file=$('manifest').files[0],photos=[...$('photos').files],urls=[];
  if(!file||file.size>128_000||photos.length>42) throw Error('Choose a manifest (up to 128 KB) and up to 42 photos.');
  const text=await file.text();
  let data;
  try { data=JSON.parse(text); } catch { throw Error('The manifest is not valid JSON.'); }
  if(data?.benchmark!==version||data.reviewed!==true||!data.items||Object.keys(data.items).some(id=>!practice.includes(id))) {
    throw Error('Use a project-reviewed manifest for this benchmark version.');
  }
  const files=new Map(photos.map(photo=>[photo.name,photo])),loaded=new Map(),items=new Map();
  if(files.size!==photos.length) throw Error('The selected photos must have distinct filenames.');
  try {
    for(const id of practice) {
      const item=data.items[id];
      if(item==null) continue;
      if(!Number.isInteger(item.answer)||item.answer<0||item.answer>2||!Array.isArray(item.options)||
          item.options.length!==3||!item.options.every(checkedReference)) {
        throw Error(`Invalid photo record for ${id}. Check the answer key, dates, rights, credit and pose.`);
      }
      const choices=[];
      for(const [slot,ref] of item.options.entries()) {
        if(!loaded.has(ref.file)) {
          const image=files.get(ref.file),type=format[ref.file.split('.').at(-1).toLowerCase()];
          if(!image?.size||image.size>5_000_000) throw Error(`Select ${ref.file} (up to 5 MB).`);
          const bytes=await image.arrayBuffer();
          const src=URL.createObjectURL(new Blob([bytes],{type}));
          urls.push(src);
          try { await addImage(src,'').decode(); } catch { throw Error(`Cannot read photo ${ref.file}.`); }
          loaded.set(ref.file,{src,hash:await digest(bytes)});
        }
        choices.push({...loaded.get(ref.file),slot,correct:slot===item.answer});
      }
      if(new Set(choices.map(choice=>choice.hash)).size!==3) throw Error(`Use three distinct photos for ${id}.`);
      items.set(id,{choices,references:item.options});
    }
    if(!items.size) throw Error('No supported views. Use the synthetic rehearsal while references are pending.');
    const pack=await digest(new TextEncoder().encode(text+[...loaded.values()].map(image=>image.hash).join('')));
    if(saved&&saved.pack!==pack) throw Error('A different pack is saved. Export and clear it before starting a new pack.');
    return {pack,items,urls};
  } catch (error) {
    urls.forEach(src=>URL.revokeObjectURL(src));
    throw error;
  }
}
function start(pack) {
  round={...pack,index:0,order:pack?practice:['0m-out','300m-back','way-28110959'],answers:{},phase:'study'};
  $('setup').hidden=$('results').hidden=$('local').hidden=true;
  $('stage').hidden=false;
  show();
}
function choose(choice,control) {
  round.choice=choice;
  for(const b of [...$('choices').children,$('unsure')]) b.setAttribute('aria-pressed',String(b===control));
  $('next').disabled=false;
}
function show() {
  const {phase,index,order,items}=round,id=order[index],study=phase==='study',demo=!items;
  $('title').textContent=`${demo?'Synthetic rehearsal · ':''}${study?'Practice':'Match'} ${index+1} of ${order.length}`;
  $('instruction').textContent=study?'Look at the street scene. Notice a few features that could help you recognize it later.':
    `Which ${demo?'simulated view':'photo'} shows the same street as the game view? A different approach may change what you see.`;
  $('game').src=`./${id}.jpg`;
  $('choices').replaceChildren();
  $('cue').selectedIndex=0;$('unsure').setAttribute('aria-pressed','false');
  $('unverified').hidden=true;$('response').hidden=true;round.choice=null;
  $('next').textContent=study&&index===order.length-1?'Start matching':!study&&index===order.length-1?'Finish round':'Next';
  $('next').disabled=false;
  if(!study) {
    const options=demo?[{src:`./${id}.jpg`,correct:true},...practice.filter(v=>v!==id).slice(-2).map(v=>({src:`./${v}.jpg`,correct:false}))]:
      items.get(id)?.choices;
    if(!options) {
      $('unverified').hidden=false;
    } else {
      $('response').hidden=false;$('next').disabled=true;
      for(const [i,choice] of shuffled(options).entries()) {
        const label=`Choice ${'ABC'[i]}`;
        const b=button(label,()=>choose(choice,b));
        b.prepend(addImage(choice.src,''));b.setAttribute('aria-pressed','false');
        $('choices').append(b);
      }
    }
  }
  $('title').focus();
}
function record() {
  const {order,index,choice}=round;
  const outcome=!choice?'unverified':choice.unsure?'unsure':choice.correct?'correct':'incorrect';
  round.answers[order[index]]={outcome,slot:choice?.slot,cue:$('cue').selectedIndex-1};
}
function tally(ids) {
  const counts=stat();
  for(const id of ids) counts[round.answers[id].outcome]++;
  return counts;
}
function commit(pass) {
  saved??={version,pack:round.pack,rounds:0,passingRounds:0,segments:Object.fromEntries(practice.map(id=>
    [id,{...stat(),choices:[0,0,0],cues:cueNames.map(()=>0)}]))};
  saved.rounds++;saved.passingRounds+=Number(pass);
  for(const [id,{outcome,slot,cue}] of Object.entries(round.answers)) {
    const totals=saved.segments[id];totals[outcome]++;
    if(Number.isInteger(slot))totals.choices[slot]++;
    if(cue>=0)totals.cues[cue]++;
  }
  try { localStorage.setItem(storageKey,JSON.stringify(saved)); }
  catch { note('Browser storage failed. Export these results before leaving.'); }
  updateLocal();
}
function results() {
  $('stage').hidden=true;$('results').hidden=$('local').hidden=false;
  const list=$('counts');
  list.replaceChildren();
  const demo=!round.items;
  if(demo) {
    $('summary').textContent='Synthetic rehearsal finished. No recognition results were saved.';
  } else {
    const reports=[...Object.entries(groups),['reverse',reverse]];
    const totals=Object.fromEntries(reports.map(([name,ids])=>[name,tally(ids)]));
    const pass=!practice.some(id=>round.answers[id].outcome==='unverified')&&
      ['corridor','ordinary','reverse'].every(name=>totals[name].correct>=limits[name]);
    commit(pass);
    $('summary').textContent=pass?'This round met the project threshold.':'This round did not meet the project threshold.';
    for(const [name,counts] of Object.entries(totals)) {
      const li=document.createElement('li');
      li.textContent=`${name[0].toUpperCase()+name.slice(1)}: ${counts.correct} / ${counts.correct+counts.incorrect+counts.unsure} correct; ${counts.unsure} unsure; ${counts.unverified} unverified.`;
      list.append(li);
    }
    const credits=document.createElement('li'),details=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent='Photo credits (adult only)';details.append(summary);
    const seen=new Set();
    for(const {references} of round.items.values()) for(const ref of references) if(!seen.has(ref.file)) {
      seen.add(ref.file);
      const p=document.createElement('p');p.textContent=`${ref.credit} · ${ref.source} · ${ref.date} · ${ref.rights}`;details.append(p);
    }
    credits.append(details);list.append(credits);
  }
  $('resultTitle').focus();
}
function reset() {
  round?.urls?.forEach(src=>URL.revokeObjectURL(src));round=null;
  $('stage').hidden=$('results').hidden=true;$('setup').hidden=$('local').hidden=false;
  $('choices').replaceChildren();$('game').removeAttribute('src');$('counts').replaceChildren();$('demo').focus();
}
$('demo').onclick=()=>{note();start(null);};
$('load').onclick=async()=>{
  if(busy)return;
  busy=$('load').disabled=$('demo').disabled=true;note('Checking reviewed photos…');
  try { const pack=await openPack();note();start(pack); }
  catch (error) { note(error.message); }
  finally { busy=$('load').disabled=$('demo').disabled=false; }
};
$('next').onclick=()=>{
  if(round.phase==='match')record();
  if(++round.index===round.order.length) {
    if(round.phase==='match')return results();
    round.phase='match';round.index=0;round.order=shuffled(round.order);
  }
  show();
};
$('unsure').onclick=()=>choose({unsure:true},$('unsure'));
$('stop').onclick=()=>{reset();note('Round stopped. No results saved.');};
$('again').onclick=reset;
$('export').onclick=()=>{
  const src=URL.createObjectURL(new Blob([JSON.stringify({...saved,cueNames},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=src;a.download='devu-street-recognition-aggregate.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(src),1000);
};
$('clear').onclick=()=>{
  if(!confirm('Delete recognition results saved on this browser?'))return;
  try { localStorage.removeItem(storageKey);saved=null;updateLocal();note('Local results cleared.'); }
  catch { note('Browser storage could not be cleared.'); }
};
