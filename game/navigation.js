/* A surveyor's perspective grid. Positive north recedes to the horizon. */
(() => {
  'use strict';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const horizon = 158;
  function project(f, x, y) {
    const depth = clamp(Math.exp((f.player.y - y) / 560), .085, 2.25);
    return { x: 304 + (x - f.player.x) * depth, y: horizon + 223 * depth ** 1.6, k: depth };
  }
  function atWater(f, x, y) {
    const depth = clamp(((Math.max(horizon + 4, y) - horizon) / 223) ** (1 / 1.6), .085, 2.25);
    return { x: f.player.x + (x - 304) / depth, y: f.player.y - Math.log(depth) * 560 };
  }
  function pathOfBall(f, s, fraction) {
    const t = clamp(fraction, 0, 1), x = s.x0 + (s.x1 - s.x0) * t, y = s.y0 + (s.y1 - s.y0) * t;
    const a = project(f, x, y);
    const high = Math.min(105, 24 + Math.hypot(s.x1 - s.x0, s.y1 - s.y0) * .155);
    a.y -= a.k * (high * 4 * t * (1 - t) + 16 * (1 - t)); return a;
  }
  function ring(c,x,y,rx,ry,col) {
    c.strokeStyle=col; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,Math.PI*2); c.stroke();
  }
  function inkTag(c,x,y,text,ink='#eee1ab',bg='#183a38') {
    c.font='bold 10px ui-monospace, Menlo, monospace'; c.textBaseline='middle';
    const w=Math.ceil(c.measureText(text).width)+12,x0=clamp(x-w/2,5,911-w);
    c.fillStyle=bg; c.fillRect(x0,y-8,w,16);
    c.fillStyle=ink;c.textAlign='center';c.fillText(text,x0+w/2,y+.5);
    c.textAlign='left';
  }
  function signalFlag(c,f,b,p) {
    if (p.x<12 || p.x>904 || p.y<145 || p.y>483) return;
    const col=b.type==='raider'?'#ffb094':'#f2d58d';
    const txt=b.disabled?'BOARD  /  '+b.name.toUpperCase():b.name.toUpperCase();
    inkTag(c,p.x,p.y+18*p.k,txt,col);
    if (!b.disabled) {c.fillStyle='#293e37';c.fillRect(p.x-25,p.y+18*p.k+9,50,2);
      c.fillStyle=col;c.fillRect(p.x-25,p.y+18*p.k+9,50*b.hp/b.maxHp,2);}
  }
  function trace(c,f,s) {
    c.beginPath(); for(let i=0;i<=36;i++) {const p=pathOfBall(f,s,i/36);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);} c.stroke();
  }
  function rangefinder(c,f) {
    const p=f.player,end=Voyage.target(f),e=project(f,end.x,end.y);
    const arc={x0:p.x,y0:p.y,x1:end.x,y1:end.y};
    c.save();c.lineCap='round';c.strokeStyle='#244846';c.lineWidth=3.9;trace(c,f,arc);
    c.strokeStyle=f.reload>0?'#d6cba7':'#ffe298';c.lineWidth=2;c.setLineDash([9,5]);c.lineDashOffset=-f.time*5;trace(c,f,arc);
    c.setLineDash([]);c.lineWidth=1.8;ring(c,e.x,e.y,17,5.7,c.strokeStyle);
    c.beginPath(); for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      c.moveTo(e.x+dx*7,e.y+dy*4);c.lineTo(e.x+dx*22,e.y+dy*10);
    } c.stroke();
    const mark=pathOfBall(f,arc,.48);
    const r=Math.round(Math.hypot(end.x-p.x,end.y-p.y));
    if(r>105 && mark.x>105 && mark.x<800 && mark.y>88 && mark.y<460) inkTag(c,mark.x,mark.y-16,'ARC / '+r+' FM','#ffe49c','#23423ceb');
    c.restore();
  }
  function powderAndSpray(c,f) {
    c.save();
    for (const b of f.ships) if(b.tell>0 && b.lock){
      const p=project(f,b.lock.x,b.lock.y);c.lineWidth=2;c.setLineDash([5,3]);ring(c,p.x,p.y,(14+10*b.tell)*p.k,6*p.k,'#ff9573');c.setLineDash([]);
      inkTag(c,p.x,p.y+22,'INCOMING','#ffab86');
    }
    for(const s of f.shots){
      const t=s.elapsed/s.duration, a=pathOfBall(f,s,t),b=pathOfBall(f,s,Math.max(0,t-.085));
      c.lineWidth=3*a.k;c.strokeStyle=s.team==='player'?'#fff0a6':'#ff9966';c.beginPath();c.moveTo(b.x,b.y);c.lineTo(a.x,a.y);c.stroke();
      c.fillStyle='#242f2c';c.beginPath();c.arc(a.x,a.y,4*a.k,0,7);c.fill();
    }
    for(const v of f.effects){const p=project(f,v.x,v.y),t=clamp(v.age/v.duration,0,1);
      c.save();c.translate(p.x,p.y);c.scale(p.k,p.k);c.globalAlpha=1-t;
      if(v.kind==='gold'){
        for(let i=0;i<6;i++){const a=i*Math.PI/3;c.fillStyle=i%2?'#fff1b2':'#d6a652';c.beginPath();
          c.ellipse(Math.cos(a)*t*32,-31-47*t+Math.sin(a)*t*17,2+2*Math.abs(Math.cos(t*10+i)),4.1,0,0,7);c.fill();}
        c.restore();continue;
      }
      const flash=v.kind==='hit'||v.kind==='smoke';
      if(flash && t<.42){c.fillStyle='#ffdf89';c.beginPath();for(let i=0;i<16;i++){const a=i*Math.PI/8,r=(i%2?7:26)*(1-t);const x=Math.cos(a)*r,y=Math.sin(a)*r-16;if(i)c.lineTo(x,y);else c.moveTo(x,y);}c.fill();}
      for(let j=0;j<8;j++){const a=(j*.785+v.seed*.1),x=Math.cos(a)*(4+26*t),y=-12-t*(flash?43:29)+Math.sin(a)*8+(flash?4:35)*t*t;
        c.fillStyle=flash?(j%2?'#dfd1a7':'#8a9684'):(j%2?'#e2ecd1':'#92d3bb');c.beginPath();c.ellipse(x,y,(2+t*7)*(flash?1:.45),2+t*5,0,0,7);c.fill();}
      if(!flash){c.lineWidth=1.5;ring(c,0,1,5+33*t,2+7*t,'#e4dfbe');}c.restore();
    } c.restore();
  }
  function chart(c,f) {
    const w=286,h=137,b=f.bounds, p=f.player, t=(x,y)=>[11+(x-b.left)/(b.right-b.left)*(w-22),10+(b.top-y)/(b.top-b.bottom)*(h-20)];
    c.save();c.fillStyle='#dfcea2';c.fillRect(0,0,w,h);
    c.strokeStyle='#c2b38c';c.lineWidth=.65;c.beginPath();
    for(let i=14;i<w;i+=28){c.moveTo(i,0);c.lineTo(i,h);}for(let i=10;i<h;i+=23){c.moveTo(0,i);c.lineTo(w,i);} c.stroke();
    const coast=(pts)=>{
      c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle='#b4baa0';c.fill();c.strokeStyle='#797f65';c.lineWidth=1.2;c.stroke();
    };
    coast([[0,0],[42,0],[39,8],[30,11],[26,20],[18,19],[14,28],[0,31]]);
    coast([[286,136],[221,136],[222,130],[238,126],[244,117],[259,114],[267,105],[281,108],[286,100]]);
    const pin=(x,y,r,colour)=>{c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,7);c.fill();};
    c.font='italic 9px Georgia';c.fillStyle='#656b53';c.fillText('W e s t e r n   R e a c h',12,116);
    const goal=p.cargo>=3?f.landmarks[0]:f.ships.find(s=>s.type==='merchant');
    const [px,py]=t(p.x,p.y);
    if(goal){const [gx,gy]=t(goal.x,goal.y);c.beginPath();c.moveTo(px,py);c.lineTo(gx,gy);c.strokeStyle='#8d7051';c.setLineDash([2,4]);c.stroke();c.setLineDash([]);}
    for(const l of f.landmarks){const [x,y]=t(l.x,l.y);c.save();c.translate(x,y);c.strokeStyle='#476657';c.lineWidth=1.4;
      if(l.kind==='port'){c.strokeRect(-3,-3,6,6);c.fillStyle='#314a40';c.font='bold 8px Menlo,monospace';c.fillText('HAVEN',-24,-7);}
      else{c.beginPath();c.moveTo(-3,2);c.lineTo(0,-3);c.lineTo(4,2);c.closePath();c.stroke();}c.restore();}
    for(const b of f.ships){const [x,y]=t(b.x,b.y);c.save();c.translate(x,y);c.rotate(Math.PI/4);c.fillStyle=b.type==='merchant'?'#a35134':'#6c3d34';c.fillRect(-2.6,-2.6,5.2,5.2);c.restore();}
    c.save();c.translate(px,py);c.rotate(-p.heading);c.fillStyle='#163a39';c.beginPath();c.moveTo(7,0);c.lineTo(-5,-4);c.lineTo(-2,0);c.lineTo(-5,4);c.closePath();c.fill();c.restore();
    c.save();c.translate(257,28);c.strokeStyle='#76826a';c.lineWidth=.7;ring(c,0,0,10,10,c.strokeStyle);
    for(let i=0;i<8;i++){c.rotate(Math.PI/4);c.fillStyle=i%2?'#899780':'#3d6056';c.beginPath();c.moveTo(0,i%2?-10:-16);c.lineTo(2.5,1);c.lineTo(0,0);c.closePath();c.fill();}
    c.fillStyle='#445b4b';c.font='bold 8px Georgia';c.fillText('N',-3,-18);c.restore();c.restore();
  }
  window.Navigation={project,atWater,pathOfBall,rangefinder,powderAndSpray,signalFlag,chart};
})();
