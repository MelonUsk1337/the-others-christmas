// End-to-end test of the full single-file game. esbuild, game UI handlers,
// Three's scene graph, GLTFLoader, projection and clock all run as shipped.
// Stub the GPU, image decoder, speakers and DOM, so this also runs in Node CI.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {build} from 'esbuild'
import {ShaderLib,ShaderChunk} from 'three'

const page=read('shell.html','utf8')+'<section id="preview-finale"><button id="preview-finale-button"></button></section>'
const result=await build({
  entryPoints:['src/game.js'],target:'es2020',format:'iife',bundle:true,write:false,
  loader:{'.glb':'dataurl','.jpg':'dataurl','.webp':'dataurl'},metafile:true,
  define:{__BUNDLED_MUSIC__:'[null,null,null,null,null]',__VIDEO_BANK__:JSON.stringify({finale:'data:video/mp4;base64,TEST'})},
  plugins:[{name:'headless',setup(b){
    b.onLoad({filter:/[/\\]src[/\\]game\.js$/},args=>{let src=read(args.path,'utf8');src=src.replace('function home(){','function home(){\n $("preview-finale").hidden=false;').replace('if(finale){finale=0;syncFilm();result();return}','if(finale){finale=0;home();return}').replace('else{syncFilm();result()}return','else{syncFilm();home()}return');src+=`\n$('preview-finale-button').onclick=async()=>{ $('preview-finale').hidden=true; locale('en'); await load(4,true); if(state!=='play'){$('preview-finale').hidden=false;return} intro=0; stopBriefVoice(); Object.assign(run.p,{s:end-30,x:0,y:20,air:1,speed:14,bank:0,pitch:0,yaw:0,vx:0,vy:0});run.score=12500;run.mode='end';finale=finaleLength;finaleBurst=-1;clearKeys();ui();};\n`;return {contents:src}});
    b.onLoad({filter:/[/\\]src[/\\]view\.js$/},args=>{
      let src=read(args.path,'utf8')
      assert(src.includes('new T.WebGLRenderer('))
      return {contents:src.replace('new T.WebGLRenderer(', 'new MockGPU(')}
    })
  }}]
})
const glbs=Object.keys(result.metafile.inputs).filter(k=>k.endsWith('.glb'))
assert(glbs.length>=6)
const cities=['Rovaniemi','Paris','Tokyo','New York','Costa Rica']
const script=result.outputFiles[0].text
const jobs=[{width:1536,height:960,touch:false},{width:430,height:932,touch:true}]

