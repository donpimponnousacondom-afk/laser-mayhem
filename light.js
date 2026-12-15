import {Color} from 'three'
import {forecast} from './climate.js'
import {setCityLight} from './blocks.js'
import {Flurries} from './flurries.js'

const lamps={
  golden:[0xffe2d4,0xb98dba,0xffdeb0,0xffc4a0,1.65,2.45,-152,126,107],
  day:   [0xfffaff,0xf4d8c6,0xfff5d5,0xbce9ff,1.72,2.45,72,218,87],
  night: [0x94b9ff,0x8d78ba,0xb4ceff,0x38467a,.94,.68,-105,155,-102],
  neon:  [0xb987ed,0xfc6aac,0x77e7ff,0x9c518e,1.05,.95,115,116,82]
}
const overcast=new Color(0xbfb5f5),stormBounce=new Color(0xb57aaa),stormSun=new Color(0xdbf8ff)
const cloud=new Color(0x6773a1),cold=new Color(0x2261b3),frost=new Color(0xb7d7e8)
export class Climate {
  constructor(g){
    this.g=g
    this.flurries=new Flurries(g.sector,g.island?.terrain)
    this.set()
  }
  set(){
    const g=this.g
    const {sky,weather}=forecast(g.place??{seed:'MAYHEM',x:0,z:0},g.prefs)
    this.sky=sky
    this.weather=weather
    const [,,,,,,x,y,z]=lamps[sky]
    if(g.sun){
      g.sun.position.copy(g.sun.target.position)
      g.sun.position.x+=x;g.sun.position.y+=y;g.sun.position.z+=z
      g.renderer.shadowMap.needsUpdate=true
    }
  }
  light(orbit,dt,preview=false){
    const g=this.g,{camera,scene,sun,hemi}=g
    const {sky,weather}=this
    const [top,bottom,key,haze,fill,beam]=lamps[sky]
    const space=orbit.space
    const local=weather==='storm'?1:weather==='rain'?.53:0
    const storm=preview?0:orbit.rain
    const wet=Math.max(storm,local)*(1-space)
    const snow=weather==='snow'?(1-storm)*(1-space):0
    const fog=weather==='fog'?(1-storm)*(1-space):0
    const time=g.time
    g.island.setSky(sky,snow,fog)
    setCityLight(sky,wet)
    this.flurries.update(time,camera,snow)
    orbit.storm.update(dt,time,camera,Math.max(storm,local),space,weather==='storm'||storm>.31)
    if(!preview)g.sound.storm(wet)
    const flash=orbit.storm.flash
    hemi.color.setHex(top).lerp(overcast,wet*.75).lerp(frost,snow*.31)
    hemi.groundColor.setHex(bottom).lerp(stormBounce,wet)
    sun.color.setHex(key).lerp(stormSun,wet*.85)
    hemi.intensity=fill*(1-.23*wet)+flash*.8
    sun.intensity=beam*(1-.58*wet-.4*fog-.24*snow)+flash*2.35
    scene.fog.color.setHex(haze).lerp(cloud,wet).lerp(frost,snow*.21).lerp(cold,space)
    scene.fog.near=70-15*wet-65*fog-47*snow+545*space
    scene.fog.far=317-82*wet-204*fog-117*snow+1050*space
    scene.background.copy(scene.fog.color)
    camera.far=1850;camera.near=.07+space*.45
    camera.updateProjectionMatrix()
  }
}
