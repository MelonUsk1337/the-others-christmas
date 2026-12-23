import {locales,setLanguage,tr,translateHTML} from './src/i18n.js'
import {handbook} from './src/how.js'
import words from './src/phrases.js'
import views from './src/screens.js'
import assert from 'node:assert/strict'
for(const [i,l] of locales.entries()){
  setLanguage(l)
  for(const rows of [words,views,handbook]){
    for(const row of rows)assert(row.length===4&&(row.every(s=>s.trim())||row.join('|')==='som kontur|||'),JSON.stringify(row))
  }
  for(const key of ['Spela','Så spelar du','Välj bana','Släden gick sönder','Kasta','Dra längre','Takstuds','Spela igen','Skorsten','Nytt mål','Stålmedar','Öva sortering','Språk','Pulkabacken','Missad ring','Mellanslag','Fånga nissen']){
    const s=tr(key)
    if(i)assert.notEqual(s,key,l+': '+key)
    else assert.equal(s,key)
  }
  const m=translateHTML('<button data-action="Landa" title="Spela">Kasta  ·  15/15</button>')
  assert(m.includes('data-action="Landa"')&&m.includes('title="'+tr('Spela')+'"')&&m.includes(tr('Kasta')+'  ·  15/15'))
  console.log(l,tr('Pricka skorstenen  ·  97 m'),tr('Missad ring  −2 s'),tr('Släpp nu!'),tr('Magi 2/3'))
}
