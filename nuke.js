import * as T from 'three'

// The Bijan Bazooka's super nuke. One shell flies until it hits something or
// its fuse runs out, then a shockwave rolls across the island: buildings near
// ground zero vanish, those further out are cut down to stumps, and the outer
// ring loses its upper floors. Wreckage from the blast pays nothing.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {min,max,exp,floor,hypot,random}=Math
export const NUKE={
  speed:66,      // shell speed, m/s
  fuse:4,        // seconds before an airburst
  core:170,      // vaporized outright
  full:400,      // cut to rubble stumps
  edge:560,      // upper floors sheared off
  reach:620,     // final shockwave radius
  spread:1.45,   // seconds for the wave to cover most of its reach
  perFrame:7,    // buildings stripped per frame, to spread the cost
  linger:6,      // seconds of fallout after the wave
  cloud:24       // seconds the mushroom cloud stays up
}

const tmp=V()
let model=null
function shell(){
  if(!model){
    model=new T.Group()
    const mat=c=>new T.MeshLambertMaterial({color:c})
    const gold=mat(0xffc21a),red=mat(0xe8372b),ink=mat(0x37132f)
    const along=g=>g.rotateX(Math.PI/2)
    model.add(new T.Mesh(along(new T.CylinderGeometry(.5,.5,2.2,18)),gold))
    model.add(new T.Mesh(along(new T.ConeGeometry(.5,1.25,18)).translate(0,0,1.72),red))
    model.add(new T.Mesh(along(new T.CylinderGeometry(.53,.53,.3,18)).translate(0,0,.55),ink))
    for(let i=0;i<4;i++){
      const fin=new T.Mesh(new T.BoxGeometry(.08,.8,.75).translate(0,.72,-.85),ink)
      fin.rotation.z=i*Math.PI/2
      model.add(fin)
    }
  }
  return model.clone()
}

export function fireNuke(g){
  if(g.nuke||!g.career.nukes)return false
  if(g.blitz){
    g.ui.tip('The Bijan Bazooka is banned from Blitz',2.6)
    return false
  }
  if(!g.career.useNuke())return false
  const origin=g.camera.position
  const t=g.city.trace(origin,g.forward)
  const aim=origin.clone().addScaledVector(g.forward,min(t,245))
  const pos=t<2.5?origin.clone():g.muzzle()
  const dir=aim.clone().sub(pos)
  if(dir.lengthSq()<.01)dir.copy(g.forward)
  dir.normalize()
  const obj=shell()
  obj.position.copy(pos)
  g.scene.add(obj)
  g.nuke={phase:'flight',pos,dir,life:0,spin:0,obj}
  g.kick=1;g.shake=max(g.shake,.75)
  g.kickback.add(V(-dir.x,0,-dir.z).multiplyScalar(9))
  g.sound.event('launch',null,1.6)
  g.sound.event('ignite',null,1.3)
  g.ui.callout?.('Fire in the hole!','#ffd23f',1,1100)
  g.ui.armory?.()
  return true
}

function detonate(g,at){
  const n=g.nuke
  if(n.obj)g.scene.remove(n.obj)
  const floor=g.island.heightAt?.(at.x,at.z)
  const ground=V(at.x,Number.isFinite(floor)?min(at.y,max(floor,-4)):0,at.z)
  const queue=[]
  for(const b of g.city.towers){
    const d=hypot(b.lot[0]-ground.x,b.lot[1]-ground.z)
    if(d<NUKE.edge&&b.cells.length)queue.push({b,d})
  }
  queue.sort((p,q)=>p.d-q.d)
  g.nuke={phase:'blast',at:at.clone(),ground,age:0,real:0,wave:0,queue,next:0,before:g.city.down,props:0}
  g.nuked=true
  g.fallout=Infinity
  g.bullet=0
  // Nests at ground zero vanish before the blasts below can stir their gulls.
  for(const nest of g.birds?.nests??[])if(nest.bowl.distanceTo(at)<40)nest.gone=true
  // A crater at ground zero, plus a blast at the point of impact.
  if(at.y-ground.y<30)g.city.blast(V(ground.x,ground.y+2,ground.z),24,70,'impact')
  g.city.blast(at,18,70,'blast')
  g.fx.boom(at,26,'blast')
  g.fx.boom(ground,34,'blast')
  g.fx.slam?.(ground,30)
  g.sound.event('kinetic',at,1.9)
  g.sound.event('thunder',at,1.6)
  g.sound.event('blast',at,1.55)
  g.shake=1
  g.ui.flash?.()
  g.ui.callout?.('BIJAN BOMB!','#ffd23f',1.9,2600)
  // Throw the player back from the blast.
  const away=V(g.pos.x-ground.x,0,g.pos.z-ground.z)
  const d=away.length()
  if(d<NUKE.full){
    if(d>.1)away.divideScalar(d);else away.set(0,0,1)
    const push=12+34*(1-d/NUKE.full)
    g.kickback.addScaledVector(away,push)
    if(!g.flying)g.vel.y+=push*.5
  }
}

