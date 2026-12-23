import {mediaSession} from './mobile-audio.js'
// Original arrangements of traditional Christmas tunes. Each note starts with a
// diatonic degree (s l t are below the tonic), optionally followed by its length.
// A slash in the harmony splits a bar. No samples or network requests are needed.
const tunes = [
  { // Rovaniemi — Deck the Halls. A Nordic fiddle, flute and plucked zither.
    key:62, tempo:146, beats:4, lead:'flute', alt:'fiddle',
    harmony:'1 1 5/1 5/1 1 1 5/1 5/1 2 1 3/4 5 1 1 4/1 5/1',
    tune:[
      '51.5 4.5 3 2|1 2 3 1|2.5 3.5 4.5 2.5 31.5 2.5|1 t 12',
      '51.5 4.5 3 2|1 2 3 1|2.5 3.5 4.5 2.5 31.5 2.5|1 t 12',
      '21.5 3.5 4 2|31.5 4.5 5 2|3.5 4.5 5 6.5 7.5 8|7 6 52',
      '51.5 4.5 3 2|1 2 3 1|6.5 6.5 6.5 6.5 51.5 4.5|3 2 12'
    ]
  },
  { // Paris — We Wish You a Merry Christmas. Musette & guitar in three.
    key:67, tempo:155, beats:3, lead:'musette', alt:'fiddle',
    harmony:'1 4 2 5 3 4 2/5 1 1 5/1 5 5 2 1 2/5 1',
    tune:[
      '1 1.5 2.5 1.5 t.5|l l l|2 2.5 3.5 2.5 1.5|t s s',
      '3 3.5 4.5 3.5 2.5|1 l s.5 s.5|l 2 t|12 s',
      '1 1 1|t2 1|t l s|s2 s',
      '2 2 2|3 2 1|l 2 t|12 s'
    ]
  },
  { // Tokyo — Silent Night. A lilting 6/8 with koto attacks and neon synths.
    key:62, tempo:206, beats:6, lead:'bamboo', alt:'koto',
    harmony:'1 1 5 1 4 1 4 1 5 1 1/5 1',
    tune:[
      '51.5 6.5 5 33|51.5 6.5 5 33|92 9 73|82 8 53',
      '62 6 81.5 7.5 6|51.5 6.5 5 33|62 6 81.5 7.5 6|51.5 6.5 5 33',
      '92 9 y1.5 9.5 7|83 x3|8 5 3 51.5 4.5 2|16'
    ]
  },
  { // New York — Jingle Bells. Walking bass, muted horn and swung eighths.
    key:65, tempo:252, beats:8, swing:.295, lead:'horn', alt:'vibes',
    harmony:'1 4 2/5 1 1 4 2/5 1/5 1 1 4/1 5 1 1 4/1 5/1',
    tune:[
      's 3 2 1 s3 s|s 3 2 1 l3 l|l 4 3 2 t3 t|5 5 4 2 34',
      's 3 2 1 s3 s|s 3 2 1 l3 l|l 4 3 2 5 5 5.5 5.5 5|6 5 4 2 12 52',
      '3 3 32 3 3 32|3 5 1 2 34|4 4 4 4 4 3 3 3.5 3.5|3 2 2 3 22 52',
      '3 3 32 3 3 32|3 5 1 2 34|4 4 4 4 4 3 3 3.5 3.5|5 5 4 2 14'
    ]
  },
  { // Costa Rica — Joy to the World. Steel pans answer a marimba and guitar.
    key:65, tempo:232, beats:8, lead:'pan', alt:'marimba',
    harmony:'1/5 1/5/1/1 4/5 1 1/5/1/1 1/5/1/1 1 5 1 4/1 2/5 1 1/4 1/5 4/5 1',
    tune:[
      '82 71.5 6.5 53 4|32 22 13 5|63 6 73 7|88',
      '8 8 7 6 5 51.5 4.5 3|8 8 7 6 5 51.5 4.5 3|3 3 3 3 3 4 52|4 3 2 2 2 3 42',
      '3 2 14 82|61.5 5.5 4 3 4 3 22|2 3 4 6 5 4 2 t|16 - 5',
      '3 5 - 8 6 - 5 4|3 5 8 - 7 5 2 5|6 5 4 3 2 4 5 7|83 5 3 2 12'
    ]
  }
];
const scale = [0,2,4,5,7,9,11];
const hz = note => 440 * 2 ** ((note-69)/12);
const clip = n => Math.min(1,Math.max(0,n || 0));
const tau = 2*Math.PI;

