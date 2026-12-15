import * as T from 'three'

// Roof terraces and chimneys. The second coordinate is the top of the
// supporting voxel. A falling section leaves an empty cell at that address.
const roosts = [
  [-18.32,29,22.94,.5],       // Flamingo, facing the starting deck
  [50,29,55,-1.2],       // Marina
  [-48,29,61,1.33],      // Seafoam
  [-129,30,-159,-.8],    // Royal Lodge
  [-126,27,-234,.13],    // Royal Observatory
  [230,29,22,-.92],      // Port Foundry
  [19,17,201,.33],       // Sky Marina
  [-49,20,276,1.94],     // East Palms
  [-263,15,61,1.21],     // East Keep
  [-169,15,119,-2.36],   // West Keep
  [90,22,-234,-1]        // North Observatory
]
const {sin,cos,min,max,PI}=Math
const random=()=>Math.random()
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const white=0xfffdf5, frost=0xe1eeff, silver=0xacbdd6, slate=0x657d9c,
  ink=0x192036, orange=0xff8616, gold=0xffbb22, dark=0x7d3115, red=0xff4326
const cube=new T.BoxGeometry()
const color=new T.Color(), pos=vec(), dim=vec(), rot=new T.Quaternion(), angle=new T.Euler()
const mat=new T.Matrix4(), local=new T.Matrix4(), pivot=new T.Matrix4()
const forward=vec(), right=vec(), up=vec(), goal=vec(), diff=vec(), next=vec()

