export const CLASSIC='MAYHEM'
const first=['Shatter','Soda','Voltage','Echo','Cobalt','Ruby','Mango','Cosmic','Wild','Solar','Riot','Seagull','Boulder','Comet','Neon','Thunder','Zero','Orbit','Midnight','Laser','Pixel','Lava','Sugar','Static']
const last=['Island','Harbor','Coast','Bay','City','Cove','Heights','Key','Point','Atoll','Reef','Port','Bridge','Cape','Pines','Shores','Haven','Beach','Falls','Ridge','Peak','Vale','District','Lagoon']
// Hash text rather than multiplying coordinates. Distant regions are as
// independent as adjacent ones and the order of visiting them is irrelevant.
export function hash(str){
  let h=0x811c9dc5
  for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),0x01000193)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  h=Math.imul(h^(h>>>15),0x846ca68b)
  return ((h^(h>>>16))>>>0)||1
}
export function normalizeSeed(text){
  return Array.from(String(text??'').normalize('NFC').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().replace(/\s+/gu,' ')).slice(0,32).join('').trimEnd()||CLASSIC
}
const coord=n=>Number.isSafeInteger(+n)?+n:0
export function address(seed=CLASSIC,x=0,z=0){
  seed=normalizeSeed(seed);x=coord(x);z=coord(z)
  const key=JSON.stringify([seed,x,z])
  const code=seed===CLASSIC&&!x&&!z?0:hash(key)
  const name=code?first[code%first.length]+' '+last[(code>>>13)%last.length]:'Mayhem Island'
  return {seed,x,z,code,key,name,palette:code?1+(code>>>8)%5:0}
}
export function neighbor(a,x,z){return address(a.seed,a.x+x,a.z+z)}
export function randomSeed(){
  const [a,b,c]=crypto.getRandomValues(new Uint32Array(3))
  return first[a%first.length].toUpperCase()+'-'+last[b%last.length].toUpperCase()+'-'+(1000+c%9000)
}
export function readAddress(url){
  const q=new URL(url).searchParams
  return address(q.get('seed'),q.get('x'),q.get('z'))
}
export function shareURL(a,origin=location.origin){
  const url=new URL('/',origin)
  url.searchParams.set('seed',a.seed)
  url.searchParams.set('x',a.x);url.searchParams.set('z',a.z)
  return url.href
}
export const directions=[['North',0,-1],['East',1,0],['South',0,1],['West',-1,0]]
export class IslandHistory {
  constructor(){this.saved=new Map()}
  remember(place,record){
    this.saved.delete(place.key)
    if(!record)return
    this.saved.set(place.key,record)
    if(this.saved.size>16)this.saved.delete(this.saved.keys().next().value)
  }
  take(place){
    const data=this.saved.get(place.key)
    this.saved.delete(place.key)
    return data
  }
}