function score(index) {
  const song=tunes[index], bar=song.beats, sec=60/song.tempo;
  // Open the Manhattan race on the familiar chorus. Move the harmony and
  // melody together so the verse becomes the bridge into the next lap.
  const order=bars=>index===3?bars.slice(8).concat(bars.slice(0,8)):bars;
  const chords=order(song.harmony.split(' ')).map(s=>s.split('/').map(Number));
  const pitch=n=>song.key+12*Math.floor((n-1)/7)+scale[((n-1)%7+7)%7];
  const events=[];
  const clock=x=>sec*(x+(song.swing||0)*(1-Math.abs(x%2-1)));
  function put(x, voice, note, length, level, pan=0, layer=0) {
    events.push({time:clock(x),voice,note,duration:clock(x+length)-clock(x),level,pan,layer});
  }
  order(song.tune.join('|').split('|')).forEach((phrase,b) => {
    let pos=0;
    for(const word of phrase.split(' ')) {
      const degree='slt123456789xyz'.indexOf(word[0])-2;
      const span=Number(word.slice(1))||1;
      if(word[0]!=='-') {
        const n=pitch(degree), x=b*bar+pos;
        const emphasis=pos===0?1.1:span<1?.85:.98;
        const length=span*(index===3?.79:.94);
        put(x,'melody',n,length,.087*emphasis,-.08);
        if(pos===0 || span>=2) put(x,'celesta',n+(degree>5?0:12),1.85,.033,.41);
        if(span>=1) put(x,'answer',n,span*.78,.038,.29,1);
        // A short, quiet echo at the end of long phrases.
        if(span>=2 && b%2===1) {
          put(x+span*.49,'celesta',n+12,.8,.025,-.55);
          put(x+span*.74,'celesta',pitch(degree+4),.7,.023,-.34);
        }
      }
      pos+=span;
    }
  });
  chords.forEach((changes,b)=>{
    const start=b*bar;
    const chord=x=>changes[Math.min(changes.length-1,Math.floor(x/bar*changes.length))];
    const root=x=>pitch(chord(x))-24;
    const triad=(x,i)=>pitch(chord(x)+[0,2,4,7,9,11][i])-12;
    const pluck=(x,i,inst='zither',level=.036,len=.94,pan=.32)=>
      put(start+x,inst,triad(x,i),len,level,pan);
    const drum=(x,inst,vol,pan=0,rate=1)=>put(start+x,inst,rate,0,vol,pan);
    const bass=(x,interval,len,vol=.09)=>put(start+x,'bass',root(x)+interval,len,vol,-.075);
    const stab=(x,inst,len,vol=.026)=>[0,1,2].forEach(i=>
      put(start+x+.018*i,inst,triad(x,i),len,vol,-.45+i*.08));
    changes.forEach((d,j)=>{
      const x=j*bar/changes.length;
      for(let i=0;i<3;i++) {
        let n=triad(x,i);
        if(n>song.key+2) n-=12;
        put(start+x,index===2?'synth':'strings',n,bar/changes.length,
          index===3?.011:.019,i*.53-.54);
      }
    });
    if(index===0) {
      bass(0,0,1.9); bass(2,b%2||changes.length>1?0:7,1.7,.074);
      [0,2,3,4,2,1,3,2].forEach((i,j)=>pluck(j*.5,i,'zither',j%2?.022:.033,1.25,j%2?.38:-.28));
      drum(0,'drum',.085); drum(2,'drum',.059,.22,1.13);
      if(b%4===3) drum(3.5,'drum',.048,.13,1.27);
      if(b%4===0) put(start,'celesta',pitch(12),3,.041,.32);
    } else if(index===1) {
      bass(0,b%2&&changes.length===1?-5:0,1);
      stab(1,'guitar',.64,.044); stab(2,'guitar',.71,.04);
      drum(1,'brush',.044,.43); drum(2,'brush',.036,.43,1.19);
      pluck(.5,2,'zither',.026); pluck(2.5,b%2?3:1,'zither',.033);
      if(b%4===3) bass(2.5,-2,.44,.049);
    } else if(index===2) {
      bass(0,0,2.4,.108); bass(2.5,12,.46,.05); bass(3,0,2.8,.089);
      [0,2,3,4,3,2].forEach((i,j)=>pluck(j,i,'koto',j%3===0?.049:.035,1.14,j%2?.42:-.42));
      pluck(4.5,2,'koto',.023,.46,-.37);
      drum(0,'drum',.139,-.04,.74); drum(3,'rim',.067,.3,.81);
      drum(5,'drum',.061,-.09,.92);
      for(let j=0;j<6;j++) drum(j,'hat',j%3?.025:.015,-.4,1.42);
      if(b%4===3) [0,1,2,3,4].forEach((i,j)=>pluck(4.75+j*.22,i,'koto',.029,.79,-.56+j*.19));
    } else if(index===3) {
      const next=pitch(chords[(b+1)%chords.length][0])-24;
      bass(0,0,1.91,.115); bass(2,triad(2,1)-12-root(2),1.86,.091);
      bass(4,changes.length>1?0:7,1.9,.106);
      put(start+6,'bass',next+(next>root(4)?-1:1),1.81,.095,-.08);
      [1,4,7].forEach(x=>stab(x,'piano',x===4?1.68:.93,.03));
      [0,2,3,4,6,7].forEach(x=>drum(x,'hat',x%2?.025:.041,.39,x%2?1.12:.9));
      drum(0,'drum',.06); drum(2,'brush',.072,-.36); drum(6,'brush',.075,-.29);
      if(b%4===3) drum(7,'brush',.034,-.2,1.21);
    } else {
      bass(0,0,2.7,.12); bass(3,7,.82,.078); bass(4,0,1.47,.112); bass(6,-5,1.82,.095);
      [1,3,5,7].forEach(x=>stab(x,'guitar',.83,.038));
      [0,3,4,6].forEach(x=>drum(x,'drum',x===0?.101:.069,-.1,x===0?.9:1.04));
      [0,1,2,3,4,5,6,7].forEach(x=>drum(x,'hat',x%2?.037:.023,.38,1.07+x*.03));
      [2,3.5,5,7].forEach((x,i)=>drum(x,'rim',.059,-.29,i%2?1.27:.96));
      pluck(0,2,'marimba',.052,1.23); pluck(2.5,4,'marimba',.049,.9);
      pluck(4,1,'marimba',.046,1.3); pluck(6.5,2,'marimba',.051,.91);
    }
    const step=index===0?1:index===1?1:index===2?1.5:2;
    for(let x=0;x<bar;x+=step) drum(x,'sleigh',x===0?.082:.057,x%2?.25:-.23);
  });
  return {song,events:events.sort((a,b)=>a.time-b.time),duration:bar*sec*chords.length};
}

// Harmonic amplitudes, attack, sustain level, release, chorus width in cents,
// vibrato and initial bend. The Web Audio oscillators provide band limiting.
const voices={
  bass:    [[1,.38,.17,.08,.04],.012,.52,.094,0,0,5],
  flute:   [[1,.14,.12,.028,.026],.032,.81,.128,0,13,-16],
  bamboo:  [[1,.24,.31,.06,.12,.033,.052],.053,.75,.19,0,21,-62],
  horn:    [[1,.73,.47,.29,.12,.14,.097,.04,.034],.025,.73,.075,0,14,-37],
  fiddle:  [[1,.64,.27,.39,.2,.13,.09,.047,.061,.043,.027,.02],.041,.78,.117,4,19,-9],
  musette: [[1,.41,.42,.25,.13,.06,.08,.082,.043,.03,.021],.019,.83,.082,12,4,0],
  strings: [[1,.56,.27,.12,.13,.12,.08,.068,.038,.03],.176,.85,.39,9,7,-4],
  synth:   [[1,.39,.17,.11,.08,.04],.2,.79,.43,11,0,0],
  guitar:  [[1,.44,.27,.085,.092,.03,.048,.03],.005,.13,.119,0,0,14],
  zither:  [[1,.52,.18,.09,.12,.09,.031,.067,.053,.041],.003,.064,.21,0,0,18],
  koto:    [[1,.28,.45,.26,.23,.062,.1,.052,.04,.031,.066],.003,.105,.19,0,0,39],
  piano:   [[1,.47,.11,.17,.07,.057,.032],.006,.2,.168,0,0,4]
};