// Slow motion for the first moments after the flash, eased back to full speed.
export function nukeTimeScale(g,real){
  const n=g.nuke
  if(!n||n.phase==='flight')return 1
  n.real+=real
  if(n.real<.12||n.real>3)return 1
  const k=min(1,max(0,(n.real-.9)/2))
  return .3+.7*k*k
}

export function advanceNuke(g,dt){
  const n=g.nuke
  if(!n){
    if(g.fallout>0)g.fallout=max(0,g.fallout-dt)
    return
  }
  if(n.phase==='flight'){
    n.life+=dt
    const step=dt*NUKE.speed
    const hit=g.city.trace(n.pos,n.dir,step+.1)
    n.pos.addScaledVector(n.dir,min(step,hit))
    n.spin+=dt*7
    n.obj.position.copy(n.pos)
    n.obj.lookAt(tmp.copy(n.pos).add(n.dir))
    n.obj.rotateZ(n.spin)
    g.fx.exhaust(n.pos,n.dir)
    // trace() returns its full range when the path is clear.
    if(hit<step+.1||n.life>NUKE.fuse||n.pos.y< -14)detonate(g,n.pos)
    return
  }
  const {ground,queue}=n
  n.age+=dt
  n.wave=NUKE.reach*(1-exp(-n.age/NUKE.spread))
  g.fx.mushroom(ground,n.age,n.wave)
  if(n.phase==='blast'){
    // Trees, cars and street props inside the wave.
    const hits=g.city.island.damage(ground.x,ground.y+3,ground.z,min(n.wave,NUKE.edge))
    for(const piece of hits){
      n.props++
      tmp.set(piece.x,piece.y,piece.z)
      g.city.rubble.scatter(tmp,piece.color,ground,tmp.distanceTo(ground)+1,32)
    }
    if(hits.length)g.city.changed=true
    let done=0
    while(n.next<queue.length&&queue[n.next].d<=n.wave&&done<NUKE.perFrame){
      const {b,d}=queue[n.next++]
      done++
      const cut=d<NUKE.core?0:d<=NUKE.full?2+floor(random()*5):floor(8+64*(d-NUKE.full)/(NUKE.edge-NUKE.full))
      const force=50*(1-.6*d/NUKE.edge)
      if(!g.city.vaporize(b,ground,force,cut,d<NUKE.core?4:7))continue
      const [x,z]=b.lot
      g.fx.boom(V(x,ground.y+6,z),10,'crash')
      if(random()<.3)g.sound.event('collapse',V(x,ground.y+8,z),1.2)
    }
    // Loose sections already falling go with the wave too.
    for(const b of g.city.chunks.slice()){
      if(!b.com||b.com.distanceTo(ground)>min(n.wave,NUKE.full))continue
      g.city.vaporize(b,ground,40,0,6)
    }
    // Nests on flattened roofs go quietly, and gulls in the air go with them,
    // instead of the usual angry swarm.
    const birds=g.birds
    if(birds){
      for(const nest of birds.nests)if(!nest.gone&&!birds.supported(nest))nest.gone=true
      for(const gull of birds.flock)if(!gull.flee&&gull.age>.32)birds.dismiss(gull,true)
    }
    if(n.next>=queue.length&&n.wave>=NUKE.edge){
      n.phase='cloud'
      g.fallout=NUKE.linger
      const lost=g.city.down-n.before
      g.ui.toast?.(lost===1?'1 building flattened':lost.toLocaleString('en-US')+' buildings flattened',3.4)
      // The empty tube goes back on the rack.
      if(g.tool===7)g.select(0)
    }
    return
  }
  if(g.fallout>0)g.fallout=max(0,g.fallout-dt)
  if(n.age>NUKE.cloud)g.nuke=null
}

// Show the warhead in the muzzle only while one is loaded and not in flight.
export function armed(g){
  return g.career.nukes>0&&g.nuke?.phase!=='flight'
}
