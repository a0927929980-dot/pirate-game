/* Brass, rigging, powder: all audio is synthesized at play time. */
(() => {
  'use strict';
  let audio, master, noise, muted=false;
  function wake(){
    if(!audio){const Device=window.AudioContext||window.webkitAudioContext;if(!Device)return;
      audio=new Device();master=audio.createGain();master.gain.value=muted?0:.53;master.connect(audio.destination);
      noise=audio.createBuffer(1,audio.sampleRate*.85,audio.sampleRate);
      const a=noise.getChannelData(0);let n=75639;for(let i=0;i<a.length;i++){n=(Math.imul(n,1664525)+1013904223)>>>0;a[i]=n/2147483648-1;}
    }if(audio.state==='suspended')audio.resume().catch(()=>{});
  }
  function voice(hz,to,start,len,volume,type){
    const o=audio.createOscillator(),g=audio.createGain();o.type=type;
    o.frequency.setValueAtTime(hz,start);o.frequency.exponentialRampToValueAtTime(to,start+len);
    g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(volume,start+.009);g.gain.exponentialRampToValueAtTime(.0001,start+len);
    o.connect(g);g.connect(master);o.start(start);o.stop(start+len+.02);
  }
  function hiss(at,len,hz,volume){
    const n=audio.createBufferSource(),cut=audio.createBiquadFilter(),g=audio.createGain();n.buffer=noise;
    cut.type='lowpass';cut.frequency.setValueAtTime(hz,at);cut.frequency.exponentialRampToValueAtTime(130,at+len);
    g.gain.setValueAtTime(volume,at);g.gain.exponentialRampToValueAtTime(.001,at+len);
    n.connect(cut);cut.connect(g);g.connect(master);n.start(at);n.stop(at+len);
  }
  function ring(notes,t,step=.14){
    notes.forEach((v,i)=>{voice(v,v*.997,t+i*step,.41,.09,'sine');voice(v*2.01,v*2,t+i*step,.17,.032,'triangle');});
  }
  function play(cue){
    if(!audio||muted||audio.state!=='running')return; const t=audio.currentTime;
    if(cue==='fire'||cue==='enemyFire'){const own=cue==='fire';voice(own?113:88,29,t,.69,own?.56:.25,'sine');hiss(t,own?.55:.34,own?3700:1800,own?.49:.22);voice(63,39,t+.12,.49,.13,'triangle');}
    else if(cue==='hit'||cue==='hurt'){hiss(t,.32,2400,.29);voice(92,36,t,.29,.22,'triangle');}
    else if(cue==='splash')hiss(t,.31,3900,.15);
    else if(cue==='warning')ring([270,245],t,.16);
    else if(cue==='cargo')ring([370,555,740],t,.09);
    else if(cue==='won')ring([294,370,440,587,740],t,.18);
    else if(cue==='lost')ring([277,220,165,110],t,.28);
    else if(cue==='cast')ring([220,330,392],t,.12);
    else if(cue==='crew'||cue==='sail')hiss(t,.16,1250,.1);
  }
  function toggle(){muted=!muted;wake();if(master)master.gain.setTargetAtTime(muted?0:.53,audio.currentTime,.018);return muted;}
  window.BrassSound={wake,play,toggle};
})();
