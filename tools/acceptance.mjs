// End-to-end playwright-free acceptance. Uses fresh Chrome profiles and real device events.
// Run: node tools/acceptance.mjs  (or CHROME_BIN=/path/to/chrome node tools/acceptance.mjs).
// Screenshots are unmodified Page.captureScreenshot JPEGs, promoted only after both runs pass.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, rm, readFile, writeFile, mkdir, copyFile, readdir, stat, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, join, extname, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const game = join(root,'game'), shotsDir=join(root,'screenshots');
const images=['01-brasswater.jpg','02-broadside.jpg','03-the-prize.jpg','04-knellhaven.jpg'];
const chrome = process.env.CHROME_BIN || (process.platform==='darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : process.platform==='win32'
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : 'google-chrome');
const mode=process.argv[2]||'--all';
if(!['--all','--smoke'].includes(mode))throw Error('Usage: node tools/acceptance.mjs [--all|--smoke]. CHROME_BIN selects an installed Chrome.');
const work=await mkdtemp(join(tmpdir(),'gloamtide-check-'));
const result={offlineFile:null,staticHTTP:null,promotedScreenshots:0};
const allowedFile=u=>{try{return u.protocol==='file:'&&fileURLToPath(u).startsWith(game+sep)}catch{return false}};
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const bearing=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

async function staticServer() {
  const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav'};
  const srv=createServer(async(req,res)=>{
    try{
      const rel=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
      const f=await realpath(resolve(game,'.'+(rel==='/'?'/index.html':rel)));
      if (!f.startsWith(await realpath(game)+sep)||!(await stat(f)).isFile())throw Error('Not a game file');
      res.writeHead(200,{'Content-Type':mime[extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
      res.end(await readFile(f));
    }catch{res.writeHead(404);res.end('Not found')}
  });
  await new Promise((ok,no)=>{srv.once('error',no);srv.listen(0,'127.0.0.1',ok)});
  return srv;
}

// Chrome's anonymous debugging pipes are accessible only to this child process.
// fd 3 receives UTF-8 NUL-delimited requests, fd 4 returns replies and events.
function launch(profile) {
  const ch=spawn(chrome,['--headless=new','--remote-debugging-pipe','--no-first-run','--no-default-browser-check',
    '--disable-background-networking','--disable-default-apps','--disable-component-update','--disable-sync',
    '--disable-extensions','--disable-breakpad','--disable-domain-reliability','--disable-quic','--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--disable-background-timer-throttling',
    '--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows',
    '--user-data-dir='+profile,'--window-size=1280,720','about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe']});
  let seq=0, ended=false, rest=Buffer.alloc(0), diagnostic='';
  const pending=new Map(), watchers=[];
  const fail=why=>{
    ended=true;
    for(const p of pending.values()){clearTimeout(p.timer);p.no(Error(why))}
    pending.clear();
  };
  ch.stderr.on('data',b=>{diagnostic=(diagnostic+b.toString()).slice(-6000)});
  ch.on('error',e=>fail('Chrome could not start: '+e.code));
  ch.on('exit',(code,signal)=>fail('Chrome exited ('+(signal||code)+'); no completed browser acceptance'));
  ch.stdio[3].on('error',()=>fail('Chrome debugging pipe closed'));
  ch.stdio[4].on('data',buffer=>{
    rest=Buffer.concat([rest,buffer]);let at;
    while((at=rest.indexOf(0))>=0){
      const message=rest.subarray(0,at).toString();rest=rest.subarray(at+1);
      if(!message)continue;
      const v=JSON.parse(message),p=pending.get(v.id);
      if(p){pending.delete(v.id);clearTimeout(p.timer);if(v.error)p.no(Error(p.method+': '+v.error.message));else p.ok(v.result)}
      else if(v.method){for(const fun of watchers)fun(v)}
    }
  });
  function send(method,params={},sessionId) {
    if(ended)return Promise.reject(Error('Chrome unavailable'));
    const id=++seq;
    return new Promise((ok,no)=>{
      const timer=setTimeout(()=>{pending.delete(id);no(Error('Chrome timed out: '+method))},14000);
      pending.set(id,{ok,no,timer,method});
      ch.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
    });
  }
  return {send,watch:fun=>watchers.push(fun),async close(){
    if(!ended)await Promise.race([send('Browser.close').catch(()=>{}),sleep(700)]);
    if(ch.exitCode===null&&!ended){
      await Promise.race([new Promise(ok=>ch.once('exit',ok)),sleep(700)]);
      if(ch.exitCode===null&&!ended)ch.kill('SIGKILL');
    }
    // Avoid printing Chrome diagnostics, which can include host-specific paths and identifiers.
    return /sandbox|denied|not permitted|MachPort/i.test(diagnostic);
  }};
}

function driver(send) {
  const down=new Set(), code={Enter:13,Escape:27,A:65,D:68,W:87,S:83,E:69,C:67};
  async function key(k,pressed){
    if(down.has(k)===pressed)return;
    await send('Input.dispatchKeyEvent',{type:pressed?'keyDown':'keyUp',key:k.length===1?k.toLowerCase():k,
      code:k.length===1?'Key'+k:k,windowsVirtualKeyCode:code[k]});
    if(pressed)down.add(k);else down.delete(k);
  }
  async function tap(k){await key(k,true);await sleep(55);await key(k,false)}
  async function mouse(p,click=true){
    assert(p&&Number.isFinite(p.x)&&Number.isFinite(p.y),'No visible mouse target');
    const {x,y}=p;
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
    if(click)for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1});
  }
  // The page is only READ here. All state transitions must come through real input.
  async function read(expression) {
    const reply=await send('Runtime.evaluate',{expression,returnByValue:true});
    if(reply.exceptionDetails)throw Error('Could not inspect the public UI/game state: '+reply.exceptionDetails.text);
    return reply.result.value;
  }
  const state=()=>read('window.Gloamtide?.inspect()');
  async function wait(fn,desc,timeout=7000){
    const till=Date.now()+timeout;
    do{const s=await state();if(s&&fn(s))return s;await sleep(70)}while(Date.now()<till);
    throw Error('Did not observe '+desc);
  }
  const paused=s=>s.paused===true||s.phase==='paused';
  async function clickButton(id){
    const p=await read(`(()=>{const e=document.getElementById(${JSON.stringify(id)}),r=e&&e.getBoundingClientRect();return r&&r.width&&r.height&&!e.hidden?{x:r.x+r.width/2,y:r.y+r.height/2}:null})()`);
    await mouse(p);
  }
  async function worldPoint(x,y) {
    return read(`(()=>{const p=window.Gloamtide.point(${Number(x)},${Number(y)}),r=document.getElementById('sea').getBoundingClientRect();return p&&p.x>r.left+2&&p.x<r.right-2&&p.y>r.top+2&&p.y<r.bottom-2?p:null})()`);
  }
  async function release(){for(const k of [...down])await key(k,false)}
  return {key,tap,mouse,read,state,wait,paused,worldPoint,clickButton,release};
}

