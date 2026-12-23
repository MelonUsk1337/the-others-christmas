// End-to-end test of the full single-file game. esbuild, game UI handlers,
// Three's scene graph, GLTFLoader, projection and clock all run as shipped.
// Stub the GPU, image decoder, speakers and DOM, so this also runs in Node CI.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {build} from 'esbuild'
import {ShaderLib,ShaderChunk} from 'three'

const page=read('shell.html','utf8')
const result=await build({
  entryPoints:['src/game.js'],target:'es2020',format:'iife',bundle:true,write:false,
  loader:{'.glb':'dataurl','.jpg':'dataurl','.webp':'dataurl'},metafile:true,
  define:{__BUNDLED_MUSIC__:'[null,null,null,null,null]'},
  plugins:[{name:'headless',setup(b){
    b.onLoad({filter:/[/\\]src[/\\]view\.js$/},args=>{
      const src=read(args.path,'utf8')
      assert(src.includes('new T.WebGLRenderer('))
      return {contents:src.replace('new T.WebGLRenderer(', 'new MockGPU(')}
    })
  }}]
})
const glbs=Object.keys(result.metafile.inputs).filter(k=>k.endsWith('.glb'))
assert(glbs.length>=6)
const cities=['Rovaniemi','Paris','Tokyo','New York','Costa Rica']
const script=result.outputFiles[0].text
const jobs=[{width:1536,height:960,touch:false},{width:430,height:932,touch:true},{width:932,height:430,touch:true}]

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
    return elements[id]=element()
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
  assert.equal(body.dataset.mode,'menu')
  assert.equal(body.lang,'en')
  action('language');assert(get('dialog').innerHTML.includes('Language Settings')&&get('dialog').innerHTML.includes('🇬🇧'))
  action('language-sv');assert.equal(body.lang,'sv');action('close')
  for(const [code,needle] of [['en','Steer'],['fr','Pilote'],['de','Steuere'],['sv','Styr']]){
    get('lang').onchange({target:{value:code}});assert.equal(body.lang,code)
    get('learn').onclick();assert(get('dialog').innerHTML.includes(needle))
    action('close')
  }
  action('shop');assert(get('dialog').innerHTML.includes('Isgrepp'));action('return')
  action('practice')
  for(let i=0;i<3;i++){
    const html=get('dialog').innerHTML
    const d=html.match(/<path d="([^"]*)" id="wr-outline"/)[1]
    const correct=html.split('<button data-action="pick').slice(1).find(t=>t.includes('d="'+d+'"'))[0]
    if(touch)action('pick'+correct);else press('Digit'+(+correct+1))
    await frame(19)
  }
  assert(get('dialog').innerHTML.includes('3 av 3 rätt'))
  action('home')
  get('downhill').onclick();await ready()
  assert(scene.getObjectByName('Kicker flags'))
  assert(!get('cinematic').hidden);assert(get('cinema-goal').textContent.includes('10'));assert(get('cinema-controls').innerHTML.includes('720°'));get('cinema-skip').onclick()
  press('Escape');assert(get('dialog').innerHTML.includes('Z / B / CTRL')&&get('dialog').innerHTML.includes('<kbd>S / V</kbd>'));action('resume')
  await frame(40)
  if(touch)down('pad',9);else key('ArrowLeft')
  await frame(10)
  if(touch)up(9);else key('ArrowLeft',true)
  for(let j=0;j<1800&&get('modal').hidden;j++)await frame()
  assert(get('dialog').innerHTML.includes('Landningar'),get('dialog').innerHTML)
  action('home')
  for(const [i,name] of cities.entries()){
    get('choose').onclick();await ready('picker')
    if(i){action(null,String(i));await ready('picker')}
    assert.equal(get('city').textContent,name)
    if(touch)get('travel').onclick();else press('Enter')
    await ready()
    assert(scene.getObjectByName('Scenery'))
    const traffic=scene.getObjectByName('Mötande trafik')
    assert(traffic?.userData.postPlane,'Missing Tripo aircraft')
    assert.equal(scene.children.filter(o=>o.name==='Mötande trafik').length,1)
    if(!i){assert(scene.getObjectByName('Lapland • Tripo workshop'));assert(scene.getObjectByName('Grounded alpine delivery outcrop'))}
    if(i===3)assert(scene.getObjectByName('Sixth Avenue').children.some(o=>o.material?.map))
    if(i===4)assert(scene.getObjectByName('Falling leaves'))
    assert(!get('cinematic').hidden)
    if(touch)get('cinema-skip').onclick();else press('Space')
    assert(get('cinematic').hidden)
    await frame(i===3?135:10)
    if(touch){down('fast',2);down('pad',3)}else{key('ShiftLeft');key('ArrowLeft')}
    await frame(5)
    if(touch){up(2);up(3);get('cam').onclick()}else{key('ShiftLeft',true);key('ArrowLeft',true);press('KeyC')}
    await frame(4)
    assert.equal(get('cam').textContent,'Bakom')
    get('cam').onclick();get('chime').onclick()
    if(touch)down('fire',4);else key('KeyX')
    let shot=false,drag=false,scored=false
    const sleigh=scene.getObjectByName('Midwinter Express').position
    let previous=sleigh.x
    for(let j=0;j<395;j++){
      await frame()
      shot||=parseFloat(get('heat').style.width)>0
      // Aim from visible world coordinates and the HUD speed. Release a
      // little short in Paris to catch the roof, right on target in Tokyo.
      const distance=245+sleigh.z
      if(!drag&&(i===1||i===2)&&distance<90&&distance>86){
        const speed=Number(get('speed').textContent)/3.6
        const reach=distance-4-(i===1?10:0)
        const power=(reach-.14*speed)/112,t=.6+.5*power,f=-Math.expm1(-.35*t)/.35
        const side=((i===1?16:-16)-sleigh.x-.66-.18*(sleigh.x-previous)*30*f)/46
        const radius=Math.max(94,Math.min(height*.28,width*.31,200))
        const start={pointerId:6,clientX:width*.5,clientY:height*.6,button:0}
        const end={...start,clientX:start.clientX+side*radius,clientY:start.clientY-power*radius}
        get('stage').onpointerdown(start);emit('pointermove',end);await frame()
        assert(!get('string').hidden)
        assert.equal(get('string').style.color,i===1?'#ffdb62':'#79ffdf')
        emit('pointerup',end);assert(get('string').hidden)
        drag=true
      }
      previous=sleigh.x
      if(!drag&&i!==1&&i!==2&&get('act').textContent==='Kasta'&&get('act').classList.contains('ready')){
        down('stage',8)
        emit('pointermove',{pointerId:8,clientX:75,clientY:2})
        assert(!get('string').hidden,'Aim guide')
        emit('pointercancel',{pointerId:8});assert(get('string').hidden)
        if(touch){down('stage');up()}else press('Space')
        drag=true
      }
      scored||=get('done').innerHTML.includes('1/15')
      if(scored&&j>165)break
    }
    if(touch)up(4);else key('KeyX',true)
    assert(drag&&scored,name+' first chimney '+get('done').innerHTML)
    if(i!==3)assert(shot,name+' shoot')
    assert(+get('speed').textContent>0)
    if(touch)get('halt').onclick();else press('Escape')
    assert(get('dialog').innerHTML.includes('Paus'))
    assert(get('dialog').innerHTML.includes('Kontroller'))
    action('resume');await frame();assert(get('modal').hidden)
    get('halt').onclick();action('home')
  }
  action('hunt')
  assert(get('dialog').innerHTML.includes('Nissejakten'))
  action('pursue');await ready()
  assert(!get('cinematic').hidden);get('cinema-skip').onclick()
  assert(get('done').innerHTML.includes('0/8'))
  await frame(60)
  if(touch)down('fire',5);else key('KeyX')
  await frame(64)
  if(touch)up(5);else key('KeyX',true)
  assert(get('done').innerHTML.includes('1/8'),'Elf hunt first reward '+get('done').innerHTML)
  get('halt').onclick()
  assert(get('dialog').innerHTML.includes('Nissejakten'))
  action('home')
  assert(images>=glbs.length,'Not all imported GLBs parsed ('+images+'/'+glbs.length+')')
  assert(tones>500)
  console.log('PASS full game',width+'x'+height,draws,'frames,',compiled,'materials,',tones,'sounds,',images,'embedded textures, five first deliveries, downhill, sorting and elf hunt')
}
