import * as T from 'three'
import {paintFacade,signage,cityLight,lamps,lightCode} from './facade.js'
import {construct} from './architecture.js'

import R from '@dimforge/rapier3d-compat'
import {GroundPhysics} from './ground-physics.js'
import {lots,HALF} from './layout.js'
import {proxy,lodMaterial} from './lod.js'
export {lots}
export const physicsReady=R.init()
const W=23,H=86,P=W*W,N=P*H, glass=0x1000000, steps=[1,-1,P,-P,W,-W]
const key=(x,y,z)=>x+11+(z+11)*W+y*P, X=i=>i%W-11,Z=i=>Math.floor(i/W)%W-11,Y=i=>Math.floor(i/P)
const {min,max,abs,round,floor,random,sqrt}=Math
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), p=vec(),q=vec()
const seen=new Uint32Array(N), queue=new Int32Array(N)
let stamp=0

// Six-neighbour connectivity. The edge cells around each lot act as a guard band.
function flood(source, start, ceiling=N) {
  let n=1
  queue[0]=start; seen[start]=stamp
  for(let j=0;j<n;j++){
    const i=queue[j]
    for(let s=0;s<6;s++){
      const k=i+steps[s]
      if(k<ceiling && source[k] && seen[k]!==stamp){queue[n++]=k;seen[k]=stamp}
    }
  }
  return n
}
const srgb=Float32Array.from({length:256},(_,c)=>T.ColorManagement.colorSpaceToWorking(new T.Color(c/255,0,0),T.SRGBColorSpace).r)
const box=new T.BoxGeometry()
const {position,normal,uv}=box.attributes
// Only exposed faces go to the renderer. Glass is shaded in the same pass.
const surface=new T.MeshLambertMaterial({vertexColors:true})
export function setCityLight(mode,wet=0){
  cityLight.value.set(mode==='neon'?3:mode==='night'?2:mode==='day'?1:0,wet)
}
surface.onBeforeCompile=s=>{
  s.uniforms.cityLight=cityLight
  s.uniforms.signSheet={value:signage()}
  s.vertexShader='attribute vec4 panel; varying vec4 vPanel; varying vec3 vWorld;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPanel=panel; vWorld=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader=lamps+'uniform sampler2D signSheet; varying vec4 vPanel; varying vec3 vWorld;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 distEdge = min(vPanel.xy,1.-vPanel.xy);
    float edge=min(distEdge.x,distEdge.y);
    float af = max(.004,fwidth(edge));
    if(vPanel.z>2.5){
      vec3 enamel=texture2D(signSheet,vPanel.xy/256.).rgb;
      float sun=clamp(dot(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse,vec3(.85)),0.,1.);
      outgoingLight=enamel*(.76+.33*sun);
    }else if(vPanel.z>0.5){
      // Warm storefronts and cooler, two-tone panes on the upper floors.
      // Keep the glint broad enough to read as an illustrated reflection.
      vec3 ray=reflect(normalize(vWorld-cameraPosition),inverseTransformDirection(normal,viewMatrix));
      float sheen=smoothstep(-.21,.54,ray.y);
      float streak=fract(dot(ray,vec3(3.2,1.9,3.8)));
      float gleam=smoothstep(.78,.81,streak)*(1.-smoothstep(.97,.99,streak));
      float fine=smoothstep(.66,.68,streak)*(1.-smoothstep(.70,.72,streak));
      if(vPanel.z>1.5){
        outgoingLight=mix(outgoingLight,diffuseColor.rgb,.71)*(.73+.38*vPanel.y);
        outgoingLight+=vec3(.14,.041,.013)*step(.76,vPanel.y);
      }else{
        outgoingLight = mix(outgoingLight,diffuseColor.rgb,.32)*(.76+.31*vPanel.y);
        outgoingLight += vec3(.014,.089,.092)*sheen;
        outgoingLight += vec3(.044,.094,.084)*(gleam+.65*fine)*(.45+.55*sheen);
      }
      outgoingLight*=mix(.48,1.,smoothstep(.026-af,.026+af,edge));
      outgoingLight+=vec3(.065,.052,.045)*smoothstep(.91,.97,vPanel.y);
      if(cityLight.x==1.)outgoingLight+=vec3(.035,.115,.214)*(.2+sheen)+.16*gleam;
      outgoingLight+=cityLight.y*(fine+.44*gleam)*vec3(.09,.18,.23);
    }else{
      outgoingLight*=mix(.84,1.,smoothstep(.008-af,.008+af,edge));
    }
    if(cityLight.x>=2.)outgoingLight=afterDark(outgoingLight,diffuseColor.rgb,vPanel.xy,floor(vPanel.w+.5),false);
    #include <opaque_fragment>`)
}
function bake(a,indices,marks) {
  let faces=0
  for(let i of indices)if(a[i])for(let s of steps)if(!a[i+s])faces++
  const pos=new Float32Array(faces*12),norm=new Int8Array(faces*12),color=new Uint8Array(faces*12),panel=new Uint8Array(faces*16)
  const idx=faces<16384?new Uint16Array(faces*6):new Uint32Array(faces*6)
  let n=0,f=0,t=0
  for(let i of indices){
    const c=a[i]; if(!c)continue
    const x=X(i),y=Y(i)+.5,z=Z(i),code=lightCode(c,x,y-.5,z,marks,a,i)
    for(let s=0;s<6;s++){
      const outside=i+steps[s]
      if(a[outside])continue
      const base=n/3
      const sign=marks?.get(i*8+s)
      const pane=c&glass?((c>>16&255)>200?2:1):0
      for(let k=s*4;k<s*4+4;k++){
        const dx=position.getX(k), dy=position.getY(k), dz=position.getZ(k)
        pos[n]=x+dx; pos[n+1]=y+dy;pos[n+2]=z+dz
        norm[n]=normal.getX(k)*127;norm[n+1]=normal.getY(k)*127;norm[n+2]=normal.getZ(k)*127
        const u=(s<2?dz*W:dx)*2,v=(s===2||s===3?dz*W:dy*P)*2
        let ao=1
        if(a[outside+u])ao-=.2
        if(a[outside+v])ao-=.2
        if(a[outside+u+v])ao-=.11
        color[n]=255*srgb[(c>>16)&255]*ao;color[n+1]=255*srgb[(c>>8)&255]*ao;color[n+2]=255*srgb[c&255]*ao
        panel[t++]=sign?sign[uv.getX(k)]:uv.getX(k)
        panel[t++]=sign?sign[2+uv.getY(k)]:uv.getY(k)
        panel[t++]=sign?3:pane
        panel[t++]=sign?56+(marks.lights?.hue||0):code
        n+=3
      }
      idx[f++]=base;idx[f++]=base+2;idx[f++]=base+1;idx[f++]=base+2;idx[f++]=base+3;idx[f++]=base+1
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(norm,3,true))
  geo.setAttribute('color',new T.BufferAttribute(color,3,true))
  geo.setAttribute('panel',new T.BufferAttribute(panel,4))
  geo.setIndex(new T.BufferAttribute(idx,1))
  geo.computeBoundingBox();geo.computeBoundingSphere()
  return geo
}

function localBounds(cells) {
  const box=new T.Box3()
  for(let i of cells)box.expandByPoint(p.set(X(i),Y(i)+.5,Z(i)))
  return box.expandByScalar(.5)
}
function renderCells(b,full) {
  const mesh=b.mesh
  if(b.full===full&&!b.dirty&&mesh.geometry.boundingBox)return
  mesh.geometry.dispose()
  mesh.visible=!!b.cells.length
  b.full=full
  if(mesh.visible){
    mesh.geometry=full?bake(b.a,b.cells,b.marks):proxy(b.a,b.cells,b.id,b.marks)
    mesh.material=full?surface:lodMaterial
  }else mesh.geometry=new T.BufferGeometry()
}
function tower(id,scene,seed){
  let a=new Uint32Array(N),cells=[],rows=new Uint16Array(H)
  const name=construct(id,(x,y,z,c,g=false)=>{a[key(x,y,z)]=(c&0xffffff)|(g?glass:0)},seed)
  for(let i=0;i<N;i++)if(a[i]){cells.push(i);rows[Y(i)]++}
  const marks=paintFacade(id,seed,name,a,cells)
  const lot=lots[id],mesh=new T.Mesh(new T.BufferGeometry(),surface)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.position.set(lot[0],0,lot[1]);scene.add(mesh);mesh.updateMatrixWorld()
  return {a,mesh,cells,marks,lot,dirty:false,id,name,rows,total:cells.length,down:false,bounds:localBounds(cells),changed:false}
}
const inv=new T.Matrix4(),localRay=new T.Ray(), hit=vec(),ep=vec()
// Grid DDA. Transformed rays can tunnel through holes in a tumbling floor.
function trace(b,origin,direction,cap) {
  if(!b.cells.length)return cap
  inv.copy(b.mesh.matrixWorld).invert()
  localRay.set(origin,direction).applyMatrix4(inv)
  const bounds=b.bounds,d=localRay.direction,o=localRay.origin
  let t=0
  if(!bounds.containsPoint(o)){
    if(!localRay.intersectBox(bounds,hit))return cap
    t=hit.distanceTo(o)
    if(t>=cap)return cap
  }
  localRay.at(t+.0001,ep)
  let x=round(ep.x),y=floor(ep.y),z=round(ep.z)
  const u=Math.sign(d.x),v=Math.sign(d.y),w=Math.sign(d.z)
  let tx=u?(x+u*.5-o.x)/d.x:Infinity,ty=v?(y+.5+v*.5-o.y)/d.y:Infinity,tz=w?(z+w*.5-o.z)/d.z:Infinity
  const dx=abs(1/d.x),dy=abs(1/d.y),dz=abs(1/d.z)
  while(t<cap&&x>=-10&&x<=10&&z>=-10&&z<=10&&y>=0&&y<H){
    if(b.a[key(x,y,z)])return t
    if(tx<=ty&&tx<=tz){t=tx;tx+=dx;x+=u}
    else if(ty<=tz){t=ty;ty+=dy;y+=v}
    else {t=tz;tz+=dz;z+=w}
  }
  return cap
}
const rotation=new T.Quaternion(), matrix=new T.Matrix4(),size=vec(),rgb=new T.Color(),up=vec(0,1,0)
const cap=13000
class Rubble {
  constructor(scene) {
    this.mesh=new T.InstancedMesh(box,new T.MeshLambertMaterial(),cap)
    this.mesh.frustumCulled=false
    this.mesh.receiveShadow=true
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.mesh.count=0
    scene.add(this.mesh)
    this.parts=[];this.index=0
    // A shifted spatial hash limits the number of pair tests during a city-wide collapse.
    this.buckets=new Int32Array(65536)
    this.pass=0
    this.heights=new Float32Array(600*600)
    this.settled=new Float32Array(600*600)
  }
  spawn(x,y,z,c,vx,vy,vz,s,sy=s,sz=s){
    const j=this.index
    this.index=(j+1)%cap
    const a=this.parts[j]??(this.parts[j]={r:new T.Quaternion(),axis:vec()})
    a.x=x;a.y=y;a.z=z;a.vx=vx;a.vy=vy;a.vz=vz
    a.s=s;a.sy=sy;a.sz=sz
    a.rest=false;a.dead=false;a.age=0;a.mass=max(.015,s*sy*sz);a.ttl=8+random()*14
    a.r.identity();a.axis.set(random()-.5,random()-.5,random()-.5).normalize();a.spin=(random()-.5)*17
    this.mesh.setColorAt(j,rgb.setHex(c&0xffffff))
    this.mesh.instanceColor.needsUpdate=true
  }
  scatter(center,c,blast,r,force,initial=null,split=false,kinetic=false){
    const dx=center.x-blast.x,dy=center.y-blast.y,dz=center.z-blast.z
    const l=sqrt(dx*dx+dy*dy+dz*dz+.01)
    const push=force*(1.15-.59*min(l/r,1))*(.62+random()*.72),f=push/l
    const n=split?(c&glass?4:3):1
    for(let i=0;i<n;i++){
      const s=(n>1?.15+random()*.35:.65+random()*.33)
      this.spawn(center.x,center.y,center.z,c,
        dx*f+(random()-.5)*abs(push)*1.3+(initial?.x||0),
        // The descending strike drives high floors down while the rim kicks up.
        (kinetic?2+random()*11-.48*max(0,dy):dy*f+abs(push)*(.18+random()*.58))+(initial?.y||0),
        dz*f+(random()-.5)*abs(push)*1.3+(initial?.z||0),s,c&glass?s*.4:s,s)
    }
  }
  impulse(at,r,force){
    for(let a of this.parts){
      const x=a.x-at.x,y=a.y-at.y,z=a.z-at.z,l2=x*x+y*y+z*z
      if(l2>r*r||a.age>a.ttl)continue
      const t=force*(1-sqrt(l2)/r)/sqrt(l2+.25)
      a.rest=false;a.vx+=t*x;a.vy+=t*y+abs(t)*2;a.vz+=t*z;a.spin=(random()-.5)*15
    }
  }
  collide(a,i,offset){
    const x=floor(a.x+offset),y=floor(a.y+offset),z=floor(a.z+offset)
    const index=((x*73856093)^(y*19349663)^(z*83492791))&65535
    const j=this.buckets[index]-1
    this.buckets[index]=i+1
    if(j<0)return
    const b=this.parts[j]
    const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z
    const rr=.45*(a.s+b.s),l2=dx*dx+dy*dy+dz*dz
    if(l2>=rr*rr||l2<.0001)return
    const d=sqrt(l2),nx=dx/d,ny=dy/d,nz=dz/d
    const speed=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny+(a.vz-b.vz)*nz
    const share=b.mass/(a.mass+b.mass)
    const J=-1.24*min(0,speed)
    const ja=J*share,jb=J-ja
    a.vx+=ja*nx;a.vy+=ja*ny;a.vz+=ja*nz
    b.vx-=jb*nx;b.vy-=jb*ny;b.vz-=jb*nz
    const overlap=(rr-d)*.75*share
    a.x+=nx*overlap;a.y+=ny*overlap;a.z+=nz*overlap
  }
  update(dt,world,well) {
    const mesh=this.mesh
    if(!this.parts.length)return
    let dirty=false,live=0
    this.buckets.fill(0)
    this.settled.fill(0)
    this.pass=(this.pass+1)&3
    const offset=.25*this.pass
    const drag=Math.exp(-.32*dt)
    for(let i=0;i<this.parts.length;i++){
      const a=this.parts[i]
      if(a.dead)continue
      // A mega well consumes loose rubble once it crosses the event horizon.
      // Structural pieces are still carved by City.blast and scored there.
      const swallowed=well?.mega&&
        (well.x-a.x)**2+(well.y-a.y)**2+(well.z-a.z)**2 < well.coreSq
      if(swallowed||(a.age+=dt)>=a.ttl+1){
        a.dead=true
        mesh.setMatrixAt(i,matrix.makeScale(0,0,0))
        dirty=true
        continue
      }
      live++
      const shrink=min(1,max(0,a.ttl+1-a.age))
      if(well){
        const x=well.x-a.x,y=well.y-a.y,z=well.z-a.z,l=x*x+y*y+z*z
        if(l<(well.mega?6400:1600)){
          a.rest=false
          const force=well.mega?dt*10600/(l+85):dt*2250/(l+9)
          a.vx+=(x+.45*z)*force;a.vz+=(z-.45*x)*force;a.vy+=(y+2)*force
        }
      }
      if(a.rest){
        // Recompute contacts bottom-up as older stones shrink or are scattered.
        const cell=floor(a.x)+300+(floor(a.z)+300)*600
        const base=min(2.35,this.settled[cell])
        const level=(world.terrain?.heightAt(a.x,a.z)??0)+base+.48*a.sy*shrink
        if(abs(level-a.y)>.002){
          if(level<a.y-.20){a.rest=false;a.vy=0}
          else {a.y=level;dirty=true}
        }else if(shrink===1){this.settled[cell]=base+.96*a.sy;continue}
        if(a.rest)this.settled[cell]=base+.96*a.sy*shrink
      }
      dirty=true
      if(!a.rest) {
        const ox=a.x,oy=a.y,oz=a.z
        a.vy-=26*dt
        a.vx*=drag;a.vy*=drag;a.vz*=drag
        a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt
        if(a.s>.38&&a.age>.04)this.collide(a,i,offset)
        const inland=abs(a.x)<HALF&&abs(a.z)<HALF
        let terrain=world.terrain?.heightAt(a.x,a.z)??0
        if(terrain>oy+.2&&inland){
          // A speck below street level bounces off the vertical cut face.
          a.x=ox;a.z=oz;a.vx*=-.46;a.vz*=-.46
          terrain=world.terrain?.heightAt(ox,oz)??0
        }
        const cell=floor(a.x)+300+(floor(a.z)+300)*600
        const floorY=(inland?terrain+min(2.35,this.heights[cell]):-18)+a.sy*.48
        if(a.y<floorY){
          a.y=floorY
          if(a.vy<0)a.vy*=-.29
          a.vx*=.66;a.vz*=.66;a.spin*=.6
          if(!inland){a.age=a.ttl+1}
          else if(a.vy<1.6&&abs(a.vx)+abs(a.vz)<2){
            a.rest=true;a.r.setFromAxisAngle(up,a.axis.x*3);a.spin=0
            this.settled[cell]+=a.sy*.96
          }
        }else if(a.age>.085&&world.solid(a.x,a.y,a.z)){
          if(!world.solid(ox,a.y,a.z)){a.x=ox;a.vx*=-.38}
          else if(!world.solid(a.x,a.y,oz)){a.z=oz;a.vz*=-.38}
          else if(!world.solid(a.x,oy,a.z)){
            a.y=oy;a.vy*=-.25;a.vx*=.66;a.vz*=.66
          }
        }
        rotation.setFromAxisAngle(a.axis,a.spin*dt)
        a.r.multiply(rotation)
      }
      matrix.compose(p.set(a.x,a.y,a.z),a.r,size.set(a.s,a.sy,a.sz).multiplyScalar(shrink))
      mesh.setMatrixAt(i,matrix)
    }
    const swap=this.heights;this.heights=this.settled;this.settled=swap
    mesh.count=live?this.parts.length:0
    if(!live)this.index=this.parts.length=0
    if(dirty)mesh.instanceMatrix.needsUpdate=true
  }
  reset(){this.index=this.parts.length=this.mesh.count=0;this.heights.fill(0);this.settled.fill(0)}
}




const unit=vec(1,1,1), identity=new T.Quaternion(), temporary=new Uint32Array(N)
const ALL=0xffffffff, SOURCE=0x0002ffff, PULLING=0x0001fffd
function coords(cells) {
  const arr=new Int32Array(cells.length*3)
  let k=0
  for(const i of cells){arr[k++]=X(i);arr[k++]=Y(i);arr[k++]=Z(i)}
  return arr
}
function components(cells){
  if(!cells.length)return []
  for(const i of cells)temporary[i]=1
  stamp++
  const groups=[]
  for(const i of cells)if(seen[i]!==stamp){
    const n=flood(temporary,i)
    groups.push(Array.from(queue.subarray(0,n)))
  }
  for(const i of cells)temporary[i]=0
  return groups.sort((a,b)=>b.length-a.length)
}
function worldPoint(b,i,out=vec()){
  return out.set(X(i),Y(i)+.5,Z(i)).applyMatrix4(b.mesh.matrixWorld)
}
function atCell(b,world){
  p.copy(world).applyMatrix4(b.inverse)
  if(abs(p.x)>=10.5||abs(p.z)>=10.5||p.y<0||p.y>=H)return 0
  return b.a[key(round(p.x),floor(p.y),round(p.z))]
}
export class City {
  constructor(scene,island,report=()=>{},compact=false,seed=0){
    this.seed=seed
    this.grid=new Int16Array(256).fill(-1)
    lots.forEach(([x,z],i)=>{this.grid[(x+270)/36+16*(z+270)/36]=i})
    this.compact=compact
    this.scene=scene;this.island=island;this.report=report
    this.rubble=new Rubble(scene)
    this.towers=lots.map((_,i)=>tower(i,scene,seed))
    this.total=this.towers.reduce((n,b)=>n+b.total,0)
    this.chunks=[]
    this.held=this.grip=null
    this.broken=0;this.down=0;this.changed=true
    this.focus=vec(8,24,69)
    this.time=0;this.acc=0
    this.world=new R.World(vec(0,-23,0))
    this.world.numSolverIterations=4
    this.terrain=island.terrain
    if(this.terrain)this.ground=new GroundPhysics(this.world,this.terrain)
    else this.world.createCollider(R.ColliderDesc.cuboid(HALF,.25,HALF).setTranslation(0,-.25,0).setFriction(.87))
    this.view(this.focus,true)
  }
  // Standing structures acquire a physics collider when a falling body gets close.
  attach(b,dynamic,linear=vec(),angular=vec()){
    if(b.body)this.world.removeRigidBody(b.body)
    b.body=null
    if(!b.cells.length)return
    const {position,quaternion}=b.mesh
    const desc=dynamic?R.RigidBodyDesc.dynamic().setLinearDamping(.07).setAngularDamping(.18):R.RigidBodyDesc.fixed()
    const body=this.world.createRigidBody(desc.setTranslation(position.x,position.y,position.z).setRotation(quaternion))
    // Rapier places voxel centres at +0.5 in all axes. Our Y offset is already built in.
    const collider=R.ColliderDesc.voxels(coords(b.cells),unit).setTranslation(-.5,0,-.5).setFriction(.68).setRestitution(.075)
    if(b===this.grip?.source)collider.setCollisionGroups(SOURCE)
    if(b===this.held&&this.grip.source)collider.setCollisionGroups(PULLING)
    this.world.createCollider(collider,body)
    b.body=body;body.userData=b
    if(dynamic){
      if(b===this.held)body.setSoftCcdPrediction(.9)
      body.setLinvel(linear,true);body.setAngvel(angular,true)
      this.sync(b)
    }
  }
  sync(b){
    const {mesh,body}=b
    mesh.position.copy(body.translation())
    mesh.quaternion.copy(body.rotation())
    mesh.updateMatrixWorld()
    b.inverse.copy(mesh.matrixWorld).invert()
    b.box.copy(b.bounds).applyMatrix4(mesh.matrixWorld)
    b.com.copy(body.worldCom());b.vel.copy(body.linvel())
  }
  view(pos,force=false){
    // A thrown or falling piece can cross the draw boundary without the
    // player moving. Keep its physics and exact ray grid alive at any range.
    for(const b of this.chunks){
      const d=b.com.distanceToSquared(pos)
      b.mesh.visible=d<(b.full?290:265)**2
      if(!b.mesh.visible&&b.full){
        b.mesh.geometry.dispose();b.mesh.geometry=new T.BufferGeometry();b.full=false
      }else if(b.mesh.visible&&!b.full)renderCells(b,true)
    }
    if(!force&&this.focus.distanceToSquared(pos)<16)return
    this.focus.copy(pos)
    let budget=force?1000:this.compact?2:3
    const near=this.compact?61:85, damaged=this.compact?95:145
    for(const b of this.towers){
      if(!b.cells.length)continue
      const d=(pos.x-b.lot[0])**2+(pos.z-b.lot[1])**2
      const full=d<(b.full?near+14:near)**2 || (b.changed&&d<damaged**2)
      if(b.full!==full){
        if(!force&&full&&budget--<=0){this.focus.y=-1e4;continue}
        renderCells(b,full);this.changed=true
      }
      b.mesh.visible=this.orbit||d<338**2
    }
  }
  solid(x,y,z){
    if(abs(x)>=288||abs(z)>=288||y<0||y>=H)return 0
    const id=this.grid[floor((x+288)/36)+16*floor((z+288)/36)]
    if(id<0)return 0
    const b=this.towers[id],dx=round(x-b.lot[0]),dz=round(z-b.lot[1])
    return abs(dx)<=10&&abs(dz)<=10?b.a[key(dx,floor(y),dz)]:0
  }
  chunkSolid(x,y,z){
    for(const b of this.chunks){
      const {min:l,max:h}=b.box
      if(x<l.x||x>h.x||z<l.z||z>h.z||y<l.y||y>h.y||this.held===b)continue
      if(atCell(b,q.set(x,y,z)))return true
    }
    return false
  }
  trace(o,d,maxDist=245){
    let t=maxDist
    if(this.terrain)t=min(t,this.terrain.raycast(o,d,t))
    else if(d.y<0&&o.y>=0)t=min(t,-o.y/d.y)
    t=min(t,this.island.raycast(o,d,t))
    this.target=null
    for(const b of this.towers){
      if(abs(b.lot[0]-o.x)>t+11||abs(b.lot[1]-o.z)>t+11)continue
      const h=trace(b,o,d,t)
      if(h<t){this.target=b;t=h}
    }
    for(const b of this.chunks){
      if(b===this.held)continue
      const h=trace(b,o,d,t)
      if(h<t){this.target=b;t=h}
    }
    if(this.birds){
      const h=this.birds.trace(o,d,t)
      if(h<t){this.target=null;t=h}
    }
    if(this.invasion){
      const h=this.invasion.trace(o,d,t)
      if(h<t){this.target=null;t=h}
    }
    return t
  }
  excavate(center,r,force,kind){
    if(!this.terrain)return 0
    // A ground hit drives a compact core down, while orbital impacts
    // and slams displace a wide bowl. Grazing wall hits just chip the road.
    const depth=r*(kind==='saw'?.48:kind==='laser'?1.06:kind==='slam'?.85:kind==='impact'?.6:.79)
    if(center.y>=depth)return 0
    const n=this.terrain.carve(center,r,depth)
    if(!n)return 0
    const dust=Math.ceil(min(220,Math.sqrt(n)*3))
    const speed=min(24,abs(force)*.72+3),inward=force<0?-1:1
    for(let i=0;i<dust;i++){
      const angle=i*2.39996,dx=Math.cos(angle),dz=Math.sin(angle)
      const dist=r*Math.sqrt(random())*.88
      const x=center.x+dx*dist,z=center.z+dz*dist
      const ground=this.terrain.heightAt(x,z)
      if(!ground)continue
      const y=max(ground+.3,min(.1,center.y+random()*.6))
      const tint=ground<-7?(i%9===0?0x41bdb4:0x564161):i%5===0?0x564350:i%3===0?0xe8a360:0xa75944
      const v=speed*(.28+random()*.68)
      this.rubble.spawn(x,y,z,tint,inward*dx*v,v*(.55+random()),inward*dz*v,.17+random()*.61)
    }
    this.changed=true
    this.report('dig',center,r,n)
    return n
  }
  // One common carving path for fixed and rotated grids. The saw cuts a thin plane.
  blast(center,r,force,kind='blast',axis=null,except=null){
    let n=0,glazed=0
    const vertical=kind==='kinetic'?r*2:r
    const props=this.island.damage(center.x,center.y,center.z,r)
    if(kind!=='laser'&&kind!=='saw')this.rubble.impulse(center,r*1.6,force*1.25)
    for(let b of props){
      const count=min(14,Math.ceil(b.w*b.h*b.d*3))
      for(let j=0;j<count;j++){
        this.rubble.scatter(p.set(b.x+(random()-.5)*b.w,b.y+(random()-.5)*b.h,b.z+(random()-.5)*b.d),b.color,center,r,force,null,false,kind==='kinetic')
      }
    }
    const dug=this.excavate(center,r,force,kind)
    for(let b of this.towers.concat(this.chunks)){
      if(!b.cells.length||b===except||(kind==='impact'&&b===this.held))continue
      if(!b.com && (abs(center.x-b.lot[0])>r+11||abs(center.z-b.lot[1])>r+11))continue
      if(b.com&&b.box.distanceToPoint(center)>vertical+1)continue
      const m=b.mesh.matrixWorld,a=b.a
      inv.copy(m).invert()
      const target=center.clone().applyMatrix4(inv)
      if(b.bounds.distanceToPoint(target)>vertical+1)continue
      let touched=false
      const x0=max(-10,round(target.x-vertical-.5)),x1=min(10,round(target.x+vertical+.5)),z0=max(-10,round(target.z-vertical-.5)),z1=min(10,round(target.z+vertical+.5))
      const y0=max(0,floor(target.y-vertical-.5)),y1=min(H-1,floor(target.y+vertical+.5))
      const normal=axis?.clone().transformDirection(inv)
      for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const i=key(x,y,z),c=a[i]
        if(!c)continue
        let l2=p.set(x,y+.5,z).distanceToSquared(target)
        if(kind==='kinetic'){
          const dy=b.com?q.copy(p).applyMatrix4(m).y-center.y:p.y-target.y
          l2-=.75*dy*dy
        }
        if(normal&&abs(normal.dot(p)-normal.dot(target))>.64)continue
        if(l2>r*r*(normal?1:.93+random()*.16))continue
        a[i]=0;n++;if(c&glass)glazed++
        touched=true
        this.rubble.scatter(p.applyMatrix4(m),c,center,r,force,b.vel,random()<(kind==='laser'?.33:.11),kind==='kinetic')
      }
      if(touched){
        b.dirty=true;b.hit=target;b.changed=true
        if(b.com){
          const dv=q.subVectors(b.com,center).normalize().multiplyScalar(force*min(.32,20/max(b.cells.length,1)))
          b.body.setLinvel(b.vel.add(dv),true)
        }
      }
    }
    this.broken+=n
    if(n||props.length){
      this.changed=true
      this.report('damage',center,n,glazed,props.length)
    }
    this.onBlast?.(center,r,kind)
    return n+props.length+dug
  }
  // Strip a building or loose section down to floor `cut` in one pass. A grid
  // blast per tower would cost far more when a shockwave crosses the island.
  // Only every `sample`th voxel becomes debris, thrown away from `from`.
  vaporize(b,from,force,cut=0,sample=5){
    if(!b.cells.length)return 0
    const {a}=b
    let n=0
    for(const i of b.cells){
      const c=a[i]
      if(!c||Y(i)<cut)continue
      a[i]=0
      if(n++%sample===0){
        worldPoint(b,i,p)
        this.rubble.scatter(p,c,from,p.distanceTo(from)+1,force,null,random()<.2)
      }
    }
    if(!n)return 0
    b.dirty=b.changed=true
    b.hit=from.clone().applyMatrix4(inv.copy(b.mesh.matrixWorld).invert())
    this.broken+=n
    this.changed=true
    return n
  }
  releasePiece(source,cells,velocity,angular,fractures=0){
    // Leave structural pieces indefinitely. Only crumbs become short-lived particles.
    if(cells.length<8){
      for(const i of cells){
        const c=source.a[i],v=worldPoint(source,i,p)
        this.rubble.spawn(v.x,v.y,v.z,c,velocity.x+random()-.5,velocity.y,velocity.z+random()-.5,.94)
        source.a[i]=0
        this.broken++
      }
      return null
    }
    const a=cells.length<380?Object.create(null):new Uint32Array(N)
    for(const i of cells){a[i]=source.a[i];source.a[i]=0}
    const mesh=new T.Mesh(bake(a,cells,source.marks),surface)
    mesh.position.copy(source.mesh.position);mesh.quaternion.copy(source.mesh.quaternion)
    mesh.castShadow=mesh.receiveShadow=true
    this.scene.add(mesh)
    const b={mesh,a,cells,marks:source.marks,bounds:mesh.geometry.boundingBox.clone(),com:vec(),vel:vec(),box:new T.Box3(),
      owner:source.owner??source.id,age:0,fractures,inverse:new T.Matrix4(),full:true,lastImpact:-10}
    this.chunks.push(b)
    this.attach(b,true,velocity,angular)
    return b
  }
  removeChunk(b){
    if(this.held===b)this.release()
    this.chunks.splice(this.chunks.indexOf(b),1)
    this.world.removeRigidBody(b.body);b.body=null
    this.scene.remove(b.mesh);b.mesh.geometry.dispose()
  }
  anchored(b,i){
    if(!this.terrain)return true
    // Wall voxels are centred on integers, so four soil columns touch
    // each footprint. Keep support until the last corner is excavated.
    const x=b.lot[0]+X(i),z=b.lot[1]+Z(i),t=this.terrain
    return !t.heightAt(x-.25,z-.25)||!t.heightAt(x+.25,z-.25)||
      !t.heightAt(x-.25,z+.25)||!t.heightAt(x+.25,z+.25)
  }
  syncGround(){
    const dirty=this.ground.sync()
    if(!dirty.length)return
    // Static colliders have no parent body. Explicitly wake sleeping
    // sections above the changed tiles before physics filters them out.
    for(const b of this.chunks)if(b.body.isSleeping()){
      const {min:l,max:h}=b.box
      if(dirty.some(id=>{
        const x=(id%32)*18-288,z=(id>>5)*18-288
        return h.x>=x&&h.z>=z&&l.x<=x+18&&l.z<=z+18
      }))b.body.wakeUp()
    }
    for(const id of dirty){
      // Each tile belongs to exactly one quarter of a building lot.
      const b=this.towers[this.grid[((id%32)>>1)+(id>>6)*16]]
      if(!b||b.dirty||!b.cells.length)continue
      for(let i=0;i<P;i++)if(b.a[i]&&!this.anchored(b,i)){
        b.hit=vec(X(i),0,Z(i))
        b.dirty=b.changed=true
        break
      }
    }
  }
  // Support combines true connected components with a simple estimate of how
  // far the surviving cross-section is offset from the floors it carries.
  supports(b) {
    stamp++
    const {a,cells,rows}=b
    let top=0
    const counts=new Uint16Array(H),sx=new Int32Array(H),sz=new Int32Array(H)
    for(let i=0;i<P;i++)if(a[i]&&seen[i]!==stamp&&this.anchored(b,i))flood(a,i)
    for(let i of cells)if(a[i]&&seen[i]===stamp){
      const y=Y(i)
      if(!y&&!this.anchored(b,i))continue
      counts[y]++;sx[y]+=X(i);sz[y]+=Z(i);top=max(top,y)
    }
    let cut=H,rx=0,rz=0
    for(let y=0;y<top-2;y++){
      const n=counts[y]
      if(n===0||rows[y]<10||n>=rows[y]*.8)continue
      let ax=sx[y]/n,az=sz[y]/n
      const offset=sqrt(ax*ax+az*az)
      let capacity=n/rows[y]-min(.24,offset*.049)
      if(capacity<.40 && rows[y]-n>=7){cut=y+1;rx=-ax;rz=-az;break}
    }
    const lost=cells.filter(i=>a[i]&&(Y(i)>=cut||seen[i]!==stamp))
    const dir=vec(rx,0,rz)
    if(dir.length()<.8)dir.set(b.hit.x+.6,0,b.hit.z)
    if(dir.length()<.5)dir.x=1
    dir.normalize()
    for(const piece of components(lost)){
      const big=piece.length>=160
      const travel=dir.clone().multiplyScalar(big?7:2.1)
      const spin=vec(dir.z,.095,-dir.x).multiplyScalar(big?.41:.62)
      const chunk=this.releasePiece(b,piece,travel,spin)
      if(chunk)this.report('fall',chunk.com,piece.length,b.name)
    }
    b.cells=b.cells.filter(i=>a[i])
    if(!b.down&&b.cells.length<b.total*.36){
      b.down=true;this.down++
      this.report('tower',b.mesh.position,b.total,b.name)
    }
    b.bounds=localBounds(b.cells)
    renderCells(b,true);b.dirty=false
    if(b.body||lost.length)this.attach(b,false)
  }
  recut(b){
    const cells=b.cells.filter(i=>b.a[i])
    const parts=components(cells)
    const omega=vec().copy(b.body.angvel())
    const vel=vec().copy(b.body.linvel())
    if(parts.length===1&&cells.length>=8){
      b.cells=cells;b.bounds=localBounds(cells)
      renderCells(b,true);b.dirty=false
      this.attach(b,true,vel,omega)
      return
    }
    const held=b===this.held
    this.removeChunk(b)
    for(const part of parts){
      const child=this.releasePiece(b,part,vel,omega,b.fractures)
      if(child&&held&&!this.held)this.pickUp(child)
    }
    this.changed=true
  }
  fracture(b){
    // A hard landing opens a seam across the longest dimension. Subsequent
    // cuts still operate on each resulting section in its own local frame.
    const size=b.bounds.getSize(vec()),c=b.bounds.getCenter(vec())
    const axis=size.y>=size.x&&size.y>=size.z?1:size.z>=size.x?2:0
    const split=axis===1?i=>Y(i)+.5<c.y:axis===2?i=>Z(i)<c.z:i=>X(i)<c.x
    const lo=b.cells.filter(split),hi=b.cells.filter(i=>!split(i))
    if(min(lo.length,hi.length)<30)return
    const omega=vec().copy(b.body.angvel()),vel=b.vel.clone()
    this.removeChunk(b)
    const offset=vec().setComponent(axis,1.3).applyQuaternion(b.mesh.quaternion)
    for(const half of [lo,hi]){
      const push=vel.clone().addScaledVector(offset,half===lo?-1:1)
      for(const part of components(half))this.releasePiece(b,part,push,omega,b.fractures+1)
    }
    this.changed=true
  }
  pickUp(b){
    this.held=b
    // The tether travels at most .9 cells per tick. Use speculative contacts
    // over that span. Rapier hard CCD can trap on recycled voxel colliders.
    b.body.setSoftCcdPrediction(.9)
    b.thrown=false
    this.grip={cool:0,at:null,goal:null,speed:0,source:null,prevY:b.com.y,down:0}
    b.body.wakeUp()
  }
  grab(origin,direction){
    if(this.held)return false
    const d=this.trace(origin,direction,94),b=this.target
    if(!b)return false
    if(b.com)this.pickUp(b)
    else{
      const hit=origin.clone().addScaledVector(direction,d+.8).sub(b.mesh.position)
      const taken=b.cells.filter(i=>b.a[i]&&p.set(X(i),Y(i)+.5,Z(i)).distanceToSquared(hit)<13)
      if(taken.length<8)return false
      for(const part of components(taken)){
        const child=this.releasePiece(b,part,vec(),vec())
        if(child&&!this.held)this.pickUp(child)
      }
      b.dirty=b.changed=true;b.hit=hit
      this.changed=true
      if(this.held){
        // A fresh cut shares dozens of faces with its socket. Ignore only
        // that tower while drawing the cut outward, never on a re-grab.
        const g=this.grip
        g.source=b;g.pullTime=.15
        g.exit=this.held.com.clone().addScaledVector(direction,-6)
        this.held.body.collider(0).setCollisionGroups(PULLING)
      }
    }
    if(this.held){
      this.holdDistance=8+this.held.bounds.getSize(p).length()*.53
      this.holdGoal=origin.clone().addScaledVector(direction,this.holdDistance)
    }
    return !!this.held
  }
  finishPull(){
    const g=this.grip
    if(!g.source)return
    g.source.body?.collider(0).setCollisionGroups(ALL)
    this.held.body.collider(0).setCollisionGroups(ALL)
    g.source=null
  }
  release(direction){
    if(!this.held)return
    this.finishPull()
    this.held.body.setSoftCcdPrediction(0)
    if(direction){
      const b=this.held
      b.body.setLinvel(direction.clone().multiplyScalar(59).addScaledVector(up,6),true)
      b.body.setAngvel(vec(-direction.z,.18,direction.x).multiplyScalar(1.03),true)
      b.thrown=true;b.lastImpact=-10
    }
    this.held=null
    this.grip=null
  }
  driveGrip(b,dt){
    // A short spring gives a fast reversal some weight. The solver gets the
    // last word on where the chunk can go, including on the ground.
    const g=this.grip
    g.cool-=dt
    if(g.source&&((g.pullTime-=dt)<=0||g.exit.distanceToSquared(b.com)<.55))this.finishPull()
    const desired=q.subVectors(this.holdGoal,b.com).multiplyScalar(10).clampLength(0,54)
    if(g.source)desired.subVectors(g.exit,b.com).setLength(54)
    const drive=p.copy(b.vel).lerp(desired,.4).clampLength(0,54)
    // The solver can slow the swing a tick before its surfaces meet.
    g.speed=max(g.speed*.82,drive.length())
    b.body.setLinvel(drive,true)
    const spin=q.copy(b.body.angvel()).multiplyScalar(.7).clampLength(0,1.8)
    if(!g.source)spin.y+=.105
    b.body.setAngvel(spin,true)
  }
  // Use the contact on the actual rotated voxels. Prefer walls over terrain
  // when a section is dragging on the ground as it hits a building.
  contact(b,allowFloor,floorOnly=false){
    const col=b.body.collider(0)
    let at=null,wall=null,nearest=Infinity
    this.world.contactPairsWith(col,other=>{
      const target=other.parent()?.userData
      if(floorOnly&&target)return
      if(!target&&(!allowFloor||wall))return
      if(target===this.held||(b===this.held&&target===this.grip.source))return
      this.world.contactPair(col,other,m=>{
        if(floorOnly&&abs(m.normal().y)<.56)return
        for(let i=0;i<m.numSolverContacts();i++){
          const d=m.solverContactDist(i)
          if(d>.04||(d>=nearest&&(wall||!target)))continue
          nearest=d
          wall=target
          at=vec().copy(m.solverContactPoint(i))
        }
      })
    })
    return at?{at,wall}:null
  }
  slam(b,at,speed){
    // Break the contact end to rubble, then split the rest on a slanted
    // seam. Retain the biggest connected shard for a second pile drive.
    const count=b.cells.length,held=this.held===b
    const radius=min(16,(1.25+.85*Math.cbrt(count))*(.7+min(speed,54)*.009))
    this.blast(at,radius,10+speed*.28,'slam',null,b)
    this.report('slam',at,radius,count)
    const axis=vec(.88,.16,-.45).normalize()
    const sides=[[],[]]
    const center=b.com
    const plane=axis.dot(center)+.31
    const crush=at.y+max(.67,(center.y-at.y)*.64)
    const fragments=b.fractures+1
    this.removeChunk(b)
    for(const i of b.cells){
      const point=worldPoint(b,i,p)
      if(count<12||point.y<crush+.18*(point.z-center.z)){
        this.rubble.scatter(point,b.a[i],at,radius,12+speed*.18,null,count<350)
        b.a[i]=0;this.broken++
      }else sides[axis.dot(point)<plane?0:1].push(i)
    }
    const groups=sides.flatMap(components).sort((a,b)=>b.length-a.length)
    for(const part of groups){
      const sign=axis.dot(worldPoint(b,part[0],p))<plane?-1:1
      const push=axis.clone().multiplyScalar(sign*min(11,2+speed*.13))
      push.y=2+speed*.09
      const child=this.releasePiece(b,part,push,vec(.83,sign*.91,sign*1.1),fragments)
      if(child&&held&&!this.held){
        this.pickUp(child)
        this.grip.cool=.2
        this.grip.low=child.com.y
      }
    }
  }
  swing(b){
    const g=this.grip
    if(g.cool>0||g.speed<5)return
    // Pressure alone cannot keep grinding a stationary hole. A swing or a
    // fresh pull on a wedged piece can start the next hit.
    if(g.at&&g.at.distanceToSquared(b.com)<1&&g.goal.distanceToSquared(this.holdGoal)<1)return
    let at=this.contact(b,false)?.at
    const col=b.body.collider(0)
    // Street props use instanced meshes. Their bounds find candidates, but
    // only a contact with an occupied voxel of the held piece counts.
    if(!at)this.island.propContact?.(b.box,part=>{
      const shape=new R.Cuboid(part.w*.5,part.h*.5,part.d*.5)
      if(!col.intersectsShape(shape,part,identity))return false
      at=vec().copy(col.projectPoint(part,true)?.point||part)
      for(const [axis,len] of [['x',part.w],['y',part.h],['z',part.d]])
        at[axis]=max(part[axis]-len*.5,min(at[axis],part[axis]+len*.5))
      return true
    })
    if(!at)return
    const speed=g.speed,count=b.cells.length
    const radius=min(6,.9+Math.cbrt(count)*.27+speed*.048)
    g.cool=.1;g.at=b.com.clone();g.goal=this.holdGoal.clone();g.speed=0
    if(this.blast(at,radius,6+speed*.28,'impact',null,b))
      this.report('crash',at,radius*1.12,count)
  }
  physics(dt,well){
    const active=[]
    for(const b of this.chunks){
      if(b===this.held&&this.holdGoal){
        this.driveGrip(b,dt)
      }else if(well&&well.distanceToSquared(b.com)<(well.mega?6400:1024)){
        const pull=well.mega?148:62
        b.vel.addScaledVector(q.subVectors(well,b.com).normalize(),dt*pull)
        if(well.mega)b.vel.clampLength(0,78)
        b.body.setLinvel(b.vel,true)
      }
      if(b.body.isSleeping())continue
      b.age+=dt
      active.push(b)
      // Stream colliders in a swept neighbourhood of every moving section.
      const box=b.box
      for(let x=max(0,floor((box.min.x+284)/36));x<=min(15,floor((box.max.x+292)/36));x++)
        for(let z=max(0,floor((box.min.z+284)/36));z<=min(15,floor((box.max.z+292)/36));z++){
          const base=this.towers[this.grid[x+16*z]]
          if(base&&!base.body&&base.cells.length)this.attach(base,false)
        }
      b.vel.copy(b.body.linvel())
    }
    if(!active.length)return
    this.world.timestep=dt
    this.world.step()
    const impacts=[]
    for(const b of active){
      const old=b.vel.clone()
      this.sync(b)
      // A section thrown out to sea can leave the entire playable area.
      if(b.box.max.y < -24){
        this.broken+=b.cells.length
        this.removeChunk(b)
        continue
      }
      if(this.ground&&!b.dirty){
        // Use actual pre-contact descent instead of the grip's requested
        // speed. Holding a still object against the ground must not drill.
        const held=b===this.held
        if(held&&this.grip.low!=null){
          this.grip.low=min(this.grip.low,b.com.y)
          if(b.com.y>this.grip.low+1.15)this.grip.low=null
        }
        const gloved=held||b.thrown
        const armed=held?!this.grip.source&&this.grip.low==null:b.thrown||(!b.fractures&&b.cells.length>260)
        const speed=held?this.grip.down:max(b.descent||0,b.thrown?-old.y:0)
        if(held){
          // Average the real vertical travel over several ticks. The spring
          // can produce a single fast solver correction while resting.
          const g=this.grip
          g.down=max(0,g.down*.72+.28*(g.prevY-b.com.y)/dt)
          g.prevY=b.com.y
        }else b.descent=max(-b.vel.y,speed*.78)
        if(armed&&speed>(gloved?11:22)&&b.vel.y-old.y>2){
          const hit=this.contact(b,true,true)
          if(hit){
            impacts.push({b,...hit,strength:speed,slam:true})
            continue
          }
        }
      }
      if(b===this.held)continue
      const change=old.distanceTo(b.vel)
      const collision=change>5.5&&b.age>.13&&this.time-b.lastImpact>.65
      // On a glancing throw the velocity change can lag the contact by a tick.
      // Capture the first wall touch while the thrown piece is moving fast.
      const thrown=b.thrown&&old.lengthSq()>64
      if(!collision&&!thrown)continue
      const hit=this.contact(b,collision)
      if(!hit)continue
      b.lastImpact=this.time
      const strength=thrown&&hit.wall?max(change,old.length()):change
      impacts.push({b,...hit,strength})
    }
    if(this.held&&!impacts.some(hit=>hit.b===this.held))this.swing(this.held)
    for(const {b,at,wall,strength,slam} of impacts){
      if(b.dirty||!b.body)continue
      if(slam){this.slam(b,at,strength);continue}
      const count=b.cells.length
      if(count>=25)this.report('crash',at,min(8,1+Math.cbrt(count)*.45),count)
      if(wall&&strength>8&&(count>20||b.thrown)){
        this.blast(at,min(6,(b.thrown?4:1.4)+Math.cbrt(count)*.19),8,'impact',null,b)
      }
      if(strength>10&&count>460&&b.fractures<2)this.fracture(b)
      b.thrown=false
    }
    this.changed=true
  }
  step(dt,well){
    this.time+=dt
    if(this.ground)this.syncGround()
    this.rubble.update(dt,this,well)
    for(const b of this.towers)if(b.dirty)this.supports(b)
    for(const b of this.chunks.slice())if(b.dirty)this.recut(b)
    this.acc+=dt
    while(this.acc>=1/60){
      this.acc-=1/60
      if(this.chunks.length)this.physics(1/60,well)
    }
  }
  // Save only damaged lots. Original voxel colors are reproduced from the
  // seed, so even detached bodies only need indices and rigid transforms.
  snapshot(){
    return {
      broken:this.broken,down:this.down,
      lots:this.towers.filter(b=>b.changed).map(b=>[b.id,b.down,Uint16Array.from(b.cells.filter(i=>b.a[i]))]),
      bodies:this.chunks.map(b=>({
        owner:b.owner,fractures:b.fractures,cells:Uint16Array.from(b.cells.filter(i=>b.a[i])),
        pos:b.mesh.position.toArray(),rot:b.mesh.quaternion.toArray(),
        v:b.body.linvel(),w:b.body.angvel(),sleep:b.body.isSleeping()
      }))
    }
  }
  restore(data){
    this.ground?.sync()
    this.broken=data.broken;this.down=data.down
    for(const body of data.bodies){
      const source=this.towers[body.owner]
      const b=this.releasePiece(source,Array.from(body.cells),body.v,body.w,body.fractures)
      if(!b)continue
      b.body.setTranslation(b.mesh.position.fromArray(body.pos),true)
      b.body.setRotation(b.mesh.quaternion.fromArray(body.rot),true)
      if(body.sleep)b.body.sleep()
      this.sync(b)
    }
    for(const [id,down,indices] of data.lots){
      const b=this.towers[id],old=b.a
      b.down=down;b.changed=b.dirty=true;b.cells=Array.from(indices)
      b.a=new Uint32Array(N)
      for(const i of indices)b.a[i]=old[i]
      b.bounds=localBounds(b.cells)
      renderCells(b,b.full)
      b.dirty=false
    }
    this.changed=true
  }
  reset(){
    this.release()
    for(const b of this.chunks.slice())this.removeChunk(b)
    for(let i=0;i<this.towers.length;i++){
      const b=this.towers[i]
      if(b.body){this.world.removeRigidBody(b.body);b.body=null}
      if(b.changed||b.dirty){
        this.scene.remove(b.mesh);b.mesh.geometry.dispose()
        this.towers[i]=tower(i,this.scene,this.seed)
      }
    }
    this.broken=0;this.down=0;this.acc=0
    this.view(vec(8,24,69),true)
    this.rubble.reset();this.island.reset();this.ground?.sync();this.changed=true
  }
}

