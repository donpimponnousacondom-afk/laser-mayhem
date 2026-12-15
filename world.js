import * as T from 'three'
import {mount,stash,restore} from './islands.js'
import {address,neighbor,IslandHistory} from './seeds.js'
import {DistrictClears} from './clears.js'
import {Orbital} from './orbital.js'
export {physicsReady} from './blocks.js'
import {HALF,districts} from './layout.js'
import {Ordnance} from './ordnance.js'
import {Effects} from './effects.js'
import {Ink} from './ink.js'
import {Rig} from './rig.js'
import {windUp,advancePunch,castWell,advanceWell,PUNCH_COOLDOWN} from './powers.js'
import {makeDuck} from './duck.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {min,max,abs,cos,sin,random}=Math
const clamp=(v,lo,hi)=>min(max(lo,v),hi)
const distance=245
const cooldowns=[.085,.66,2.4,.62,2.45,.34,PUNCH_COOLDOWN]
const box=new T.BoxGeometry()
const pad={x:10,y:23,z:71}
function skyDeck(scene) {
  const mesh=new T.InstancedMesh(box,new T.MeshLambertMaterial(),192)
  const m=new T.Matrix4(),color=new T.Color()
  let j=0
  function part(x,y,z,w,h,d,c){
    mesh.setMatrixAt(j,m.makeScale(w,h,d).setPosition(pad.x+x,pad.y+y,pad.z+z))
    mesh.setColorAt(j++,color.setHex(c))
  }
  part(0,-.55,0,10,1,8,0x503643)
  part(0,-.12,0,10.15,.12,8.15,0xe34a32)
  part(0,-1.2,0,8,.35,6,0x352439)
  for(let x=-4;x<=4;x++)for(let z=-3;z<=3;z++)part(x,-.06,z,.97,.12,.97,0x785562)
  for(let s of [-1,1]) {
    for(let i=-9;i<=9;i++)part(i*.5,-.05,3.75*s,.48,.12,.5,(i%2)?0xffcf55:0x382639)
    for(let i=-6;i<=6;i++)part(4.75*s,-.05,i*.5,.48,.12,.5,(i%2)?0xffcf55:0x382639)
    for(let z of [-3,3]){
      part(4*s,-1.45,z,1.4,1.2,1.4,0x63384b)
      part(4*s,-2,z,1.22,.13,1.22,0x75edca)
      part(4*s,-2.16,z,.84,.21,.84,0x3e354e)
    }
  }
  mesh.count=j;mesh.receiveShadow=mesh.castShadow=true;scene.add(mesh)
}