// Build a short percussion and mallet bank once. Shorter upper partials leave a
// mellow fundamental after each transient. The sleigh has five imperfect bells.
function samples(ctx) {
  const bank={}, rate=ctx.sampleRate;
  let seed=32067;
  const noise=()=>{
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    return seed/2147483648;
  };
  function sample(name,length,fn,channels=1) {
    const buffer=ctx.createBuffer(channels,Math.ceil(length*rate),rate);
    for(let c=0;c<channels;c++){
      const data=buffer.getChannelData(c);
      for(let i=0;i<data.length;i++) {
        const t=i/rate;
        data[i]=fn(t,c)*Math.min(1,570*t,(length-t)*130);
      }
    }
    bank[name]=buffer;
  }
  function mallet(name,root,partials,seconds) {
    sample(name,seconds,t=>{
      const phase=tau*t*root;
      let v=0;
      for(let k=0;k<partials.length;k+=3)
        v+=Math.sin(phase*partials[k])*partials[k+1]*Math.exp(-t*partials[k+2]);
      return v;
    });
  }
  mallet('celesta',659.255,[1,.68,3.8, 2.003,.19,8, 3.974,.15,9, 5.41,.11,17, 7.16,.06,21],1.7);
  mallet('vibes',523.251,[1,.86,2.4, 3.998,.27,13, 9.18,.071,21],2.2);
  mallet('pan',523.251,[1,.72,4.2, 1.99,.28,5.9, 2.998,.27,7, 4.12,.17,18, 5.46,.071,22],1.4);
  mallet('marimba',440,[1,.92,6.6, 4.01,.31,22, 9.37,.11,36, 12.21,.044,44],1.02);
  const bells=[1489,1883,2292,2718,3213], strikes=[.002,.016,.028,.043,.084];
  sample('sleigh',.345,t=>{
    let v=0;
    for(let j=0;j<bells.length;j++) {
      const dt=t-strikes[j];
      if(dt<=0)continue;
      const p=dt*tau*bells[j];
      v+=(Math.sin(p)+.68*Math.sin(1.47*p)+.37*Math.sin(2.17*p))
        *Math.min(1,dt*530)*Math.exp(-dt*(18+j*2));
    }
    return v*.245+noise()*.135*Math.exp(-32*t);
  });
  sample('drum',.41,t=>(Math.sin(tau*(63*t+2.6*(1-Math.exp(-43*t))))+
      .24*Math.sin(tau*113*t)+noise()*.19*Math.exp(-t*35))*Math.exp(-14*t));
  sample('rim',.24,t=>(Math.sin(tau*435*t)+.64*Math.sin(tau*758*t)+.39*noise())
      *Math.exp(-33*t)*.73);
  let crunch=0;
  sample('hoof',.167,t=>{
    crunch=.71*crunch+.29*noise();
    const toe=.63*Math.sin(tau*(118*t+.98*(1-Math.exp(-76*t))));
    const snow=(crunch+.12*noise())*(.74+.28*Math.sin(160*t));
    return toe*Math.exp(-42*t)+snow*Math.exp(-22*t);
  });
  let prev=0;
  sample('hat',.14,t=>{
    const v=noise(), hi=v-prev;prev=v;
    return hi*.62*Math.exp(-t*41);
  });
  sample('brush',.36,t=>{
    const v=noise(), hi=v-prev;prev=v;
    return (.43*hi+.32*Math.sin(173*tau*t)*Math.exp(-13*t))*Math.exp(-t*16);
  });
  sample('air',3.3,()=>noise(),2);
  // Decaying diffuse reflections with a little pre-delay.
  let echo=0;
  sample('hall',1.57,t=>{
    echo=.53*echo+.47*noise();
    return t<.019?0:echo*Math.exp(-4.2*t);
  },2);
  return bank;
}
const mallets={celesta:659.255,vibes:523.251,pan:523.251,marimba:440};
const gainNode=(ctx,to,value)=>{
  const g=ctx.createGain();
  g.gain.value=value;g.connect(to);return g;
};
function sweep(param,to,now,tc=.048){
  param.cancelScheduledValues(now);
  param.setTargetAtTime(to,now,tc);
}

// Both banks are optional for development builds and offline tests.
const bundled=typeof __BUNDLED_MUSIC__==='undefined'?[]:__BUNDLED_MUSIC__;
const effects=typeof __SFX_BANK__==='undefined'?{}:__SFX_BANK__;
function unpackMusic(base64) {
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(base64).buffer;
  const raw=atob(base64),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes.buffer;
}
async function decodeTrack(file,context) {
  const bytes=file.base64?unpackMusic(file.base64):await file.arrayBuffer();
  // Validate a menu selection without opening a live output device.
  const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  const decoder=context||new Offline(2,1,44100);
  const buffer=await decoder.decodeAudioData(bytes);
  if(!buffer?.duration||!Number.isFinite(buffer.duration))throw new Error('Empty track');
  return buffer;
}

// Blend the end into the beginning once at decode time. On every subsequent
// lap, skip the part of the opening already heard in the crossfade.
function loopSeam(buffer) {
  const n=Math.min(Math.floor(buffer.length/4),Math.round(buffer.sampleRate*.32));
  if(!(n>1))return 0;
  for(let ch=0;ch<buffer.numberOfChannels;ch++){
    const data=buffer.getChannelData(ch);
    for(let i=0;i<n;i++){
      const a=i/(n-1)*Math.PI*.5,j=data.length-n+i;
      data[j]=data[j]*Math.cos(a)+data[i]*Math.sin(a);
    }
  }
  return n/buffer.sampleRate;
}

