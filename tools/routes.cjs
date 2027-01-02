// node tools/routes.cjs — requires playwright-core, installed Chrome and the game's JS CDN.
const assert = require('node:assert/strict');
const {gameServer} = require('./game-fixture.cjs');
const { chromium, devices } = require('playwright-core');

const server = gameServer();

async function setupRide(page, touch) {
  const key = code => page.keyboard.press(code);
  const start = page.getByRole('button', {name:/Start ride/});
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await start.waitFor();
  await page.evaluate(()=>{window.pickerOpened=false;new MutationObserver(changes=>{if(!$('rides').hidden||changes.some(c=>c.oldValue===null))window.pickerOpened=true}).observe($('rides'),{attributes:true,attributeOldValue:true,attributeFilter:['hidden']})});
  assert.equal(await page.inputValue('#rideTo'), '-1');
  assert.equal(await page.isVisible('#stylePicks'), false);
  assert.ok(await page.locator('#menu').evaluate(menu => menu.scrollWidth <= menu.clientWidth));
  await page.getByRole('button',{name:/Garage/}).click();
  await page.getByRole('button',{name:touch?'Bicycle':'Scooters',exact:true}).click();
  await page.getByRole('button',{name:touch?'Hero Stonefang':'Honda Activa',exact:true}).click();
  await page.getByRole('button',{name:'← Home',exact:true}).click();
  await page.getByText('Route practice',{exact:true}).click();
  if (touch) {
    await page.selectOption('#rideTo', '2');
    await page.getByLabel('Explore', {exact:true}).tap();
    await start.tap();
    await page.getByText(/No bicycle route found/).waitFor();
    assert.equal(await page.isVisible('#tripPreview'),false);
    await page.getByRole('button', {name:'Menu', exact:true}).click();
    await page.getByText('Route practice',{exact:true}).click();
    await page.selectOption('#rideTo', '0');
    await start.tap();
  } else {
    for (const title of ['Controls', 'Settings']) {
      await page.getByRole('button', {name:title, exact:true}).press('Enter');
      await page.getByRole('button', {name:'← Back'}).press('Enter');
    }
    assert.equal(await page.isVisible('#rideTo'),false);
    await page.locator('.route-card > summary').press('Enter');
    assert.equal(await page.isVisible('#rideTo'),true);
    await page.selectOption('#rideTo','1');
    await page.getByRole('radio',{name:'Memory',exact:true}).check();
    // Backing out of Settings collapses the card but keeps the chosen destination (#289).
    await page.getByRole('button', {name:'Settings', exact:true}).press('Enter');
    await page.getByRole('button', {name:'← Back'}).press('Enter');
    assert.equal(await page.inputValue('#rideTo'),'1');
    assert.match(await page.locator('#startNote').textContent(),/^Practice to /);
    const lighting=page.getByRole('switch',{name:'Night mode'});
    await lighting.press('Space');
    assert.equal(await lighting.getAttribute('aria-checked'),'true');
    await lighting.press('Space');
    await start.focus();
    assert.ok(await start.evaluate(el => el === document.activeElement));
    await key('Enter');
  }
  await page.waitForFunction(() => state === 'ride');
  assert.equal(await page.evaluate(()=>window.pickerOpened),false);
  assert.deepEqual(await page.evaluate(() => [save.model, trip.id, trip.memory, trip.explore]),
    touch ? [10,'bicycle:college',false,true] : [5,'bus',true,false]);
  const session = touch && await page.context().newCDPSession(page);
  if (touch) {
    const box = await page.locator('#holdGas').boundingBox();
    await session.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
  } else await page.keyboard.down('ArrowUp');
  await page.waitForFunction(() => trip.v > 0);
  if (touch) await session.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]}); else await page.keyboard.up('ArrowUp');
  if(await page.locator('#local.phone-ride').count())await page.tap('#moreControls');
  await page.getByRole('button', {name:'Map', exact:true}).click();
  await page.getByRole('button', {name:'Menu', exact:true}).click();
  await start.click();
  await page.waitForFunction(() => state === 'ride' && trip.roam);
  assert.equal(await page.evaluate(()=>window.pickerOpened),false);
  await page.waitForFunction(()=>trip.loaded);
  await page.evaluate(()=>{trip.blocked=true;trip.following=true;trip.offset=1;trip.refresh=0;driveTrip(0)});
  assert.equal(await page.textContent('#feedback'),'');
  assert.equal(await page.isVisible('#choices'),false);
  if(await page.locator('#local.phone-ride').count())await page.tap('#moreControls');
  assert.equal(await page.isVisible('#road'),true);
  console.log('Setup, movement and return to free exploration passed', page.viewportSize());
}