for(const {width,height,touch} of jobs){
  const handlers={},elements={},stored=new Map(),beats=new Set(),problems=[]
  const listen=(k,f)=>{(handlers[k]??=[]).push(f)}
  function emit(type,o={}){for(const f of handlers[type]||[])f({type,target:{},preventDefault(){},...o})}
  const canvas=()=>({beginPath(){},arc(){},fill(){},clearRect(){},fillRect(){},strokeRect(){},fillText(){},
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})})
  function element(){
    const classes=new Set()
    return {style:{setProperty(k,v){this[k]=v}},dataset:{},hidden:false,innerHTML:'',textContent:'',
      classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k)},remove:k=>classes.delete(k),
        add:k=>classes.add(k),contains:k=>classes.has(k)},getContext:canvas,
      firstElementChild:{style:{}},addEventListener:listen,append(){},setPointerCapture(){},setAttribute(){},
      querySelector:s=>page.includes('id="'+s.slice(1)+'"')?get(s.slice(1)):null,
      animate:()=>({cancel(){}}),getBoundingClientRect:()=>({width:96,height:96,left:0,top:0,x:0,y:0})}
  }
  function get(id){
    if(elements[id])return elements[id]
    assert(page.includes('id="'+id+'"')||elements.dialog?.innerHTML.includes('id="'+id+'"'),'Missing '+id)
    const el=elements[id]=element();if(id==='cinema-video')Object.assign(el,{paused:true,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true},load(){},removeAttribute(k){delete this[k]}});return el
  }
  const body=element(),document={body,addEventListener:listen,getElementById:get,createElement:element,querySelector:()=>null}
  const key=(code,up=false)=>emit(up?'keyup':'keydown',{code})
  const press=code=>{key(code);key(code,true)}
  const action=(act,idx)=>emit('click',{target:{closest:()=>({dataset:{action:act,idx},blur(){},hasAttribute:()=>false})}})
  const down=(id,pointerId=1)=>get(id).onpointerdown({pointerId,clientX:21,clientY:45,button:0})
  const up=(pointerId=1)=>emit('pointerup',{pointerId,clientX:21,clientY:45})
  let queue=[],time=0,draws=0,scene,images=0,tones=0
  const materials=new WeakSet()
  let compiled=0
  function shaderCheck(material,renderer){
    if(materials.has(material))return
    materials.add(material);compiled++
    const lib=material.isMeshStandardMaterial?ShaderLib.standard:ShaderLib.lambert
    const shader={uniforms:{},vertexShader:material.vertexShader||lib.vertexShader,fragmentShader:material.fragmentShader||lib.fragmentShader}
    material.onBeforeCompile(shader,renderer)
    for(const src of [shader.vertexShader,shader.fragmentShader]){
      assert.equal((src.match(/^\s*#if/gm)||[]).length,(src.match(/^\s*#endif/gm)||[]).length)
      assert(!/[^\s]#(?:define|include|if|else|endif|pragma|extension|version)/.test(src),'Malformed shader')
      for(const [,chunk] of src.matchAll(/#include <(\w+)>/g))assert(chunk in ShaderChunk,chunk)
    }
  }
  class MockGPU{
    extensions={has:()=>!touch};shadowMap={};debug={};domElement=element()
    setRenderTarget(){}setSize(w,h){assert(w*h>0);this.domElement.width=w;this.domElement.height=h}
    render(s,c){
      if(!s.fog)return
      scene=s
      if(draws++%31)return
      s.updateMatrixWorld(true)
      assert(c.projectionMatrix.elements.every(Number.isFinite),'Projection')
      assert(s.getObjectByName('Midwinter Express'))
      s.traverseVisible(o=>{
        assert(o.matrixWorld.elements.every(Number.isFinite),o.name+' transform')
        if(o.isInstancedMesh){
          assert(o.count<=o.instanceMatrix.count,'Instance buffer overflow '+o.name)
          assert(o.instanceMatrix.array.subarray(0,o.count*16).every(Number.isFinite),o.name+' instancing')
        }
        if(o.material)for(const m of [o.material].flat())shaderCheck(m,this)
      })
    }
  }
  const param=()=>({cancelScheduledValues(){},setValueAtTime(v){this.value=v},linearRampToValueAtTime(v){this.value=v},
    exponentialRampToValueAtTime(v){assert(v>0);this.value=v},setTargetAtTime(v){this.value=v}})
  function synth(){return {...Object.fromEntries('frequency Q playbackRate threshold knee ratio attack release detune gain pan'.split(' ').map(k=>[k,param()])),
    connect(){},disconnect(){},setPeriodicWave(){},start(){tones++},stop(){}}}
  class AudioContext{
    sampleRate=44100;state='running';destination={}
    get currentTime(){return time/1000}
    createGain=synth;createBufferSource=synth;createBiquadFilter=synth;createPeriodicWave=synth
    createDynamicsCompressor=synth;createConvolver=synth;createStereoPanner=synth;createOscillator=synth
    createBuffer(ch,length){return {getChannelData:()=>new Float32Array(length)}}
    async resume(){this.state='running'}
  }
  const ctx={MockGPU,AudioContext,document,addEventListener:listen,
    localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)},
    requestAnimationFrame:f=>queue.push(f),performance:{now:()=>time},
    matchMedia:()=>({matches:touch}),innerWidth:width,innerHeight:height,devicePixelRatio:touch?3:1.5,
    navigator:{userAgent:'Test',maxTouchPoints:touch?5:0},setInterval(f){beats.add(f);return f},clearInterval(f){beats.delete(f)},
    setTimeout,clearTimeout,console:{...console,warn:(...a)=>problems.push(a.join(' ')),error:(...a)=>problems.push(a.join(' '))},
    TextDecoder,TextEncoder,AbortController,AbortSignal,URL,Blob,atob,Uint8Array,ArrayBuffer,Float32Array,Uint16Array,Uint32Array,
    fetch:(url,opts)=>{assert(url.startsWith('blob:'),'Offline game requested a remote resource');return fetch(url,opts)},
    async createImageBitmap(blob){
      const header=new Uint8Array(await blob.slice(0,4).arrayBuffer())
      assert(blob.size>1024&&[255,137,82].includes(header[0]),'Empty or unsupported GLB texture')
      return {width:1024,height:1024,id:++images,close(){}}
    }}
  ctx.location={protocol:"file:"};ctx.window=ctx.self=ctx
  runInNewContext(script,ctx,{filename:'full-game.js'})
  async function frame(n=1){
    for(let i=0;i<n;i++){
      time+=1000/30
      for(const f of beats)f()
      const current=queue;queue=[]
      for(const fn of current)fn(time)
      if(body.dataset.mode==='busy')await new Promise(r=>setImmediate(r))
    }
    assert.equal(problems.length,0,problems.join('\n'))
  }
  async function ready(mode='play'){
    for(let i=0;i<5000&&body.dataset.mode==='busy';i++)await frame()
    assert.equal(body.dataset.mode,mode,get('dialog').innerHTML)
    await frame(3)
  }
  assert.equal(body.dataset.mode,'menu');get('preview-finale-button').onclick(); await ready();await frame(10);assert(!get('cinematic').hidden);assert(get('cinema-title').textContent.includes('Christmas is saved'));assert.equal(get('cinema-video').src,'data:video/mp4;base64,TEST');assert(!get('cinema-video').hidden);const opacity=()=>Number(get('cinematic').style['--victory'])
  assert(get('cinematic').classList.contains('victory'))
  assert(page.includes('id="victory-crest"'))
  assert.equal(opacity(),0)
  await frame(170)
  assert.equal(opacity(),0)
  await frame(40)
  assert(opacity()>0 && opacity()<1,'logo should be fading in')
  await frame(32)
  assert.equal(opacity(),1)
  await frame(103)
  assert(!get('cinematic').classList.contains('victory'))
  assert.equal(opacity(),0)
  assert.equal(body.dataset.mode,'menu');assert(!get('preview-finale').hidden);console.log('Finale preview',width,height,'OK',draws,'frames');
}
