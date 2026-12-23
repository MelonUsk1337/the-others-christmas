import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
const bank=JSON.parse(readFileSync('src/dialogue-bank.json','utf8'))
const {outputFiles}=await build({stdin:{contents:`import {briefDuration,briefing} from './src/briefing.js'; export {briefDuration,briefing}`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false,define:{__DIALOGUE_BANK__:JSON.stringify(bank)}})
const {briefDuration,briefing}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'))
for (let l=0;l<4;l++){
 const locale=['sv','en','de','fr'][l]
 if(!bank[locale])continue
 let seen=new Set()
 for(const run of [...Array.from({length:5},(_,i)=>({i,quota:8,required:2})),{i:0,descent:{}},{i:0,hunt:{}}]){
  const duration=briefDuration(run,l)
  let last='',start=0
  for(let t=0;t<duration;t+=.05){
   const {caption}=briefing(run,1-t/duration,l,false)
   if(caption!==last){if(last)assert(t-start>=bank[locale][last].duration);start=t;last=caption;seen.add(caption)}
  }
  assert(duration-start>=bank[locale][last].duration)
 }
 assert.equal(seen.size,16)
 for(const clip of Object.values(bank[locale]))assert(clip.src.startsWith('data:audio/mpeg;base64,')&&clip.duration>0)
 console.log(locale,'16 clips, timed captions verified')
}
const {playDialogue,stopDialogue,syncDialogue}=await import('./src/dialogue.js')
const played=[]
let done,stops=0
const ctx={state:'running',decodeAudioData:()=>new Promise(resolve=>{done=resolve}),createBufferSource:()=>({
 connect(target){assert.equal(target,'master')},start(when,offset){played.push(offset)},stop(){stops++},disconnect(){}
})}
const sound={ctx,master:'master'}
const clip={src:'data:audio/mpeg;base64,AQ==',duration:3}
playDialogue(clip,sound)
syncDialogue(.18)
done({duration:3})
await Promise.resolve()
assert.deepEqual(played,[.18])
stopDialogue()
assert.equal(stops,1)
playDialogue({...clip},sound)
stopDialogue()
done({duration:3})
await Promise.resolve()
assert.equal(played.length,1)
ctx.state='suspended'
playDialogue(clip,sound,.4)
await Promise.resolve()
assert.equal(played.length,1)
ctx.state='running'
syncDialogue(.62)
assert.deepEqual(played,[.18,.62])
stopDialogue()
assert.equal(playDialogue(clip,sound,3.2),false)
console.log('PASS  Delayed dialogue, interruption, cancellation and cue seeking')
