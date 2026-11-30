/* Gloamtide: three inks, a copper sun, and an atlas printed on the ocean. */
(() => {
'use strict';
const W = 916, H = 548, horizon = 158, tau = Math.PI * 2;
const plates = [
  {paper:'#f3c58c', zenith:'#e9a476', cloud:'#f8d6a0', wash:'#d89777', sun:'#ffdf8b', fire:'#ea7952', mist:'#cba98c', far:'#a2aaa1', ridge:'#748f95', cliff:'#456b78', edge:'#78949a', face:'#315767', lip:'#c0bd9e', sea0:'#74b4ae', sea1:'#337f86', sea2:'#154d60', sea3:'#0d374b', silk:'#afdbcb', gleam:'#ffcc88', deep:'#163f50', foam:'#d6e8d1', chalk:'#a8cbb7'},
  {paper:'#e7c9b3', zenith:'#d8a19b', cloud:'#f8e3c0', wash:'#cb9793', sun:'#ffe8b1', fire:'#f8ab72', mist:'#c3acac', far:'#9ca9b0', ridge:'#7e8eaa', cliff:'#576981', edge:'#9291a0', face:'#40576f', lip:'#bcafa0', sea0:'#9dbabb', sea1:'#5a8d9b', sea2:'#335e79', sea3:'#233f60', silk:'#b4d9d3', gleam:'#ffd4ac', deep:'#27475d', foam:'#e5e8d5', chalk:'#bcc8c4'},
  {paper:'#b0b4ae', zenith:'#708991', cloud:'#c4c8b9', wash:'#8b9a9c', sun:'#f2c78e', fire:'#d29a72', mist:'#9ba9a7', far:'#82979e', ridge:'#657f90', cliff:'#476776', edge:'#819198', face:'#345160', lip:'#b8b9a7', sea0:'#809fa2', sea1:'#477680', sea2:'#284e60', sea3:'#1a3544', silk:'#a9c9c3', gleam:'#dfbc91', deep:'#1d3c50', foam:'#d1d8c8', chalk:'#b1bdb2'}
];
const num = (v, def=0) => Number.isFinite(v) ? v : def;
const mod = (n,m) => ((n%m)+m)%m;
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const pal = f => plates[mod(Math.floor(num(f.region)),3)];
function rng(s) { return () => { s = (Math.imul(s,1664525)+1013904223)>>>0; return s/4294967296; }; }
function line(g, color, width, points) {
  g.beginPath(); g.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
  g.strokeStyle=color; g.lineWidth=width; g.stroke();
}
function poly(g, color, points) {
  g.beginPath(); g.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
  g.closePath();g.fillStyle=color;g.fill();
}
function cut(g,c,x,y,w,h) {
  poly(g,c,[x,y,x+w*.24,y-h*.22,x+w*.61,y-h,x+w,y-h*.50,x+w*.76,y+h*.15,x+w*.28,y+h*.31]);
}
function stratifiedCliff(g,p, x,y,s,reverse=false) {
  g.save();g.translate(x,y);g.scale(reverse?-s:s,s);
  poly(g,p.cliff,[0,0,0,-53,10,-55,14,-65,25,-66,30,-61,38,-60,43,-49,59,-48,64,-41,73,-44,83,-41,94,-22,105,-19,113,-17,123,-10,134,-9,139,-4,150,-2,150,2]);
  poly(g,p.face,[0,-46,12,-47,15,-56,14,-36,24,-31,23,-4,43,0,0,2]);
  poly(g,p.face,[30,-58,39,-53,42,-46,53,-46,50,-39,44,-36,46,-30,38,-26,40,-19,31,-12,28,-6,31,-23]);
  poly(g,p.face,[69,-39,80,-37,88,-24,82,-23,82,-16,78,-13,79,-8,66,-1,64,-9,70,-15]);
  line(g,p.edge,1.3,[2,-53,11,-54,15,-63,22,-63]);line(g,p.edge,1,[40,-49,54,-47,62,-42]);
  for(let i=0;i<8;i++) line(g,p.edge,1,[10+i*3,-27+i*1.3,6+i*3,-16+i,4+i*3,-13+i]);
  poly(g,p.lip,[80,0,87,-2,110,-1,120,-3,133,-2,129,0,114,1]);
  g.restore();
}
function beacon(g,x,y,s,c,lamp) {
  g.save();g.translate(x,y);g.scale(s,s);
  poly(g,c,[-5,0,-3,-20,2,-20,4,0]);g.fillStyle=c;g.fillRect(-4,-24,8,2);g.fillRect(-3,-29,6,5);
  g.fillStyle=lamp;g.fillRect(-1.6,-28,2.4,3.5);poly(g,c,[-5,-29,0,-35,5,-29]);
  g.restore();
}
function cutCloud(g,x,y,w,a,p) {
  g.save();g.globalAlpha=a;
  g.beginPath();g.moveTo(x,y);
  g.bezierCurveTo(x+w*.16,y-2,x+w*.14,y-8,x+w*.29,y-6);
  g.bezierCurveTo(x+w*.35,y-16,x+w*.50,y-12,x+w*.53,y-5);
  g.bezierCurveTo(x+w*.69,y-10,x+w*.73,y-3,x+w*.76,y-2);
  g.lineTo(x+w,y);g.lineTo(x+w*.82,y+2);g.lineTo(x+w*.22,y+2);
  g.closePath();g.fillStyle=p.cloud;g.fill();cut(g,p.cloud,x+w*.32,y+5,w*.81,1.2);g.restore();
}
const backgrounds=new Map();
function printPlate(region) {
  const p=plates[region], canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const g=canvas.getContext('2d'), rand=rng(521);
  let wash=g.createLinearGradient(0,0,0,horizon);wash.addColorStop(0,p.zenith);wash.addColorStop(.76,p.paper);wash.addColorStop(1,p.cloud);g.fillStyle=wash;g.fillRect(0,0,W,horizon+2);
  const sx=652,sy=99,sr=49;
  g.strokeStyle=p.cloud;g.globalAlpha=.32;g.lineWidth=.8;
  for(const r of [56,61,73]){g.beginPath();g.arc(sx,sy,r,3.23,6.21);g.stroke();}
  g.globalAlpha=1;g.fillStyle=p.fire;g.beginPath();g.arc(sx,sy,sr,0,tau);g.fill();
  g.save();g.clip();wash=g.createLinearGradient(0,sy-sr,0,sy+sr);wash.addColorStop(0,p.sun);wash.addColorStop(.67,p.sun);wash.addColorStop(1,p.fire);
  g.fillStyle=wash;g.fillRect(sx-sr,sy-sr,sr*2,sr*2);g.globalAlpha=.83;
  for (let j=0;j<8;j++) {let y=sy+10+j*4.8;g.fillStyle=p.paper;g.fillRect(sx-sr,y,2*sr,1+j*.23);}
  g.restore();
  cutCloud(g,10,78,165,.66,p);cutCloud(g,220,51,103,.59,p);cutCloud(g,351,99,154,.64,p);
  cutCloud(g,713,52,130,.63,p);cutCloud(g,749,112,137,.74,p);
  // A little salt-plate tooth in the sky: sparse flecks, not a noise texture.
  g.globalAlpha=.20;
  for(let i=0;i<280;i++){const x=rand()*W,y=rand()*150;g.fillStyle=i%3===0?p.wash:p.cloud;g.fillRect(x,y,.6+rand()*2.6,.7);}
  g.globalAlpha=1;
  poly(g,p.mist,[0,131,32,124,51,127,76,119,93,121,127,109,135,111,158,126,175,127,194,118,212,123,239,140,259,137,283,123,300,128,332,145,373,147,419,139,434,140,476,127,486,130,499,126,526,142,566,148,603,139,622,142,660,131,687,135,706,128,725,131,752,115,767,121,800,110,827,120,854,118,880,105,899,110,916,101,916,161,0,161]);
  poly(g,p.far,[0,119,16,125,30,123,57,139,78,140,111,148,139,146,169,151,187,149,216,152,261,145,283,148,300,144,326,154,370,154,386,147,408,146,435,140,459,143,477,136,492,143,514,144,530,152,565,155,589,151,614,153,654,147,673,142,697,144,715,136,728,136,748,126,769,130,787,121,811,126,835,116,856,119,885,107,916,113,916,162,0,162]);
  poly(g,p.ridge,[0,120,17,127,33,126,46,133,54,134,63,139,80,138,101,143,116,142,134,146,157,149,171,148,188,153,223,156,238,158,0,161]);
  poly(g,p.ridge,[630,158,644,155,669,155,687,150,704,150,714,145,731,144,741,140,752,141,767,136,780,137,798,129,812,129,830,122,850,125,862,118,880,117,892,105,900,102,916,101,916,162]);
  stratifiedCliff(g,p,-13,157,.86);stratifiedCliff(g,p,947,158,.95,true);beacon(g,894,101,.55,p.cliff,p.sun);
  // The water gets deeper toward the low edge of the engraved chart.
  wash=g.createLinearGradient(0,horizon,0,H);wash.addColorStop(0,p.sea0);wash.addColorStop(.15,p.sea1);wash.addColorStop(.60,p.sea2);wash.addColorStop(1,p.sea3);
  g.fillStyle=wash;g.fillRect(0,horizon,W,H-horizon);
  g.fillStyle=p.silk;g.globalAlpha=.85;g.fillRect(0,158,W,1);
  // Low-frequency tide bands: long, torn ribbons of ink, not regular sines.
  for(let i=0;i<42;i++){
    const y=162+Math.pow(rand(),1.3)*390, x=-100+rand()*950, w=42+rand()*240;
    const thick=(.7+3.4*(y-160)/390)*(.42+rand());
    g.globalAlpha=.040+rand()*.063;g.fillStyle=i%3?p.silk:p.deep;
    g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+w*.21,y-1,x+w*.35,y+thick*2,x+w*.55,y);
    g.quadraticCurveTo(x+w*.80,y-thick,x+w,y+1);g.quadraticCurveTo(x+w*.78,y-1,x+w*.57,y+thick);
    g.bezierCurveTo(x+w*.40,y+thick*3,x+w*.17,y+thick,x,y);g.fill();
  }
  // Hand-ruled rhumb lines and bottom soundings submerged under the swells.
  g.globalAlpha=.105;g.lineWidth=.8;g.strokeStyle=p.chalk;
  for(const x of [-310,-40,210,482,747,995])line(g,p.chalk,.8,[460+(x-460)*.10,162,x,H]);
  for(let i=0;i<4;i++){const y=223+i*i*26;line(g,p.chalk,.65,[0,y,W,y]);}
  g.globalAlpha=.18;
  for(const [cx,cy,rad,sy] of [[-60,491,200,.37],[935,348,168,.38],[51,235,82,.23]]) {
    for(let j=0;j<4;j++){
      g.beginPath();
      for(let a=0;a<=100;a++){const t=a/100*tau;const r=rad+j*13+Math.sin(3*t+.7)*25+Math.sin(7*t)*6;
        const x=cx+Math.cos(t)*r,y=cy+Math.sin(t)*r*sy;if(a===0)g.moveTo(x,y);else g.lineTo(x,y);}
      g.stroke();
    }
  }
  g.globalAlpha=.43;g.fillStyle=p.chalk;g.font='italic 10px Georgia, serif';
  for(const [x,y,v] of [[61,270,'16'],[144,442,'38'],[461,476,'42'],[837,364,'27'],[802,237,'12'],[534,229,'19']])g.fillText(v,x,y);
  g.globalAlpha=1;return canvas;
}
const waveSeeds=(() => {
  const rand=rng(3673), out=[];for(let i=0;i<350;i++)out.push([rand(),rand(),rand(),rand(),rand()]);return out;
})();
function tidalCuts(g,p,t,ox,oy) {
  for(let i=0;i<239;i++){
    const [u,v,ph,amp,gap]=waveSeeds[i],z=Math.pow(v,1.36);
    let y=horizon+4+mod(z*392-oy*.025+Math.sin(t*.52+ph*tau)*z*2.4,390);
    const d=(y-horizon)/390;
    const x=mod(u*1010-ox*(.06+.20*d)+Math.sin(t*(.20+gap*.28)+ph*7)*(2+d*4),1010)-48;
    let w=(3+amp*19)*(0.6+d*1.55),h=.25+d*(1.1+gap*2.5);
    g.globalAlpha=(i%5 ? .21 : .38)*(.58+.42*Math.sin(t*.58+ph*7)**2);
    const c=i%6===0?p.foam:i%4===0?p.deep:p.silk;
    if(i%5===0 && d>.22){
      // A tiny breaking crest: a curl with two cut-out copperplate striations.
      g.beginPath();g.moveTo(x,y+h);g.quadraticCurveTo(x+w*.23,y+h*1.4,x+w*.49,y-h*.4);
      g.quadraticCurveTo(x+w*.67,y-h*1.8,x+w*.76,y-h);g.quadraticCurveTo(x+w*.69,y-h,x+w*.67,y-h*.36);
      g.quadraticCurveTo(x+w*.79,y+h*.52,x+w*1.16,y);g.quadraticCurveTo(x+w*.88,y+h*.95,x+w*.65,y+h*.12);g.quadraticCurveTo(x+w*.47,y+h*1.29,x,y+h);g.fillStyle=c;g.fill();
      if(w>20)line(g,c,.7,[x+w*.12,y+h*2,x+w*.42,y+h*1.72,x+w*.54,y+h]);
    }else cut(g,c,x,y,w,h);
  }
  // Broken sun-road: dances on the far water, never a solid painted stripe.
  for(let i=240;i<342;i++){
    const [u,v,a,b,c]=waveSeeds[i],d=v*v, y=161+d*128;const x=654+(u-.5)*(29+108*d)+Math.sin(y*.075+t*.45+c*6)*(1+d*5);
    g.globalAlpha=(1-d*.80)*(.16+.46*Math.sin(t*(.40+a*.55)+b*6)**2);
    cut(g,i%4===0?p.foam:p.gleam,x,y,2+a*(6+d*22),.5+d*1.3);
  }
  g.globalAlpha=1;
}
function terns(g,p,t) {
  const birds=[[494,80,4.3],[515,73,3.0],[502,68,2.6],[543,86,3.2],[458,91,2.0]];
  for(const [x,y,k] of birds){
    const a=t*.9+x, dx=Math.sin(t*.09+x)*8,dy=Math.sin(t*.22+x)*1.8,flap=Math.sin(a)*1.6;
    g.beginPath();g.moveTo(x+dx-k*1.5,y+dy-k*.4-flap);g.quadraticCurveTo(x+dx-k*.5,y+dy-k*.8,x+dx,y+dy+.8);g.quadraticCurveTo(x+dx+k*.4,y+dy-k*.7,x+dx+k*1.25,y+dy-k*.6+flap*.3);
    g.strokeStyle=p.face;g.globalAlpha=.74;g.lineWidth=1.1;g.stroke();
  }
  g.globalAlpha=1;
}
function paintSea(ctx,f) {
  const region=mod(Math.floor(num(f.region)),3),p=plates[region],t=num(f.time);
  if(!backgrounds.has(region))backgrounds.set(region,printPlate(region));
  ctx.save();ctx.drawImage(backgrounds.get(region),0,0);
  tidalCuts(ctx,p,t,num(f.player?.x),num(f.player?.y));terns(ctx,p,t);ctx.restore();
}
function rockShelf(g,p,kind) {
  const tip=kind==='wreck'?79:65;
  poly(g,p.face,[-81,1,-77,-3,-65,-4,-56,-9,-37,-9,-22,-17,-6,-15,2,-19,16,-23,30,-16,44,-16,51,-9,64,-7,tip,0,60,4,17,6,-37,5]);
  poly(g,p.edge,[-68,-4,-54,-9,-39,-9,-22,-17,-8,-15,-17,-12,-35,-10,-31,-7,-51,-5]);
  poly(g,p.cliff,[-15,-13,2,-19,16,-23,30,-16,45,-16,50,-10,34,-13,23,-12,14,-16,2,-13,-8,-6,-23,-4]);
  line(g,p.lip,1.3,[-22,-16,-8,-15,2,-19,15,-22,23,-19]);cut(g,p.lip,32,-8,12,1.0);
  for(let i=0;i<6;i++)line(g,p.edge,.8,[-42+i*7,-8-i%3,-47+i*7,-4-i%3]);
}
function salvageJetty(g,p) {
  for(const x of [-73,-57,-44]){g.fillStyle=p.face;g.fillRect(x,-7,2,8);}
  line(g,p.cliff,2.8,[-79,-8,-36,-8]);line(g,p.lip,1,[-80,-10,-39,-10]);
  for(const [x,y] of [[-40,-12],[-26,-16],[38,-14]]) {
    poly(g,p.lip,[x-6,y,x-6,y-7,x+6,y-7,x+6,y]);poly(g,p.face,[x-8,y-7,x-2,y-12,x+2,y-12,x+8,y-7]);line(g,p.face,1,[x+2,y,x+2,y-4]);
  }
  poly(g,'#e5d5a3',[-4,-15,-1,-54,8,-54,12,-15]);poly(g,p.cliff,[5,-52,8,-54,12,-15,7,-15]);
  poly(g,'#b76247',[-2.7,-38,-2.1,-44,8.7,-44,9.2,-38]);
  g.fillStyle=p.face;g.fillRect(-3,-55,13,3);g.fillRect(-1,-63,9,8);g.fillStyle=p.sun;g.fillRect(.3,-62,4.9,5);
  line(g,p.cliff,.9,[3,-63,3,-57]);poly(g,p.face,[-4,-64,3.6,-70,10.6,-64]);line(g,p.face,1,[4,-70,4,-74]);
  line(g,p.face,1,[22,-19,22,-47]);poly(g,p.fire,[22,-47,36,-45,27,-43,22,-44]);
}
function drownedBelfry(g,p) {
  g.save();g.translate(7,-16);g.rotate(.08);
  poly(g,p.cliff,[-21,2,-19,-31,-13,-40,-3,-46,7,-46,18,-39,22,-30,21,3,13,3,13,-25,8,-33,2,-35,-3,-32,-8,-26,-9,3]);
  poly(g,p.lip,[-18,-30,-13,-40,-3,-46,7,-46,18,-39,21,-31,16,-36,7,-41,-2,-41,-11,-36]);
  line(g,p.face,2,[-14,-28,-15,-6]);line(g,p.face,2,[17,-26,18,-9]);
  line(g,p.face,1,[2,-35,2,-26]);poly(g,p.fire,[-5,-17,-3,-19,-2,-25,3,-27,6,-23,7,-19,10,-17]);g.fillStyle=p.sun;g.fillRect(1,-16,3,2);
  g.restore();
  for(const [x,h] of [[-47,15],[-37,22],[42,17]]){poly(g,p.cliff,[x-3,-7,x-2,-h,x,-h-4,x+3,-h+1,x+2,-7]);line(g,p.edge,1,[x,-h,x-1,-9]);}
}
function reefCache(g,p) {
  g.save();g.translate(0,-1);g.rotate(-.16);
  poly(g,'#664c43',[-48,-7,-41,-22,-30,-15,-15,-20,-11,-12,8,-14,15,-21,18,-13,43,-15,34,-6,8,-2,-27,-2]);
  line(g,p.lip,1.7,[-44,-17,-37,-12,-23,-10,-10,-12]);
  line(g,p.face,3.3,[-16,-12,-22,-50,-21,-60]);line(g,p.face,1.9,[-35,-39,-11,-43]);
  line(g,p.face,.8,[-22,-54,-44,-13]);line(g,p.face,.8,[-18,-41,5,-12]);
  poly(g,'#c8b48a',[-30,-40,-15,-42,-17,-36,-20,-37,-24,-30,-23,-35,-28,-33]);g.restore();
  for(const [x,y,q] of [[27,-9,9],[39,-8,8],[34,-18,7],[-61,-3,6]]) {
    g.fillStyle='#aa784d';g.fillRect(x,y-q,q,q);line(g,p.lip,.9,[x,y,x+q,y-q]);line(g,p.face,.9,[x+q-2,y,x+q-2,y-q]);
  }
}
function paintIsland(g,f,landmark,projected) {
  if(!landmark||!projected)return;
  const {x,y}=projected,k=clamp(num(projected.k,1),.13,2.3);
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<-160*k||x>W+160*k||y>H+80*k||y<horizon-5)return;
  const p=pal(f),kind=landmark.kind||'port';g.save();g.translate(x,y);g.scale(k,k);
  g.globalAlpha=.29;g.fillStyle=p.deep;g.beginPath();g.ellipse(0,6,79,5,0,0,tau);g.fill();
  g.globalAlpha=.7;g.strokeStyle=p.silk;g.lineWidth=1;g.beginPath();g.ellipse(1,4,87+Math.sin(num(f.time))*.8,5.5,0,.06,2.85);g.stroke();g.globalAlpha=1;
  rockShelf(g,p,kind);
  if(kind==='shrine')drownedBelfry(g,p);else if(kind==='wreck')reefCache(g,p);else salvageJetty(g,p);
  g.globalAlpha=.8;cut(g,p.foam,-76,2,35,1.4);cut(g,p.silk,-9,4,44,1.2);cut(g,p.foam,47,2,24,1.2);
  g.restore();
}
window.SeaArt={paintSea,paintIsland};
})();
