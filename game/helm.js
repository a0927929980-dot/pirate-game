/* The captain's station owns inputs and display; navigation owns the voyage rules. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const stage=$('sea'), sea=stage.getContext('2d'), chart=$('chart').getContext('2d'),keys=new Set();
  const nav=window.Navigation,sim=window.Voyage,sound=window.BrassSound;
  const regions=['THE AMBER REACH','RIBCAGE SHOAL','THE HUSHBELL PASSAGE'];
  const roman=['I','II','III'];
  let f=sim.create(),paused=false,aimed=false,prev=0,acc=0,lastHud=-1,pose='',pointer=null;
  let paintedTime=-1,paintedPhase='',dirty=true;
  function resize(){document.documentElement.style.setProperty('--fit',String(Math.min(innerWidth/1280,innerHeight/720)));dirty=true;}
  function caption(id,s){const e=$(id);if(e.textContent!==s)e.textContent=s;}
  function hud(){
    const p=f.player,m=f.ships.find(b=>b.type==='merchant'),west=p.cargo>=f.goalCargo;
    caption('gold',String(p.coins));caption('hull',Math.round(100*p.hp/p.maxHp)+'%');caption('score',String(p.score).padStart(4,'0'));
    caption('plate','PLATE '+roman[f.region]+'　/　'+regions[f.region]);
    const bearings=['E','ENE','NE','NNE','N','NNW','NW','WNW','W','WSW','SW','SSW','S','SSE','SE','ESE'];
    caption('wind',bearings[(Math.round(f.wind.angle*8/Math.PI)+16)%16]);
    $('vane').style.transform='rotate('+(-f.wind.angle)+'rad)';
    caption('speed',(p.speed*.21).toFixed(1)+' KN　/　'+['FURLED','REEFED','WORKING SAIL','FULL SAIL'][p.sail]);
    caption('gun',f.reload<=0?'BATTERY READY':'RELOADING　'+f.reload.toFixed(1)+' s');
    caption('cargo',String(p.cargo));[...$('crates').children].forEach((e,i)=>e.classList.toggle('on',i<p.cargo));
    caption('crew',({sail:'SAIL TRIM',guns:'GUN CREW',hands:'BOARDERS'})[f.crew]+'　↻');
    caption('chapter','CONTRACT　/　'+(west?'III　—　ESCAPE':m&&m.disabled?'II　—　BOARD':'I　—　INTERCEPT'));
    caption('orderTitle',west?'Run the blockade.':m&&m.disabled?'Take their brass.':'Cut their sails.');
    caption('orderBody',west?'Steer west to Knellhaven. Three cases pay the contract; six pay double.':m&&m.disabled?'Close within 98 fathoms of the Gilt Tern. Hold E to haul cargo.':'Hit the striped Gilt Tern three times. Aim ahead of the bow.');
    $('action').firstChild.nodeValue=(f.action||'Board or unload').replace(/^(?:HOLD E|E) · /,'')+' ';
    $('signal').hidden=!f.notice||f.phase!=='sailing';caption('signal',f.notice||'');
    $('crew').disabled=$('action').disabled=f.phase!=='sailing'||paused;
    $('pause').disabled=f.phase!=='sailing';
    $('sound').setAttribute('aria-label',$('sound').textContent==='OFF'?'Enable sound':'Mute sound');
  }
  function modal(force=false){
    const scene=paused?'paused':f.phase; if(scene===pose&&!force)return;pose=scene;dirty=true;
    $('cover').hidden=scene==='sailing';if(scene==='sailing'){stage.focus({preventScroll:true});return;}
    const opts={
      title:['PRIVATEERING WARRANT　 ◆　 Nº 07','Gloamtide','The Brasswater Run','Cripple the striped carrier. Take its brass. Outrun the escort and bring three cases to the western haven.','Set sail　→','ENTER TO CAST OFF'],
      paused:['CAPTAIN’S LOG　 ◆　 ON HOLD','Hove to','The sea can wait.','Turn with A / D. Trim sail with W / S. Aim on the water with the mouse; click to fire. C assigns your crew, E takes cargo.','Resume　→','ESC TO RESUME'],
      won:['KNELLHAVEN　 ◆　 CONTRACT FULFILLED','Safe harbour','The brass is yours.',f.delivered+' cases landed　·　'+f.player.coins+' doubloons　·　'+f.player.score+' points.','Sail again　→','ENTER FOR ANOTHER VOYAGE'],
      lost:['ADMIRALTY RECORD　 ◆　 VESSEL LOST','Lost at sea','A bell for the crew.','The blockade breached your hull. Turn away from red impact marks. Put your crew on guns for a quicker reload.','Try again　→','ENTER TO RESTART']
    }[scene];if(!opts)return;
    ['dialogTag','dialogTitle','dialogSub','dialogText','primary','dialogHint'].forEach((id,i)=>caption(id,opts[i]));
    $('secondary').hidden=scene!=='paused';$('primary').focus({preventScroll:true});
  }
  function sail(){
    sound.wake();if(paused){setPause(false);return;}
    f=sim.create();f.phase='sailing';keys.clear();aimed=false;pointer=null;paused=false;acc=0;lastHud=-1;
    sound.play('cast');modal(true);hud();
  }
  function setPause(v){if(f.phase!=='sailing')return;paused=v;keys.clear();acc=0;modal();hud();}
  function shipUnder(x,y){
    return f.ships.map(b=>({b,p:nav.project(f,b.x,b.y)})).sort((a,b)=>b.p.k-a.p.k)
      .find(({p,b})=>!b.disabled&&Math.abs(x-p.x)<68*p.k&&y>=p.y-(b.type==='raider'?148:124)*p.k&&y<=p.y+6*p.k)?.b;
  }
  function aimAt(x,y){
    const obj=shipUnder(x,y);f.aim=obj?{x:obj.x,y:obj.y}:nav.atWater(f,x,y);dirty=true;
  }
  function mouse(ev){
    const rect=stage.getBoundingClientRect(),x=(ev.clientX-rect.left)*916/rect.width,y=(ev.clientY-rect.top)*548/rect.height;
    pointer={x,y};aimed=true;aimAt(x,y);
  }
  function heldCommand(key){
    if(key==='c')sim.crew(f);else if(key==='e')sim.interact(f);
  }
  function mute(){const off=sound.toggle();caption('sound',off?'OFF':'SND');$('sound').setAttribute('aria-pressed',String(off));}
  document.addEventListener('keydown',ev=>{
    const k=ev.key.toLowerCase();if(!['w','s','a','d','arrowup','arrowdown','arrowleft','arrowright','e','c','m','p','escape','enter',' '].includes(k))return;
    ev.preventDefault();
    if(k==='m'&&!ev.repeat){mute();return;}
    if(k==='enter'&&!ev.repeat){if(paused||f.phase!=='sailing')sail();return;}
    if(k==='escape'||k==='p'){if(!ev.repeat)setPause(!paused);return;}
    if(f.phase!=='sailing'||paused)return;
    keys.add(k);if(!ev.repeat){heldCommand(k);if(k===' ')sim.fire(f);}
  });
  document.addEventListener('keyup',ev=>keys.delete(ev.key.toLowerCase()));
  stage.addEventListener('pointermove',ev=>{if(!paused&&f.phase==='sailing')mouse(ev);});
  stage.addEventListener('pointerdown',ev=>{if(ev.button!==0||paused||f.phase!=='sailing')return;stage.focus();sound.wake();mouse(ev);sim.fire(f);hud();});
  $('primary').onclick=sail;$('secondary').onclick=()=>{paused=false;sail();};
  $('pause').onclick=()=>setPause(!paused);$('sound').onclick=mute;
  $('crew').onclick=()=>{if(!paused&&f.phase==='sailing'){sim.crew(f);hud();stage.focus();}};
  $('action').onclick=()=>{if(!paused&&f.phase==='sailing'){sim.interact(f);hud();stage.focus();}};
  addEventListener('blur',()=>{if(f.phase==='sailing'&&!paused)setPause(true);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)setPause(true);});
  function render(){
    SeaArt.paintSea(sea,f);
    const vessels=[f.player,...f.ships].filter(b=>!b.dead);
    const objects=[...vessels.map(b=>({b,p:nav.project(f,b.x,b.y)})),...f.landmarks.map(l=>({l,p:nav.project(f,l.x,l.y)}))].sort((a,b)=>a.p.y-b.p.y);
    for(const o of objects)if(o.b)ShipArt.drawWake(sea,f,o.b,o.p);
    for(const o of objects){if(o.l)SeaArt.paintIsland(sea,f,o.l,o.p);else ShipArt.drawShip(sea,f,o.b,o.p);}
    if(f.phase!=='title'){nav.rangefinder(sea,f);nav.powderAndSpray(sea,f);}
    for(const o of objects)if(o.b&&o.b.type!=='player')nav.signalFlag(sea,f,o.b,o.p);
    nav.chart(chart,f);
  }
  function loop(now){
    const delta=prev?Math.min(.15,Math.max(0,(now-prev)/1000)):0;prev=now;
    if(!paused&&f.phase==='sailing'){
      acc+=delta;const dt=1/60;
      while(acc>=dt&&f.phase==='sailing'){
        if(!aimed){const b=f.ships.find(b=>b.type==='merchant');if(b)f.aim={x:b.x,y:b.y};}
        else if(pointer)aimAt(pointer.x,pointer.y);
        sim.step(f,dt,keys);acc-=dt;
      }
      while(f.events.length)sound.play(f.events.shift());
    }
    if(lastHud<0||Math.abs(f.time-lastHud)>=.08||pose!==f.phase&&!paused){hud();lastHud=f.time;}
    modal();
    if(dirty||f.time!==paintedTime||f.phase!==paintedPhase){
      render();dirty=false;paintedTime=f.time;paintedPhase=f.phase;
    }
    requestAnimationFrame(loop);
  }
  // Read-only navigation instruments for accessibility, playtest telemetry and chart inspection.
  window.Gloamtide=Object.freeze({
    inspect:()=>structuredClone({...f,paused}),
    point:(x,y)=>{const p=nav.project(f,x,y),r=stage.getBoundingClientRect();return {x:r.left+p.x*r.width/916,y:r.top+p.y*r.height/548};}
  });
  addEventListener('resize',resize);resize();hud();modal(true);requestAnimationFrame(loop);
})();
