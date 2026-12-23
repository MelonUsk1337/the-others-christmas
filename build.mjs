import {build} from 'esbuild';
import {existsSync, readFileSync as read, writeFileSync} from 'node:fs';
const txt=f=>read(f,'utf8');
// Only explicitly numbered audio tracks are bundled. Omitted levels use the
// built-in arrangements. Optional titles.json accepts an array or index map.
const dir=process.env.MUSIC_DIR ? process.env.MUSIC_DIR.replace(/\/$/,'')+'/' : 'assets/music/';
const titles=existsSync(dir+'titles.json')?JSON.parse(txt(dir+'titles.json')):{};
const tracks=['Rovaniemi','Paris','Tokyo','New York','Costa Rica'].map((city,i)=>{
  const filename=dir+i+'.mp3';
  if(!existsSync(filename))return null;
  const bytes=read(filename);
  if(!bytes.length)return null;
  const name=typeof titles?.[i]==='string'&&titles[i].trim()||city+' · Suno';
  return {name,base64:bytes.toString('base64')};
});
const dialoguePath=process.env.DIALOGUE_BANK||'src/dialogue-bank.json';
const dialogue=existsSync(dialoguePath)?JSON.parse(txt(dialoguePath)):{};
const effects=Object.fromEntries(['bell','hoof','wind','crash','snow','boost','magic','throw','reward','thunder']
  .map(k=>[k,'assets/sfx/'+k+'.mp3']).filter(([,f])=>existsSync(f))
  .map(([k,f])=>[k,read(f).toString('base64')]));
const action=['ny','piranha','detach','slope','reunited','hunt'].map(k=>[k,'assets/film-'+k+'.mp4']);
const videoBank=Object.fromEntries([...Array.from({length:5},(_,i)=>[i,'assets/film-'+i+'.mp4']),['finale','assets/film-finale.mp4'],...action].filter(([,f])=>existsSync(f)).map(([i,f])=>[i,'data:video/mp4;base64,'+read(f).toString('base64')]));
const filmAudio=Object.fromEntries([...action.map(([k])=>k),'finale']
  .map(k=>[k,'assets/film-audio/'+k+'.mp3']).filter(([k,f])=>videoBank[k]&&existsSync(f))
  .map(([k,f])=>[k,read(f).toString('base64')]).filter(([,data])=>data));
const out=await build({
  entryPoints:['src/game.js'],target:'es2020',format:'iife',bundle:true,write:false,
  minify:true,legalComments:'inline',loader:{'.glb':'dataurl','.jpg':'dataurl','.webp':'dataurl'},
  define:{__FILM_AUDIO__:JSON.stringify(filmAudio),__SFX_BANK__:JSON.stringify(effects),__BUNDLED_MUSIC__:JSON.stringify(tracks),__DIALOGUE_BANK__:JSON.stringify(dialogue),__VIDEO_BANK__:JSON.stringify(videoBank)}
});
const atlas=read('models/gifts.webp').toString('base64')
const rendered='.stockings .wrapped-gift{background:url("data:image/webp;base64,'+atlas+'") var(--gx) var(--gy)/1000% 500% no-repeat}.stockings .wrapped-gift>svg{display:none}'
const css=(txt('src/style.css')+'\n'+txt('src/stockings.css')+'\n'+rendered).replace(/url\(asset:(.*?)\)/g,(_,name)=>'url("data:'+(name.endsWith('woff2')?'font/woff2':name.endsWith('.jpg')?'image/jpeg':'image/png')+';base64,'+read('assets/'+name).toString('base64')+'")');
const page=txt('shell.html').replace('src="assets/mark.png"','src="data:image/png;base64,'+read('assets/mark.png').toString('base64')+'"')
 .replace('<!--SCORE-->','').replace('/*STYLES*/',()=>css).replace('/*GAME*/',()=>out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')).replace('LICENSES',()=>['three','carphysics2d','tailfin','lobster','barlow-condensed'].map(x=>txt('assets/'+x+'-LICENSE.txt')).join('\n').replaceAll('--','—'));
writeFileSync(process.argv[2]||'The-Others-Christmas.html',page);
console.log('Built', (Buffer.byteLength(page)/1e6).toFixed(2),'MB,',tracks.filter(Boolean).length,'music,',Object.keys(effects).length,'effects,',Object.values(dialogue).flatMap(Object.keys).length,'voice lines,',Object.keys(videoBank).length,'films,',Object.keys(filmAudio).length,'film soundtracks')
