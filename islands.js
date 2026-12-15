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
  const terrain=g.island.terrain.snapshot()
  const modified=city.lots.length||props.length||nests.some(Boolean)||terrain.length
  g.history.remember(g.place,modified?{city,props,nests,terrain,nuked:!!g.nuked}:null)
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
  g.island.terrain.restore(saved.terrain)
  g.city.restore(saved.city)
  g.island.restore(saved.props)
  g.birds.nests.forEach((n,i)=>n.gone=saved.nests[i]||!g.birds.supported(n))
  g.scored=g.city.broken
  g.nuked=!!saved.nuked
}
