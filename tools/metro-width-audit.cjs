// Cross-sections of the checked-in OSM-derived road pack; distances are not surveys.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

function lineSegment(p, n, a, b) {
  const v = sub(b, a), denominator = cross(n, v);
  if (Math.abs(denominator) < 1e-10) return null;
  const t = cross(sub(a, p), v) / denominator;
  const u = cross(sub(a, p), n) / denominator;
  return u >= -1e-9 && u <= 1 + 1e-9 ? t : null;
}

function inside(p, polygon) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) &&
        p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) result = !result;
  }
  return result;
}

function intervals(p, n, polygon) {
  const cuts = [];
  for (let i = 0; i < polygon.length; i++) {
    const t = lineSegment(p, n, polygon[i], polygon[(i + 1) % polygon.length]);
    if (t !== null && !cuts.some(c => Math.abs(c - t) < 1e-7)) cuts.push(t);
  }
  cuts.sort((a, b) => a - b);
  const result = [];
  for (let i = 1; i < cuts.length; i++) {
    const t = (cuts[i - 1] + cuts[i]) / 2;
    if (inside([p[0] + n[0] * t, p[1] + n[1] * t], polygon)) result.push([cuts[i - 1], cuts[i]]);
  }
  return result;
}

function merge(ranges) {
  const result = [];
  for (const [a, b] of ranges.sort((x, y) => x[0] - y[0])) {
    const last = result[result.length - 1];
    if (last && a <= last[1] + 1e-7) last[1] = Math.max(last[1], b);
    else result.push([a, b]);
  }
  return result;
}

function sample(points, fraction) {
  const lengths = points.slice(1).map((b, i) => Math.hypot(...sub(b, points[i])));
  let distance = lengths.reduce((a, b) => a + b, 0) * fraction;
  for (let i = 0; i < lengths.length; i++) {
    if (distance <= lengths[i] && lengths[i]) {
      const direction = sub(points[i + 1], points[i]).map(v => v / lengths[i]);
      return { p: points[i].map((v, j) => v + direction[j] * distance), n: [-direction[1], direction[0]] };
    }
    distance -= lengths[i];
  }
  throw Error('Cannot sample way');
}

function onLine(points, p, n) {
  return points.slice(1).map((b, i) => lineSegment(p, n, points[i], b)).filter(t => t !== null);
}

function selfTest() {
  assert.deepEqual(intervals([0, 0], [1, 0], [[-2, -1], [3, -1], [3, 1], [-2, 1]]), [[-2, 3]]);
  assert.deepEqual(merge([[1, 2], [-3, -1], [2, 4]]), [[-3, -1], [1, 4]]);
  assert.deepEqual(onLine([[2, -2], [2, 2]], [0, 0], [1, 0]), [2]);
  assert.deepEqual(sample([[0, 0], [0, 10]], 0.5), { p: [0, 5], n: [-1, 0] });
  assert.deepEqual(intervals([0, 0], [1, 0], [[-3, -1], [-1, -1], [-1, 1], [1, 1], [1, -1], [3, -1], [3, 2], [-3, 2]]), [[-3, -1], [1, 3]]);
  console.log('Geometry self-tests passed');
}