export class Game {
  constructor(canvas,sound,prefs,ui,career,place=address()){
    this.career=career
    this.sound=sound;this.ui=ui;this.prefs=prefs
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
    this.renderer.autoClear=false
    this.ink=new Ink()
    this.renderer.shadowMap.type=T.PCFShadowMap
    this.renderer.shadowMap.autoUpdate=false
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(76,1,.07,1150)
    this.camera.rotation.order='YXZ'
    this.scene.fog=new T.Fog(0xffc4a0,105,325)
    this.scene.background=new T.Color(0xffc4a0)
    this.hemi=new T.HemisphereLight(0xffe2d4,0xb98dba,1.65)
    this.scene.add(this.hemi)
    const sun=new T.DirectionalLight(0xffdeb0,2.45)
    sun.position.set(-152,126,107)
    sun.castShadow=true
    Object.assign(sun.shadow.camera,{near:20,far:420,left:-108,right:108,top:111,bottom:-99})
    sun.shadow.mapSize.set(2048,2048)
    sun.shadow.bias=-.0002;sun.shadow.normalBias=.07
    this.scene.add(sun,sun.target);this.sun=sun
    this.history=new IslandHistory()
    this.orbital=new Orbital(this)
    mount(this,place)
    this.ord=new Ordnance(this.scene)
    this.rig=new Rig()
    this.fx=new Effects(this.scene)
    skyDeck(this.scene)
    this.duck=makeDuck()
    this.projectiles=[];this.rain=[];this.ducks=[]
    this.forward=V();this.pos=V();this.vel=V();this.kickback=V()
    this.input={keys:new Set(),x:0,z:0}
    this.pixelScale=1
    this.time=0;this.shadowClock=0
    this.resize()
    this.reset(true)
  }
  markGround(p){
    // The impact basin itself is now physical. Eject a second wave off its lip.
    this.fx.slam(p,12)
  }
  begin(place){
    this.history=new IslandHistory()
    this.orbital.waves=0
    if(this.place.key!==place.key)mount(this,place)
    this.reset()
  }
  jump(place,dx=0,dz=0){
    if(this.transition||this.orbital.shot||this.place.key===place.key)return
    this.transition={place,dx,dz,age:0}
    this.ui.transit(place)
    if(dx||dz){
      // Key releases during the crossing still count. Never carry fire across.
      this.city.release()
      this.input.tap=this.input.fire=false
    }else this.clearInputs()
    this.sound.laser(false);this.sound.jet(false)
  }
  changeIsland(){
    const {place,dx,dz}=this.transition
    const {yaw,pitch,flying,tool,charge,slow}=this
    const old=this.pos.clone()
    old.x=max(-295,min(295,old.x));old.z=max(-295,min(295,old.z))
    const {x,z,jump,keys}=this.input, held=[...keys]
    const {rest,delay,active,incoming}=this.orbital
    stash(this)
    mount(this,place)
    this.fx.reset();this.ord.reset()
    this.reset(true)
    this.orbital.rest=rest
    this.orbital.delay=active||incoming?8:delay
    restore(this)
    Object.assign(this,{tool,charge,slow})
    this.ui.select(tool)
    if(dx||dz){
      Object.assign(this.input,{x,z,jump})
      for(const key of held)keys.add(key)
      this.pos.set(dx?-dx*291:old.x,old.y,dz?-dz*291:old.z)
      this.yaw=yaw;this.pitch=pitch;this.flying=flying;this.ground=false
      if(this.blocked(this.pos.x,this.pos.y,this.pos.z)){
        this.pos.set(-dx*290,Math.max(1,old.y),-dz*290)
      }
    }
    this.city.view(this.pos,true)
    this.ui.transit(null)
    this.ui.toast(place.name,2.4)
    this.ui.tip('Island  '+place.x+'  /  '+place.z,2.4)
  }
  reset(first=false){
    this.transition=null;this.insideChunk=false;this.ui.transit(null)
    this.orbital.reset()
    this.orbital.climate.set()
    if(!first){this.city.reset();this.fx.reset();this.sound.laser(false);this.sound.jet(false);this.ord.reset();this.birds.reset()}
    this.clears=new DistrictClears(this)
    this.birds.enable(this.prefs.birds)
    Object.assign(this,{yaw:-Math.atan2(10,51),pitch:.083,tool:0,well:null,punch:null,windup:0,coolSpan:cooldowns.slice(),
      combo:0,comboTime:0,charge:0,scored:0,projectiles:[],ducks:[],beamTime:0,
      kick:0,shake:0,zoom:0,stepClock:0,stepPhase:0,speed:0,flying:false,
      ground:true,slow:false,jumpTime:0,laserClock:0,bore:null,cool:cooldowns.map(()=>0),hit:0,ended:false})
    this.pos.set(8,23,69);this.vel.set(0,0,0);this.kickback.set(0,0,0)
    this.clearInputs()
    for(const duck of this.rain)this.scene.remove(duck)
    this.rain.length=0
    this.ui.select(0)
    this.ui.toast(first?'':'City rebuilt')
    this.ui.tip(first?(this.ui.touch?'Swipe to aim  •  Hold ◎ to fire':'Hold to fire   •   WASD to move   •   Space to boost'):'',6)
  }
  clearInputs(){
    this.city.release()
    this.windup=0
    this.input.keys.clear()
    Object.assign(this.input,{x:0,z:0,zoom:false,fire:false,tap:false,jump:false})
  }
  resize(){
    const {renderer,camera}=this
    const aspect=innerWidth/innerHeight
    camera.aspect=aspect;camera.updateProjectionMatrix()
    const quality=this.prefs.quality
    let scale=quality==='high'?min(devicePixelRatio,1.75):quality==='low'?min(devicePixelRatio,.85):min(devicePixelRatio,1.4,Math.sqrt(2350000/(innerWidth*innerHeight)))*this.pixelScale
    renderer.setPixelRatio(scale)
    renderer.setSize(innerWidth,innerHeight,false)
    const compact=quality==='low'||quality==='auto'&&this.pixelScale<=(this.city.compact ? .86 : .76)
    if(compact!==this.city.compact){
      this.city.compact=compact
      this.city.focus.y=-1e4
    }
    this.ink.resize(renderer,this.prefs.ink&&quality!=='low',!compact)
    renderer.shadowMap.enabled=!compact
    renderer.shadowMap.needsUpdate=true
  }
  previewClimate(){
    this.orbital.climate.set()
    // Paint the paused view immediately. Simulation, cooldowns and progression stay frozen.
    this.orbital.light(0,true)
    this.ink.draw(this.renderer,this.scene,this.camera)
  }
  reward(blocks,bonus=0){
    this.combo+=this.career.earn(blocks,bonus)
    this.comboTime=2.15
  }
  report(type,at,n,param,items=0){
    const dist=this.pos.distanceTo(at)
    const power=min(1.5,50/(dist+5))
    if(type==='fall'&&n>170){
      this.sound.event('collapse',at,min(1.5,.4+n/2500))
      this.shake=max(this.shake,min(.38,n/6000)*power)
    }
    if(type==='tower'){
      this.reward(0,250)
      if(!this.orbital.shot)this.ui.toast(param+' down!   +$250')
    }
    if(type==='damage'){
      if(param>0)this.sound.event('glass',at,min(1,Math.sqrt(param)/5))
      this.hit=.16
      if(items>0){this.sound.event('crumble',at,.52);this.reward(0,items)}
    }
    if(type==='slam'){
      this.sound.event('slam',at,min(1.7,.65+n*.13))
      this.fx.slam(at,n)
      this.shake=max(this.shake,min(.94,.24+.075*n)*power)
      this.hit=.2
      this.cool[5]=.32
    }
    if(type==='dig')this.hit=max(this.hit,.08)
    if(type==='crash'){
      this.sound.event('crumble',at,min(1.6,n*.17))
      this.fx.boom(at,n,'crash')
      this.shake=max(this.shake,min(.82,.09*n)*power)
    }
  }
  aim(dx,dy,touch=false){
    if(this.orbital.shot||this.transition)return
    const s=(touch?2.45/min(innerWidth,innerHeight):.0021)*this.prefs.sensitivity*.01*(1-.5*this.zoom)
    this.yaw-=dx*s
    this.pitch=clamp(this.pitch-dy*s*(this.prefs.invert?-1:1),-1.54,1.54)
  }
  select(i){
    if(this.orbital.shot||this.transition)return
    this.orbital.cancel()
    if(i===this.tool||!this.career.hasTool(i))return
    this.city.release()
    this.windup=0
    this.tool=i;this.kick=.15;this.beamTime=0;this.bore=null;this.laserClock=0
    this.ui.select(i)
    this.sound.event('switch')
  }
  travel(id){
    if(this.orbital.shot||this.transition)return
    this.orbital.cancel()
    const d=districts[id]
    this.clearInputs()
    this.vel.set(0,0,0);this.kickback.set(0,0,0)
    this.shake=this.kick=this.jumpTime=this.zoom=0
    // Give the tall landmarks a little more room above the crosshair.
    const extra=id===5?14:id===4?8:id===3?5:0
    this.pos.set(d.x,id?22+extra*.65:23,d.z+(id?12+extra:0))
    this.flying=!!id;this.ground=!id
    this.yaw=id?-Math.atan2(18,30+extra):-Math.atan2(10,51)
    this.pitch=id?-.18+extra*.006:.083
    this.city.view(this.pos,true)
    this.ui.tip('')
    this.ui.toast(d.name)
  }
  toggleFly(){
    if(this.orbital.shot||this.transition)return
    this.flying=!this.flying;this.vel.y=0
    if(this.flying){
      this.ground=false
      this.sound.event('boost')
      this.ui.tip(this.ui.touch?'Look up or down as you move':'Space to rise   •   C to descend',2.4)
    }
  }
  blocked(x,y,z){
    for(let a of [-.3,.3])for(let b of [-.3,.3]){
      if(this.city.solid(x+a,y+.035,z+b)||this.city.solid(x+a,y+.92,z+b)||this.city.solid(x+a,y+1.84,z+b))return true
    }
    if(!this.insideChunk && this.inRubble(x,y,z))return true
    return this.island.blocked(x,z,.3,y)
  }
  inRubble(x,y,z){
    return this.city.chunkSolid(x,y+.05,z)||this.city.chunkSolid(x,y+.92,z)||this.city.chunkSolid(x,y+1.79,z)
  }
  move(dt) {
    const {input,vel:v,pos:p,island}=this
    const px=p.x,pz=p.z
    const k=code=>input.keys.has(code)?1:0
    const x=input.x+k('KeyD')-k('KeyA')+k('ArrowRight')-k('ArrowLeft')
    const z=input.z+k('KeyW')-k('KeyS')+k('ArrowUp')-k('ArrowDown')
    const jump=k('Space')||input.jump
    const sprint=k('ShiftLeft')||k('ShiftRight')
    // If rubble landed on top of the player, allow them to escape.
    this.insideChunk=this.inRubble(p.x,p.y,p.z)
    const jet=this.career.active('jet'),boots=this.career.active('boots')
    const level=this.career.level.speed
    const air=(sprint?42:23)*(jet?1.64:1)*(1+level*.12)
    const d=(this.flying?air:(sprint?17:10.3)*(1+level*.25))/max(1,Math.hypot(x,z))
    const limit=this.flying?HALF+24:HALF-.4
    this.thrust=jet&&(jump||this.flying&&(x||z))
    const follow=1-Math.exp(-dt*(this.flying?9:15))
    const sx=sin(this.yaw),cx=cos(this.yaw),forward=z*(this.flying?cos(this.pitch):1)
    v.x+=((x*cx-forward*sx)*d-v.x)*follow
    v.z+=((-x*sx-forward*cx)*d-v.z)*follow
    if(this.flying){
      const rise=jump?(jet?36:17):(k('KeyC')||k('ControlLeft'))?(jet?-29:-17):sin(this.pitch)*z*d
      v.y+=(rise-v.y)*follow
    }else{
      if(jump&&!this.jumpTime&&this.ground){v.y=boots?18:10.4;this.sound.event('jump')}
      if(jump){
        const prev=this.jumpTime
        this.jumpTime+=dt
        if(jet||this.jumpTime>.23){
          if(!jet&&prev<=.23)this.sound.event('boost')
          v.y=min(jet?44:21,v.y+dt*(jet?99:56))
        }
      } else this.jumpTime=0
      v.y=max(-43,v.y-(boots?16:29)*dt)
    }
    const n=max(1,Math.ceil(dt*(v.length()+this.kickback.length())/.32))
    let shakeLand=0
    for(let step=0;step<n;step++){
      let vx=(v.x+this.kickback.x)*dt/n,vz=(v.z+this.kickback.z)*dt/n
      for(const axis of ['x','z']){
        const next=clamp(p[axis]+(axis==='x'?vx:vz),-limit,limit)
        const nx=axis==='x'?next:p.x,nz=axis==='z'?next:p.z
        const lip=island.heightAt(nx,nz,.3)
        if(lip>p.y+1.01)continue
        if(lip<=p.y+.02&&!this.blocked(nx,p.y,nz))p[axis]=next
        else if(this.ground&&!this.flying&&!this.blocked(nx,p.y+1,nz)){
          p.y=lip>p.y+.02?lip:Math.ceil(p.y+.1);p[axis]=next
        }
      }
      let y=min(155,p.y+v.y*dt/n)
      let floor=island.heightAt(p.x,p.z,.3)
      if(abs(p.x-pad.x)<5.25&&abs(p.z-pad.z)<4.25&&p.y>=pad.y-.02)floor=pad.y
      this.ground=false
      if(y<=floor||this.blocked(p.x,y,p.z)){
        if(v.y<=0){
          this.ground=true
          shakeLand=max(shakeLand,-v.y)
          if(y<=floor)y=floor
          else y=p.y
        }else y=p.y
        v.y=0
      }
      p.y=max(-16,y)
    }
    this.kickback.multiplyScalar(Math.exp(-dt*5.5))
    if(boots&&!this.flying&&shakeLand>12&&!k('KeyC')){
      v.y=min(35,shakeLand*1.14);this.ground=false
      this.sound.event('bounce')
    }else if(shakeLand>7){this.sound.event('land',null,shakeLand/25);this.shake=max(this.shake,min(.48,shakeLand*.01))}
    this.travelSpeed=Math.hypot(p.x-px,p.z-pz)/max(.0001,dt)
    const moving=this.ground&&!this.flying?this.travelSpeed:0
    this.speed+=(min(1,moving/10)-this.speed)*follow
    this.stepClock+=moving*dt
    if(this.stepClock>3.4){this.sound.event('step');this.stepClock=0}
    this.stepPhase+=dt*moving*1.03
  }
  view(dt){
    const c=this.camera
    this.shake*=Math.exp(-dt*7)
    this.zoom+=((this.input.zoom?1:0)-this.zoom)*(1-Math.exp(-16*dt))
    this.kick*=Math.exp(-dt*8.2)
    const j=this.prefs.shake?min(1,this.shake):0
    const bob=this.prefs.shake ? .047*this.speed*sin(this.stepPhase):0
    c.position.copy(this.pos);c.position.y+=1.72+bob
    c.rotation.set(this.pitch+.027*j*(random()-.5)+.013*this.kick,this.yaw+.024*j*(random()-.5),j*.013*(random()-.5),'YXZ')
    c.getWorldDirection(this.forward)
    c.fov=76+min(12,max(0,1.2-c.aspect)*15)-29*this.zoom+2.6*this.kick
    c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  muzzle(){
    const p=this.rig.muzzle().project(this.rig.camera)
    p.z=.8
    return p.unproject(this.camera)
  }
  explode(p,r,force,kind='blast'){
    const dist=this.camera.position.distanceTo(p)
    this.city.blast(p,r,force,kind)
    this.fx.boom(p,r,kind)
    this.sound.event('blast',p,min(1.55,r/7.9))
    this.shake=max(this.shake,min(1,27/(8+dist)))
    if(dist<r*1.7){
      const impulse=V().subVectors(this.pos,p).normalize().multiplyScalar(26*(1-dist/(r*1.7)))
      this.kickback.add(impulse)
      if(!this.flying)this.vel.y+=impulse.length()*.54
    }
  }
  mayhem(){
    if(this.charge<2500||this.orbital.shot||this.orbital.aiming||this.transition)return
    this.charge=0
    this.ui.tip('')
    const origin=this.camera.position
    const d=this.city.trace(origin,this.forward)
    const at=origin.clone().addScaledVector(this.forward,d<distance?d:48)
    this.ui.toast('Duck and cover!')
    this.sound.event('quack',null,1.2)
    for(let i=0;i<10;i++){
      const radius=i?random()*26+5:0
      const x=clamp(at.x+radius*cos(i*2.39),-288,288),z=clamp(at.z+radius*sin(i*2.39),-288,288)
      const obj=this.duck.clone()
      obj.position.set(x,max(88,at.y+32),z)
      obj.rotation.y=Math.atan2(origin.x-x,origin.z-z)
      this.rain.push(obj);this.ducks.push({obj,t:-i*.24,vy:-32,spin:random()-.5})
    }
  }
  attack(dt) {
    const {input,forward,tool,camera,fx,city}=this
    const fire=input.fire||input.tap
    const laser=fire&&tool===0
    if(!laser){this.laserClock=0;this.bore=null}
    this.beamTime=laser?min(1,this.beamTime+dt*1.2):0
    for(let i=0;i<cooldowns.length;i++)this.cool[i]=max(0,this.cool[i]-dt/this.career.cooldown)
    if(tool===6)windUp(this,dt)
    this.rig.update(dt,camera.aspect,tool,tool===6?this.windup:fire?1:0,this.kick,this.speed,this.time,this.zoom,tool===2&&this.career.active('mega'))
    if(tool===5){
      input.tap=false
      if(fire&&!city.held&&!this.cool[5]){
        if(city.grab(camera.position,forward)){
          this.sound.event('grab',city.held.com)
          this.kick=.48
        }else this.cool[5]=.14
      }
      if(city.held){
        if(fire){
          city.holdGoal.copy(camera.position).addScaledVector(forward,city.holdDistance)
          this.ord.tether(this.muzzle(),city.held.com,this.time)
        }else{
          city.release(forward);this.sound.event('throw')
          this.cool[5]=cooldowns[5];this.kick=1
        }
      }
    }else if(tool!==6&&fire){
      input.tap=false
      const origin=camera.position
      const t=city.trace(origin,forward)
      const aim=origin.clone().addScaledVector(forward,t)
      const from=this.muzzle()
      if(laser){
        const contact=t<distance
        const power=.62+.38*this.beamTime
        this.shake=max(this.shake,.10)
        this.sound.laser(true,contact?aim:null)
        if(!this.cool[0]&&contact){
          const r=1.58+this.beamTime*1.16
          const amount=city.blast(aim,r,16+this.beamTime*9,'laser')
          if(amount){
            this.sound.event('hit',aim,min(1,.17+amount/75))
            // A sustained shot gradually widens the entry wound. Moving the beam
            // away cancels the pulse, so brief taps still make surgical holes.
            if(!this.bore)this.bore={point:aim.clone(),dir:forward.clone(),depth:t,heat:0}
          }
          fx.boom(aim,r*.84,'laser')
          this.cool[0]=cooldowns[0]
          this.kick=.32
        }
        if(this.bore){
          const b=this.bore
          const miss=origin.clone().addScaledVector(forward,b.depth).distanceTo(b.point)
          if(miss>3.9||forward.dot(b.dir)<.975){this.bore=null}
          else if((b.heat+=dt)>.98){
            const center=b.point.clone().addScaledVector(b.dir,4.7)
            const radius=6.25+min(3,this.laserClock*1.35)
            const chunks=city.blast(center,radius,27,'surge')
            if(chunks>0){
              fx.boom(center,radius*.61,'crash')
              this.sound.event('slide',center,.95)
              this.shake=.52;this.kick=.67
              this.laserClock++
              b.heat=0
            }else{this.bore=null;this.laserClock=0}
          }
        }
        fx.beam(from,aim,power,contact)
      }else if(!this.cool[tool]){
        this.kick=1;this.shake=tool>2?.22:.6;this.coolSpan[tool]=this.cool[tool]=cooldowns[tool]
        if(tool===4){
          if(t>=distance)aim.copy(origin).addScaledVector(forward,60).setY(0)
          this.sound.event('meteor',aim)
          const dir=V(.16,-1,.12).normalize()
          this.projectiles.push({pos:aim.clone().addScaledVector(dir,-76),dir,life:0,tool,aim})
        }else if(tool===3){
          this.sound.event('saw')
          const dir=forward.clone(),axis=V(0,1,0).addScaledVector(dir,-dir.y).normalize()
          this.projectiles.push({pos:origin.clone(),dir,life:0,tool,axis,pulse:0})
        }else if(tool===2){
          if(t>120)aim.copy(origin).addScaledVector(forward,55)
          castWell(this,aim)
        }else{
          this.sound.event('launch')
          const pos=t<1.6?origin.clone():from
          this.projectiles.push({pos,dir:aim.clone().sub(pos).normalize(),life:0})
        }
      }
    }
    if(!laser)this.sound.laser(false)
  }
  advanceProjectiles(dt){
    const {city,fx}=this
    for(let j=this.projectiles.length-1;j>=0;j--){
      const b=this.projectiles[j]
      b.life+=dt
      if(b.tool===3){
        const steps=Math.ceil(dt*54/1.6)||1
        let hit=0
        for(let i=0;i<steps;i++){
          b.pos.addScaledVector(b.dir,dt*54/steps)
          hit+=city.blast(b.pos,3.8,6,'saw',b.axis)
        }
        if(hit&&(b.pulse-=dt)<=0){
          this.sound.event('slice',b.pos);b.pulse=.15
          fx.boom(b.pos,1.3,'laser')
        }
        if(b.life>2.7||b.pos.y< -16.5)this.projectiles.splice(j,1)
        else this.ord.saw(b.pos,b.dir,3.4)
        continue
      }
      if(b.tool===4){
        const step=dt*62
        const reach=b.pos.distanceTo(b.aim)
        const contact=city.trace(b.pos,b.dir,step+.1)
        b.pos.addScaledVector(b.dir,min(step,reach,contact))
        if(reach<=step||contact<=step){
          this.explode(b.pos,13.4,39)
          this.projectiles.splice(j,1)
        }else this.ord.meteor(b.pos,b.dir,4)
        continue
      }
      const ds=dt*85,d=city.trace(b.pos,b.dir,ds+.08)
      const prev=b.pos.clone()
      b.pos.addScaledVector(b.dir,min(ds,d))
      fx.trail(b.pos,prev)
      if(d<ds+.08||b.life>2.65){
        this.explode(b.pos,6.65,26)
        this.projectiles.splice(j,1)
      }
    }
    advancePunch(this,dt)
    advanceWell(this,dt)
    for(let j=this.ducks.length-1;j>=0;j--){
      const b=this.ducks[j]
      b.t+=dt;if(b.t<0)continue
      const {obj}=b,p=obj.position
      if(!obj.parent){this.scene.add(obj);this.sound.event('quack',p,.8)}
      b.vy-=48*dt
      obj.rotation.x=.45;obj.rotation.y+=dt*b.spin;obj.rotation.z=.24*sin(b.t*7)
      const low=p.clone();low.y-=3.9
      const down=V(0,-1,0),d=-dt*b.vy
      const collision=city.trace(low,down,d+.05)
      p.y-=d
      if(collision<=d||p.y<=-12){
        this.scene.remove(obj);this.ducks.splice(j,1);this.rain.splice(this.rain.indexOf(obj),1)
        this.explode(p.clone().addScaledVector(down,3.9),11.2,39)
        this.sound.event('quack',p,1.4)
      }
    }
  }
  frame(elapsed){
    if(this.transition){
      if((this.transition.age+=min(.08,elapsed))<.12)return
      this.changeIsland()
    }
    const a=this.orbital
    const dt=min(.08,elapsed)*(this.slow&&!a.shot ? .24 : 1)
    this.time+=dt
    if(!a.shot){
      this.move(min(.08,elapsed)*(this.slow ? .6 : 1))
      const {x,z}=this.pos
      if(max(abs(x),abs(z))>=HALF-.55){
        const dx=abs(x)>=abs(z)?Math.sign(x):0,dz=dx?0:Math.sign(z)
        this.jump(neighbor(this.place,dx,dz),dx,dz)
        return
      }
    }else this.thrust=false
    this.view(dt)
    this.sound.update(dt,this.camera.position,this.forward,this.slow&&!a.shot)
    this.ord.begin(this.time)
    this.sound.jet(!!this.thrust)
    if(this.thrust)this.ord.jet(this.camera.position,this.forward,this.time)
    if(!a.shot){
      if(a.aiming)a.targetMode(dt)
      else this.attack(dt)
    }
    this.advanceProjectiles(dt)
    a.update(a.shot?min(.25,elapsed):dt)
    this.ord.end()
    const substeps=Math.ceil(dt/.025)||1
    for(let i=0;i<substeps;i++)this.city.step(dt/substeps,this.well?.p)
    this.fx.update(dt,this.time,this.camera)
    this.city.view(a.shot?a.target:this.camera.position)
    this.birds.group.visible=this.prefs.birds&&!a.cinematic
    if(!a.shot)this.birds.update(dt,this.time,this.camera,this.travelSpeed)
    this.island.update(dt,this.time,this.camera)
    a.light(dt)
    const {sun,pos}=this
    if(Math.hypot(sun.target.position.x-pos.x,sun.target.position.z-pos.z)>20){
      sun.target.position.set(Math.round(pos.x/20)*20,0,Math.round(pos.z/20)*20)
      this.orbital.climate.set()
      this.city.changed=true
    }
    const diff=this.city.broken-this.scored
    if(diff>0){
      this.reward(diff)
      a.signal(diff)
      this.scored+=diff
      this.charge=min(2500,this.charge+diff)
      if(!this.ended&&this.city.down===this.city.towers.length){
        this.ended=true
        this.ui.toast('Skyline erased!',4)
        this.ui.tip(this.ui.touch?'Pause to rebuild the city':'Press R to rebuild the city',6)
      }
    }
    this.clears.update()
    if(this.clears.notice.length&&!a.shot&&!this.transition){
      const labels=this.clears.notice.splice(0)
      this.sound.event('reward',null,.82)
      this.ui.toast(labels.length===1?labels[0]+' 100%   +1 key':'Two districts cleared!   +2 keys',3.6)
      this.ui.tip(this.ui.touch?'Tap your cash to choose a power':'Open the shop with B to choose a power',5)
    }
    this.hit=max(0,this.hit-dt)
    this.comboTime-=dt
    if(this.comboTime<0)this.combo=0
    this.ui.tick(this,elapsed,this.tool?this.cool[this.tool]/this.coolSpan[this.tool]:0)
    this.shadowClock-=dt
    if(this.shadowClock<=0&&this.city.changed){
      this.renderer.shadowMap.needsUpdate=true;this.shadowClock=.12
      this.city.changed=false
    }
    const r=this.renderer
    this.ink.draw(r,this.scene,this.camera)
    if(!a.shot){r.clearDepth();r.render(this.rig.scene,this.rig.camera)}
  }
}