async function smoke(d) {
  const s0=await d.wait(s=>s.phase==='title','title and initialized simulation',10000);
  assert(await d.read("document.title.includes('Gloamtide') && document.querySelector('#dialogTitle').getBoundingClientRect().width>0"),'Title not visible');
  await d.tap('Enter');
  const start=await d.wait(s=>s.phase==='sailing'&&!d.paused(s),'keyboard start');
  await d.key('A',true);await d.wait(s=>Math.abs(wrap(s.player.heading-start.player.heading))>.095,'rudder input');
  await d.key('A',false);const moved=await d.wait(s=>distance(s.player,s0.player)>2,'wind-driven movement');
  await d.tap('Escape');
  const a=await d.wait(d.paused,'pause');await sleep(320);
  const b=await d.state();assert(Math.abs(b.time-a.time)<.013&&distance(a.player,b.player)<.05,'Paused simulation drifted');
  await d.clickButton('primary');
  await d.wait(s=>s.phase==='sailing'&&!d.paused(s)&&s.time>b.time+.10,'mouse resume');
  await d.tap('Escape');await d.wait(d.paused,'second pause');await d.clickButton('secondary');
  const fresh=await d.wait(s=>!d.paused(s)&&s.time<moved.time+.1&&distance(s.player,s0.player)<6,'restart restored initial state');
  if(fresh.phase==='title')await d.clickButton('primary');
  await d.wait(s=>s.phase==='sailing'&&!d.paused(s),'sailing after restart');
}

async function jpg(send,index) {
  let data;
  for(const quality of [89,80,70,61,50]){
    const snap=await send('Page.captureScreenshot',{format:'jpeg',quality,fromSurface:true,captureBeyondViewport:false});
    data=Buffer.from(snap.data,'base64');
    if(data.length<=256*1024)break;
  }
  assert(data.length>2000&&data.length<=256*1024,'Screenshot outside contest size limits');
  assert(data.readUInt16BE(0)===0xffd8&&data.readUInt16BE(data.length-2)===0xffd9,'Incomplete browser JPEG');
  let dimensions=false;
  for(let i=2;i<data.length-9;){
    if(data[i]!==255)break;const marker=data[i+1];
    if([0xc0,0xc1,0xc2].includes(marker)){dimensions=data.readUInt16BE(i+5)===720&&data.readUInt16BE(i+7)===1280;break}
    if(marker===0xda)break;i+=2+data.readUInt16BE(i+2);
  }
  assert(dimensions,'Chrome did not produce the requested 1280 x 720 viewport');
  await writeFile(join(work,images[index]),data);
  console.log('Browser captured '+images[index]+' ('+data.length+' bytes); staged only.');
}

