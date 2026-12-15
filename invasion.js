import * as T from 'three'

const {sin,cos,min,max,sqrt,PI}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
const TAU=PI*2, colors=[0x23ffe9,0xff55db,0xffbc28]
const cube=new T.BoxGeometry()
const ink=0x1d1b40, iron=0x484774, steel=0x9698cb, pearl=0xf6fcff
const mat=new T.Matrix4(), rot=new T.Quaternion(), euler=new T.Euler(), size=V(), mote=V(), tint=new T.Color()

// Bake the little square panels into one draw per moving part. The underside
// has its own reflected light so it stays readable against the storm clouds.
function panels(build){
  const pos=[],rgb=[],idx=[],point=V()
  build((x,y,z,w,h,d,c,lit=false,yaw=0)=>{
    const start=pos.length/3, a=cube.attributes
    for(let i=0;i<a.position.count;i++){
      point.fromBufferAttribute(a.position,i).multiply(size.set(w,h,d))
      pos.push(x+point.x*cos(yaw)+point.z*sin(yaw),y+point.y,z+point.z*cos(yaw)-point.x*sin(yaw))
      point.fromBufferAttribute(a.normal,i)
      tint.setHex(c)
      if(!lit)tint.multiplyScalar(.72+.28*point.y+.13*point.x-.07*point.z)
      rgb.push(tint.r,tint.g,tint.b)
    }
    for(const i of cube.index.array)idx.push(i+start)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(idx)
  return g
}
function disc(box,r,y,h,c,lit=false){
  for(let i=-r;i<=r;i++){
    const n=Math.floor(sqrt((r+.39)**2-i*i))
    box(0,y,i*.44,(2*n+1)*.44,h,.44,c,lit)
  }
}
function cockpit(box,accent){
  disc(box,3,-1.69,.2,accent,true)
  disc(box,5,-1.42,.37,ink)
  disc(box,6,-1.18,.21,steel)
  disc(box,8,-.94,.34,iron)
  disc(box,10,-.66,.25,steel)
  disc(box,11,0,1.15,ink)
  disc(box,10,.65,.36,steel)
  disc(box,8,.95,.27,pearl)
  disc(box,6,1.13,.25,ink)
  disc(box,5,1.38,.26,accent,true)
  disc(box,5,1.97,.94,0x126186)
  disc(box,4,2.63,.53,0x258ac2)
  disc(box,3,3.04,.36,0x87edff)
  disc(box,2,3.31,.19,pearl)
  // Cockpit glass, a tiny green pilot, and twin aerials.
  box(0,2.11,2.35,2.22,1.37,.18,0x083b61)
  box(0,2.05,2.53,1.45,.82,.22,0x99fc43,true)
  box(0,2.53,2.52,1.03,.22,.21,0xc3ff63,true)
  for(const s of [-1,1]){
    box(s*.4,2.12,2.68,.37,.45,.12,ink)
    box(s*.45,2.23,2.76,.13,.14,.08,pearl,true)
    box(s*.82,2.19,2.53,.21,.23,.26,0x99fc43,true)
    box(s*.69,2.69,2.42,.12,.43,.12,0x99fc43,true)
    box(s*.69,2.96,2.42,.24,.21,.22,0xc3ff63,true)
    box(s*2.9,1.22,0,.33,.24,.36,iron)
    box(s*2.9,1.85,0,.095,1.23,.1,pearl)
    box(s*2.9,2.53,0,.32,.32,.32,accent,true)
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    box(sin(a)*3.19,-1.15,cos(a)*3.19,.51,.28,.66,ink,false,a)
    box(sin(a)*3.19,-1.32,cos(a)*3.19,.34,.11,.44,accent,true,a)
  }
}
function turbine(box,accent){
  for(let i=0;i<48;i++){
    const a=TAU*i/48, x=sin(a),z=cos(a)
    const plate=(r,y,w,h,d,c,lit)=>box(r*x,y,r*z,w,h,d,c,lit,a)
    plate(4.98,0,.68,1.1,1.04,i%4?iron:steel)
    plate(5.11,.48,.65,.26,.92,i%4?steel:pearl)
    plate(5.12,-.46,.65,.22,.91,i%4?steel:pearl)
    plate(5.53,0,.71,.46,.21,ink)
    plate(5.67,0,.63,.24,.13,accent,true)
    if(i%4===0){
      plate(5.71,0,.88,.79,.34,accent,true)
      plate(5.92,0,.56,.47,.12,pearl,true)
    }
  }
}

function beam(color){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{t:{value:0},tint:{value:new T.Color(color)}},
    vertexShader:`
      varying vec2 uv0;
      void main(){
        uv0=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      uniform vec3 tint;
      uniform float t;
      void main(){
        float height=uv0.y;
        float stripes=pow(max(0.,cos(uv0.x*75.398-t*.8)),8.);
        float pulse=smoothstep(.89,1.,fract(height*3.-t*.62));
        float a=(.13+.48*height*height+.13*stripes+.29*pulse);
        gl_FragColor=vec4(mix(tint,vec3(1.),.29*pulse+.3*height),a);
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(new T.CylinderGeometry(1.38,4.42,1,24,1,true),material)
}

function makeShip(index){
  const color=colors[index],rig=new T.Group(),hull=new T.Group()
  const finish=new T.MeshBasicMaterial({vertexColors:true})
  const cabin=new T.Mesh(panels(b=>cockpit(b,color)),finish)
  const rim=new T.Mesh(panels(b=>turbine(b,color)),finish)
  const shaft=beam(color)
  const halo=new T.Mesh(new T.RingGeometry(3.84,4.5,32),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,color
  }))
  halo.rotation.x=-PI/2
  const glow=new T.Mesh(new T.SphereGeometry(1,24,12),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(color)},flash:{value:0}},
    vertexShader:`
      varying float edge;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        edge=1.-abs(dot(normalize(normalMatrix*normal),normalize(p.xyz)));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float edge;
      uniform vec3 tint;
      uniform float flash;
      void main(){
        gl_FragColor=vec4(mix(tint,vec3(1.),flash),(.12+flash*.72)*(.25+edge*edge));
        #include <colorspace_fragment>
      }`
  }))
  glow.scale.set(6.52,3.21,6.52)
  glow.position.y=.36
  hull.add(cabin,rim,glow)
  rig.add(hull,shaft,halo)
  return {rig,hull,rim,glow,shaft,halo,finish,color,p:rig.position,goal:V(),hover:V(),v:V(),index,maxHp:100}
}

// Intersect the wide rim and raised cockpit separately. The small extra
// margin keeps shots near a rotating lamp fair on a phone screen.
function contact(o,d,p,h,r,y){
  const scale=r/h,dx=o.x-p.x,dy=(o.y-p.y-y)*scale,dz=o.z-p.z,vy=d.y*scale
  const a=d.x*d.x+vy*vy+d.z*d.z,b=dx*d.x+dy*vy+dz*d.z,c=dx*dx+dy*dy+dz*dz-r*r
  if(c<=0)return 0
  const det=b*b-a*c
  return b>=0||det<0?Infinity:(-b-sqrt(det))/a
}

export class Invasion {
  constructor(scene,city,sound){
    this.city=city;this.sound=sound
    this.group=new T.Group()
    this.group.name='Saucer patrol'
    scene.add(this.group)
    this.pool=[];this.ships=[];this.bits=[];this.anchor=V()
    this.sparks=new T.InstancedMesh(cube,new T.MeshBasicMaterial(),320)
    this.sparks.frustumCulled=false
    this.group.add(this.sparks)
    this.reset()
  }
  reset(){
    this.ships.length=this.bits.length=this.sparks.count=0
    this.group.visible=false
    for(const s of this.pool)s.rig.visible=false
    this.done=false;this.remaining=0;this.age=0;this.tail=0
  }
  start(camera,count=3){
    this.reset()
    this.group.visible=true
    for(let i=0;i<min(count,3);i++){
      if(!this.pool[i]){
        this.pool[i]=makeShip(i)
        this.group.add(this.pool[i].rig)
      }
      const s=this.pool[i]
      this.ships.push(s)
      s.rig.visible=true
      s.hp=s.maxHp;s.flash=s.cool=s.fall=0
      s.finish.color.setHex(0xffffff)
      s.hull.rotation.set(0,0,0)
      s.rim.rotation.y=0;s.v.set(0,0,0)
    }
    this.remaining=this.ships.length
    this.formation(camera)
    for(const s of this.ships)s.hover.copy(s.goal)
    this.update(0,0,camera)
    this.sound.event('saucer',this.ships[0].p)
  }
  formation(camera){
    const eye=this.anchor.copy(camera.position)
    const dir=V(0,0,-1).applyQuaternion(camera.quaternion)
    const yaw=Math.atan2(dir.x,-dir.z),portrait=camera.aspect<.94
    const base=portrait?34:27
    // Choose lanes in front of the player. A street-level launch should
    // favour a nearby gap over hiding a saucer behind the nearest facade.
    const nearby=this.city.towers?.filter(b=>b.cells.length&&Math.abs(b.lot[0]-eye.x)<60&&Math.abs(b.lot[1]-eye.z)<60)||[]
    const assigned=[],probe=V()
    for(const s of this.ships){
      if(!s.hp)continue
      const side=this.ships.length===2?(s.index?1:-1):[0,-1,1][s.index]
      const angle=side*(portrait?.21:.49)*(this.ships.length===2?.62:1)
      const lift=max(4,5+dir.y*22)+(side?(portrait?11:5):0)
      let best=Infinity
      for(const depth of [base,base-6,base+9,base+16,23,19,14])for(const offset of [0,.08,-.08,.12,-.12,.19,-.19,.42,-.42,.65,-.65,.83,-.83,1.4,-1.4]){
        const a=yaw+angle+offset,x=eye.x+depth*sin(a),z=eye.z-depth*cos(a)
        let y=eye.y+lift
        for(const b of nearby){
          const dx=x-b.lot[0],dz=z-b.lot[1],box=b.bounds
          if(box.distanceToPoint(probe.set(dx,0,dz))<5.4)y=max(y,box.max.y+5)
        }
        let score=(y-eye.y-lift)*2+Math.abs(offset)*20+Math.abs(depth-base)*.46
        score+=max(0,Math.abs(angle+offset)-(portrait?.248:.64))*215
        score+=max(0,(y-eye.y)/depth-.58-dir.y)*68
        for(const other of assigned){
          const dist=Math.hypot(x-other.x,y-other.y,z-other.z)
          score+=max(0,13-dist)*13
          const gap=Math.hypot((x-eye.x)/depth-(other.x-eye.x)/other.d,(z-eye.z)/depth-(other.z-eye.z)/other.d,(y-eye.y)/depth-(other.y-eye.y)/other.d)
          score+=max(0,.39-gap)*120
        }
        if(score>=best)continue
        for(let i=1;i<depth;i++){
          const f=i/depth
          if(this.city.solid?.(eye.x+(x-eye.x)*f,eye.y+(y-eye.y)*f,eye.z+(z-eye.z)*f)){
            score+=100;break
          }
        }
        if(score<best){best=score;s.goal.set(x,y,z);s.depth=depth}
      }
      assigned.push({x:s.goal.x,y:s.goal.y,z:s.goal.z,d:s.depth})
    }
  }
  trace(origin,dir,maxDistance=Infinity){
    let d=Infinity
    for(const s of this.ships)if(s.hp){
      d=min(d,contact(origin,dir,s.p,2.04,6.25,0),contact(origin,dir,s.p,1.6,2.96,2))
    }
    return d<maxDistance?d:Infinity
  }
  blast(point,r,kind){
    if(kind==='ufo')return 0
    let hits=0
    for(const s of this.ships){
      if(!s.hp)continue
      const dx=point.x-s.p.x,dy=point.y-s.p.y,dz=point.z-s.p.z
      if((dx*dx+dz*dz)/(r+6.32)**2+dy*dy/(r+2.18)**2>1&&
        (dx*dx+dz*dz)/(r+3)**2+(dy-2)**2/(r+1.67)**2>1)continue
      const damage=kind==='laser'?10:kind==='saw'?8:kind==='gravity'&&r<9?7:r>9?100:52
      s.hp=max(0,s.hp-damage)
      s.flash=1;hits++
      if(s.hp){
        if(s.cool<=0){this.sound.event('shield',s.p);s.cool=.19}
        this.burst(point,6,s.color,5)
      }else{
        this.remaining--
        this.sound.event('down',s.p)
        this.burst(s.p,29,s.color,12)
        s.v.set(5*cos(2.1*s.index),1.5,5*sin(2.1*s.index))
      }
    }
    return hits
  }
  burst(p,n,color,speed){
    for(let i=0;i<n&&this.bits.length<320;i++){
      const a=i*2.4,r=speed*(.3+Math.random()*.7)
      this.bits.push({p:p.clone(),v:V(sin(a)*r,r*(Math.random()*1.5-.22),cos(a)*r),
        color:[color,0xffffff,0xffb620,0xff6527][i%4],life:.34+Math.random()*.58,k:speed*.038,a})
    }
  }
  crash(s,dt){
    s.fall+=dt
    s.v.y-=34*dt
    s.hull.rotation.z+=dt*(2.1+s.fall)
    s.hull.rotation.x+=dt*1.1
    s.hull.rotation.y+=dt*4.6
    s.shaft.visible=s.halo.visible=s.glow.visible=false
    // Sample the descent at sub-voxel intervals even on a slow frame.
    const steps=max(1,Math.ceil(s.v.length()*dt/.75))
    for(let i=0;i<steps;i++){
      s.p.addScaledVector(s.v,dt/steps)
      if(s.p.y>1.3&&!this.city.solid?.(s.p.x,s.p.y-1.6,s.p.z))continue
      s.rig.visible=false
      this.burst(s.p,70,s.color,18)
      this.city.blast(s.p.clone(),8.5,26,'ufo')
      return
    }
    this.burst(s.p,2,0xff360a,7)
  }
  update(dt,time,camera){
    if(!this.ships.length||this.done)return
    this.age+=dt
    const moved=camera.position.distanceTo(this.anchor)
    if(moved>14&&this.remaining)this.formation(camera)
    const mesh=this.sparks
    mesh.count=0
    let visible=0
    for(const s of this.ships){
      if(!s.rig.visible)continue
      const i=s.index,w=time*1.38+i*2.24
      s.flash=max(0,s.flash-dt*6.7);s.cool-=dt
      s.rim.rotation.y+=dt*(s.hp?1.54:8)
      s.finish.color.setRGB(1+s.flash*2,1+s.flash*1.5,1+s.flash)
      if(!s.hp){
        this.crash(s,dt)
      }else{
        const t=max(0,1-(this.age-i*.16)/1.83)
        if(moved>80)s.hover.copy(s.goal)
        else s.hover.lerp(s.goal,1-Math.exp(-dt*3.4))
        s.p.set(sin(w)*.87,.63*sin(w*1.29)+(44+i*7)*min(1,t)**3,.63*cos(w)).add(s.hover)
        s.hull.rotation.set(.124+.058*sin(w)+.075*s.flash,Math.atan2(camera.position.x-s.p.x,camera.position.z-s.p.z),.067*cos(w),'YXZ')
        s.glow.visible=true
        s.glow.material.uniforms.flash.value=s.flash
        s.shaft.visible=s.halo.visible=true
        const height=max(.1,s.p.y-1.51)
        s.shaft.material.uniforms.t.value=time+i
        s.shaft.scale.set(1,height,1)
        s.shaft.position.y=-1.52-height/2
        s.halo.position.y=.13-s.p.y
        s.halo.scale.setScalar(.9+.1*sin(time*4))
        s.halo.material.opacity=.58+.23*sin(w*3)
        // Pixel-sized motes spiral up the tractor field into the collector.
        for(let j=0;j<13;j++){
          const f=(j/13+time*.34)%1, a=2.4*j+w*1.3, r=3.7-2.8*f
          const k=(j%3===0?.34:.17)*sin(PI*f)
          rot.setFromEuler(euler.set(a,w,a*2))
          mat.compose(mote.set(s.p.x+r*cos(a),height*f,s.p.z+r*sin(a)),rot,size.setScalar(k))
          mesh.setColorAt(mesh.count,tint.setHex(j%3?s.color:pearl))
          mesh.setMatrixAt(mesh.count++,mat)
        }
      }
      if(s.rig.visible)visible++
    }
    for(let i=this.bits.length-1;i>=0;i--){
      const b=this.bits[i]
      b.life-=dt
      if(b.life<=0){this.bits.splice(i,1);continue}
      b.v.y-=dt*21
      b.p.addScaledVector(b.v,dt)
      if(mesh.count>=mesh.instanceMatrix.count)continue
      rot.setFromEuler(euler.set(time*7,b.a,time*3+b.a))
      const k=b.k*min(1,b.life*3)
      mesh.setColorAt(mesh.count,tint.setHex(b.color))
      mesh.setMatrixAt(mesh.count++,mat.compose(b.p,rot,size.set(k,k,k*1.45)))
    }
    if(mesh.count){
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
    if(!visible&&(this.tail+=dt)>.92){
      this.done=true;this.group.visible=false
    }
  }
}
