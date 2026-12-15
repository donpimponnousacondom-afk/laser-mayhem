import {hash} from './seeds.js'
export const HALF=299
export const districts=[
  {name:'Crown City',color:'#198986',x:8,z:69},
  {name:'High Pines',color:'#669543',x:-144,z:-144},
  {name:'Ironworks',color:'#cb6742',x:216,z:36},
  {name:'Sunset Beach',color:'#da8317',x:36,z:252},
  {name:'Old Town',color:'#cc4c65',x:-216,z:72},
  {name:'Starport',color:'#9053a0',x:108,z:-216}
]
export function districtAt(x,z){
  if(z < -108) return x < 0 ? 1 : 5
  if(z > 144)return 3
  if(x < -108)return 4
  if(x > 108)return 2
  return 0
}
const central=[[18,18],[-18,18],[-18,54],[-54,54],[54,54],[-54,18],[54,18],[-54,-18],[-18,-18],[18,-18],[54,-18],[-54,-54],[-18,-54],[18,-54],[54,-54]]
export const lots=[],parks=[]
// Rebuild the live lot arrays at island boundaries only. The home island
// retains its original layout down to the last building ID.
export function configureLayout(code=0){
  lots.length=parks.length=0
  lots.push(...central)
  const plots=[]
  for(let j=0;j<16;j++)for(let i=0;i<16;i++){
    const x=i*36-270,z=j*36-270
    if(Math.abs(x)<72&&Math.abs(z)<72)continue
    const landmark=districts.some(d=>d.x+18===x&&d.z-18===z)
    const park=(i*17+j*31+i*j*11+23)%19<3
    plots.push({x,z,landmark,park,rank:hash([code,x,z].join(','))})
  }
  if(code){
    // Larger patches of green on some islands, denser skylines on others.
    const n=24+(code>>>16)%42
    const ranking=plots.filter(t=>!t.landmark).sort((a,b)=>a.rank-b.rank)
    ranking.forEach((t,i)=>{t.park=i<n})
  }
  for(const t of plots)(t.park&&!t.landmark?parks:lots).push([t.x,t.z])
}
configureLayout()