async function sailHome(d,send,guard) {
  let s=await d.state(), player=s.player, merchant=s.ships.find(v=>v.type==='merchant');
  assert(merchant&&s.ships.some(v=>v.type==='raider'),'No carrier and escort on opening');
  const openingAim=await d.worldPoint(merchant.x,merchant.y);
  assert(openingAim,'Prize off-screen on opening');await d.mouse(openingAim,false);
  await jpg(send,0);
  await d.tap('C');await d.wait(s=>s.crew==='guns','gun crew assignment');
  let broadside=false,board=false,shot=false,lastAction=0;
  const stop=Date.now()+360000;
  while(Date.now()<stop){
    guard();
    s=await d.state();
    if(s.phase==='won')break;
    assert.equal(s.phase,'sailing','Voyage lost before the prize was delivered');
    player=s.player;merchant=s.ships.find(v=>v.type==='merchant');
    const port=s.landmarks.find(l=>l.kind==='port');
    assert(port&&merchant,'Missing prize/port');
    const homebound=player.cargo>=3, goal=homebound?port:merchant;
    const gap=distance(player,goal), err=wrap(bearing(player,goal)-player.heading);
    const loading=!homebound&&merchant.disabled&&gap<85;
    await d.key('A',!loading&&err>.14);await d.key('D',!loading&&err<-.14);
    await d.key('W',!loading&&player.sail<3);await d.key('S',loading&&player.sail>0);
    await d.key('E',!homebound&&merchant.disabled&&gap<96||homebound&&gap<102);
    if(player.cargo>0&&!board){
      await jpg(send,2);board=true;
      console.log('Observed transfer from real merchant; cargo='+player.cargo);
    }
    if(s.reload<=.03){
      const targets=s.ships.filter(v=>!v.dead&&!v.disabled&&v.hp>0&&distance(player,v)<475)
        .sort((a,b)=>Number(b.type==='merchant')-Number(a.type==='merchant')||distance(player,a)-distance(player,b));
      for(const v of targets){
        const lead=.32+distance(player,v)/430;
        const aim=await d.worldPoint(v.x+Math.cos(v.heading)*v.speed*lead,v.y+Math.sin(v.heading)*v.speed*lead);
        if(!aim)continue;
        await d.mouse(aim);
        if(!broadside){
          await d.wait(f=>f.reload>.1,'first live broadside');shot=true;await sleep(150);
          await jpg(send,1);broadside=true;
        }
        break;
      }
    }
    if(s.time-lastAction>20){lastAction=s.time;console.log('Prize run: t='+Math.floor(s.time)+'s, hull='+player.hp+', cargo='+player.cargo+', distance to objective='+Math.round(gap))}
    await sleep(100);
  }
  await d.release();const end=await d.state();
  assert(shot&&broadside&&board,'No real broadside/boarding captured');
  assert(end.phase==='won'&&end.player.cargo>=3&&end.player.score>0,'No live victory within time budget');
  await sleep(250);await jpg(send,3);
  return {phase:end.phase,hull:end.player.hp,score:end.player.score,coins:end.player.coins,cargo:end.player.cargo,time:+end.time.toFixed(1)};
}

async function takeLoss(d,guard){
  // Drift within escort range, furl sail, and do not return fire.
  // The loss must be delivered by an actual hostile broadside, not by scripted damage.
  const until=Date.now()+290000;
  while(Date.now()<until){
    guard();const s=await d.state();
    if(s.phase==='lost'){
      assert(s.player.hp===0,'Lost without hull depletion');await d.release();
      return {phase:s.phase,hull:s.player.hp,time:+s.time.toFixed(1)};
    }
    assert.equal(s.phase,'sailing','Unexpected state on hostile-fire test');
    const enemy=s.ships.find(v=>v.type==='raider'&&!v.dead);
    assert(enemy,'No hostile escort for loss test');
    const close=distance(s.player,enemy)<325,err=wrap(bearing(s.player,enemy)-s.player.heading);
    await d.key('A',!close&&err>.18);await d.key('D',!close&&err<-.18);
    await d.key('S',close&&s.player.sail>0);await d.key('W',!close&&s.player.sail<2);
    await sleep(200);
  }
  throw Error('Hostile AI did not deal lethal damage before deadline');
}

