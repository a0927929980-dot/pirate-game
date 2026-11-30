'use strict';
// Exercise the actual UI event handlers, not a browser, a framebuffer or a source of screenshots.
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const game=join(__dirname,'..','game');

function instruments() {
  const events=()=>({handlers:{},addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);},
    emit(k,p={}){for(const fn of this.handlers[k]??[])fn({preventDefault(){},repeat:false,...p});}});
  const paper=()=>new Proxy({measureText:t=>({width:t.length*6}),createLinearGradient:()=>({addColorStop(){}})},
    {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
  const el=()=>Object.assign(events(),{textContent:'',style:{setProperty(){}},focus(){},setAttribute(){},
    firstChild:{nodeValue:''},children:[],hidden:false,getContext:()=>paper(),
    getBoundingClientRect:()=>({left:25,top:92,width:916,height:548})});
  const html=readFileSync(join(game,'index.html'),'utf8'), tags=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],el()]));
  tags.crates.children=Array.from({length:6},()=>({classList:{toggle(){}}}));
  const doc=Object.assign(events(),{documentElement:el(),createElement:()=>el(),getElementById:id=>tags[id]});
  let next,now=1000;
  const win=Object.assign(events(),{document:doc,innerWidth:1280,innerHeight:720,structuredClone,requestAnimationFrame(fn){next=fn;}});
  win.window=win;win.addEventListener=win.addEventListener.bind(win);vm.createContext(win);
  for(const m of html.matchAll(/<script src="([^"]+)"/g)){
    new vm.Script(readFileSync(join(game,m[1]),'utf8'),{filename:m[1]}).runInContext(win);
  }
  const frames=n=>{for(let i=0;i<n;i++){now+=1000/60;next(now);}};
  frames(1);
  return {doc,tags,win,frames,read:win.Gloamtide.inspect,
    key:(k,pressed)=>doc.emit(pressed?'keydown':'keyup',{key:k}),
    tap(k){this.key(k,true);this.key(k,false);}};
}
test('the page opens on its title, freezes when paused or hidden, and restarts cleanly',()=>{
  const s=instruments();assert.equal(s.read().phase,'title');assert.equal(s.tags.cover.hidden,false);
  s.tap('Enter');s.frames(10);assert.equal(s.read().phase,'sailing');assert.equal(s.tags.cover.hidden,true);
  s.key('a',true);s.frames(20);s.key('a',false);assert.ok(s.read().player.heading>.1);
  s.tap('Escape');const stop=s.read();s.frames(40);assert.equal(s.read().time,stop.time);
  assert.equal(s.read().paused,true);s.tags.primary.onclick();s.frames(10);assert.ok(s.read().time>stop.time);
  s.doc.hidden=true;s.doc.emit('visibilitychange');s.frames(12);assert(s.read().paused);s.doc.hidden=false;
  s.tags.secondary.onclick();const fresh=s.read();assert.equal(fresh.player.cargo,0);assert.equal(fresh.player.hp,100);assert.equal(fresh.time,0);assert(!fresh.paused);
});
test('pointer events use the drawn firing solution and the HUD follows the real simulation',()=>{
  const s=instruments();s.tap('Enter');s.frames(2);
  const copy=s.read();copy.player.coins=-100;assert.notEqual(s.read().player.coins,-100);
  const target=copy.ships[0],p=s.win.Gloamtide.point(target.x,target.y);
  s.tags.sea.emit('pointerdown',{button:0,clientX:p.x,clientY:p.y});
  const shot=s.read().shots[0];assert(shot);assert(Math.abs(shot.x1-target.x)<.001);
  const nav=s.win.Navigation,begin=nav.pathOfBall(copy,shot,0),mid=nav.pathOfBall(copy,shot,.5),end=nav.pathOfBall(copy,shot,1);
  assert.ok(mid.y<(begin.y+end.y)/2);const water=nav.project(copy,shot.x1,shot.y1);
  assert(Math.hypot(water.x-end.x,water.y-end.y)<.001);
  s.tags.crew.onclick();assert.equal(s.read().crew,'guns');
  s.frames(105);assert(s.read().ships[0].hp<target.hp);assert(s.read().player.score>0);
  assert.equal(Number(s.tags.score.textContent),s.read().player.score);
});