// Relative volume, pitch, pan and optional duration. Rapid cannon fire,
// repeated rewards and cluster impacts should remain distinct and short.
const cues={
  bell:['bell',.48,.96,.18], hitch:['bell',.32,1.22,-.18],
  boost:['boost',.50,1], drift:['boost',.35,1.33,.16,.76],
  hit:['crash',.63,.93], ram:['crash',.49,1.09,-.15,.84],
  thump:['crash',.37,.81,.14,.42], crack:['crash',.53,1.31,.27,.87],
  detach:['crash',.45,.84,-.24], roofTap:['hoof',.38,1.23,.14,.24],
  touchdown:['snow',.67,.85,.08,.56], splat:['snow',.58,1.36,-.18,.27],
  land:['hoof',.41,.84,.14,.35], bonk:['hoof',.31,.7,.07,.29],
  drop:['throw',.42,.84,.13,.68], toss:['throw',.34,.93,-.28,.52],
  shoot:['throw',.32,1.34,.05,.22], jump:['throw',.33,1.04,.15,.46],
  launch:['magic',.50,.95], rejoin:['magic',.47,1.04],
  shortcut:['magic',.36,1.19,.18,.89], repair:['magic',.34,1.1],
  wish:['magic',.38,1.23], thunder:['thunder',.53,.98,-.12],
  star:['reward',.37,1.23,.15,.76], success:['reward',.46,.94],
  parcel:['reward',.43,1.03], correct:['reward',.37,1.28,0,.49],
  bullseye:['reward',.30,1.37,-.12,.39], ring:['reward',.31,1,0,.54],
};