async function exercise(kind,url,full) {
  const isFile=kind==='offlineFile', base=new URL(url), allowed=u=>u.protocol==='data:' ||
    (isFile?allowedFile(u):u.protocol==='http:'&&u.origin===base.origin);
  const c=launch(join(work,kind));let blocked=false;
  try{
    const version=await c.send('Browser.getVersion');
    const {targetId}=await c.send('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await c.send('Target.attachToTarget',{targetId,flatten:true});
    const send=(method,params)=>c.send(method,params,sessionId), problems=new Set(), local=new Set();
    c.watch(event=>{
      if(event.sessionId!==sessionId)return;
      const p=event.params;
      if(event.method==='Fetch.requestPaused'){
        const u=new URL(p.request.url);
        if(!allowed(u)){problems.add('Forbidden page request ('+u.protocol+')');void send('Fetch.failRequest',{requestId:p.requestId,errorReason:'BlockedByClient'}).catch(()=>{});}
        else void send('Fetch.continueRequest',{requestId:p.requestId}).catch(()=>{});
      } else if(event.method==='Network.requestWillBeSent'){
        const u=new URL(p.request.url);
        if(!allowed(u))problems.add('Nonlocal network request ('+u.protocol+')');else if(u.protocol!=='data:')local.add(u.pathname);
      }else if(event.method==='Network.webSocketCreated') problems.add('Unexpected WebSocket');
      else if(event.method==='Runtime.exceptionThrown')problems.add('Page exception: '+(p.exceptionDetails.exception?.description||p.exceptionDetails.text).split('\n')[0]);
      else if(event.method==='Runtime.consoleAPICalled'&&['error','assert'].includes(p.type))problems.add('Console '+p.type+': '+p.args.map(a=>String(a.value??a.type)).join(' ').slice(0,160));
      else if(event.method==='Log.entryAdded'&&p.entry.level==='error')problems.add('Browser log error: '+p.entry.text.slice(0,160));
      else if(event.method==='Network.responseReceived'&&p.response.status>=400)problems.add('Bad HTTP status '+p.response.status);
      else if(event.method==='Network.loadingFailed'&&!p.canceled)problems.add('Request failed: '+p.errorText);
    });
    const guard=()=>{if(problems.size)throw Error([...problems].join('; '))};
    await Promise.all(['Page.enable','Network.enable','Runtime.enable','Log.enable'].map(x=>send(x)));
    await send('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'}]});
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
    if(isFile)await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await send('Page.bringToFront');const nav=await send('Page.navigate',{url});assert(!nav.errorText,nav.errorText);
    const d=driver(send);
    try{
      await smoke(d);guard();console.log(kind+': title, helm, movement, pause, resume and restart observed.');
      assert(await d.read('innerWidth===1280&&innerHeight===720'),'Viewport differs from competition capture');
      const end=full?(isFile?await sailHome(d,send,guard):await takeLoss(d,guard)):null;
      guard();return {browser:version.product,localResources:local.size,externalRequests:0,errors:0,controlsPassed:true,outcome:end};
    }catch(e){guard();throw e}
  }finally{
    blocked=await c.close();if(blocked)console.warn('Chrome diagnostics mention a sandbox/permission restriction.');
  }
}

let server;
try{
  const full=mode==='--all';
  result.offlineFile=await exercise('offlineFile',pathToFileURL(join(game,'index.html')).href,full);
  server=await staticServer();const port=server.address().port;
  result.staticHTTP=await exercise('staticHTTP','http://127.0.0.1:'+port+'/index.html',full);
  if(full){
    await mkdir(shotsDir,{recursive:true});
    const previous=await readdir(shotsDir);
    assert(previous.every(name=>name.startsWith('.')||images.includes(name)),'Existing screenshots with other names: resolve manually before promoting captures');
    for(const f of images)await copyFile(join(work,f),join(shotsDir,f));
    result.promotedScreenshots=images.length;
  }
  console.log(JSON.stringify(result,null,2));
  console.log(full?'PASS: both entry points, controls, real win/loss, and four raw Chrome screenshots.':'SMOKE ONLY: title/controls/network; no win/loss or competition screenshots certified.');
} catch(e) {
  process.exitCode=1;
  // No session logs, private profile data, or user home paths in diagnostics.
  console.error('ACCEPTANCE FAILED: '+String(e.message).replace(/\/Users\/[^/ )]+/g,'~'));
  console.error('No successful completion/receipt is claimed.');
} finally {
  if(server)await new Promise(ok=>server.close(ok));
  await rm(work,{recursive:true,force:true}).catch(()=>{});
}
