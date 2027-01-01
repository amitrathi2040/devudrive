// node tools/route-audit-print.cjs [--check] [--capture] — Chrome and playwright-core.
const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { chromium } = require('playwright-core');

const output = 'docs/review/route-audit';
const path = `${output}/print.html`;
const map = JSON.parse(readFileSync('public/kachiguda.json', 'utf8'));
const html = readFileSync('public/index.html');
const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const osm = 'https://www.openstreetmap.org';
const pin = ([lon, lat], label) => `<a href="${osm}/?mlat=${lat}&amp;mlon=${lon}#map=19/${lat}/${lon}">${escape(label)}</a>`;
const project = ([lon, lat]) => [(lon - map.origin[0]) * map.east, (map.origin[1] - lat) * 111195];
const delta = ([x,z], [a,b]) => [a-x,b-z];
const dot = ([x,z], [a,b]) => x*a+z*b;
const metres = ([x,z]) => Math.hypot(x,z);
const segments = map.roads.flatMap(([id, line, name, , oneWay, , restricted, , , tags]) =>
  line.slice(1).map((b,i) => {
    const a = line[i].map(n => n/10), v = delta(a,b.map(n => n/10));
    return { id, a, v, length: metres(v), name, oneWay, restricted, tags };
  }).filter(s => s.length));

function leg(from, to) {
  const v = delta(from,to), length = metres(v);
  if (!length) return 'Unmatched';
  const mid = from.map((n,i) => n+v[i]/2);
  let match, best = Infinity;
  for (const s of segments) {
    const offset = delta(s.a,mid);
    const t = Math.max(0,Math.min(1,dot(offset,s.v)/s.length**2));
    const distance = metres(offset.map((n,i) => n-t*s.v[i]));
    const alignment = dot(v,s.v)/(length*s.length);
    if (distance > 2 || Math.abs(alignment) < .8) continue;
    const score = distance+2*(1-Math.abs(alignment));
    if (score < best) { best = score; match = { ...s, alignment }; }
  }
  if (!match) return 'Unmatched';
  const direction = !match.oneWay ? 'one-way not tagged' : match.alignment > 0 ? 'one-way aligned' : 'against mapped one-way';
  const access = match.restricted ? 'restricted in extract' : match.tags?.access ? `access=${match.tags.access}` : 'access not tagged';
  return `<a href="${osm}/way/${match.id}">${escape(match.name || 'Unnamed way')} (${match.id})</a><br>${direction}; ${escape(access)}`;
}

function locator(route, points) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const west = Math.min(...xs), north = Math.min(...ys);
  const scale = Math.min(276/(Math.max(...xs)-west || 1),116/(Math.max(...ys)-north || 1));
  const xy = points.map(([x,z]) => [12+(x-west)*scale,12+(z-north)*scale].map(n => n.toFixed(1)));
  const marker = (i, color, radius) => `<circle cx="${xy[i][0]}" cy="${xy[i][1]}" r="${radius}" fill="${color}"/>`;
  return `<svg class="locator" viewBox="0 0 320 140" role="img" aria-label="North-up route locator; start is green, finish is red">
<polyline points="${xy.join(' ')}" fill="none" stroke="#24558a" stroke-width="2"/>
${route.turns.map(t => marker(t.index,'#24558a',2)).join('')}${marker(0,'#126338',4)}${marker(xy.length-1,'#a62928',4)}
<text x="298" y="16">N ↑</text></svg>`;
}

function sheet(route) {
  const points = route.points.map(project);
  const rows = route.turns.map(({ at, index, label }, i) => {
    const p = points[index], nearGate = map.gates.some(g => metres(delta(p,g.map(n => n/10))) <= 20);
    return `<tr><td>${i+1}. ${escape(label)}<br>${Math.round(at)} m · ${pin(route.points[index],'OSM location')}</td>
<td>${leg(points[index-1],p)}</td><td>${leg(p,points[index+1])}</td>
<td>${nearGate ? 'Gate pin within 20 m; check which way it serves.' : 'No gate pin within 20 m in extract.'}<br>Divider and landmark: check.</td>
<td class="marks"><span>□ ✓</span> <span>□ ✗</span></td></tr>`;
  }).join('\n');
  return `<section id="${escape(route.id)}"><h2>${escape(route.from)} → ${escape(route.to)}</h2>
<p><strong>From:</strong> ${pin(route.points[0],route.from)}<br><strong>To:</strong> ${pin(route.points.at(-1),route.to)} · ${Math.round(route.length)} m · Preset: <code>${escape(route.id)}</code></p>
${locator(route,points)}
<p>Green: start · Red: finish · Blue dots: instructions · Endpoint pins mark route snaps, not confirmed entrances.</p>
<table><thead><tr><th scope="col">Step / location</th><th scope="col">Approach way</th><th scope="col">Exit way</th><th scope="col">Field checks</th><th scope="col">Mark</th></tr></thead><tbody>
${rows}
</tbody></table><p class="notes">Notes / step numbers: __________________________________________________________</p></section>`;
}

