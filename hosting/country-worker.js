// Deploy only for the existing game's country.json route on the same origin.
// Cloudflare supplies request.cf.country from the connection IP. No location
// service call, IP recording, cookie or client-provided country header.
export default {
 async fetch(request) {
  const url=new URL(request.url)
  if(request.method!=='GET'||!url.pathname.endsWith('/country.json'))
   return new Response('Not found',{status:404})
  const code=request.cf?.country
  const country=typeof code==='string'&&/^[A-Z]{2}$/.test(code)&&code!=='XX'?code:''
  return Response.json({country},{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
 }
}
