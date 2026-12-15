import * as T from 'three'
import {makeIsland} from './island.js'
import {City} from './blocks.js'
import {Birds} from './birds.js'
import {configureLayout} from './layout.js'

// Keep the renderer, gear, input and post-impact effects across transitions.
// Release all island-owned GPU resources and the previous Rapier world.
function dispose(group){
  const textures=new Set(),mats=new Set(),geos=new Set()
  group.traverse(o=>{
    if(o.isInstancedMesh)o.dispose()
    if(o.geometry)geos.add(o.geometry)
    if(o.material)for(const m of [].concat(o.material))mats.add(m)
  })
  for(const geo of geos)geo.dispose()
  for(const m of mats){
    if(m.map)textures.add(m.map)
    for(const entry of Object.values(m.uniforms||{}))if(entry.value?.isTexture)textures.add(entry.value)
    m.dispose()
  }
  for(const t of textures)t.dispose()
  group.clear()
  group.removeFromParent()
}
export function stash(g){
  g.city.release()
  const city=g.city.snapshot(),props=g.island.snapshot()
  const nests=g.birds.nests.map(n=>!!n.gone)
  const scars=g.scars.children.map(m=>m.position.toArray())
  const modified=city.lots.length||props.length||nests.some(Boolean)||scars.length
  g.history.remember(g.place,modified?{city,props,nests,scars}:null)
}

export function mount(g,place){
  if(g.sector){
    g.city.world.free()
    dispose(g.sector)
  }
  g.place=place
  configureLayout(place.code)
  g.sector=new T.Group()
  g.scene.add(g.sector)
  g.scars=new T.Group()
  g.sector.add(g.scars)
  g.island=makeIsland(g.sector,place.code,place.palette)
  const compact=g.prefs.quality==='low'||g.prefs.quality==='auto'&&g.pixelScale<=.76
  g.city=new City(g.sector,g.island,(...args)=>g.report(...args),compact,place.code)
  g.birds=new Birds(g.sector,g.city,g.sound,g.ui)
  g.city.birds=g.birds
  g.orbital.link()
  g.city.onBlast=(p,r,kind)=>{
    if(g.orbital.invasion.blast(p,r,kind))g.hit=.18
    g.birds.blast(p,r,kind)
  }
  g.ui.location(place)
}
export function restore(g){
  const saved=g.history.take(g.place)
  if(!saved)return
  g.city.restore(saved.city)
  g.island.restore(saved.props)
  g.birds.nests.forEach((n,i)=>n.gone=saved.nests[i]||!g.birds.supported(n))
  for(const coords of saved.scars)g.markGround(new T.Vector3().fromArray(coords))
  g.scored=g.city.broken
}

// A persistent fractured impact basin. Geometry is shared by all strikes.
let scar
export function groundScar(target){
  if(!scar){
    const geometry=new T.BufferGeometry(),pos=[],color=[],tint=new T.Color()
    const colors=[0x272235,0x443746,0x5b4b50,0x806757,0x998173]
    for(let i=0;i<88;i++){
      const angle=i*2.399963,span=.013+.096*Math.abs(Math.sin(i*31))
      const inner=i<25?0:4+(i%13)*.67,outer=13+14*Math.abs(Math.cos(i*81))
      const band=i%8===0?43:outer
      for(const [a,d] of [[angle-span,inner],[angle+span,inner],[angle,band],[angle+span,inner],[angle-span,inner],[angle+.31,outer]]){
        pos.push(Math.cos(a)*d,.065+.035*(i/88),Math.sin(a)*d)
        tint.setHex(colors[Math.min(4,Math.floor(d/7)+(i%2))])
        color.push(tint.r,tint.g,tint.b)
      }
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
    scar=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    scar.receiveShadow=true
  }
  const m=scar.clone()
  m.position.set(target.x,0,target.z)
  return m
}
