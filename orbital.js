import * as T from 'three'
import {StrikeFX,boltPosition} from './strike.js'
import {Invasion} from './invasion.js'
import {Storm} from './storm.js'
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {min,max,sin,cos,random}=Math
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const clear=new T.Color(0xffc4a0),cloud=new T.Color(0x795683),cold=new T.Color(0x6a83af)
const skylight=new T.Color(0xffe2d4),bounce=new T.Color(0xb98dba),sunlight=new T.Color(0xffdeb0)
const overcast=new T.Color(0xbfb5f5),stormBounce=new T.Color(0xb57aaa),stormSun=new T.Color(0xdbf8ff)
export const SIGNAL=1200
export class Orbital {
  constructor(game){
    this.g=game
    this.fx=new StrikeFX(game.scene)
    this.preview=new T.Group()
    game.scene.add(this.preview)
    // The projected footprint stays legible even when a building hides the ground.
    for(const [inner,outer,opacity] of [[43.9,45,.8],[40,40.5,.57],[0,44,.075]]){
      const ring=new T.Mesh(new T.RingGeometry(inner,outer,96),new T.MeshBasicMaterial({
        color:0xffbd36,side:T.DoubleSide,transparent:true,opacity,depthTest:false,depthWrite:false,fog:false}))
      ring.rotation.x=-Math.PI/2;ring.renderOrder=90;this.preview.add(ring)
    }
    this.preview.visible=false
    this.target=V()
    this.waves=0
    this.prime()
  }
  prime(){
    this.delay=this.waves?145:78
    this.rest=this.waves?45:0
    this.combo=0;this.window=0
  }
  link(){
    const {sector,city,sound}=this.g
    this.invasion=new Invasion(sector,city,sound)
    this.storm=new Storm(sector,sound)
    city.invasion=this.invasion
    this.reset()
  }
  reset(){
    const g=this.g
    this.storm.reset()
    this.invasion.reset()
    this.fx.reset();this.preview.visible=false
    this.aiming=this.active=false
    this.rain=this.space=this.incoming=0
    this.shot=null
    g.city.orbit=false
    g.sound.resetStorm()
    this.prime()
  }
  cancel(){
    if(!this.aiming)return
    this.aiming=this.preview.visible=false
    this.fx.reset()
    this.g.ui.select(this.g.tool)
    this.g.input.tap=this.g.input.fire=false
    this.g.ui.tip('')
  }
  toggle(){
    const g=this.g
    if(this.shot||g.transition)return
    if(this.aiming){this.cancel();return}
    if(!g.career.strikes){
      g.ui.tip(this.active?'Bring down the saucers to earn a strike':'Chain 1,200 blocks to call the saucers',3)
      return
    }
    g.city.release()
    g.sound.laser(false);g.sound.event('wrist')
    g.bore=null;g.input.tap=g.input.fire=false
    this.aiming=true
    g.ui.toast('')
    g.ui.select(6)
    g.ui.tip('')
  }
  targetMode(dt){
    const g=this.g,{camera,forward,city,input}=g
    g.rig.update(dt,camera.aspect,6,0,0,g.speed,g.time,0)
    const d=city.trace(camera.position,forward,245)
    this.target.copy(camera.position).addScaledVector(forward,d>=245?92:d)
    this.target.y=.24
    this.valid=Math.max(Math.abs(this.target.x),Math.abs(this.target.z))<295
    this.preview.position.copy(this.target)
    this.preview.visible=this.valid
    if(this.valid)this.fx.update(dt,.4+g.time%1.5,this.target,camera)
    else this.fx.reset()
    if(!input.tap&&!input.fire)return
    input.tap=input.fire=false
    if(!this.valid){g.ui.tip('Aim over the island',1.8);return}
    if(!g.career.useStrike()){this.cancel();return}
    this.cancel()
    this.target.y=0
    this.shot={t:0,loss:0,before:city.broken,p:g.pos.clone(),from:camera.position.clone(),dir:forward.clone()}
    g.clearInputs();g.sound.jet(false);g.sound.event('siren')
    g.ui.tip('');g.ui.toast('')
    g.vel.set(0,0,0);g.kickback.set(0,0,0)
  }
  signal(blocks){
    if(this.busy||this.rest>0||this.g.career.strikes||!this.g.prefs.invasions)return
    this.combo+=blocks
    this.window=3.25
  }
  get busy(){return !!(this.active||this.incoming||this.shot)}
  get cinematic(){return !!this.shot&&this.shot.t>.68&&this.shot.t<8.5}
  get waveSize(){return this.waves%2?3:2}
  update(dt){
    const g=this.g
    if(this.shot){
      this.film(dt)
    }else if(!g.prefs.invasions){
      if(this.active||this.incoming){
        this.invasion.reset();this.active=false;this.incoming=0;this.prime()
      }
    }else if(this.active){
      this.invasion.update(dt,g.time,g.camera)
      if(this.invasion.done){
        this.active=false;this.waves++
        this.invasion.reset()
        this.prime()
        g.career.giveStrike()
        g.sound.event('reward')
        g.ui.toast('Orbital strike earned!',3)
        g.ui.tip(g.ui.touch?'Tap Orbital to raise the wrist terminal':'Press Q to raise your wrist terminal',6)
      }
    }else if(this.incoming>0){
      this.incoming=max(0,this.incoming-dt)
      if(!this.incoming){
        this.active=true
        this.invasion.start(g.camera,this.waveSize)
        g.ui.toast('UFO invasion!',1.4)
        g.ui.tip('Bring down the fleet to earn an orbital strike',4.5)
      }
    }else if(!g.career.strikes){
      this.rest=max(0,this.rest-dt)
      this.delay-=dt
      this.window-=dt
      if(this.window<=0)this.combo=0
      if(!this.rest&&(this.delay<=0||this.combo>=SIGNAL)){
        this.incoming=3
        this.combo=0
        g.ui.toast('Signal detected',1.95)
        g.ui.tip('Look up',2.2)
      }
    }
    const storm=this.active||this.incoming>0
    this.rain=T.MathUtils.clamp(this.rain+(storm?.44:-.36)*dt,0,1)
  }
  light(dt){
    const g=this.g,{camera,scene,sun,hemi}=g
    const a=this.rain,s=this.space
    this.storm.update(dt,g.time,camera,a,s)
    g.sound.storm(a)
    const flash=this.storm.flash
    hemi.color.copy(skylight).lerp(overcast,a)
    hemi.groundColor.copy(bounce).lerp(stormBounce,a)
    sun.color.copy(sunlight).lerp(stormSun,a)
    hemi.intensity=1.65-.38*a+flash*.8
    sun.intensity=2.45-1.42*a+flash*2.35
    scene.fog.color.copy(clear).lerp(cloud,a).lerp(cold,s)
    scene.fog.near=70-a*15+s*545
    scene.fog.far=317-a*82+s*1050
    scene.background.copy(scene.fog.color)
    camera.far=1850;camera.near=.07+s*.45
    camera.updateProjectionMatrix()
  }
  film(dt){
    const g=this.g,{camera:c,city}=g,m=this.shot
    const prev=m.t,t=m.t+=dt,target=this.target
    if(t>=2.4&&prev<2.4)g.sound.event('reentry')
    if(t>=5&&prev<5){
      m.before=city.broken
      city.blast(target,46,46,'kinetic')
      g.sound.event('kinetic')
      g.markGround(target)
    }
    if(t>=5)m.loss=city.broken-m.before
    if(t<.68){
      // A brief beat with the warning beacon still in first person.
      c.position.copy(m.from)
      c.lookAt(m.from.clone().add(m.dir))
    }else if(t<2.4){
      const u=smooth(.68,2.4,t)
      c.position.copy(target).add(V(103+42*u,139+81*u,127-37*u))
      c.lookAt(target)
      c.fov=65-10*u
    }else if(t<4.64){
      const p=boltPosition(target,t)
      const u=smooth(2.5,4.52,t)
      c.position.copy(p).add(V(26+21*u,19+38*u,67+15*u))
      c.lookAt(p.add(V(-9+9*u,26-18*u,-3)))
      c.fov=58+14*u
    }else if(t<8.5){
      const u=smooth(4.64,8.5,t),a=.57+u*.44
      const d=(119+19*u)*(c.aspect<1?1.32:1)
      c.position.copy(target).add(V(sin(a)*d,82+24*u,cos(a)*d))
      c.lookAt(target.clone().add(V(0,26-19*u,0)))
      c.fov=65+6*u
    }
    if(g.prefs.shake&&t>=5){
      const s=(1.8*Math.exp(-(t-5)*1.75)+.42*Math.exp(-(t-5)*.49))
      c.position.add(V(random()-.5,random()-.5,random()-.5).multiplyScalar(s*2))
      c.rotateZ((random()-.5)*.043*s)
      c.rotateX((random()-.5)*.038*s)
    }
    this.space=t>=2.4&&t<4.64?1-smooth(3.32,4.64,t):0
    const orbit=t>=.68&&t<4.64
    if(city.orbit!==orbit){city.orbit=orbit;city.focus.y=-1e4}
    c.updateProjectionMatrix();c.updateMatrixWorld()
    this.fx.update(dt,t,target,c)
    if(t>=8.5){
      this.shot=null;this.fx.reset();g.clearInputs();g.shake=.18
      g.ui.toast(m.loss?'Impact  •  '+m.loss.toLocaleString('en-US')+' blocks':'Ground zero',2.7)
    }
  }
}