function main() {
  const file = process.argv[2] || join(__dirname, '../public/kachiguda.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const ways = [1318600447, 312540040].map(id => {
    const matches = data.roads.filter(r => r[0] === id);
    assert.equal(matches.length, 1, `Expected one road for ${id}`);
    return matches[0];
  });
  const metres = pts => pts.map(([x, z]) => [x / 10, z / 10]);
  const lines = ways.map(r => metres(r[1]));
  const fmt = n => (Math.round(n * 100) / 100).toFixed(2);
  const ranges = list => list.length ? list.map(([a, b]) => `[${fmt(a)}, ${fmt(b)}]`).join(' ') : 'none';
  console.log(`Extract ${data.timestamp}; source ${data.source}`);
  console.log('t in metres along normal [-dz, dx] to way 1318600447 in east/south coordinates; 0 = its centreline.');
  console.log('Surface intervals are baked geometry, not observed street widths.');
  for (const fraction of [0.25, 0.5, 0.75]) {
    const { p, n } = sample(lines[0], fraction);
    const opposite = onLine(lines[1], p, n);
    assert.equal(opposite.length, 1, `Expected one crossing of opposite way at ${fraction}`);
    const road = opposite[0];
    const lon = data.origin[0] + p[0] / data.east, lat = data.origin[1] - p[1] / 111195;
    console.log(`\n${fraction * 100}%: ${lat.toFixed(6)}, ${lon.toFixed(6)}; centreline 1318600447=0.00, 312540040=${fmt(road)}; separation=${fmt(Math.abs(road))} m`);
    const surface = {};
    for (const key of ['asphalt', 'edges']) {
      surface[key] = merge(data[key].flatMap(poly => intervals(p, n, metres(poly))))
        .filter(([a, b]) => b >= -60 && a <= 60);
      console.log(`${key}: ${ranges(surface[key])}`);
    }
    for (const [i, centre] of [0, road].entries()) {
      const containing = surface.asphalt.filter(([a, b]) => a <= centre && centre <= b);
      assert.equal(containing.length, 1, `No unique asphalt interval for ${ways[i][0]} at ${fraction}`);
      console.log(`asphalt containing ${ways[i][0]}: ${ranges(containing)} (${fmt(containing[0][1] - containing[0][0])} m; may include other ways)`);
    }
    const buildings = data.buildings.flatMap(b => intervals(p, n, metres(b[1]))
      .filter(([a, z]) => z >= -60 && a <= 60).map(range => ({ id: b[0], range })));
    buildings.sort((a, b) => a.range[0] - b.range[0]);
    console.log(`footprints: ${buildings.length ? buildings.map(b => `${b.id}:${ranges([b.range])}`).join(' ') : 'none within ±60 m'}`);
    const centres = [0, road].sort((a, b) => a - b);
    const left = buildings.filter(b => b.range[0] < centres[0]).sort((a, b) => b.range[1] - a.range[1])[0];
    const right = buildings.filter(b => b.range[1] > centres[1]).sort((a, b) => a.range[0] - b.range[0])[0];
    const extent = surface.asphalt.filter(([a, b]) => centres.some(c => a <= c && c <= b));
    const outerLeft = Math.min(...extent.map(a => a[0])), outerRight = Math.max(...extent.map(a => a[1]));
    console.log(`nearest outer footprint clearance from asphalt: negative=${left && extent.length ? fmt(outerLeft - left.range[1]) : 'unknown'} m; positive=${right && extent.length ? fmt(right.range[0] - outerRight) : 'unknown'} m`);
  }
}

// The game draws Green Line supports every 26 m on the deck centre, 1.98 m off its single mapped track (buildMetro).
function columns(data, html) {
  const green = JSON.parse(html.match(/corridor\(0x00845a,17,(\[\[.*?\]\]),/)[1]);
  const world = ([x, y]) => [(78.4 + x / 1e6 - data.origin[0]) * data.east, (data.origin[1] - 17.3 - y / 1e6) * 111195];
  const track = green.map(world);
  const path = track.map(([x, z], i, r) => {
    const [a, b] = r[Math.max(0, i - 1)], [u, v] = r[Math.min(i + 1, r.length - 1)], o = -1.98 / Math.hypot(u - a, v - b);
    return [x + (v - b) * o, z - (u - a) * o];
  });
  const spans = [];
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    const d = sub(path[i], path[i - 1]), l = Math.hypot(...d);
    spans.push({ p: path[i - 1], d: d.map(v => v / l), start: length, end: length + l });
    length += l;
  }
  const result = [];
  for (let d = 12; d < length; d += 26) {
    const s = spans.find(s => s.end >= d);
    result.push(s.p.map((v, j) => v + s.d[j] * (d - s.start)));
  }
  return result;
}

function distance(p, points) {
  return Math.min(...points.slice(1).map((b, i) => {
    const a = points[i], v = sub(b, a), t = Math.max(0, Math.min(1, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / (v[0] ** 2 + v[1] ** 2)));
    return Math.hypot(p[0] - a[0] - t * v[0], p[1] - a[1] - t * v[1]);
  }));
}

function columnReport() {
  const data = JSON.parse(readFileSync(join(__dirname, '../public/kachiguda.json'), 'utf8'));
  const html = readFileSync(join(__dirname, '../public/index.html'), 'utf8');
  const ways = [1318600447, 312540040].map(id => data.roads.find(r => r[0] === id));
  const lines = ways.map(r => r[1].map(([x, z]) => [x / 10, z / 10]));
  console.log('\nGame Metro supports within 15 m of either carriageway (distance from centreline; inside asphalt when < width/2):');
  for (const p of columns(data, html)) {
    const gaps = lines.map(l => distance(p, l));
    if (Math.min(...gaps) >= 15) continue;
    const lon = data.origin[0] + p[0] / data.east, lat = data.origin[1] - p[1] / 111195;
    console.log(`${lat.toFixed(6)}, ${lon.toFixed(6)}: ` + ways.map((w, i) =>
      `${w[0]} ${gaps[i].toFixed(2)} m${gaps[i] < w[3] / 2 ? ' (inside)' : ''}`).join('; '));
  }
}

if (require.main === module) {
  if (process.argv[2] === '--self-test') selfTest();
  else if (process.argv[2] === '--columns') columnReport();
  else main();
}