function documentFor(routes) {
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Devu Drive printable preset route audit</title>
<style>
body{font:15px/1.4 system-ui,sans-serif;max-width:980px;padding:0 18px;margin:18px auto;color:#172433}a{color:#184979}
nav a{display:inline-block;margin:0 12px 4px 0}h1,h2{line-height:1.15}h2{margin-bottom:4px}section{margin-top:28px}
.locator{width:min(100%,320px);display:block;border:1px solid #aeb9c7}.locator text{font-size:12px}
table{border-collapse:collapse;width:100%;font-size:.88rem}td,th{border:1px solid #aeb9c7;padding:3px 6px;text-align:left;vertical-align:top}
.marks span{white-space:nowrap;display:block}.notes{overflow-wrap:anywhere}
@page{margin:12mm}
@media print{body{font-size:10pt;margin:0;padding:0;color:#000}nav{display:none}section+section{break-before:page}
h1,h2{margin:0 0 3px}p,section{margin:4px 0}.locator{width:165px}table{font-size:8pt;line-height:1.2}
td,th{padding:2px 4px}tr{break-inside:avoid}a{color:inherit}}
</style>
<h1>Devu Drive · Printable preset route audit</h1>
<p>Car presets from the game. Street matches use the ${escape(map.timestamp)} <a href="${osm}/copyright">OpenStreetMap extract (ODbL)</a>.
Way matches are geometric estimates; an absent access, restriction or gate tag is not proof of permission. Divider height, openings, signs, gates and visible landmarks need independent field evidence. This is not driving guidance or a recognition test.</p>
<p>Print from your browser. Mark ✓ if the cue, turn, signs, divider/gate and public landmark agree on the ground; mark ✗ with a note if they do not. Leave both boxes blank when unsure. Use public observations only.</p>
<nav aria-label="Presets">${routes.map(r=>`<a href="#${escape(r.id)}">${escape(r.from)} → ${escape(r.to)}</a>`).join(' ')}</nav>
${routes.map(sheet).join('\n')}
</html>\n`;
}

async function main() {
  const server = createServer((req,res) => {
    if (req.url !== '/') { res.writeHead(404).end(); return; }
    res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
    const page = await browser.newPage({viewport:{width:1080,height:1020}});
    const errors = [];
    page.on('pageerror',e => errors.push(e.message));
    await page.route(/^https:\/\//, request => new URL(request.request().url()).hostname === 'cdn.jsdelivr.net' ? request.continue() : request.abort());
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const routes = await page.evaluate(async () => {
      await loadMapLibrary();
      return localRides.map(spec => {
        const r = routeSnapshot(spec);
        return {...r, turns:r.turns.slice(1,-1).map(t => ({...t,index:r.distances.indexOf(t.at)}))};
      });
    });
    assert.deepEqual(errors,[]);
    for (const route of routes) {
      assert(route.turns.length, `${route.id}: expected maneuvers`);
      assert(route.turns.every(t => t.index > 0 && t.index < route.points.length-1),`${route.id}: expected interior maneuver points`);
    }
    const sheet = documentFor(routes);
    if (process.argv.includes('--check')) assert.equal(readFileSync(path,'utf8'),sheet,'Regenerate the printable sheet');
    else writeFileSync(path,sheet);
    await page.setContent(sheet);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('section').count(),routes.length);
    for (const route of routes) {
      const rows=page.locator(`#${route.id} tbody tr`);
      assert.equal(await rows.count(),route.turns.length);
      assert.deepEqual(await rows.locator('.marks').allTextContents(),route.turns.map(()=>'□ ✓ □ ✗'));
    }
    if (process.argv.includes('--capture')) await page.locator('#stationMarket').screenshot({path:`${output}/print-evidence.png`});
    console.log(`${routes.length} printable presets, ${routes.reduce((n,r)=>n+r.turns.length,0)} maneuver rows with both marks`);
  } finally {
    await browser?.close();
    server.close();
  }
}

main().catch(error=>{ console.error(error); process.exitCode=1; });