// Each moving part is one vertex-coloured mesh, instanced across the flock.
function model(build) {
  const p=[],n=[],c=[],idx=[]
  build((x,y,z,w,h,d,tint,rx=0,ry=0,rz=0)=>{
    const start=p.length/3, a=cube.attributes
    color.setHex(tint)
    rot.setFromEuler(angle.set(rx,ry,rz,'YXZ'))
    for(let i=0;i<a.position.count;i++){
      pos.fromBufferAttribute(a.position,i).multiply(dim.set(w,h,d)).applyQuaternion(rot)
      p.push(pos.x+x,pos.y+y,pos.z+z)
      pos.fromBufferAttribute(a.normal,i).applyQuaternion(rot)
      n.push(pos.x,pos.y,pos.z)
      c.push(color.r,color.g,color.b)
    }
    for(const i of cube.index.array)idx.push(i+start)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(idx)
  return g
}

function nest(b) {
  // Three interleaving coils of driftwood with grass between the sticks.
  b(0,.27,0,2.52,.54,2.54,0x85502e)
  b(0,.56,0,2.86,.24,2.86,0xd78e33)
  const reeds=[0xd87920,0xffbb40,0x9a4920,0xffd770,0xb56127]
  for(let i=0;i<36;i++){
    const layer=Math.floor(i/12),a=i*PI/6+layer*.21
    const radius=1.55+layer*.24
    b(radius*sin(a),.24+.32*layer,radius*cos(a),1.27+.14*layer,.413,.382,
      reeds[(3*i+layer)%5],0,a,.115*sin(i*7.18))
    if(layer===2){
      b(2.16*sin(a),.967,2.16*cos(a),1.71,.135,.173,reeds[(i+2)%5],0,a+.3,.23*cos(i*5))
      if(i%3)b(2.05*sin(a),1.12,2.05*cos(a),.16,.093,.82,0xffd358,-.46,a+.64)
    }
  }
  for(const [x,z,r,tint,spot] of [[-.95,.53,.9,0xadecf5,0x3798bf],[.07,1.03,1,0xfff3cf,0xda7946],[1.08,.38,.84,0x99eee4,0x389da1]]){
    b(x,1.21,z,.91*r,1.15*r,.88*r,tint)
    b(x,1.83*r+.09,z,.67*r,.34*r,.68*r,tint)
    b(x,2*r+.12,z,.42*r,.118*r,.43*r,tint)
    b(x-.161*r,1.49*r+.06,z+.443*r,.139,.135,.024,spot)
    b(x+.137*r,1.28*r+.09,z+.444*r,.196,.134,.023,spot)
    b(x+.091*r,1.674*r+.129,z+.34*r,.109,.115,.043,spot)
  }
}

function gull(b,perched) {
  // Forward is local +Z. The tail and orange webbed feet trail the belly.
  b(0,-.076,-.26,.89,.76,1.4,frost)
  b(0,-.132,-.04,1.02,.58,1.06,white)
  b(0,-.402,-.143,.71,.24,.89,frost)
  b(0,.16,-.813,.773,.34,.86,silver,-.16)
  b(0,.09,-1.21,.69,.19,.61,frost,.22)
  for(const s of [-1,1]){
    b(.21*s,.129,-1.406,.266,.144,.49,slate,.24,-s*.13)
    if(perched){
      b(.47*s,-.013,-.378,.247,.537,1.28,silver,.06)
      b(.53*s,-.073,-.773,.16,.315,.835,slate,.055)
      b(.531*s,-.114,-1,.144,.21,.53,ink)
      b(.223*s,-.571,.054,.096,.378,.1,orange)
      b(.223*s,-.74,.139,.318,.118,.482,orange)
    }else{
      b(.183*s,-.35,-.856,.107,.116,.581,orange)
      b(.183*s,-.337,-1.13,.263,.083,.224,gold)
    }
  }
  // Square cheeks, glossy eyes and an unruly crest.
  b(0,.186,.333,.932,.779,.788,white)
  b(0,.554,.298,.766,.208,.643,white)
  b(0,.67,.062,.243,.122,.434,white,.24)
  b(-.131,.719,-.07,.142,.094,.36,frost,.32,-.31)
  b(.091,.689,.077,.136,.083,.327,frost,.15,.37)
  b(0,-.125,.321,.794,.299,.674,white)
  for(const s of [-1,1]){
    b(.416*s,.084,.524,.179,.269,.408,white)
    b(.263*s,.342,.734,.21,.267,.083,ink)
    b(.26*s-.035,.416,.783,.075,.075,.021,0xffffff)
    b(.26*s+.036,.267,.779,.052,.04,.019,0x6daee3)
    b(.37*s,.093,.73,.179,.071,.04,perched?0xffbe87:0xff6941)
    if(!perched){
      b(.258*s,.486,.787,.435,.103,.096,ink,0,0,s*.389)
    }
  }
  b(0,.082,.918,.517,.212,.517,gold)
  b(0,.053,1.202,.42,.172,.158,orange)
  b(0,-.021,1.256,.326,.137,.106,perched?orange:red)
  b(0,-.049,.921,.424,.057,.418,dark)
  for(const s of [-1,1])b(.14*s,.183,.862,.057,.023,.082,dark)
  if(perched)b(0,-.106,.943,.446,.09,.455,orange)
}

function wing(b) {
  b(.422,0,-.126,.905,.18,.654,silver)
  b(.453,.078,.099,.882,.148,.269,frost)
  b(.373,-.067,-.416,.725,.127,.254,slate)
  for(let i=0;i<3;i++)b(.16+.224*i,-.041,-.528,.214,.105,.231,frost)
}
function tips(b) {
  b(.343,.003,-.065,.76,.133,.552,slate,0,.227)
  b(.328,.043,.115,.693,.128,.199,silver,0,.194)
  for(let i=0;i<4;i++){
    const z=.067-i*.183, x=.724-.111*i
    b(x,0,z,.912-.111*i,.104,.18,ink,0,.24+i*.034)
    b(1.184-.164*i,.004,z-.113,.153,.102,.164,white,0,.24+i*.034)
  }
}

function batch(scene,name,geometry,capacity,material) {
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.frustumCulled=false
  mesh.count=0
  mesh.name=name
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return mesh
}
function add(mesh,matrix) {
  mesh.setMatrixAt(mesh.count++,matrix)
}

// Intersect the actual nest bowl and bird separately, including a little
// forgiveness at wingtips. Never shadow a nearer hit in the city trace.
function contact(o,d,p,r,h=r) {
  const x=o.x-p.x,y=(o.y-p.y)*r/h,z=o.z-p.z,dy=d.y*r/h
  const a=d.x*d.x+dy*dy+d.z*d.z,b=x*d.x+y*dy+z*d.z,c=x*x+y*y+z*z-r*r
  if(c<=0)return 0
  const det=b*b-a*c
  return b>=0||det<0?Infinity:(-b-Math.sqrt(det))/a
}

// Choose a broad roof near each original roost on generated islands. Check
// the whole skyline so a missing lot cannot start a phantom attack.
function rooftops(city){
  if(!city.seed)return roosts
  const used=new Set()
  return roosts.map(([x,_,z,yaw])=>{
    let tower,dist=Infinity
    for(const b of city.towers){
      const d=(b.lot[0]-x)**2+(b.lot[1]-z)**2
      if(d<dist&&!used.has(b)){tower=b;dist=d}
    }
    used.add(tower)
    const heights=new Int16Array(23*23)
    for(const i of tower.cells)heights[i%529]=Math.floor(i/529)+1
    let best=-Infinity,slot
    for(let i=0;i<529;i++)if(heights[i]){
      let score=heights[i]*.32+Math.floor(i/23)*.1
      for(const offset of [1,-1,23,-23,22,-22,24,-24])
        score+=heights[i+offset]===heights[i]?4:heights[i+offset]>heights[i]?-12:0
      if(score>best){best=score;slot=i}
    }
    return [tower.lot[0]+slot%23-11,heights[slot],tower.lot[1]+Math.floor(slot/23)-11,yaw]
  })
}

export class Birds {
  constructor(scene,city,sound,ui){
    this.city=city
    this.sound=sound
    this.ui=ui
    this.nests=rooftops(city).map(([x,y,z,yaw],i)=>({
      base:vec(x,y,z), bowl:vec(x,y+.94,z),
      bird:vec(x-.57*sin(yaw),y+2.181,z-.57*cos(yaw)),yaw,phase:i*3.79
    }))
    this.flock=[]
    this.bits=[]
    this.eye=vec(8,24.7,69)
    this.group=new T.Group()
    this.group.name='Rooftop gulls'
    scene.add(this.group)
    const coat=new T.MeshLambertMaterial({vertexColors:true})
    const part=(name,build,n=8)=>batch(this.group,name,model(build),n,coat)
    this.bowls=part('Driftwood and eggs',nest,roosts.length)
    this.idle=part('Guardians',b=>gull(b,true),roosts.length)
    this.body=part('Gulls',b=>gull(b,false))
    this.arms=part('Wings',wing,16)
    this.tips=part('Flight feathers',tips,16)
    this.bill=part('Chattering beaks',b=>{
      b(0,0,.247,.446,.093,.495,orange)
      b(0,.048,.224,.358,.027,.421,red)
    })
    this.alert=part('Alarm',b=>{
      b(0,.102,0,.161,.428,.14,red)
      b(0,-.259,0,.162,.157,.14,red)
      b(0,.102,-.066,.242,.51,.092,white)
      b(0,-.259,-.066,.237,.233,.092,white)
    })
    this.feathers=batch(this.group,'Feathers and straw',cube,180,new T.MeshLambertMaterial())
    this.enabled=true
    this.reset()
  }
  enable(on=true){
    if(this.enabled===on)return
    this.enabled=this.group.visible=on
    if(!on&&this.flock.some(g=>!g.flee)){
      this.ui.tip('',0)
      this.ui.toast('',0)
    }
    this.clear()
    // Re-enabling after a roof was lost is safe. Don't punish the player
    // for demolition while the option was switched off.
    for(const n of this.nests)if(!this.supported(n))n.gone=true
  }
  clear(){
    this.flock.length=this.bits.length=0
    this.wait=this.flap=this.call=0
    this.dive=null
    for(const mesh of this.group.children)mesh.count=0
  }
  reset(){
    this.clear()
    for(const n of this.nests)n.gone=false
  }
  supported(n){
    const p=n.base
    return this.city.solid(p.x,p.y-.5,p.z)
  }
  trace(origin,direction,maxDistance=Infinity){
    if(!this.enabled)return Infinity
    let d=Infinity
    for(const n of this.nests)if(!n.gone){
      d=min(d,contact(origin,direction,n.bowl,2.34,1.11),contact(origin,direction,n.bird,1.23))
    }
    for(const g of this.flock)if(!g.flee&&g.age>.32&&g.visible){
      d=min(d,contact(origin,direction,g.p,max(.48,g.scale*(this.ui.touch?1.32:1.04))))
      for(const wing of g.wings)d=min(d,contact(origin,direction,wing,g.scale*.54))
    }
    return d<maxDistance?d:Infinity
  }
  blast(point,r,kind){
    if(!this.enabled)return
    for(const g of this.flock){
      if(g.flee||g.age<=.32)continue
      if(g.p.distanceToSquared(point)<=(r+1.32*g.scale+.23)**2||
        (g.visible&&g.wings.some(p=>p.distanceToSquared(point)<=(r+g.scale*.55)**2)))this.dismiss(g,true)
    }
    for(const n of this.nests){
      if(n.gone)continue
      const {x,y,z}=n.bowl,dy=(point.y-y)/(r+1.12)
      if(((point.x-x)**2+(point.z-z)**2)/(r+2.35)**2+dy*dy<1.002||
        point.distanceToSquared(n.bird)<(r+1.28)**2)this.disturb(n)
    }
  }
  disturb(n){
    n.gone=true
    this.burst(n.bowl,32,true)
    const active=this.flock.filter(g=>!g.flee).length
    const slots=min(4,8-this.flock.length,5-active)
    for(let i=0;i<slots;i++){
      const side=i%2?1:-1
      const p=n.bird.clone()
      if(i)p.add(vec(side*(2+i),.5+i*1.6,-i*1.32))
      this.flock.push({
        p,side,age:0,run:0,phase:random()*6.28,scale:i?1:1.54,
        slot:i,cool:.84+.34*i,dive:0,wings:[vec(),vec(),vec(),vec()],
        v:vec(side*(9+i*2),12+i*2,cos(i*4.2)*9),
        limit:12+min(5,this.eye.distanceTo(p)/31)
      })
    }
    if(!slots)return
    this.sound.event('gull',n.bird)
    this.call=1.3
    if(!active){
      this.wait=1.03
      this.ui.toast('Angry gulls incoming!',2.1)
      this.ui.tip('Run or shoot to shake them off',5)
    }
  }
  dismiss(g,hit){
    g.flee=1.33
    if(this.dive===g){this.dive=null;this.wait=.48}
    if(hit){
      this.burst(g.p,17,false)
      this.sound.event('flap',g.p)
    }
    g.v.set(g.side*12,15+random()*5,random()*14-7)
    if(!this.flock.some(b=>!b.flee)){
      this.ui.tip('',0)
      this.ui.toast(hit?'Flock scattered!':'Lost the gulls!',1.25)
    }
  }
  burst(p,count,straw){
    for(let i=0;i<count&&this.bits.length<180;i++){
      const a=i*2.39, r=straw?2:.36
      const tint=straw?[0xffcf6b,0xb15b24,0xfff3cf,0x844022][i%4]:[frost,white,silver,white,ink][i%5]
      this.bits.push({
        p:p.clone().add(vec(r*sin(a),random()*.43,r*cos(a))),
        v:vec(7*sin(a),1+random()*7,7*cos(a)),a,tint,
        ttl:.62+random()*.81,size:(straw?.61:.3)*(.64+random()*.73)
      })
    }
  }
  drawBits(dt,time){
    const mesh=this.feathers
    for(let i=this.bits.length-1;i>=0;i--){
      const b=this.bits[i]
      b.ttl-=dt
      if(b.ttl<=0){this.bits.splice(i,1);continue}
      b.v.y-=dt*10
      b.v.multiplyScalar(Math.exp(-dt*1.75))
      b.p.addScaledVector(b.v,dt)
      b.p.x+=sin(time*7+b.a)*dt
      if(b.p.distanceToSquared(this.eye)<.49)continue
      const s=b.size*min(1,b.ttl*3)
      dim.set(s,s*.28,s*.12)
      rot.setFromEuler(angle.set(time*7+b.a,b.a,time*5+b.a))
      mesh.setColorAt(mesh.count,color.setHex(b.tint))
      add(mesh,mat.compose(b.p,rot,dim))
    }
    if(mesh.count)mesh.instanceColor.needsUpdate=true
  }
  // Pursuit is in world space. Alternating high and low passes give the
  // player time to track a gull before it dives into the reticle.
  chase(g,dt,time,speed){
    g.age+=dt
    g.cool-=dt
    const dist=g.p.distanceTo(this.eye)
    g.run=max(0,g.run+dt*(min(24,speed)-5))
    if(g.run>10+g.slot*1.65||g.age>g.limit){
      this.dismiss(g,false)
      return
    }
    const s=g.side, w=time*2.7+g.phase
    let diving=this.dive===g
    if(!this.dive&&this.wait<=0&&g.cool<=0&&dist<16&&diff.subVectors(g.p,this.eye).dot(forward)>.28*dist){
      this.dive=g
      diving=true
      g.dive=0
      this.sound.event('flap',g.p)
      this.flap=.58
    }
    if(g.age>.32+g.slot*.054){
      const offset=sin(w)*.47
      const high=g.slot>=2
      let z=(high?10.4:7.55)+cos(w*.71)
      let x=(high?.66:.41)*s+offset*.244
      let y=(high?.47:.09)+sin(w*1.37)*.149
      if(diving){
        g.dive+=dt
        const lunge=min(1,g.dive/.53)
        z=7-5.31*lunge
        x=s*(.38-.36*lunge)
        y=.29-.295*lunge
      }
      goal.copy(this.eye).addScaledVector(forward,z)
        .addScaledVector(right,z*this.halfWidth*x)
        .addScaledVector(up,z*this.halfHeight*y)
      if(!diving&&dist>15){
        goal.addScaledVector(right,s*min(8,dist*.19)*cos(w*.59))
        goal.y+=min(7,dist*.18)
      }
      goal.y=max(1.11,goal.y)
      const delta=diff.subVectors(goal,g.p)
      const rate=diving?19:dist>15?3.7:7
      delta.multiplyScalar(rate).clampLength(0,diving?24:min(52,13+dist*.45))
      g.v.lerp(delta,1-Math.exp(-dt*(diving?24:7)))
    }
    next.copy(g.p).addScaledVector(g.v,dt)
    if(this.city.solid(next.x,next.y,next.z)){
      // Break off a dive into cover and climb above the obstructing ledge.
      next.copy(g.p)
      next.y+=dt*13
      g.v.y=13
      if(diving){this.dive=null;g.cool=1.6;this.wait=.45}
    }
    g.p.copy(next)
    if(this.dive===g){
      const along=diff.subVectors(g.p,this.eye).dot(forward)
      const centered=along>0&&diff.addScaledVector(forward,-along).lengthSq()<.59
      if((along<2.31&&centered)||g.dive>.92){
        if(along<2.31&&centered&&!this.city.solid((g.p.x+this.eye.x)*.5,(g.p.y+this.eye.y)*.5,(g.p.z+this.eye.z)*.5)){
          this.sound.event('peck')
          this.ui.peck()
          this.burst(g.p,5,false)
        }
        g.v.copy(right).multiplyScalar(s*14).addScaledVector(up,8).addScaledVector(forward,11)
        g.cool=2.85
        this.dive=null
        this.wait=1.12
      }
    }else if(dist<8&&this.flap<=0){
      this.sound.event('flap',g.p)
      this.flap=1.18
    }
    if(dist<16&&this.call<=0){
      this.sound.event('gull',g.p)
      this.call=2.12+random()
    }
  }
  drawGull(g,time,camera){
    const d=g.p.distanceTo(this.eye)
    g.visible=d>=.58&&d<=282
    if(!g.visible)return
    const t=time*23+g.phase, wave=sin(t)
    const dive=g===this.dive
    const target=g.flee?g.v:diff.subVectors(this.eye,g.p)
    const yaw=Math.atan2(target.x,target.z)+(dive||g.flee?0:.253*sin(t*.126))
    const pitch=-Math.atan2(target.y,Math.hypot(target.x,target.z))
    const roll=g.flee?g.side*.73:sin(t*.19)*.177
    // Keep feathers out of the near plane and leave a margin around the
    // bird even at phone aspect ratios and maximum zoom.
    g.scale=min(1.11+max(0,.57-g.age),d*min(this.halfHeight*.4,this.halfWidth*.356))
    if(g.flee)g.scale*=min(1,g.flee*3)
    rot.setFromEuler(angle.set(pitch,yaw,roll,'YXZ'))
    mat.compose(g.p,rot,dim.setScalar(g.scale))
    add(this.body,mat)
    local.makeRotationX(.1+.17*(1+sin(t*.85))+(dive?.37:0)).setPosition(0,-.077,.687)
    add(this.bill,local.premultiply(mat))
    for(const s of [-1,1]){
      const flap=.21+.86*wave
      pivot.makeRotationFromEuler(angle.set(.18+.21*sin(t-.81),0,s*flap+(s<0?PI:0),'ZXY'))
        .setPosition(.419*s,.052,-.188)
      pivot.premultiply(mat)
      add(this.arms,pivot)
      local.makeRotationZ(s*(-.26+.54*sin(t-1.11))).setPosition(.851,0,0)
      add(this.tips,local.premultiply(pivot))
      // Follow each elbow and outer span with the same transforms used for drawing.
      const k=s<0?0:2
      g.wings[k].set(.61,0,-.13).applyMatrix4(pivot)
      g.wings[k+1].set(.62,0,-.14).applyMatrix4(local)
    }
    if(!g.flee&&g.age<2.11&&(d>11||g.age<1.17)){
      const size=min(3,.63+d*.064)
      pos.copy(g.p).addScaledVector(up,.88*g.scale+size*.51)
      add(this.alert,mat.compose(pos,camera.quaternion,dim.setScalar(size)))
    }
  }
  update(dt,time,camera,playerSpeed=0){
    if(!this.enabled)return
    // Fast travel ends a chase, even if the destination is another perch.
    if(this.flock.length&&this.eye.distanceToSquared(camera.position)>50**2)this.clear()
    this.eye.copy(camera.position)
    forward.set(0,0,-1).applyQuaternion(camera.quaternion)
    right.set(1,0,0).applyQuaternion(camera.quaternion)
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    this.halfHeight=Math.tan(camera.fov*PI/360)
    this.halfWidth=min(this.halfHeight*camera.aspect,1.08)
    this.wait-=dt
    this.flap-=dt
    this.call-=dt
    for(const mesh of this.group.children)mesh.count=0
    for(const n of this.nests)if(!n.gone){
      if(!this.supported(n)){this.disturb(n);continue}
      if(n.base.distanceToSquared(this.eye)>260**2)continue
      add(this.bowls,mat.makeRotationY(n.yaw).setPosition(n.base))
      const phase=time+n.phase
      const turn=.32*sin(phase*1.7)+.21*cos(phase*2.3)
      const bob=.081*sin(phase*2.73)
      pos.copy(n.bird)
      pos.y+=bob
      rot.setFromEuler(angle.set(.031-bob,n.yaw+turn,.066*sin(phase*3.1),'YXZ'))
      add(this.idle,mat.compose(pos,rot,dim.setScalar(1.84)))
    }
    for(let i=this.flock.length-1;i>=0;i--){
      const g=this.flock[i]
      if(g.flee){
        g.flee-=dt
        if(g.flee<=0){this.flock.splice(i,1);continue}
        g.p.addScaledVector(g.v,dt)
      }else this.chase(g,dt,time,playerSpeed)
      this.drawGull(g,time,camera)
    }
    this.drawBits(dt,time)
    for(const mesh of this.group.children){
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
}
