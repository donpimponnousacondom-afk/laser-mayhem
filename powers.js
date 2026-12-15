import {Vector3} from 'three'

const UP=new Vector3(0,1,0)
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const MEGA_COOLDOWN=14
export const PUNCH_COOLDOWN=6
export const WINDUP=1.1

// Holding draws the glove back. A release must have a matching press, including
// very short taps that both start and end between two rendered frames.
export function windUp(g,dt){
  const {input,sound}=g
  if(!g.cool[6]&&(input.tap||input.fire)){
    if(!g.windup)sound.event('windup')
    g.windup=Math.min(1,g.windup+dt/WINDUP)
    if(g.windup===1)g.shake=Math.max(g.shake,.075)
  }
  input.tap=false
  if(input.fire||!g.windup)return
  const charge=g.windup
  g.windup=0
  g.kick=1
  g.coolSpan[6]=g.cool[6]=1.7+(PUNCH_COOLDOWN-1.7)*charge
  const origin=g.camera.position.clone(),dir=g.forward.clone()
  const scale=.4+.6*charge
  const distance=45+charge*40
  const wave={origin,dir,distance,scale,front:0,next:1.75}
  // A steep punch into pavement peels the street up in front of you.
  // Stop the downward stroke at the first contact, then send the shock along it.
  if(dir.y<-.42&&charge>.72){
    const t=g.city.trace(origin,dir,distance)
    const p=origin.clone().addScaledVector(dir,t)
    if(t<distance&&p.y<=g.island.heightAt(p.x,p.z)+1){
      wave.bend=t
      wave.distance=Math.max(t+48,distance)
      wave.along=dir.clone().setY(0).normalize()
      wave.contact=p
    }
  }
  g.punch=wave
  g.shake=Math.max(g.shake,.86*scale)
  g.kickback.addScaledVector(dir,-10*scale)
  g.sound.event('punch',null,scale)
  g.fx.punch(origin,dir,wave.bend??distance,scale)
}

export function advancePunch(g,dt){
  const w=g.punch
  if(!w)return
  const {scale,origin,dir,along,contact}=w
  const speed=175+scale*60
  // Distance-based sampling keeps a contiguous cut through walls at low FPS.
  w.front=Math.min(w.distance,w.front+dt*speed)
  if(along&&!w.bent&&w.front>=w.bend){
    w.bent=true
    g.fx.slam(contact,10*scale)
    g.fx.punch(contact.clone().addScaledVector(UP,1.4),along,w.distance-w.bend,scale)
    g.sound.event('slam',contact,1.4)
    if(!g.flying&&contact.distanceTo(g.pos)<12)g.vel.y=Math.max(g.vel.y,14)
  }
  while(w.next<=w.front){
    const t=w.next
    const peel=along&&t>=w.bend
    const point=peel?contact.clone().addScaledVector(along,t-w.bend):origin.clone().addScaledVector(dir,t)
    const radius=scale*(5.6+7.5*clamp(t/37,0,1))
    if(peel)point.y=g.island.heightAt(point.x,point.z)+1.2
    const n=g.city.blast(point,radius,42*scale,'punch')
    if(n){
      g.hit=.19
      if(!w.cracked){
        g.sound.event('slide',point,1.15)
        w.cracked=true
      }
      if(peel||t>(w.lastDust??-25)+14){
        g.fx.slam(point,radius*.7,peel ? null : dir)
        w.lastDust=t
      }
    }
    w.next+=radius*.93
  }
  if(w.front>=w.distance)g.punch=null
}

export function castWell(g,aim){
  const mega=g.career.active('mega')
  g.well={p:aim,time:0,pulse:0,mega}
  if(mega){
    aim.mega=true;aim.coreSq=0
    g.coolSpan[2]=g.cool[2]=MEGA_COOLDOWN
  }
  g.sound.event(mega?'void':'gravity',aim)
}

export function advanceWell(g,dt){
  const w=g.well
  if(!w)return
  const {mega,p}=w
  w.time+=dt;w.pulse-=dt
  const t=Math.min(1,w.time/(mega?4.2:1.94))
  if(mega)p.coreSq=(10.5*Math.min(1,.08+5.8*t,.04+9*(1-t)))**2
  if(w.pulse<=0){
    // Concentrate the wider cuts near the end. Bodies have time to fall
    // inward before the horizon grows large enough to swallow them.
    const r=mega?4+30*t*t:2+t*6
    g.city.blast(p,r,mega?-28:-13,mega?'mega':'gravity')
    w.pulse=mega?.2:.115
  }
  g.fx.well(p,mega?44:10,t,mega)
  if(mega)g.shake=Math.max(g.shake,t*t*.37*clamp(90/(g.pos.distanceTo(p)+1),0,1))
  if(t<1)return
  if(mega){
    g.city.rubble.impulse(p,85,58)
    g.city.blast(p,38,53,'mega')
    g.fx.boom(p,19,'gravity')
    g.sound.event('implosion',p,1.3)
    const distance=g.pos.distanceTo(p)
    g.shake=Math.max(g.shake,Math.min(1,105/(distance+5)))
    if(distance<61){
      g.kickback.addScaledVector(g.pos.clone().sub(p).normalize(),34)
      if(!g.flying)g.vel.y=Math.max(g.vel.y,16)
    }
  }else{
    g.city.rubble.impulse(p,34,40)
    g.explode(p,10.6,33,'gravity')
  }
  g.well=null
}