export class Sound {
  constructor() {
    this.ctx=null;
    this.mediaSession=mediaSession(globalThis.navigator);
    this.muted=false;
    this.paused=true;
    this.speed=this.air=this.storm=this.boost=0;
    this.timer=null;
    this.index=0;
    this.custom=[];
    this.edits=[];
    this.unavailable=new Set();
    this.selection=0;
    this.recording=null;
    this.player=null;
    this.liveCues=new Set();
  }
  _file(index) {
    return this.custom[index]||(!this.unavailable.has(index)&&bundled[index])||null;
  }
  songLabel(index) {
    return this._file(index)?.name||null;
  }
  // File objects are session-only. Keep decoded PCM only for the current
  // level, not a stereo copy of every track in the game.
  async setCustom(index,file) {
    if(!Number.isInteger(index)||!tunes[index])throw new RangeError('Okänd bana');
    const request=this.edits[index]=Symbol();
    let decoded;
    if(file===null) {
      if(!this.custom[index])return;
      this.custom[index]=null;
    } else {
      try {
        if(!file?.name||typeof file.arrayBuffer!=='function')throw new Error();
        decoded=await decodeTrack(file,this.ctx);
      } catch {
        if(this.edits[index]!==request)return;
        throw new Error('Ljudfilen gick inte att läsa. Prova en MP3-fil.');
      }
      if(this.edits[index]!==request)return;
      this.custom[index]=file;
    }
    if(this.track&&index===this.index)await this._select(decoded);
  }
  async _select(buffer) {
    const revision=++this.selection,index=this.index,file=this._file(index);
    if(file&&!buffer) {
      try {buffer=await decodeTrack(file,this.ctx);}
      catch {
        if(revision!==this.selection)return;
        // A corrupt bundled track must never stop the sleigh or its score.
        if(this.custom[index]===file)this.custom[index]=null;
        else this.unavailable.add(index);
        return this._select();
      }
    }
    if(revision!==this.selection)return;
    this._stop();
    this.recording=file?{file,buffer}:null;
    this.offset=.07;
    this.origin=this.ctx.currentTime+this.offset;
    if(!this.paused)this._begin();
  }
  _init() {
    const Engine=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Engine)return false;
    const c=this.ctx=new Engine({latencyHint:'interactive'});
    // Request playback within the initiating tap, before building the samples.
    this._resume();
    if(!this.retry){
      this.retry=()=>{
        if(this.ctx&&!this.paused&&!this.muted&&this.ctx.state!=='running')this._resume();
      };
      for(const type of ['touchend','pointerup','keydown'])globalThis.addEventListener?.(type,this.retry,true);
    }
    this.master=gainNode(c,c.destination,this.muted?0:.91);
    const compressor=c.createDynamicsCompressor();
    compressor.threshold.value=-16;compressor.knee.value=9;compressor.ratio.value=3.5;
    compressor.attack.value=.004;compressor.release.value=.165;compressor.connect(this.master);
    this.fxBus=gainNode(c,compressor,1);
    this.music=gainNode(c,compressor,.94);
    this.weather=gainNode(c,compressor,.8);
    // Mastered audio already has ambience. Keep it out of the hall reverb.
    this.recordBus=gainNode(c,compressor,.46);
    this.sampleBus=gainNode(c,compressor,1);
    this.bank=samples(c);
    const hall=c.createConvolver();
    hall.buffer=this.bank.hall;
    this.music.connect(hall);
    this.fxBus.connect(hall);
    hall.connect(gainNode(c,compressor,.22));
    this.waves={};
    for(const [name,[a]] of Object.entries(voices))
      this.waves[name]=c.createPeriodicWave(new Float32Array(a.length+1),new Float32Array([0,...a]));
    // Three independently filtered stereo noise beds. Changing wind and rain
    // uses smooth parameters, never allocating a new source each video frame.
    this.beds=['lowpass','bandpass','highpass'].map((type,i)=>{
      const source=c.createBufferSource(),filter=c.createBiquadFilter();
      source.buffer=this.bank.air;source.loop=true;
      source.playbackRate.value=[.77,.57,1.04][i];
      filter.type=type;filter.Q.value=[0,.82,.22][i];
      filter.frequency.value=[298,595,2200][i];
      const volume=gainNode(c,this.weather,0);
      source.connect(filter);filter.connect(volume);source.start(c.currentTime,.63*i);
      return {gain:volume.gain,freq:filter.frequency};
    });
    this.lastWeather=-1;
    this.clips=Object.create(null);
    this.loops=Object.create(null);
    // Decode each small MP3 once, independently. Until it is ready, only
    // that particular cue uses the original procedural sound.
    this.clipsReady=Promise.all(Object.entries(effects).map(async ([name,data])=>{
      try {
        const base64=data.replace(/^data:audio\/[^,]+,/, '');
        const buffer=await decodeTrack({base64},c);
        if(this.ctx!==c)return;
        if(name==='wind'||name==='snow'){
          const source=c.createBufferSource(),volume=gainNode(c,this.weather,0);
          source.loopStart=loopSeam(buffer);
          source.buffer=buffer;source.loop=true;
          source.connect(volume);source.start(c.currentTime,source.loopStart);
          this.loops[name]={source,gain:volume.gain};
          this.lastWeather=-1;
        }
        this.clips[name]=buffer;
      } catch {
        // A missing codec or bad file never prevents the other cues playing.
      }
    }));
    return true;
  }
  _resume() {
    const c=this.ctx;
    if(c && c.state!=='running' && c.state!=='closed')c.resume().catch(()=>{});
  }
  start(index=0) {
    this.mediaSession(!this.muted);
    if(!this.ctx) {
      try { if(!this._init()){this.mediaSession(false);return;} }
      catch {this.ctx?.close().catch(()=>{}); this.ctx=null;this.mediaSession(false);return;}
    }
    this._resume();
    this._stop();
    this._endCues();
    this.index=tunes[index]?index:0;this.nextCrunch=0;
    this.streak=0;this.lastRing=-99;this.lastWeather=-1;
    this.windLevel=this.index===3?.43:.64;
    sweep(this.weather.gain,this.windLevel,this.ctx.currentTime,.083);
    this.track=score(this.index);
    const cached=this.recording&&this.recording.file===this._file(this.index)?this.recording.buffer:null;
    this.recording=null;
    this.offset=.07;
    this.origin=this.ctx.currentTime+this.offset;
    this.paused=false;
    this.update(0,0,0,0);
    this._select(cached);
  }
  _stop() {
    clearInterval(this.timer);
    this.timer=null;
    if(this.player) {
      const {gain,source}=this.player,now=this.ctx.currentTime;
      sweep(gain.gain,0,now,.022);
      source.stop(now+.18);
      source.onended=()=>gain.disconnect();
      this.player=null;
    }
    if(this.bus) {
      const old=this.bus;
      sweep(old.gain,0,this.ctx.currentTime,.023);
      setTimeout(()=>old.disconnect(),250);
      this.bus=null;
      this.steps=null;
    }
  }
  _begin() {
    const c=this.ctx;
    this.bus=gainNode(c,this.music,0);
    this.steps=gainNode(c,this.bus,0);
    this.nextStride=c.currentTime;
    sweep(this.bus.gain,1,c.currentTime,.067);
    this.origin=c.currentTime+this.offset;
    if(this.recording) {
      const source=c.createBufferSource(),gain=gainNode(c,this.recordBus,0);
      source.buffer=this.recording.buffer;
      source.loop=true;
      source.connect(gain);
      const at=Math.max(this.origin,c.currentTime);
      sweep(gain.gain,1,at,.075);
      source.start(at,(at-this.origin)%source.buffer.duration);
      this.player={source,gain};
    }
    this.pass=Math.max(0,Math.floor(-this.offset/this.track.duration));
    this.next=0;
    this._tick();
    this.timer=setInterval(()=>this._tick(),76);
  }
  duck(value) {
    value=!!value;
    if(!this.ctx||value===this.ducked)return;
    this.ducked=value;
    this._musicMix();
  }
  filmScore(value){
    if(!this.ctx||this.scoredFilm===value)return;
    this.scoredFilm=value;
    this._musicMix();
  }
  _musicMix(){
    const level=this.scoredFilm ? .025 : this.ducked ? .285 : 1;
    const fade=this.scoredFilm ? .055 : .12;
    sweep(this.music.gain,.94*level,this.ctx.currentTime,fade);
    sweep(this.recordBus.gain,.46*level,this.ctx.currentTime,fade);
  }
  mute(value) {
    this.muted=!!value;
    if(!this.ctx)return;
    this.mediaSession(!this.muted&&!this.paused);
    if(!value)this._resume();
    sweep(this.master.gain,value?0:.91,this.ctx.currentTime,.017);
  }
  pause(value) {
    value=!!value;
    if(value===this.paused || !this.ctx || !this.track)return;
    this.paused=value;
    this.mediaSession(!this.muted&&!this.paused);
    if(value) {
      this.offset=this.origin-this.ctx.currentTime;
      this._stop();
      this._endCues();
      sweep(this.weather.gain,0,this.ctx.currentTime,.035);
    } else {
      this._resume();
      sweep(this.weather.gain,this.windLevel,this.ctx.currentTime,.083);
      this._begin();
    }
  }
  update(speed,air,storm,boost,p) {
    this.overManhattan=this.index===3 && p?.s>=1200 && air>.64;
    this.downhill=!!p?.phase
    this.speed=clip(speed/55);this.air=clip(air);this.storm=clip(storm);this.boost=clip(boost);
    if(!this.ctx || this.paused)return;
    const now=this.ctx.currentTime;
    if(now-this.lastWeather<.068)return;
    this.lastWeather=now;
    const [low,gust,rain]=this.beds;
    const v=this.speed,w=this.storm,z=this.boost,a=this.air;
    const wet=this.index===2 || this.index===4;
    const drift=p&&this.index===0?(this.downhill?1:clip((136-p.s)/63))*clip(speed/8)*(1-a):0;
    const churn=drift*(.46+.47*clip(Math.abs(p?.vx||0)/7)+.07*Math.sin(6*now));
    const {wind,snow}=this.loops;
    // Keep rain on its own layer. A decoded wind bed takes over from the
    // filtered noise, and the runners respond to both snow depth and slip.
    if(wind){
      sweep(wind.gain,.038+.13*v+.08*a*v+.19*w+.09*z,now,.15);
      sweep(wind.source.playbackRate,.82+.26*v+.1*z,now,.21);
    }
    if(snow){
      sweep(snow.gain,.49*churn,now,.06);
      sweep(snow.source.playbackRate,.74+.48*v+.12*z,now,.12);
    }
    const powder=snow ? 0 : churn,noise=wind ? .13 : 1;
    sweep(low.gain,.10*powder+noise*(.033+.147*v+.205*w+.086*z),now,.184);
    sweep(low.freq,164+259*v+194*w+123*z+37*Math.sin(now*1.6),now,.129);
    sweep(gust.gain,.062*powder+noise*(.014+.042*a*v+.084*w+.065*z),now,.123);
    sweep(gust.freq,370+570*v+187*z+118*Math.sin(now*.91),now,.173);
    sweep(rain.gain,wet?(.004+.028*w):.006*v*(1-a)+.020*powder,now,.234);
    if(!snow && drift>0 && now>=(this.nextCrunch||0)){
      this.nextCrunch=now+.102+Math.random()*.086;
      this._burst(now+.01,720,1850,.12,.028*churn,.02,-.55+.28*Math.random());
      this._burst(now+.067,1450,420,.15,.036*churn,.022,.33+.38*Math.random());
    }
    if(this.steps)sweep(this.steps.gain,this.downhill?0:(1-a)*clip(8*v)*(this.index===3?.51:.78),now,.052);
  }
  _hooves(now) {
    if(this.speed<.009 || this.air>.98) {this.nextStride=now;return;}
    if(this.nextStride>now+.106)return;
    // Same cadence and diagonal delay as the rig's procedural gallop.
    const speed=this.speed*55, effort=clip(speed/7+this.air*.88);
    const stride=1/(.24+effort*(1.05+Math.min(1.43,speed*.031)+this.boost*.16));
    const t=Math.max(now+.004,this.nextStride);
    for(let i=0;i<4;i++) {
      const at=t+stride*((i>1?.48:0)+(i%2?.116:0));
      const rate=.83+.19*Math.random()+(i>1?.147:0);
      this._sample(this.steps,'hoof',at,rate,i%2?.108:.153,i%2?.33:-.33);
      this._sample(this.steps,'hoof',at+.026,rate*1.135,.059,i%2?-.23:.23);
    }
    this.nextStride=t+stride;
  }
  _tick() {
    if(this.paused || !this.ctx || !this.bus)return;
    const now=this.ctx.currentTime;
    if(!this.muted&&!this.downhill)this._hooves(now);
    const {events,duration,song}=this.track;
    // Skip inaudible events if the tab was suspended by the browser.
    const current=Math.floor((now-this.origin)/duration);
    if(current>this.pass) {this.pass=current; this.next=0;}
    while(true) {
      const e=events[this.next];
      const at=this.origin+this.pass*duration+e.time;
      if(at>now+.36)break;
      if(at>=now-.036 && !this.muted && (!this.recording||e.voice==='sleigh') &&
         (!e.layer||this.pass%2||this.boost>.48)) {
        const t=Math.max(at,now+.004);
        const varied=(this.pass%2===1)!==(e.time>duration*.745);
        let voice=e.voice;
        if(voice==='melody')voice=varied?song.alt:song.lead;
        if(voice==='answer')voice=varied?song.lead:song.alt;
        // On small speakers the brass needs to clear the runners, wind and
        // engine effects. Leave percussion and the reverb send unchanged.
        const focus=e.voice==='melody'?(this.index===3?1.82:1.35):
                    e.voice==='answer'?1.17:e.voice==='piano'?1.12:1;
        const level=e.level*focus*(.95+Math.random()*.09);
        if(voice==='sleigh'){
          const rate=.96+.084*Math.random();
          this._sample(this.bus,voice,t,rate,level*(.33+.94*this.speed+.46*this.boost),e.pan);
          if(this.speed>.63)this._sample(this.bus,voice,t+.115,rate*1.067,level*.49,-e.pan);
        } else if(e.duration===0) {
          this._sample(this.bus,voice,t,e.note,level,e.pan);
        } else {
          // Lift the key for the second half of a long run.
          const transpose=this.pass%4>=2?2:0;
          this._note(this.bus,voice,t,e.note+transpose,e.duration,level,e.pan);
          if(this.overManhattan && e.voice==='melody' && e.duration>.15)
            this._note(this.bus,'celesta',t+.034,e.note+12+transpose,e.duration,.039,.32);
        }
      }
      if(++this.next===events.length){this.next=0;this.pass++;}
    }
  }
  _output(bus,pan,level) {
    if(!pan||!this.ctx.createStereoPanner)return gainNode(this.ctx,bus,level);
    const p=this.ctx.createStereoPanner();
    p.pan.value=pan;p.connect(bus);
    return gainNode(this.ctx,p,level);
  }
  _sample(bus,name,t,rate,level,pan=0) {
    if(name==='hoof'&&this.clips.hoof)
      return this._playClip(bus,'hoof',t,rate,level*1.25,pan,.26);
    if(name==='sleigh'&&this.clips.bell)
      return this._playClip(bus,'bell',t,rate,level*.88,pan,.38);
    const src=this.ctx.createBufferSource();
    src.buffer=this.bank[name];src.playbackRate.value=rate;
    src.connect(this._output(bus,pan,level));
    src.start(t);
  }
  _playClip(bus,name,t,rate,level,pan=0,limit=Infinity) {
    const source=this.ctx.createBufferSource(),out=this._output(bus,pan,level);
    source.buffer=this.clips[name];
    source.playbackRate.value=rate;
    source.connect(out);
    if(bus===this.sampleBus){
      const cue={source,out};
      this.liveCues.add(cue);
      source.onended=()=>{this.liveCues.delete(cue);out.disconnect()};
    }
    // Take powder transients from inside the loop, after any fade-in.
    const offset=name==='snow' ? Math.min(.38,source.buffer.duration*.2) : 0;
    source.start(t,offset);
    if((source.buffer.duration-offset)/rate>limit){
      out.gain.setValueAtTime(level,t+limit*.7);
      out.gain.linearRampToValueAtTime(0,t+limit);
      source.stop(t+limit);
    }
  }
  _endCues() {
    for(const {source,out} of this.liveCues){
      const now=this.ctx.currentTime;
      sweep(out.gain,0,now,.007);
      source.stop(now+.04);
    }
    this.liveCues.clear();
  }
  _note(bus,name,t,note,span,level,pan=0) {
    const f=hz(note);
    if(mallets[name]) {
      this._sample(bus,name,t,f/mallets[name],level,pan);
      return;
    }
    const c=this.ctx;
    const [,rise,sustain,release,width,vib,bend]=voices[name];
    const gain=this._output(bus,pan,0);
    const attack=Math.min(rise,span*.38);
    const end=t+span;
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(level,t+attack);
    gain.gain.exponentialRampToValueAtTime(level*sustain,end);
    gain.gain.exponentialRampToValueAtTime(.00003,end+release);
    for(let i=0;i<=(width?1:0);i++) {
      const o=c.createOscillator();
      o.setPeriodicWave(this.waves[name]);
      o.frequency.value=f;
      const base=width*(i?1:-1)+(Math.random()-.5)*3;
      o.detune.setValueAtTime(base+bend,t);
      o.detune.linearRampToValueAtTime(base,t+Math.min(.086,span*.62));
      if(vib && span>.29) {
        const period=.087+.015*Math.random();
        for(let x=.183,dir=1;x<span;x+=period,dir=-dir)
          o.detune.linearRampToValueAtTime(base+dir*vib*Math.min(1,(x-.18)*4),t+x);
      }
      o.connect(width?gainNode(c,gain,i?.43:.69):gain);
      o.start(t);o.stop(end+release+.015);
    }
  }
  // Filtered gusts and pitched sweeps are transient, unlike the weather beds.
  _burst(t,from,to,span,peak,rise=.015,pan=0,mode='bandpass') {
    const c=this.ctx, src=c.createBufferSource(), filter=c.createBiquadFilter();
    src.buffer=this.bank.air;src.loop=true;
    src.playbackRate.value=.75+Math.random()*.32;
    filter.type=mode;filter.frequency.setValueAtTime(from,t);
    filter.frequency.exponentialRampToValueAtTime(to,t+span);
    filter.Q.value=mode==='bandpass'?.76:0;
    const gain=this._output(this.fxBus,pan,0);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(peak,t+rise);
    gain.gain.exponentialRampToValueAtTime(.0001,t+span);
    src.connect(filter);filter.connect(gain);src.start(t,Math.random()*1.8);src.stop(t+span+.01);
  }
  _glide(t,from,to,span,peak,wave='sine') {
    const c=this.ctx,o=c.createOscillator(),gain=this._output(this.fxBus,0,0);
    o.type=wave;
    o.frequency.setValueAtTime(from,t);
    o.frequency.exponentialRampToValueAtTime(to,t+span);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(peak,t+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,t+span);
    o.connect(gain);o.start(t);o.stop(t+span+.02);
  }
  fx(name,voicesLit=1) {
    if(!this.ctx || this.muted)return;
    if(this.paused && name!=='repair' && name!=='chime')return;
    const t=this.ctx.currentTime+.008, bus=this.fxBus;
    if(name==='hit'||name==='ringMiss'||name==='miss'){
      this.streak=0;this.lastRing=-99;
    }
    if(name==='ring'){
      this.streak=t-(this.lastRing||-99)<2.3?(this.streak+1)%6:0;
      this.lastRing=t;
    }
    const cue=cues[name];
    if(cue && this.clips[cue[0]]){
      const [asset,gain,pitch,pan,limit]=cue;
      const rate=name==='ring'?2**([0,2,5,9,12,14][this.streak]/12):pitch*(.975+.05*Math.random());
      this._playClip(this.sampleBus,asset,t,rate,gain,pan,limit);
      return;
    }
    const pass=Math.floor((t-this.origin)/this.track.duration);
    const key=this.track.song.key+(pass%4>=2?2:0);
    const note=(at,n,v=.12,voice='celesta',span=.26,pan=0)=>
      this._note(bus,voice,t+at,key+n,span,v,pan);
    const sample=(at,name,rate,vol,pan=0)=>this._sample(bus,name,t+at,rate,vol,pan);
    const arp=(steps,spacing,v,voice='celesta',start=0)=>steps.forEach((n,i)=>
      note(start+i*spacing,n,v*(1-.28*i/steps.length),voice,.29,(i%3-1)*.24));
    switch(name) {
      case 'shoot':this._burst(t,1030,330,.18,.11,.01,-.16);note(0,12,.077,'marimba');break
      case 'bullseye':sample(0,'sleigh',1.22,.085);arp([16,19,24],.045,.085);break
      case 'splash':this._burst(t,310,3800,.39,.2,.08,.28);sample(.08,'rim',.53,.1);break
      case 'snap':sample(0,'rim',1.25,.18);this._glide(t,450,125,.09,.13);break
      case 'crack':
        this._burst(t,4350,875,.54,.27,.005,.34);sample(0,'rim',1.78,.26,.45)
        for(let i=0;i<5;i++)this._glide(t+.038*i,1720+i*320,220+i*66,.35,.048)
        break
      case 'scrape':
        this._burst(t,1810,131,.84,.35,.014,.47);this._glide(t,163,36,.57,.23)
        sample(.32,'rim',.64,.18);this._burst(t+.44,1560,440,.65,.14,.012,-.32)
        break
      case 'drift':this._glide(t,330,1320,.31,.069);sample(0,'sleigh',1.31,.1);break
      case 'shortcut':arp([0,7,12,16,19],.06,.091);break
      case 'detour':note(0,7,.13,'marimba');note(.18,0,.14,'marimba');break
      case 'ram':this._burst(t,1280,260,.49,.21,.019,-.16);this._glide(t,141,48,.23,.11);break
      case 'detach':
        sample(0,'rim',.73,.19,-.3);sample(.07,'sleigh',.65,.18,.25)
        this._burst(t+.07,1720,210,.67,.22,.025,0);this._glide(t+.16,480,88,1.52,.087)
        break
      case 'jump':
        this._burst(t,360,1820,.4,.105,.055,.28);arp([12,16,19],.06,.062);break
      case 'touchdown':
        this._burst(t,1280,260,.49,.21,.019,-.16);this._glide(t,141,48,.23,.11);break
      case 'thump':
        this._glide(t,145,55,.24,.14);sample(.018,'rim',.72,.16);break
      case 'star':arp([16,19,24],.059,.12);sample(0,'sleigh',1.22,.085);break
      case 'carve':note(.03,7,.096,'marimba');note(.11,12,.1);break
      case 'hitch':
        for(const [a,pan] of [[0,-.6],[.38,.6]]){
          sample(a,'rim',1.34,.182,pan);sample(a+.024,'sleigh',1.2,.205,pan)
        }
        break
      case 'rejoin':arp([0,4,7,12,16,19],.067,.142);sample(.36,'sleigh',.94,.173);break
      case 'chatter':for(let j=0;j<3;j++)this._glide(t+.095*j,410+j*60,960,.073,.064,'triangle');break
      case 'bonk':note(0,-5,.21,'marimba');note(.074,-12,.18,'marimba');this._glide(t,160,63,.18,.11);break
      case 'troll':this._glide(t,220,780,.23,.092,'triangle');note(.09,16,.061,'marimba');break
      case 'toss':this._glide(t,1050,390,.26,.061);break
      case 'bounce':this._glide(t,240,92,.14,.04);break
      case 'splat':this._glide(t,390,56,.19,.14,'triangle');break
      case 'taunt':
        for(const [j,hz] of [420,590,340].entries())this._glide(t+.112*j,hz,hz*.57,.117,.085,'triangle')
        break
      case 'parcel':arp([7,12,16,19],.06,.105);break
      case 'chime':
        for(let i=0;i<voicesLit;i++){
          sample(i*.083,'sleigh',.76+i*.15,.1,i%2?-.48:.48)
          note(i*.083,[0,7,12,16,24][i],.135,'celesta',.72,i%2?-.3:.3)
        }
        break
      case 'repair':case 'wish':arp([12,16,19,24],.064,.09);break
      case 'bell':
        for(const [delay,gain] of [[0,1],[.29,.62],[.58,.38]]){
          sample(delay,'sleigh',.82,.1*gain,.29)
          for(const [ratio,volume,length] of [[1,.15,1.7],[2.02,.08,1.1],[2.71,.045,.57],[4.18,.03,.24],[5.49,.018,.12]]){
            const o=this.ctx.createOscillator(),g=this.ctx.createGain(),at=t+delay
            o.frequency.value=659.26*ratio
            g.gain.setValueAtTime(.0001,at)
            g.gain.exponentialRampToValueAtTime(volume*gain,at+.005)
            g.gain.exponentialRampToValueAtTime(.0001,at+length)
            o.connect(g);g.connect(bus);o.start(at);o.stop(at+length+.02)
          }
        }
        break
      case 'click':
        note(0,12,.077,'marimba');note(.026,19,.055);break;
      case 'ringMiss':
        note(0,7,.082,'marimba');note(.105,4,.077,'marimba');break;
      case 'ring': {
        const n=[7,9,12,16,19,21][this.streak];
        note(0,n,.15);note(.052,n+7,.075);sample(.01,'sleigh',1.14,.078,.28);
        break;
      }
      case 'launch':
        this._burst(t,160,1690,1.76,.36,.41,-.09);
        this._glide(t,128,576,1.12,.105,'triangle');
        arp([0,7,12,16,19,24,28],.086,.118);
        sample(.12,'sleigh',.912,.21);sample(.313,'sleigh',1.1,.19);break;
      case 'drop':
        this._glide(t,834,171,.68,.093);
        this._burst(t,1600,370,.52,.139,.04);
        sample(0,'rim',.84,.113);sample(.085,'sleigh',.73,.149);break;
      case 'hit':
        this._burst(t,970,180,.66,.46,.014);
        this._glide(t,156,37,.71,.3,'triangle');
        sample(0,'drum',.86,.34);sample(.08,'rim',.59,.23);
        sample(.04,'sleigh',.49,.18,-.43);break;
      case 'success':
        arp([4,7,12,16,19],.071,.167);
        sample(.16,'sleigh',1.07,.167);
        note(.306,12,.092,'vibes',.61);break;
      case 'miss':
        arp([7,3,-2],.109,.124,'marimba');this._glide(t,335,163,.45,.071);break;
      case 'land':
        this._burst(t,2200,253,.97,.163,.052,-.15);
        sample(.02,'drum',.81,.219);sample(.11,'drum',1.11,.117);
        sample(0,'sleigh',.89,.152,-.23);sample(.134,'sleigh',1.014,.134,.3);break;
      case 'correct':
        arp([12,16,19],.064,.154);break;
      case 'wrong':
        this._glide(t,243,103,.32,.134,'triangle');
        sample(0,'rim',.66,.102);note(.089,-2,.143,'marimba');break;
      case 'finish':
        arp([0,4,7,12,16,19],.079,.162);
        [0,4,7,12].forEach((n,i)=>note(.38+i*.025,n,.078,this.track.song.lead,.69,i*.22-.34));
        arp([12,19,24,28,31],.118,.127,'celesta',.493);
        sample(.391,'sleigh',.933,.224);sample(.764,'sleigh',1.08,.157);break;
      case 'lose':
        arp([12,7,3,2,0],.146,.116,'vibes');
        note(.56,-12,.119,'bass',.58);break;
      case 'thunder':
        this._burst(t,2700,117,.37,.279,.007,.38);
        this._burst(t+.059,442,56,2.95,.99,.087,.21,'lowpass');
        this._burst(t+.337,267,83,2.54,.85,.23,-.27,'lowpass');
        this._burst(t+.84,187,94,2.31,.55,.31,-.42,'lowpass');
        this._glide(t,92,33,1.85,.126,'triangle');
        sample(.073,'drum',.49,.209);sample(.33,'drum',.59,.107,-.23);break;
      case 'boost':
        this._burst(t,181,1730,1.32,.293,.177);
        this._glide(t,139,554,.72,.101,'triangle');
        arp([7,12,19,24],.045,.102);
        sample(.104,'sleigh',1.14,.191);break;
    }
  }
  dispose() {
    this.mediaSession(false);
    if(this.retry)for(const type of ['touchend','pointerup','keydown'])globalThis.removeEventListener?.(type,this.retry,true);
    this.retry=null;
    this.selection++;
    this.edits=[];this.custom=[];this.recording=null;this.recordBus=null;
    this._stop();
    this._endCues();
    for(const loop of Object.values(this.loops||{}))loop.source.stop();
    this.loops=this.clips=this.sampleBus=this.clipsReady=null;
    this.ctx?.close().catch(()=>{});
    this.ctx=null;
    this.scoredFilm=this.ducked=false;
    this.paused=true;
    this.steps=this.bank=this.beds=this.track=this.waves=this.master=this.fxBus=this.music=this.weather=null;
  }
}
