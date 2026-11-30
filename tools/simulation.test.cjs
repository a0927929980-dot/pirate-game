'use strict';
// Offline deterministic logic and Canvas API-contract tests. No browser or screenshot is involved.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(names, globals={}) {
  const ctx = vm.createContext({ window: {}, ...globals });
  for (const name of names) {
    const filename=path.join(__dirname, '..', 'game', name+'.js');
    vm.runInContext(fs.readFileSync(filename,'utf8'),ctx,{filename});
  }
  return ctx.window;
}
const {Voyage:V}=load(['voyage']);
function castOff() {
  const f=V.create();
  assert.equal(f.phase,'title');
  // Simulate accepting the title screen, not the DOM event that does so.
  f.phase='sailing';
  return f;
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function ticks(f,n,keys=new Set(),dt=.04) {
  for (let i=0;i<n;i++) V.step(f,dt,keys);
}

test('the helm responds on the first tick; sail keys ease, set, and build speed',()=>{
  const left=castOff(),right=castOff(),initial=left.player.heading, x=left.player.x;
  V.step(left,.04,new Set(['a','w'])); V.step(right,.04,new Set(['d','s']));
  assert.ok(left.player.heading>initial && right.player.heading<initial);
  assert.ok(left.player.x>x);
  assert.equal(left.player.sail,3); assert.equal(right.player.sail,1);
  ticks(left,75); ticks(right,75);
  assert.ok(left.player.speed>right.player.speed);
  V.trim(left,1);assert.equal(left.player.sail,3);
  V.trim(right,-1);V.trim(right,-1);assert.equal(right.player.sail,0);
  ticks(right,100);
  assert.ok(right.player.speed<.5);
});

test('identical hulls: sail with wind vs into it, loaded vs light, sheets vs guns',()=>{
  const tail=castOff(),head=castOff(),loaded=castOff(),guns=castOff();
  head.player.heading=Math.PI;
  loaded.player.cargo=loaded.player.capacity;
  V.crew(guns);assert.equal(guns.crew,'guns');
  for(const f of [tail,head,loaded,guns])ticks(f,75);
  assert.ok(tail.player.speed>head.player.speed*1.3,'wind should affect attainable speed');
  assert.ok(tail.player.speed>loaded.player.speed*1.15,'a full hold costs speed');
  assert.ok(tail.player.speed>guns.player.speed,'sailing watch makes more way');
  assert.ok(guns.reloadMax<tail.reloadMax,'gun watch loads faster');
  V.crew(guns);assert.equal(guns.crew,'hands');V.crew(guns);assert.equal(guns.crew,'sail');
});

test('a fired shot must travel before damaging its target; range and reload are enforced',()=>{
  const f=castOff(), m=f.ships.find(s=>s.type==='merchant'), hp=m.hp;
  assert.equal(V.interact(f),false,'cannot board an active merchant at range');
  f.aim={x:f.player.x+10000,y:f.player.y};
  assert.ok(Math.abs(dist(f.player,V.target(f))-f.range)<1e-6);
  f.aim={x:m.x,y:m.y};
  assert.equal(V.fire(f),true);
  assert.equal(m.hp,hp);assert.equal(f.shots.length,1);
  assert.ok(f.shots[0].duration>0);assert.equal(V.fire(f),false);
  V.step(f,.04);assert.equal(m.hp,hp);
  ticks(f,40);
  assert.ok(m.hp<hp);assert.ok(f.events.includes('hit'));
  assert.ok(f.reload>0);assert.equal(V.fire(f),false);
  ticks(f,40);assert.equal(f.reload,0);assert.equal(V.fire(f),true);
});

// A real run: read the state to aim and steer; don't write health, positions, crates,
// cooldowns or targets' state. The sole state input here is the mouse's aim point.
function blockadeRun(dt) {
  const f=castOff(); V.trim(f,1);V.crew(f);
  const events=[]; let disabledAt=null, boardedAt=null, closeDistance=null;
  for(let clock=0;clock<130 && f.phase==='sailing';clock+=dt) {
    const p=f.player,m=f.ships.find(s=>s.type==='merchant');
    const home=f.landmarks.find(l=>l.kind==='port');
    const go=p.cargo>=f.goalCargo?home:m;
    const angle=wrap(Math.atan2(go.y-p.y,go.x-p.x)-p.heading);
    const keys=new Set();
    if(angle>.03) keys.add('a');
    if(angle<-.03) keys.add('d');
    if(p.cargo<f.goalCargo) keys.add('e');
    const enemy = !m.disabled ? m : f.ships.filter(s=>s.type==='raider'&&!s.dead)
      .sort((a,b)=>dist(a,p)-dist(b,p))[0];
    if(enemy){
      const range=dist(enemy,p), travel=.32+range/430;
      f.aim={x:enemy.x+Math.cos(enemy.heading)*enemy.speed*travel,
             y:enemy.y+Math.sin(enemy.heading)*enemy.speed*travel};
      if(range<f.range-24)V.fire(f);
    }
    V.step(f,dt,keys);
    if(m.disabled && disabledAt===null)disabledAt=f.time;
    if(p.cargo && boardedAt===null){boardedAt=f.time;closeDistance=dist(p,m);}
    events.push(...f.events.splice(0));
  }
  return {f,events,disabledAt,boardedAt,closeDistance};
}
for(const dt of [1/60,1/20])test('intercept → disable → board → survive blockade → deliver ('+Math.round(1/dt)+' ticks/sec)',()=>{
  const {f,events,boardedAt,disabledAt,closeDistance}=blockadeRun(dt);
  assert.ok(disabledAt>0&&boardedAt>=disabledAt);
  assert.ok(closeDistance<=98);
  assert.equal(f.phase,'won');assert.ok(f.delivered>=f.goalCargo);
  assert.ok(f.player.hp>0 && f.player.hp<=f.player.maxHp);assert.ok(f.hunting);
  assert.ok(dist(f.player,f.landmarks[0])<=102);
  assert.ok(events.includes('hit') && events.includes('cargo') && events.includes('enemyFire'));
  assert.equal(events.filter(e=>e==='won').length,1);
  const gold=f.player.coins;ticks(f,80);assert.equal(f.player.coins,gold,'no double reward after finishing');
});

test('a stationary pirate can lose; a fresh launch resets damage, cargo, combat, and time',()=>{
  const f=castOff();V.trim(f,-1);V.trim(f,-1);
  for(let i=0;i<4500&&f.phase==='sailing';i++)V.step(f,.04);
  assert.equal(f.phase,'lost');assert.equal(f.player.hp,0);assert.ok(f.damageTaken>0);
  assert.ok(f.events.includes('enemyFire')&&f.events.includes('lost'));
  assert.equal(V.fire(f),false);assert.equal(V.interact(f),false);
  const again=V.create();
  assert.equal(again.phase,'title');assert.equal(again.time,0);
  assert.equal(again.player.hp,again.player.maxHp);assert.equal(again.player.cargo,0);
  assert.equal(again.damageTaken,0);assert.equal(again.shots.length,0);
  assert.notEqual(again.player,f.player);
});

function strictCanvas() {
  const identity=[1,0,0,1,0,0],stack=[];
  let m=identity.slice(), transforms=0, paths=0;
  const number=x=>assert.ok(typeof x==='number'&&Number.isFinite(x),'expected a finite canvas argument, received '+typeof x);
  const finite=(...v)=>v.forEach(number);
  function apply(a,b,c,d,e,f) {
    finite(a,b,c,d,e,f);
    assert.ok(stack.length>0,'transformation outside a save/restore scope');
    const [A,B,C,D,E,F]=m;
    m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F];
    finite(...m);transforms++;
  }
  const gradient={addColorStop:(n,c)=>{number(n);assert.ok(n>=0&&n<=1);assert.equal(typeof c,'string');}};
  const ctx={
    beginPath(){paths++;}, closePath(){},stroke(){},fill(){},clip(){},
    save(){stack.push(m.slice());},restore(){assert.ok(stack.length,'unbalanced restore');m=stack.pop();},
    translate:(x,y)=>apply(1,0,0,1,x,y),scale:(x,y)=>apply(x,0,0,y,0,0),
    rotate:(r)=>{number(r);apply(Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),0,0);},
    drawImage:(img,...v)=>{assert.ok(img);finite(...v);},
    fillText:(txt,...v)=>{assert.equal(typeof txt,'string');finite(...v);},
    createLinearGradient:(...v)=>{finite(...v);return gradient;},
    arc(x,y,r,a,b,ccw){finite(x,y,r,a,b);assert.ok(r>=0);if(ccw!==undefined)assert.equal(typeof ccw,'boolean');},
    ellipse(x,y,rx,ry,rot,a,b,ccw){finite(x,y,rx,ry,rot,a,b);assert.ok(rx>=0&&ry>=0);if(ccw!==undefined)assert.equal(typeof ccw,'boolean');},
    setLineDash:(v)=>v.forEach(number),
    metrics:()=>({paths,transforms}),
    balanced(){assert.equal(stack.length,0);assert.deepEqual(m,identity);}
  };
  for(const name of ['moveTo','lineTo','bezierCurveTo','quadraticCurveTo','rect','fillRect','strokeRect','clearRect'])ctx[name]=finite;
  return new Proxy(ctx,{set:(obj,key,value)=>{
    if(['globalAlpha','lineWidth'].includes(key)){
      number(value);if(key==='globalAlpha')assert.ok(value>=0&&value<=1);else assert.ok(value>0);
    }
    obj[key]=value;return true;
  }});
}
test('three sea plates, every landmark, sail silhouette, and wake obey the Canvas drawing contract',()=>{
  const offscreen=[];
  const {SeaArt,ShipArt}=load(['sea','ships'],{document:{createElement:(tag)=>{
    assert.equal(tag,'canvas');const ink=strictCanvas();offscreen.push(ink);
    return {getContext:(type)=>{assert.equal(type,'2d');return ink;}};
  }}});
  const g=strictCanvas(), f=castOff();
  function draw(fn,...args){fn(g,f,...args);g.balanced();}
  for(const region of [0,1,2])for(const time of [0,4.3]){
    f.region=region;f.time=time;draw(SeaArt.paintSea);
    for(const k of [.3,1.2]){
      const projected={x:499,y:314,k};
      for(const landmark of f.landmarks)draw(SeaArt.paintIsland,landmark,projected);
      for(const ship of [f.player,...f.ships])for(const heading of [0,Math.PI]){
        const state={...ship,heading,hp:heading===0?ship.maxHp:12,speed:heading===0?0:36};
        draw(ShipArt.drawWake,state,projected);draw(ShipArt.drawShip,state,projected);
      }
    }
  }
  for(const ink of offscreen)ink.balanced();
  assert.equal(offscreen.length,3,'revisiting a region should reuse its plate');
  assert.ok(g.metrics().paths>1000&&g.metrics().transforms>30);
});
