import {Vector3} from 'three'

// Alternative Mayhem payloads. The duck drop stays in world.js.
const V=(x=0,y=0,z=0)=>new Vector3(x,y,z)
const {min,max,abs,cos,sin,atan2,random}=Math
const clamp=(v,lo,hi)=>min(max(lo,v),hi)
const wrap=a=>atan2(sin(a),cos(a))
export const TWISTER_LIFE=12
export const TWISTER_SPEED=7.2
export const BOMBS=16

export function launchPayload(g,at){
  if(g.career.payload==='twister')return twister(g,at)
  if(g.career.payload==='carpet')return carpet(g)
  return false
}

function twister(g,at){
  const p=at.clone()
  p.x=clamp(p.x,-262,262);p.z=clamp(p.z,-262,262)
  p.y=g.island.heightAt(p.x,p.z)
  // Set off away from the player so the funnel is in view.
  const heading=atan2(p.z-g.pos.z,p.x-g.pos.x)
  g.twister={p,heading,time:0,pulse:0,turn:0,groan:0,eye:V(p.x,p.y+15,p.z)}
  g.sound.event('void',p,1.15)
  g.ui.toast('Twister!')
  return true
}

export function advanceTwister(g,dt){
  const w=g.twister
  if(!w)return
  w.time+=dt
  const fade=clamp(min(w.time/1.1,(TWISTER_LIFE-w.time)/1.4),0,1)
  // A wandering heading. Near the shore it curls back toward the island.
  w.turn+=(random()-.5)*dt*4.2
  w.turn*=Math.exp(-dt*.7)
  w.heading+=w.turn*dt
  const {p}=w
  if(abs(p.x)>236||abs(p.z)>236)w.heading+=wrap(atan2(-p.z,-p.x)-w.heading)*min(1,dt*2.4)
  p.x=clamp(p.x+cos(w.heading)*TWISTER_SPEED*dt,-270,270)
  p.z=clamp(p.z+sin(w.heading)*TWISTER_SPEED*dt,-270,270)
  p.y=g.island.heightAt(p.x,p.z)
  // Loose debris and fallen sections orbit an eye above the ground.
  w.eye.set(p.x,p.y+14+3*sin(w.time*1.7),p.z)
  if((w.pulse-=dt)<=0&&fade>.25){
    w.pulse=.11
    let n=0
    const c=V()
    for(let k=0;k<6;k++){
      const h=k/5
      const lean=sin(w.time*.9+h*2.4)*h*h*6
      c.set(p.x+lean,p.y+3.4+k*8.6,p.z+cos(w.time*.7+h*2)*h*h*4.5)
      n+=g.city.blast(c,(3.5+k*.8)*fade,-15,'gravity')
    }
    if(n>30&&(w.groan-=.11)<=0){
      g.sound.event('slide',p,min(1.1,.5+n/220))
      w.groan=.7
    }
  }
  g.fx.twister(p,w.time,fade)
  const dist=g.pos.distanceTo(p)
  g.shake=max(g.shake,.22*fade*clamp(45/(dist+1),0,1))
  if(w.time>=TWISTER_LIFE){
    g.city.rubble.impulse(w.eye,34,38)
    g.fx.boom(w.eye,9,'crash')
    g.twister=null
  }
}

function carpet(g){
  const dir=g.forward.clone().setY(0)
  if(dir.lengthSq()<1e-4)dir.set(-sin(g.yaw),0,-cos(g.yaw))
  dir.normalize()
  const side=V(-dir.z,0,dir.x)
  g.bombs.length=0
  for(let i=0;i<BOMBS;i++){
    const reach=20+i*9.2,wobble=(random()-.5)*5
    const x=g.pos.x+dir.x*reach+side.x*wobble,z=g.pos.z+dir.z*reach+side.z*wobble
    if(abs(x)>285||abs(z)>285)break
    g.bombs.push({pos:V(x-dir.x*14,104+i*.6,z-dir.z*14),vel:V(dir.x*9,-58,dir.z*9),t:-.35-i*.13})
  }
  g.sound.event('boost',null,1.1)
  g.ui.toast('Bombs away!')
  return true
}

export function advanceBombs(g,dt){
  const {bombs,city}=g
  for(let j=bombs.length-1;j>=0;j--){
    const b=bombs[j]
    if((b.t+=dt)<0)continue
    if(!b.live){
      b.live=true
      if(j%3===0)g.sound.event('launch',b.pos,.75)
    }
    b.vel.y-=24*dt
    const step=b.vel.length()*dt
    const dir=b.vel.clone().normalize()
    const d=city.trace(b.pos,dir,step+.1)
    b.pos.addScaledVector(dir,min(step,d))
    g.fx.trail(b.pos)
    if(d<=step+.05||b.pos.y< -14||b.t>4){
      g.explode(b.pos,8.4,34)
      bombs.splice(j,1)
    }
  }
}

// Bomblets from cluster warheads. Short ballistic hops that pop on contact.
export function scatterBomblets(g,at,dir){
  const back=dir.clone().multiplyScalar(-1)
  for(let i=0;i<6;i++){
    const a=i*1.0472+random()*.5
    const v=back.clone().multiplyScalar(6+random()*5)
    v.x+=cos(a)*(7+random()*5);v.z+=sin(a)*(7+random()*5);v.y+=7+random()*7
    g.bomblets.push({pos:at.clone().addScaledVector(back,.8),vel:v,t:0,fuse:.45+random()*.6})
  }
}

export function advanceBomblets(g,dt){
  const {bomblets,city}=g
  for(let j=bomblets.length-1;j>=0;j--){
    const b=bomblets[j]
    b.t+=dt
    b.vel.y-=30*dt
    const step=b.vel.length()*dt
    const dir=b.vel.clone().normalize()
    // Let the bomblets clear the crater they came from before they can land.
    const d=b.t>.07?city.trace(b.pos,dir,step+.05):Infinity
    b.pos.addScaledVector(dir,min(step,d))
    if(b.t%.06<dt)g.fx.trail(b.pos)
    if(d<=step||b.t>b.fuse+.9||b.pos.y< -14){
      g.explode(b.pos,4.4,20)
      bomblets.splice(j,1)
    }
  }
}
