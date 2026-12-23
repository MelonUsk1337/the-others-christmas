import assert from 'node:assert/strict'
import {languageForCountry,initialLanguage,countryFromEdge} from './src/language-region.js'
import worker from './hosting/country-worker.js'
const cases={DE:'de',AT:'de',CH:'de',LI:'de',SE:'sv',NO:'sv',FI:'sv',AX:'sv',FR:'fr',MC:'fr',BE:'fr',LU:'fr',CA:'en',US:'en',GB:'en',DK:'en',ES:'en',AU:'en',JP:'en',XX:'en','':'en'}
for(const [country,lang] of Object.entries(cases)){
 assert.equal(languageForCountry(country),lang,country)
 const request=new Request('https://game.example/country.json')
 Object.defineProperty(request,'cf',{value:{country}})
 const res=await worker.fetch(request)
 assert.equal(res.headers.get('cache-control'),'private, no-store')
 const received=(await res.json()).country
 assert.equal(initialLanguage(null,received),lang)
 for(const saved of ['en','sv','de','fr'])assert.equal(initialLanguage(saved,received),saved)
}
assert.equal(initialLanguage('bad','DE'),'de')
assert.equal(await countryFromEdge({location:{protocol:'file:'},fetch:()=>{throw Error('offline request')}}),'')
const location={protocol:'https:',href:'https://game.example/game/index.html'}
assert.equal(await countryFromEdge({location,fetch:async(url)=>{assert.equal(url.href,'https://game.example/game/country.json');return Response.json({country:'DE'})}}),'DE')
assert.equal(await countryFromEdge({location,fetch:async()=>new Response('<html>',{headers:{'content-type':'text/html'}})}),'')
assert.equal(await countryFromEdge({location,fetch:async()=>{throw Error('offline')}}),'')
assert.equal((await worker.fetch(new Request('https://game.example/other'))).status,404)
console.log('PASS IP country mapping, saved preference, offline/default, same-origin endpoint and edge response')