async function test(page, touch = false) {
  page.setDefaultTimeout(15000);
  const errors = [], requests = [], alternatives = [];
  page.on('pageerror', e => errors.push(e.message));
  // No live tiles, searches or directions. A different return step catches stale previews.
  await page.route(/^https:\/\//, route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'cdn.jsdelivr.net') return route.continue();
    if (url.hostname === 'tiles.openfreemap.org') return route.fulfill({ json: {
      version: 8, sources: {openmaptiles: {type: 'vector', tiles: []}}, layers: [{id:'building', type:'background'}]
    }});
    return route.abort();
  });
  await page.route('https://router.project-osrm.org/route/v1/driving/**', route => {
    const url = new URL(route.request().url());
    const coordinates = url.pathname.split('/').pop().split(';').map(p => p.split(',').map(Number));
    requests.push(coordinates);
    alternatives.push(url.searchParams.get('alternatives'));
    const name = requests.length === 1 ? 'Outbound' : 'Return';
    const plan = (name, coordinates, distance) => ({distance,geometry:{type:'LineString',coordinates},legs:[{steps:[
      {name,maneuver:{type:'depart'},distance}, {name,maneuver:{type:'arrive'},distance:0}
    ]}]});
    const primary = plan(name,coordinates,200);
    const [start,end] = coordinates;
    const alternate = plan('Alternate street',[start,[start[0],end[1]],end],260);
    return route.fulfill({json: {waypoints:coordinates.map(location => ({location, distance:0})),
      routes:requests.length === 1 ? [primary,alternate,primary] : [primary]}});
  });
  await setupRide(page, touch);
  assert.deepEqual(errors, []);
  if (touch) {
    assert.equal(requests.length,0);
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.evaluate(()=>enterMap(0));
    await page.locator('.miniTrip').first().waitFor();
    assert.equal(await page.locator('.miniTrip').count(),2);
    assert.match(await page.locator('.miniTrip').first().innerText(),/crossings unknown/);
    await page.getByText('Plan my own').click();
    // Isolate policy from sparse real tags. The short link competes with a longer detour.
    const policies=await page.evaluate(()=>{
      const a=[0,0],b=[1000,0],via=[500,500],m=[500,0],c=[500,-500],d=[500,800],ends=[[0,0],[1,0]];
      const road=(line,tags={},kind='residential')=>[1,line,'Test',4,1,kind,0,'','',tags];
      const run=(mode,link,extra={})=>localRoute({origin:[0,0],east:100,roads:[link,road([a,via,b],{surface:'concrete'})],paths:[],gates:[],...extra},mode,ends);
      return {
        excluded:['motorway','steps','primary','trunk','service'].map(kind=>run('bicycle',road([a,b],{},kind)).points.length),
        private:run('foot',road([a,b],{access:'private'})).points.length,
        banned:run('bicycle',road([a,b],{bicycle:'no'})).points.length,
        rough:run('skate',road([a,b],{surface:'gravel'})).points.length,
        unknown:run('skate',road([a,b])).points.length,
        missing:run('bicycle',road([a,b],{sidewalk:'no'})).notes,
        walking:run('foot',road([b,a])).points.length,
        reverse:run('bicycle',road([b,a])).points.length,
        gated:run('foot',road([a,via,b]),{gates:[via]}),
        footway:run('foot',road([a,via,b]),{paths:[['footway',[a,b],{}]]}).points.length,
        // Pedestrian ways keep permissions; packs without them fail closed.
        privateWay:run('foot',road([a,via,b]),{paths:[['footway',[a,b],{access:'private'}]]}).points.length,
        noFoot:run('foot',road([a,via,b]),{paths:[['footway',[a,b],{foot:'no'}]]}).points.length,
        untagged:run('foot',road([a,via,b]),{paths:[['footway',[a,b]]]}),
        noSkates:run('skate',road([a,b],{surface:'asphalt',inline_skates:'no'})).points.length,
        // Two ways share m mid-way. Only the same layer and level form a junction there.
        ...Object.fromEntries(Object.entries({
          sameLayer:[{},{}],overpass:[{},{layer:'1',bridge:'yes'}],levels:[{level:'0'},{level:'1'}],bridgeEnd:[{},{layer:'1'},true]
        }).map(([key,[low,high,end]])=>[key,Math.round(localRoute({origin:[0,0],east:100,gates:[],
          roads:[road([a,via,b],{surface:'concrete'})],
          paths:[['footway',[a,m,c],low],['footway',end?[m,b]:[d,m,b],high]]},'foot',ends).length)]))
      }
    });
    assert.match(policies.missing,/No sidewalk mapped from 0 m/);
    assert.equal(policies.untagged.points.length,3);
    assert.match(policies.untagged.notes,/1 pedestrian ways lack permission data and were skipped/);
    assert.deepEqual({...policies,missing:null,untagged:null},{excluded:[3,3,3,3,3],private:3,banned:3,rough:3,unknown:3,missing:null,walking:2,reverse:3,gated:null,footway:2,
      privateWay:3,noFoot:3,untagged:null,noSkates:3,sameLayer:100,overpass:141,levels:141,bridgeEnd:100});
    await page.evaluate(async()=>{
      const data=await loadNeighborhood(),line=data.roads.find(r=>r[0]===355687998)[1];
      selectPin(0);
      for(const [x,z] of [line[0],line.at(-1)])setPin([data.origin[0]+x/10/data.east,data.origin[1]-z/1111950],'Jambagh 1st St');
    });
    for(const mode of ['foot','skate','bicycle']){
      await page.selectOption('#routeMode',mode);
      assert.equal(await page.isVisible('#tripPreview'),false);
      await page.click('#plan');
      await page.locator('#tripPreview').waitFor();
      assert.match(await page.innerText('#accessNote'),/access and crossings unknown.*Sidewalk unknown.*not readiness/);
      assert.match(await page.innerText('#plannerReview'),/Jambagh 1st St/);
      assert.equal(await page.isVisible('#practiceActions'),mode==='bicycle');
      const path=await page.evaluate(()=>trip.points);
      await page.click('#returnPlan');
      assert.deepEqual(await page.evaluate(()=>trip.points),path.reverse());
      assert.ok(await page.locator('#planner').evaluate(p=>p.scrollWidth<=p.clientWidth));
      if(mode==='bicycle'&&await page.evaluate(()=>ridePhoneQuery.matches)){
        await page.getByRole('button',{name:'Guided',exact:true}).tap();
        await page.waitForFunction(()=>trip?.loaded&&state==='ride');
        await page.evaluate(()=>{Object.assign(trip,{blocked:true,surface:'kerb'});surfaceNotice(trip)});
        assert.equal(await page.locator('#phoneSurfaceNotice').innerText(),'Road edge ahead');
        await page.locator('#moreControls').tap();
        assert.equal(await page.locator('#vehicleStatus').innerText(),'Guided and memory runs stay on real roads');
        await page.locator('#rideMap').tap();
      }
    }
    await page.selectOption('#routeMode','skate');
    await page.click('#example');
    await page.getByText(/No skating route found/).waitFor();
    // #358: failures say why in plain words instead of "eligible vertices".
    const why=await page.evaluate(()=>{
      const road=(line,tags={})=>[1,line,'Test',4,1,'residential',0,'','',tags],data=extra=>({origin:[0,0],east:100,gates:[],paths:[],...extra});
      const kind=(d,ends)=>(localRoute(d,'foot',ends),localRoute.why);
      return {
        pin:kind(data({roads:[road([[0,0],[1000,0]])]}),[[0,0],[5,0]]),
        apart:kind(data({roads:[road([[0,0],[1000,0]]),road([[0,3000],[1000,3000]])]}),[[0,0],[1,-.0027]]),
        same:kind(data({roads:[road([[0,0],[1000,0]])]}),[[0,0],[0,0]]),
        ok:kind(data({roads:[road([[0,0],[1000,0]])]}),[[0,0],[1,0]]),
        none:kind(data({roads:[]}),[[0,0],[1,0]]),
        edge:kind(data({roads:[road([[0,0],[3000,0]])]}),[[0,0],[3.504,0]]),
        offline:localFailure('walking','foot',null),
        text:$('routeStatus').textContent
      }
    });
    assert.deepEqual([why.pin.kind,why.pin.pin,why.apart.kind,why.same,why.none,why.ok],['pin',1,'apart',{kind:'same',streets:1},{kind:'none',streets:0},null]);
    assert.match(why.offline,/^No walking route found\. Couldn’t load the local street map, so no route was checked\..* Access, sidewalks and crossings unverified\.$/);
    assert.deepEqual([why.edge.kind,why.edge.pin,why.edge.gap],['pin',1,51],'a rejected 50.4 m gap reads 51 m, never 50');
    assert.doesNotMatch(why.text,/eligible vertices/);
    assert.match(why.text,/^No skating route found\. (The (start|destination) pin is \d+ m from the nearest usable point on a street mapped as smooth asphalt or concrete; pins must be within 50 m of one|The permitted mapped links don’t connect these pins).* Only \d+ local streets are mapped as asphalt or concrete/);
    assert.equal(await page.isVisible('#tripPreview'),false);
    assert.equal(requests.length,0);
    assert.deepEqual(errors,[]);
    await page.evaluate(()=>keepPlaces([{name:'Home',pos:[78.4996,17.3894],region:$('region').selectedIndex},{name:'Grocery',pos:[78.501,17.386],region:$('region').selectedIndex}]));
    const favoriteSizes=await page.locator('#favorites .placeCard').evaluateAll(cards=>cards.map(card=>{const r=card.getBoundingClientRect();return [card.textContent,r.width,r.height]}));
    assert.equal(favoriteSizes.length,2);
    for(const [name,w,h] of favoriteSizes)assert.ok(w>=44&&h>=44,`${name} favorite is ${w}×${h}, under 44 px`);
    await page.locator('#manage summary').tap();
    const manageSizes=await page.locator('#savedList button').evaluateAll(buttons=>buttons.map(b=>{const r=b.getBoundingClientRect();return [b.parentNode.firstChild.textContent+' '+b.textContent,r.width,r.height]}));
    assert.equal(manageSizes.length,6);
    for(const [name,w,h] of manageSizes)assert.ok(w>=44&&h>=44,`Manage favorites ${name} is ${w}×${h}, under 44 px`);
    await page.evaluate(()=>keepPlaces([]));
    console.log('Local mode previews, return paths and unsupported presets passed',page.viewportSize());
    return;
  }
  const cards = page.locator('.miniTrip');
  async function open() {
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.evaluate(() => enterMap(0));
    await cards.first().waitFor();
  }
  await open();
  assert.equal(await cards.count(), 8);
  const destinations = ['Govt. Junior College','Kachiguda bus stop','Railway Health Unit','Arya Bhatta Primary School',
    'Sundarayya Park','Kachiguda bus stop','Maheshwari Parmeshwari Mall','Jagdish Market, Abids'];
  for (const [i, destination] of destinations.entries()) {
    const card = cards.nth(i);
    await card.locator('summary').click();
    const directions = await card.locator('li').allTextContents();
    assert.ok(directions.at(-1).endsWith('Arrive · ' + destination));
    assert.equal(directions.length, [3,3,5,4,7,8,8,14][i]);
    assert.match(await card.locator('details').innerText(), /cannot tell you when a child is ready/);
    if (i === 0) assert.match(await card.locator('.routeClues').innerText(), /Mapped landmark clues.*Station approach/);
    await card.locator('summary').click();
    await card.locator('.primary').click();
    assert.deepEqual(await page.evaluate(() => [state, trip.to, trip.memory, trip.explore]), ['ride', destination, false, false]);
    if (i === 5) {
      // OSM 14000036131 is the first carriageway; the route turns right at 308783072.
      const cue = await page.evaluate(() => {
        const first = trip.points.findIndex(([lon, lat]) => lon === 78.495553 && lat === 17.387550);
        trip.d = trip.distances[first] + 1;
        [trip.x, trip.z] = worldPoint(locationAt(trip.d));
        observeTurns(trip);
        const decision = trip.turns[trip.i];
        return [decision.label, locationAt(decision.at)];
      });
      assert.deepEqual(cue, ['Turn right', [78.495497, 17.387622]]);
    }
    await page.keyboard.press('Escape');
    await page.click('#moreRides');
  }
  assert.equal(requests.length, 0);
  console.log('Eight preset reviews and one-tap guided starts passed');

  // Simulate approach and departure positions. Neither path may pause for a quiz.
  async function recall(wrong) {
    await cards.first().getByText('Test my memory').click();
    await page.waitForFunction(() => trip.loaded);
    await page.evaluate(wrong => {
      const r=trip,t=r.turns[1];r.v=4;r.d=t.at-4;[r.x,r.z]=worldPoint(locationAt(r.d));observeTurns(r);
      if(r.waiting||!r.approach||r.v!==4)throw Error('Forced stop');
      const [x,z]=worldPoint(locationAt(t.at)),[a,b]=worldPoint(locationAt(t.at+12));
      r.heading=Math.atan2(a-x,z-b);r.d=t.at+12;r.x=wrong?2*x-a:a;r.z=wrong?2*z-b:b;observeTurns(r);
      r.v=0;r.travel=r.length;[r.x,r.z]=r.path.at(-1);driveTrip(0);
    },wrong);
    assert.equal(await page.innerText('#score'), `${wrong ? 0 : 1} / 1 first try`);
    assert.equal((await page.innerText('#recap')).includes('Review: Turn right'), wrong);
    const quiz = page.locator('#landmarkQuiz');
    assert.equal(await quiz.isVisible(), true);
    await quiz.locator('summary').click();
    // Wrong answers must be well away from the whole route; the stations beside the start are not (#366).
    const away = await page.evaluate(() => {
      const r=trip,[lon,lat]=r.points[0],east=111195*Math.cos(lat*Math.PI/180),P=r.path;
      return [...$('landmarkAnswers').children].map(b=>b.textContent).filter(n=>n!=='Station approach').map(n=>{
        const p=practiceLandmarks().find(p=>p.name===n),x=(p.pos[0]-lon)*east,z=(lat-p.pos[1])*111195;let d=Infinity;
        for(let i=1;i<P.length;i++){const a=P[i-1],dx=P[i][0]-a[0],dz=P[i][1]-a[1],len=Math.hypot(dx,dz);if(len)d=Math.min(d,closestOn({a,dx,dz,len},x,z).d)}
        return [n,Math.round(d)]});
    });
    assert.equal(away.length, 2);
    for (const [name, d] of away) assert.ok(d >= 250, `${name} is only ${d} m from the route`);
    await quiz.getByRole('button', {name:away[0][0],exact:true}).click();
    assert.match(await page.innerText('#landmarkResult'),/Not quite/);
    await quiz.getByRole('button', {name:'Station approach',exact:true}).click();
    assert.match(await page.innerText('#landmarkResult'),/Correct.*Station approach/);
    assert.equal(await page.innerText('#score'), `${wrong ? 0 : 1} / 1 first try`);
    await page.click('#anotherRide');
  }
  await recall(true);
  assert.match(await cards.first().innerText(), /Memory best: 0 \/ 1/);
  await recall(false);
  await recall(true);
  await open();
  assert.match(await cards.first().innerText(), /Memory best: 1 \/ 1/);
  assert.match(await cards.nth(1).innerText(), /New route/);
  console.log('Wrong turn, correction, first-try score and persistent best passed');

  await cards.first().locator('.primary').click();
  await page.keyboard.press('Escape');
  const endpoints = await page.evaluate(() => pins.map(([p]) => p));
  await page.click('[aria-label="Save start"]');
  await page.locator('#saveOptions').getByText('Home').click();
  await page.click('[aria-label="Save destination"]');
  await page.locator('#saveOptions').getByText('Home').click();
  assert.match(await page.innerText('#saveNotice'), /already saved/);
  await page.locator('#saveOptions').getByText('School').click();
  await page.click('#moreRides');
  await cards.nth(3).locator('.primary').click();
  await page.keyboard.press('Escape');
  await page.click('[aria-label="Save start"]');
  await page.locator('#saveOptions').getByText('Grocery').click();
  await page.click('[aria-label="Save destination"]');
  await page.fill('#placeName', 'Public landmark');
  await page.click('#customPlace button');
  await open();
  await page.getByText('Plan my own').click();
  assert.equal(await page.inputValue('#startPlace'), 'Home');
  await page.locator('#favorites').getByText('Grocery').click();
  assert.equal(await page.inputValue('#endPlace'), 'Grocery');
  await page.locator('#favorites').getByText('Public landmark').click();
  assert.equal(await page.inputValue('#endPlace'), 'Public landmark');
  await page.click('#schoolTrip');
  await page.click('#plannerReview summary');
  assert.deepEqual(requests, [endpoints]);
  assert.match(await page.innerText('#plannerReview'), /Start · Outbound/);
  assert.deepEqual(await page.locator('#carRoutes option').allTextContents(), ['Primary · 0.20 km','Alternate 1 · 0.26 km']);
  await page.selectOption('#carRoutes', '1');
  await page.click('#plannerReview summary');
  assert.match(await page.innerText('#plannerReview'), /Start · Alternate street/);
  const [start,end] = endpoints;
  const alternate = [start, [start[0],end[1]], end];
  assert.deepEqual(await page.evaluate(()=>trip.points),alternate);
  await page.getByRole('button',{name:'Memory run',exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>[trip.memory,trip.points]),[true,alternate]);
  await page.waitForFunction(()=>{if(trip&&!trip.loaded)driveTrip(0);return state==='ride'&&trip?.loaded},null,{timeout:60000});
  await page.getByRole('button',{name:'Map',exact:true}).click();
  assert(await page.locator('#backToRide').isVisible(),'Map offers Back to ride for the paused planned ride');
  await page.selectOption('#carRoutes', '0');
  assert.deepEqual(await page.evaluate(()=>[$('backToRide').hidden,trip.points.length]),[true,2],'switching the car route drops Back to ride for the discarded ride (#352)');
  await page.getByText('Plan return drive').click();
  await page.click('#plannerReview summary');
  assert.match(await page.innerText('#plannerReview'), /Start · Return/);
  assert.deepEqual(requests, [endpoints, [...endpoints].reverse()]);
  assert.deepEqual(alternatives, ['true','true']);
  assert.equal(await page.isVisible('#carRouteChoice'), false);
  assert.equal(await page.inputValue('#startPlace'), 'School');
  assert.equal(await page.inputValue('#endPlace'), 'Home');
  const grocery = await page.evaluate(()=>favorite('Grocery').pos);
  await page.click('#groceryTrip');
  await page.click('#plannerReview summary');
  assert.deepEqual(requests.at(-1), [start,grocery]);
  assert.equal(await page.inputValue('#startPlace'), 'Home');
  assert.equal(await page.inputValue('#endPlace'), 'Grocery');
  assert.match(await page.innerText('#plannerReview'),/Supervised errand practice:.*plan the return/i);
  await page.click('#manage summary');
  const rowNames=()=>page.locator('#savedList > div > b').allTextContents();
  const focusedRow=()=>page.evaluate(()=>document.activeElement.textContent==='Remove'?document.activeElement.parentNode.firstChild.textContent:null);
  const beforeRemove=await rowNames(),schoolAt=beforeRemove.indexOf('School');
  await page.locator('#savedList > div').filter({hasText:'School'}).getByText('Remove').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.isVisible('#schoolTrip'), false);
  assert.equal(await focusedRow(), beforeRemove.filter(n=>n!=='School')[schoolAt], 'keyboard Remove should focus the row that took its place');
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')), 'Remove '+beforeRemove.filter(n=>n!=='School')[schoolAt]);
  // From the last row each Enter removes one favorite and keeps focus on the new last Remove, then on Save start.
  await page.evaluate(()=>keepPlaces([...favorites,{...favorites[0],name:'Pointer test'}]));
  const clicked=await rowNames(),plannerTop=await page.evaluate(()=>$('planner').scrollTop);
  await page.locator('#savedList > div').last().getByText('Remove').click();
  assert.deepEqual(await rowNames(), clicked.slice(0,-1));
  assert.notEqual(await page.evaluate(()=>document.activeElement.textContent), 'Remove', 'a pointer Remove should not move focus');
  assert.equal(await page.evaluate(()=>$('planner').scrollTop), plannerTop);
  const held=await rowNames();
  await page.locator('#savedList > div').last().getByText('Remove').focus();
  await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter');
  assert.deepEqual(await rowNames(), held.slice(0,-1), 'holding Enter should remove one favorite only');
  await page.locator('#savedList > div').last().getByText('Go to').focus();
  await page.keyboard.down('Tab');await page.keyboard.down('Tab');await page.keyboard.up('Tab');
  assert.notEqual(await page.evaluate(()=>document.activeElement.textContent), 'Remove', 'held Tab should move past Remove');
  const remaining=await rowNames();
  await page.locator('#savedList > div').last().getByText('Remove').focus();
  for (let left=remaining.length; left>0; left--) {
    if (left>1) await page.keyboard.press('Enter');
    else {await page.keyboard.down('Enter');await page.keyboard.down('Enter');await page.keyboard.up('Enter')}
    assert.equal(await page.locator('#savedList > div').count(), left-1);
    if (remaining[left-1]==='Grocery') assert.equal(await page.isVisible('#groceryTrip'), false);
    if (left>1) assert.equal(await focusedRow(), remaining[left-2]);
  }
  assert.equal(await page.isVisible('#manage'), false);
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')), 'Save start');
  assert.equal(await page.isVisible('#placeEditor'), false, 'holding Enter on the last Remove should not open Save start');
  const modes=()=>page.evaluate(()=>({value:$('routeMode').value,disabled:[...$('routeMode').options].filter(o=>o.disabled).map(o=>o.value),note:$('modeNote').textContent}));
  await page.selectOption('#routeMode','bicycle');
  await page.evaluate(()=>{$('region').selectedIndex=1;changeRegion()});
  let m=await modes();
  assert.equal(m.value,'car','other cities fall back to car');
  assert.deepEqual(m.disabled,['bicycle','foot','skate']);
  assert.match(m.note,/only mapped around Kachiguda, Hyderabad/);
  await page.evaluate(()=>{$('region').selectedIndex=0;changeRegion()});
  m=await modes();
  assert.deepEqual(m.disabled,[]);
  assert.doesNotMatch(m.note,/only mapped/);
  await page.selectOption('#routeMode','foot');
  await page.fill('#startPlace','17.4200, 78.4700');await page.press('#startPlace','Enter');
  await page.fill('#endPlace','17.3894, 78.4996');await page.press('#endPlace','Enter');
  await page.click('#plan');
  await page.getByText('Walking routes are only mapped around Kachiguda. Move both pins inside the local map, or switch Route mode to Car.').waitFor();
  assert.equal(await page.isVisible('#tripPreview'), false);
  assert.deepEqual(errors, []);
  console.log('Four favorites, alternate car practice, fresh return and supervised grocery planning passed');
}

server.listen(0, '127.0.0.1', async () => {
  let browser;
  try {
    browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
    await test(await browser.newPage());
    for (const options of [devices['Pixel 7'],{viewport:{width:390,height:844}},{viewport:{width:768,height:1024}}]) {
      const page = await browser.newPage({isMobile:true,hasTouch:true,...options});
      await test(page, true);
      await page.close();
    }
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await browser?.close();
    server.close();
  }
});
