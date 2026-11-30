// Gloamtide shipyard. All coordinates are knots in a hand-drawn side elevation.
// The origin is the keel at the waterline; the painted prow faces east.
(() => {
  'use strict';
  const ink = '#112f36', brass = '#e8b25a', rope = '#39483e', light = '#f7df9d';
  function path(c, fill, stroke, width, trace) {
    c.beginPath(); trace(c);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function line(c, coords, color, width = 1) {
    path(c,null,color,width,g => {
      g.moveTo(coords[0],coords[1]);
      for (let i=2;i<coords.length;i+=2) g.lineTo(coords[i],coords[i+1]);
    });
  }
  function shape(c, coords, fill, stroke = null, width = 1) {
    path(c,fill,stroke,width,g => {
      g.moveTo(coords[0],coords[1]);
      for (let i=2;i<coords.length;i+=2) g.lineTo(coords[i],coords[i+1]);
      g.closePath();
    });
  }
  function dot(c,x,y,r,color) {
    c.fillStyle=color; c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fill();
  }
  function sag(c,ax,ay,bx,by,slack,color,width=1) {
    path(c,null,color,width,g=>{g.moveTo(ax,ay);g.quadraticCurveTo((ax+bx)/2,(ay+by)/2+slack,bx,by)});
  }
  function pennant(c,x,y,length,color,t,emblem=false) {
    let dy=Math.sin(t*2+x)*1.6; let h=emblem?14:5;
    path(c,color,'#233b3b',.9,g=>{
      g.moveTo(x,y); g.bezierCurveTo(x-9,y-4,x-16,y+5+dy,x-length,y+dy);
      g.lineTo(x-length+4,y+dy+h*.48);g.lineTo(x-length-1,y+h+dy);
      g.bezierCurveTo(x-15,y+h+3+dy,x-8,y+h-3,x,y+h);g.closePath();
    });
    if(emblem){
      // The Splitjaw: the fleet's own little pennant, a jawbone over torn flukes.
      shape(c,[x-8,y+4,x-13,y+2.6,x-17,y+5,x-15,y+8,x-11,y+8.8,x-9,y+6.7],light);
      dot(c,x-13.7,y+5.4,1.35,ink);
      line(c,[x-16,y+10,x-6,y+5.8],light,1);
      line(c,[x-15,y+7.9,x-7,y+10.8],light,1);
    }
  }
  function crest(c,x,y,scale,kind) {
    c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(-.09);
    if(kind==='raider') {
      shape(c,[-12,-8,0,-2,11,-11,7,-1,0,4,-10,0],'#f0bb6b');
      shape(c,[-8,3,0,7,8,3,4,9,-2,11],'#f0bb6b');
    } else if(kind==='player') {
      // A forked wave caught inside a broken sun. Broad areas read at thumbnail size.
      path(c,'#a64934',null,0,g=>{
        g.moveTo(-13,3);g.bezierCurveTo(-12,-8,-5,-13,5,-11);
        g.bezierCurveTo(10,-10,14,-6,15,-3);
        g.bezierCurveTo(6,-8,-1,-6,-4,0);g.bezierCurveTo(-6,4,-5,6,-2,7);
        g.lineTo(8,-3);g.lineTo(4,6);g.lineTo(15,0);
        g.bezierCurveTo(10,10,3,13,-4,11);g.bezierCurveTo(-9,10,-12,8,-13,3);g.closePath();
      });
      shape(c,[-15,-2,-20,-6,-15,-6],'#a64934');
      shape(c,[-11,-11,-13,-18,-8,-14],'#a64934');
      shape(c,[-2,-14,1,-20,3,-14],'#a64934');
    }
    c.restore();
  }
  // Convex sailcloth, with gores following the billow instead of a flat grid.
  function sail(c,x,y,w,h,lean,t,kind,tier,mark) {
    const merchant=kind==='merchant', foe=kind==='raider';
    const a=foe?(tier?'#a8503d':'#944434'):merchant?'#e8c57d':(tier?'#f9e4b0':'#efcd8c');
    const shade=foe?'#783d32':merchant?'#cc9d61':'#c9975d';
    const seam=foe?'#bd7153':'#c6a16b',roll=foe?'#cf7958':'#ffedbf';
    let b=3+Math.sin(t*1.65+y*.05)*1.2, left=x-w/2, right=x+w/2;
    const trace=g=>{
      g.moveTo(left,y);g.quadraticCurveTo(x,y+2,right,y-3);
      g.bezierCurveTo(right+4,y+9,right+lean+b,y+h*.65,right+lean-2,y+h-3);
      g.bezierCurveTo(x+lean+w*.22,y+h+1,x+lean-w*.17,y+h+7,left+lean-3,y+h-1);
      g.bezierCurveTo(left+lean+4,y+h*.66,left+7,y+h*.24,left,y);g.closePath();
    };
    c.save();path(c,a,'#394638',1.25,trace);c.clip();
    path(c,shade,null,0,g=>{
      g.moveTo(left,y);g.bezierCurveTo(left+14,y+h*.64,left+12+lean,y+h-4,right+lean,y+h-5);
      g.lineTo(right+lean+4,y+h+10);g.lineTo(left+lean-12,y+h+12);g.closePath();
    });
    let parts=Math.max(3,Math.round(w/11));
    for(let i=1;i<parts;i++){
      const u=i/parts, sx=left+w*u, by=y+h-1+4*Math.sin(u*Math.PI);
      path(c,merchant&&i%2===0?'#528f83':null,seam,.65,g=>{
        g.moveTo(sx,y-1-2*u);g.bezierCurveTo(sx+6,y+h*.25,sx+lean+5,y+h*.75,sx+lean-1,by);
        if(merchant&&i%2===0){g.lineTo(sx+lean+5,by);g.quadraticCurveTo(sx+10,y+h*.42,sx+6,y-5);g.closePath()}
      });
      line(c,[sx+lean-1,by-3.7,sx+lean,by-1.9],roll,.9);
    }
    for(let j=0;j<4;j++) {
      path(c,null,shade,.55,g=>{g.moveTo(right+lean-2,y+h-6-j);g.quadraticCurveTo(right-2-j*1.5,y+h*.72,right-6-j*1.7,y+h*(.2+j*.1))});
    }
    if(mark)crest(c,x+lean*.4,y+h*.52,Math.min(w/65,h/35),kind);
    c.restore();
    line(c,[left-3,y+.3,right+3,y-2.6],ink,2.4);
    line(c,[left-2,y-.3,right+1,y-3.2],brass,.85);
  }
  function jib(c,ax,ay,bx,by,cx,cy,color) {
    path(c,color,'#5a5945',1.05,g=>{
      g.moveTo(ax,ay);g.quadraticCurveTo((ax+bx)/2+5,(ay+by)/2+6,bx,by);
      g.quadraticCurveTo((bx+cx)/2-4,(by+cy)/2+7,cx,cy);
      g.quadraticCurveTo((ax+cx)/2+8,(ay+cy)/2+5,ax,ay);g.closePath();
    });
    for(let i=1;i<=3;i++){
      let u=i/4;
      sag(c,ax+(cx-ax)*u+3*Math.sin(u*Math.PI),ay+(cy-ay)*u, ax+(bx-ax)*u,ay+(by-ay)*u+2,3,'rgba(105,84,56,.36)',.7);
    }
  }
  function shrouds(c,x,y,left,right,deck) {
    for(let i=0;i<4;i++) line(c,[x,y,left+(right-left)*i/3,deck],rope,.82);
    for(let i=2;i<11;i++){
      let u=i/11;
      line(c,[x+(left-x)*u,y+(deck-y)*u,x+(right-x)*u,y+(deck-y)*u+1],rope,.63);
    }
  }
  function mast(c,x,base,peak,lean) {
    shape(c,[x-2,base,x+lean-.8,peak,x+lean+.8,peak,x+2.5,base], '#8e6844',ink,.8);
    line(c,[x+1.6,base-1,x+lean+.6,peak+4],brass,.65);
    dot(c,x+lean,peak,1.8,brass);
  }
  function hull(c,type) {
    const foe=type==='raider', merchant=type==='merchant';
    const deck=merchant?'#dfb672':'#d7a569';
    path(c,foe?'#343939':merchant?'#835d42':'#493e35',ink,2,g=>{
      g.moveTo(-95,-40);g.lineTo(-77,-42);g.lineTo(-68,-35);g.lineTo(-50,-35);g.lineTo(-45,-27);
      g.bezierCurveTo(-21,-23,48,-23,63,-32);g.lineTo(73,-42);
      g.quadraticCurveTo(90,-41,102,-47);g.quadraticCurveTo(95,-23,70,-10);
      g.bezierCurveTo(38,9,-32,9,-63,-2);g.quadraticCurveTo(-82,-7,-89,-18);g.lineTo(-94,-25);g.closePath();
    });
    // Rounded counter and tumblehome: the window galleries project over the stern.
    shape(c,[-94,-39,-79,-34,-75,-18,-85,-13,-94,-23], '#284247',ink,1.3);
    shape(c,[-100,-42,-92,-45,-76,-41,-70,-35,-84,-33,-99,-37],'#a16d48',ink,1.1);
    line(c,[-101,-42,-91,-44,-76,-40],brass,1.4);
    path(c,'#23434a',null,0,g=>{
      g.moveTo(-85,-21);g.bezierCurveTo(-43,-7,34,-8,93,-32);g.quadraticCurveTo(76,-6,37,1);
      g.bezierCurveTo(2,7,-56,5,-73,-7);g.closePath();
    });
    for(let i=0;i<4;i++) {
      path(c,null,i===0?brass:i===2?'#a78359':'#688383',i===0?2.5:.85,g=>{
        g.moveTo(-90+i*4,-27+i*5);
        g.bezierCurveTo(-47,-11+i*4,32,-10+i*3.8,94-i*3,-35+i*4);
      });
    }
    // Woodblock hatch cuts on the shaded bilge.
    for(let i=0;i<29;i++){
      const x=-66+i*4.1, yy=-9+8*(1-Math.pow((x+9)/80,2));
      line(c,[x,yy-1.5,x+3.5,yy-5.2],'#4b6361',.85);
    }
    path(c,deck,ink,1.2,g=>{
      g.moveTo(-89,-43);g.lineTo(-76,-44);g.lineTo(-66,-38);g.lineTo(-47,-37);g.lineTo(-40,-29);
      g.bezierCurveTo(-11,-26,43,-28,60,-35);g.lineTo(72,-44);g.lineTo(100,-48);
      g.lineTo(96,-43);g.lineTo(73,-39);g.lineTo(62,-31);g.bezierCurveTo(40,-20,-8,-21,-46,-25);
      g.lineTo(-52,-32);g.lineTo(-70,-33);g.closePath();
    });
    shape(c,[-86,-49,-75,-49,-66,-42,-69,-36,-84,-36],'#795b3f',ink,1);
    line(c,[-88,-50,-76,-51,-63,-43],brass,1.2);
    for(let i=0;i<3;i++){
      shape(c,[-84+i*4.6,-45,-81+i*4.6,-44,-80+i*4.6,-40,-83+i*4.6,-40],light,ink,.65);
    }
    const ports=merchant?3:(foe?6:5);
    for(let i=0;i<ports;i++){
      let x=-51+i*(100/(ports-1)), y=-22+4.5*Math.sin((i+.35)/ports*Math.PI);
      shape(c,[x-3.8,y-3,x+3.4,y-2.7,x+3.9,y+1.9,x-3.4,y+2.5], '#b28853',null);
      shape(c,[x-2.7,y-2.2,x+2.8,y-2.1,x+2.9,y+.8,x-2.6,y+1.2],ink);
      line(c,[x,y,x+4.8,y+.35],'#101f27',2.9);
      line(c,[x+.3,y-.85,x+4.4,y-.65],'#a3a289',.7);
    }
    for(let i=0;i<9;i++) {
      const x=-45+i*12, y=-27+2*Math.sin((i+1)*Math.PI/9)-Math.max(0,i-5)*1.8;
      line(c,[x,y-3.2,x+.5,y+.8],ink,1.2);
    }
    // The prow's carved beak holds the bowsprit; its cut follows the water.
    shape(c,[88,-39,96,-50,105,-53,110,-51,103,-49,107,-48,101,-47,95,-40],brass,ink,.8);
    path(c,null,brass,1,g=>{g.moveTo(76,-32);g.quadraticCurveTo(91,-34,91,-40);g.quadraticCurveTo(89,-44,87,-39)});
  }
  function drawShip(c,f,b,p) {
    if(!p||!(p.k>0))return;
    const kind=b.type || 'player', t=f.time||0, merchant=kind==='merchant', foe=kind==='raider';
    let dir=Math.cos(b.heading||0), k=p.k*(merchant?.89:foe?.97:1);
    const phase=t*(foe?1.45:1.2)+(b.x||0)*.002;
    c.save();c.translate(p.x,p.y+Math.sin(phase)*1.1*k);
    c.scale((dir<0?-1:1)*k*(.80+.20*Math.abs(dir)),k);
    c.rotate(.012*Math.sin(phase*.91)+.016*Math.sin(b.heading||0));
    c.lineJoin='round';c.lineCap='round';
    const top=merchant?-135:foe?-169:-190, fore=merchant?-116:foe?-137:-149;
    mast(c,-20,-23,top,-7);mast(c,42,-29,fore,-5);mast(c,-71,-37,merchant?-94:-113,-3);
    // Backstays and jibs lie behind the square sails.
    line(c,[-27,top+6,39,fore+14,123,-56],rope,1.1);
    sag(c,-27,top+5,123,-55,10,rope,1);
    sag(c,-27,top+14,-94,-43,5,rope,1.2);
    sag(c,-73,merchant?-90:-105,-94,-42,1,rope,.9);
    sag(c,-27,top+13,74,-39,7,rope,.85);
    sag(c,38,fore+9,95,-44,3,rope,.8);
    const ivory=foe?'#bf6148':merchant?'#e5ba78':'#f3d495';
    jib(c,50,fore+25,114,-60,63,-65,foe?'#bb654a':'#e4bf7f');
    jib(c,69,fore+51,125,-55,81,-62,ivory);
    // A gaff sail and two stepped square rigs give each hull a separate horizon silhouette.
    jib(c,-75,merchant?-88:-103,-66,-54,-101,-63,foe?'#693f37':merchant?'#a96548':'#c75b3d');
    const canvasSet=kind==='player'?[.12,.49,.86,1][b.sail??2]:b.disabled?.27:1;
    if(!merchant){
      sail(c,-25,top+24,39,23*canvasSet,2,t,kind,true,false);
      sail(c,-23,top+58,60,33*canvasSet,2,t,kind,true,false);
      sail(c,-19,top+103,78,43*canvasSet,2,t,kind,false,canvasSet>.4);
      sail(c,38,fore+22,40,25*canvasSet,1,t,kind,true,false);
      sail(c,40,fore+58,57,37*canvasSet,2,t,kind,false,false);
    }else{
      sail(c,-24,top+19,46,28*canvasSet,1,t,kind,true,false);
      sail(c,-21,top+61,68,34*canvasSet,1,t,kind,false,false);
      sail(c,39,fore+27,43,35*canvasSet,3,t,kind,false,false);
    }
    // Visible lifts, reefing lines, chain plates and tightly laddered ratlines.
    line(c,[-26,top+13,-44,top+24],rope,.85);line(c,[-26,top+13,-5,top+21],rope,.85);
    if(!merchant){
      line(c,[-53,top+58,-25,top+36,7,top+55],rope,.92);
      line(c,[-60,top+104,-23,top+76,21,top+100],rope,.95);
      line(c,[12,fore+58,38,fore+39,69,fore+55],rope,.85);
      sag(c,-57,top+145,-59,-32,2,rope,1);sag(c,21,top+142,12,-24,3,rope,.85);
    }
    shrouds(c,-22,merchant?top+98:top+144,-39,-17,-25);
    shrouds(c,41,merchant?fore+62:fore+95,28,46,-27);
    shrouds(c,-73,merchant?-77:-85,-81,-67,-39);
    line(c,[71,-39,126,-56],ink,2.9);line(c,[72,-40,127,-57],brass,.9);
    sag(c,83,-16,126,-56,13,rope,1.3);
    for(let i=0;i<6;i++)line(c,[90+i*5,-44-i*1.6,89+i*5.2,-26-i*4.45],rope,.65);
    // A basket and an unmistakably cut loose, fluttering flag above the mains.
    shape(c,[-32,top+15,-22,top+15,-24,top+20,-30,top+20],'#966b43',ink,1);
    line(c,[-32,top+15,-22,top+15],brass,1);
    pennant(c,-26.5,top+1,merchant?21:foe?31:33,merchant?'#517c68':foe?'#963f34':ink,t,!merchant);
    pennant(c,37,fore+1,22,foe?'#252f34':'#c65337',t);
    hull(c,kind);
    if(kind==='player'&&b.cargo){
      for(let i=0;i<Math.min(6,b.cargo);i++){
        const x=-28+(i%3)*10,y=-29-Math.floor(i/3)*6;
        c.fillStyle='#d4a75f';c.fillRect(x,y,9,6);c.strokeStyle=ink;c.lineWidth=.9;
        c.strokeRect(x,y,9,6);line(c,[x+1,y+1,x+8,y+5],ink,.7);
      }
    }
    // A handful of crew at their stations provides the scale of the ship.
    for(let i=0;i<3;i++){
      const x=[-44,3,51][i],y=[-30,-25,-31][i];
      shape(c,[x-2,y,x-1.6,y-3.9,x+.9,y-4.2,x+2.2,y],i===1?'#a54531':ink);
      dot(c,x-.2,y-5.4,1.2,brass);
    }
    if(b.hp>0&&b.hp<30){
      for(let i=0;i<3;i++){
        const age=(t*.40+i/3)%1;
        c.globalAlpha=(1-age)*.43;dot(c,-74-age*15,-47-age*34,2.2+age*5.5,'#55504b');
      }
    }
    c.restore();
  }
  function drawWake(c,f,b,p) {
    if(!p||!(p.k>0))return;
    const k=p.k, t=f.time||0, dir=Math.cos(b.heading||0)<0?-1:1;
    const moving=Math.min(1,Math.abs(b.speed||0)/40);
    c.save();c.translate(p.x,p.y);c.scale(dir*k,k);c.lineCap='round';
    path(c,'rgba(19,62,69,.36)',null,0,g=>g.ellipse(-6,3,91,6.3,0,0,Math.PI*2));
    for(let i=0;i<12;i++){
      let u=(i/12+t*(.045+moving*.10))%1, x=-67-u*(28+75*moving);
      let y=2.8+u*(i%2?1:-1)*(1+13*moving)+Math.sin(u*6+i)*1.2;
      c.globalAlpha=(1-u)*(.38+.34*moving);
      sag(c,x,y,x-3-(1-u)*12,y+.7,1.5,'#d3ecce',1.1+moving*.52);
    }
    c.globalAlpha=.8;
    path(c,null,'#badbc9',1.5,g=>{
      g.moveTo(93,-14);g.quadraticCurveTo(83,-2+Math.sin(t*3.1),61,.4);g.quadraticCurveTo(49,2,41,2.2);
      g.moveTo(31,3.1);g.quadraticCurveTo(4,6,-14,5.4);
    });
    if(moving>.15){
      for(let i=0;i<6;i++) {
        let u=(t*.90+i/6)%1;
        c.globalAlpha=(1-u)*.75;
        dot(c,81+u*12,-8-Math.sin(u*Math.PI)*(2+3*moving),1+(1-u)*.9,'#f2e7ba');
      }
    }
    c.restore();
  }
  window.ShipArt=Object.freeze({drawShip,drawWake});
})();
