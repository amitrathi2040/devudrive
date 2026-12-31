const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const layer = $('layer'), cell = $('cell');
const colours = ['#324a58','#386675','#258782','#54b79c','#b5e1aa'];
const fields = {named:'Name / occupant', uses:'Use clue', height:'Height clue', colour:'Colour', widths:'Road width'};

function path(lines) {
  const result = new Path2D();
  for (const [start,...rest] of lines) {
    result.moveTo(...start);
    for (const p of rest) result.lineTo(...p);
  }
  return result;
}

function start({ward, coverage, roads, places, timestamp}) {
  const {cells, totals, cellMetres} = coverage;
  const size = cellMetres * 10; // packed decimetres, positive south
  const key = (x,y) => `${Math.floor(x/size)},${Math.floor(y/size)}`;
  const rings = ward.polygons.flat(), boundary = path(rings);
  const inside = (x,y) => ctx.isPointInPath(boundary,x,y,'evenodd');
  const keys = Object.keys(cells).sort((a,b) => {
    const [x,y] = a.split(','), [u,v] = b.split(',');
    return y-v || x-u;
  });
  const streets = new Map(keys.map(k => [k,new Set()]));
  const points = places.filter(([x,y]) => inside(x,y));
  const publicRoads = roads.filter(r => !r[6]);
  const network = path(publicRoads.map(r => r[1]));

  // Split named segments at grid and ward edges before testing interval interiors.
  // A single way may provide context in several cells but is counted only once.
  for (const [,line,name] of publicRoads) {
    if (!name) continue;
    for (let i=1; i<line.length; i++) {
      const [x,y] = line[i-1], dx = line[i][0]-x, dy = line[i][1]-y;
      const cuts = [0,1];
      for (const [a,d] of [[x,dx],[y,dy]]) {
        const first = Math.floor(Math.min(a,a+d)/size)+1;
        for (let n=first; n*size<Math.max(a,a+d); n++) cuts.push((n*size-a)/d);
      }
      for (const ring of rings) for (let j=1; j<ring.length; j++) {
        const [a,b] = ring[j-1], u = ring[j][0]-a, v = ring[j][1]-b;
        const det = dx*v-dy*u;
        if (!det) continue;
        const t = ((a-x)*v-(b-y)*u)/det, s = ((a-x)*dy-(b-y)*dx)/det;
        if (t>0 && t<1 && s>=0 && s<=1) cuts.push(t);
      }
      cuts.sort((a,b) => a-b);
      for (let j=1; j<cuts.length; j++) {
        const t = (cuts[j-1]+cuts[j])/2, a = x+t*dx, b = y+t*dy;
        if (inside(a,b)) streets.get(key(a,b))?.add(name);
      }
    }
  }

  $('summary').textContent = `${ward.sqKm} km² · ${keys.length} recorded cells · ${cellMetres} m grid`;
  $('date').textContent = `Local extract · ${timestamp.slice(0,10)}`;
  $('context').textContent = `Height clues: ${totals.height} of ${totals.buildings} buildings. Explicit widths: ${totals.widths} of ${totals.roads} road ways. Select Whole ward for all totals.`;
  cell.add(new Option('Whole ward',''));
  for (const k of keys) cell.add(new Option(`Cell ${k.replace(',', ' / ')}`,k));
  cell.value = keys.find(k => streets.get(k).has('Kachiguda Station Road') && cells[k].places) || '';

  const vertices = rings.flat(), xs = vertices.map(p=>p[0]), ys = vertices.map(p=>p[1]);
  const scale = Math.min((canvas.width-110)/(Math.max(...xs)-Math.min(...xs)),
    (canvas.height-110)/(Math.max(...ys)-Math.min(...ys)));
  const left = (canvas.width-scale*(Math.max(...xs)+Math.min(...xs)))/2;
  const top = (canvas.height-scale*(Math.max(...ys)+Math.min(...ys)))/2;

  function draw() {
    const metric = layer.value;
    const breaks = metric==='buildings' ? [1,25,50,100] : metric==='roads' ? [1,5,10,15] : [1,2,3,4];
    const labels = ['0', ...breaks.map((n,i) => !breaks[i+1] ? `${n}+` :
      breaks[i+1]===n+1 ? n : `${n}–${breaks[i+1]-1}`)];
    $('legend').innerHTML = labels.map((v,i)=>`<span><i style="background:${colours[i]}"></i>${v}</span>`).join('') +
      '<span>● Local point</span><span style="color:#ffbf52">▣ Selected</span>';
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.translate(left,top);
    ctx.scale(scale,scale);
    ctx.save();
    ctx.clip(boundary,'evenodd');
    const box = k => [...k.split(',').map(n=>n*size),size,size];
    for (const k of keys) {
      ctx.fillStyle = colours[breaks.filter(n=>cells[k][metric]>=n).length];
      ctx.fillRect(...box(k));
      ctx.strokeStyle = '#102934';
      ctx.lineWidth = 2/scale;
      ctx.strokeRect(...box(k));
    }
    ctx.strokeStyle = '#132f4088';
    ctx.lineWidth = 2/scale;
    ctx.stroke(network);
    for (const [x,y] of points) {
      ctx.beginPath(); ctx.arc(x,y,6/scale,0,2*Math.PI);
      ctx.fillStyle = 'white'; ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#e5f2eb'; ctx.lineWidth = 3/scale; ctx.stroke(boundary);
    if (cell.value) {
      ctx.strokeStyle = '#ffbf52'; ctx.lineWidth = 8/scale; ctx.strokeRect(...box(cell.value));
    }
    ctx.restore();
    ctx.font = 'bold 32px system-ui'; ctx.fillStyle = 'white';
    ctx.fillText('↑ N',24,54);
    ctx.fillRect(730,1040,size*scale,5); ctx.fillText(`${cellMetres} m`,730,1024);
  }

  function render() {
    draw();
    const k = cell.value, c = cells[k] || totals;
    const rows = Object.entries(fields).map(([field,title]) => {
      const count = field==='widths' ? c.roads : c.buildings;
      return `<tr><td>${title}</td><td>${count ? c[field] : '—'}</td><td>${count ? count-c[field] : '—'}</td></tr>`;
    });
    const countLabel = (n, label) => `${n} ${label}${n===1 ? '' : 's'}`;
    $('report').innerHTML = `<h3>${k ? 'Cell' : 'Ward'} inventory</h3>
      <strong>${countLabel(c.buildings,'building')} · ${countLabel(c.roads,'way')} · ${countLabel(c.places,'point')}</strong>
      <table><thead><tr><th>Attribute</th><th>Evidence</th><th>Unknown</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      <h3>Named public streets crossing</h3><p id="streets"></p><h3>Local points</h3><p id="points"></p>`;
    const names = k ? streets.get(k) : new Set([...streets.values()].flatMap(s=>[...s]));
    $('streets').textContent = [...names].sort().join(' · ') || 'No street name recorded';
    const kinds = new Map();
    for (const [x,y,,,kind] of points) if (!k || key(x,y)===k) kinds.set(kind,(kinds.get(kind)||0)+1);
    $('points').textContent = [...kinds].map(([kind,n])=>`${n} × ${kind.replaceAll('_',' ')}`).join(' · ') || 'No points recorded';
  }
  canvas.onclick = event => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX-rect.left)*canvas.width/rect.width-left)/scale;
    const y = ((event.clientY-rect.top)*canvas.height/rect.height-top)/scale;
    if (inside(x,y) && cells[key(x,y)]) { cell.value = key(x,y); render(); }
  };
  function step(delta) {
    cell.selectedIndex = (cell.selectedIndex+delta+cell.length)%cell.length;
    render();
  }
  $('prev').onclick = () => step(-1);
  $('next').onclick = () => step(1);
  cell.onchange = render;
  layer.onchange = draw;
  $('atlas').hidden = false;
  render();
}

fetch('../public/kachiguda.json').then(response => response.json()).then(start).catch(error => {
  $('summary').textContent = 'Could not load the atlas. Serve the repository root over HTTP.';
  console.error(error);
});
