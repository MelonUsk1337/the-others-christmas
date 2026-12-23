// Country codes are supplied by the hosting edge, never calculated by sending
// the player's IP to a third-party service. Offline copies default to English.
const german = new Set(['DE','AT','CH','LI'])
const swedish = new Set(['SE','NO','FI','AX','SJ'])
// The user explicitly wants Canada in English. Belgium and Luxembourg use
// French as a default; several other official French-speaking countries too.
const french = new Set(['FR','MC','BE','LU','GF','GP','MQ','RE','YT','NC','PF','BL','MF','PM','WF','SN','CI','BJ','BF','ML','NE','TG','GN','CD','CG','GA','DJ','CM','TD','CF','MG','KM','HT','BI','RW','SC','VU','GQ'])
export const supportedLanguages=['en','sv','de','fr']
export function languageForCountry(country){
 const code=typeof country==='string'?country.trim().toUpperCase():''
 if(german.has(code))return 'de'
 if(swedish.has(code))return 'sv'
 if(french.has(code))return 'fr'
 return 'en'
}
export function initialLanguage(saved,country){
 return supportedLanguages.includes(saved)?saved:languageForCountry(country)
}
// Server may inject the coarse country into an HTML meta tag. For static
// hosting, its same-origin edge can offer the small ./country.json endpoint.
export async function countryFromEdge({location,fetch,signal}){
 if(!['http:','https:'].includes(location?.protocol))return ''
 try {
  const url=new URL('./country.json',location.href)
  const r=await fetch(url,{headers:{Accept:'application/json'},cache:'no-store',credentials:'same-origin',signal})
  if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))return ''
  const {country}=await r.json()
  return typeof country==='string'&&/^[A-Z]{2}$/.test(country)?country:''
 }catch{return ''}
}
