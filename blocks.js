import * as T from 'three'
import {construct} from './architecture.js'

export const lots=[[18,18],[-18,18],[-18,54],[-54,54],[54,54],[-54,18],[54,18],[-54,-18],[-18,-18],[18,-18],[54,-18],[-54,-54],[-18,-54],[18,-54],[54,-54]]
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
surface.onBeforeCompile=s=>{
  s.vertexShader='attribute vec3 panel; varying vec3 vPanel; varying vec3 vWorld;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPanel=panel; vWorld=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader='varying vec3 vPanel; varying vec3 vWorld;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 distEdge = min(vPanel.xy,1.-vPanel.xy);
    float edge=min(distEdge.x,distEdge.y);
    float af = max(.004,fwidth(edge));
    if(vPanel.z>0.5){
      vec3 dir=reflect(normalize(vWorld-cameraPosition),inverseTransformDirection(normal,viewMatrix));
      float sheen=smoothstep(-.4,.8,dir.y);
      float streak=0.5+0.5*sin(dot(dir,vec3(16.,28.,14.)));
      outgoingLight = outgoingLight*(.72+.28*vPanel.y)+vec3(.02,.14,.23)*sheen+vec3(.1,.18,.22)*smoothstep(.72,1.,streak)*(.2+sheen);
      outgoingLight+=.12*smoothstep(.95,.99,vPanel.y);
      outgoingLight*=mix(.53,1.,smoothstep(.018-af,.018+af,edge));
    }else{
      outgoingLight*=mix(.85,1.,smoothstep(.007-af,.007+af,edge));
    }
    #include <opaque_fragment>`)
}
function bake(a,indices) {
  let faces=0
  for(let i of indices)if(a[i])for(let s of steps)if(!a[i+s])faces++
  const pos=new Float32Array(faces*12),norm=new Int8Array(faces*12),color=new Uint8Array(faces*12),panel=new Uint8Array(faces*12)
  const idx=faces<16384?new Uint16Array(faces*6):new Uint32Array(faces*6)
  let n=0,f=0
  for(let i of indices){
    const c=a[i]; if(!c)continue
    const x=X(i),y=Y(i)+.5,z=Z(i)
    for(let s=0;s<6;s++){
      const outside=i+steps[s]
      if(a[outside])continue
      const base=n/3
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
        panel[n]=uv.getX(k);panel[n+1]=uv.getY(k);panel[n+2]=c&glass?1:0
        n+=3
      }
      idx[f++]=base;idx[f++]=base+2;idx[f++]=base+1;idx[f++]=base+2;idx[f++]=base+3;idx[f++]=base+1
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.BufferAttribute(norm,3,true))
  geo.setAttribute('color',new T.BufferAttribute(color,3,true))
  geo.setAttribute('panel',new T.BufferAttribute(panel,3))
  geo.setIndex(new T.BufferAttribute(idx,1))
  geo.computeBoundingBox();geo.computeBoundingSphere()
  return geo
}
function refresh(b) {
  b.cells=b.cells.filter(i=>b.a[i])
  b.mesh.geometry.dispose()
  b.mesh.geometry=bake(b.a,b.cells)
  b.mesh.visible=b.cells.length>0
  b.dirty=false
}
function section(scene,lot,data,cells) {
  let mesh=new T.Mesh(bake(data,cells),surface)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.position.set(lot[0],0,lot[1]);scene.add(mesh);mesh.updateMatrixWorld()
  return {a:data,mesh,cells,lot,dirty:false}
}
function tower(id,scene){
  let a=new Uint32Array(N),cells=[],rows=new Uint16Array(H)
  const name=construct(id,(x,y,z,c,g=false)=>{
    let i=key(x,y,z)
    a[i]=(c&0xffffff)|(g?glass:0)
  })
  for(let i=0;i<N;i++)if(a[i]){cells.push(i);rows[Y(i)]++}
  return {...section(scene,lots[id],a,cells),id,name,rows,blueprint:a.slice(),all:cells.slice(),total:cells.length,down:false}
}
const inv=new T.Matrix4(),localRay=new T.Ray(), hit=vec(),ep=vec()
// Grid DDA. Transformed rays can tunnel through holes in a tumbling floor.
function trace(b,origin,direction,cap) {
  if(!b.mesh.visible)return cap
  inv.copy(b.mesh.matrixWorld).invert()
  localRay.set(origin,direction).applyMatrix4(inv)
  const bounds=b.mesh.geometry.boundingBox,d=localRay.direction,o=localRay.origin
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
    this.heights=new Float32Array(168*168)
    this.settled=new Float32Array(168*168)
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
  scatter(center,c,blast,r,force,initial=null,split=false){
    const dx=center.x-blast.x,dy=center.y-blast.y,dz=center.z-blast.z
    const l=sqrt(dx*dx+dy*dy+dz*dz+.01)
    const push=force*(1.15-.59*min(l/r,1))*(.62+random()*.72),f=push/l
    const n=split?(c&glass?4:3):1
    for(let i=0;i<n;i++){
      const s=(n>1?.15+random()*.35:.65+random()*.33)
      this.spawn(center.x,center.y,center.z,c,
        dx*f+(random()-.5)*abs(push)*1.3+(initial?.x||0),
        dy*f+abs(push)*(.18+random()*.58)+(initial?.y||0),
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
      if((a.age+=dt)>=a.ttl+1){
        a.dead=true
        mesh.setMatrixAt(i,matrix.makeScale(0,0,0))
        dirty=true
        continue
      }
      live++
      const shrink=min(1,max(0,a.ttl+1-a.age))
      if(well){
        const x=well.x-a.x,y=well.y-a.y,z=well.z-a.z,l=x*x+y*y+z*z
        if(l<1600){
          a.rest=false
          const force=dt*2250/(l+9)
          a.vx+=(x+.45*z)*force;a.vz+=(z-.45*x)*force;a.vy+=(y+2)*force
        }
      }
      if(a.rest){
        // Recompute contacts bottom-up as older stones shrink or are scattered.
        const cell=round(a.x)+84+(round(a.z)+84)*168
        const base=min(2.35,this.settled[cell])
        const level=base+.48*a.sy*shrink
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
        const cell=round(a.x)+84+(round(a.z)+84)*168
        const terrain=abs(a.x)<83&&abs(a.z)<83?min(2.35,this.heights[cell]):-5
        const floorY=terrain+a.sy*.48
        if(a.y<floorY){
          a.y=floorY
          if(a.vy<0)a.vy*=-.29
          a.vx*=.66;a.vz*=.66;a.spin*=.6
          if(floorY<0){a.age=a.ttl+1}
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


const grid=new Int8Array(16).fill(-1)
lots.forEach(([x,z],i)=>{grid[(x+54)/36+4*(z+54)/36]=i})
export class City {
  constructor(scene,island,report){
    this.scene=scene;this.island=island;this.report=report
    this.rubble=new Rubble(scene)
    this.towers=lots.map((_,i)=>tower(i,scene))
    this.total=this.towers.reduce((n,b)=>n+b.total,0)
    this.falling=[];this.broken=0;this.down=0
    this.changed=true
  }
  solid(x,y,z){
    if(abs(x)>66||abs(z)>66||y<0||y>=H)return 0
    const id=grid[floor((x+72)/36)+4*floor((z+72)/36)]
    if(id<0)return 0
    const b=this.towers[id],dx=round(x-b.lot[0]),dz=round(z-b.lot[1])
    return abs(dx)<=10&&abs(dz)<=10?b.a[key(dx,floor(y),dz)]:0
  }
  trace(o,d,maxDist=230){
    let t=maxDist
    if(d.y<0)t=min(t,-o.y/d.y)
    t=min(t,this.island.raycast(o,d,t))
    for(const b of this.towers)t=trace(b,o,d,t)
    for(const b of this.falling)t=trace(b,o,d,t)
    return t
  }
  blast(center,r,force,kind='blast'){
    let n=0,glazed=0
    const props=this.island.damage(center.x,center.y,center.z,r)
    if(kind!=='laser')this.rubble.impulse(center,r*1.6,force*1.5)
    for(let b of props){
      const count=min(18,Math.ceil(b.w*b.h*b.d*3))
      for(let j=0;j<count;j++){
        this.rubble.scatter(p.set(b.x+(random()-.5)*b.w,b.y+(random()-.5)*b.h,b.z+(random()-.5)*b.d),b.color,center,r,force)
      }
    }
    for(let b of this.towers.concat(this.falling)){
      if(!b.cells.length)continue
      const m=b.mesh.matrixWorld,a=b.a
      inv.copy(m).invert()
      const target=center.clone().applyMatrix4(inv)
      if(b.mesh.geometry.boundingBox.distanceToPoint(target)>r+1)continue
      let touched=false
      const x0=max(-10,round(target.x-r-.5)),x1=min(10,round(target.x+r+.5)),z0=max(-10,round(target.z-r-.5)),z1=min(10,round(target.z+r+.5))
      const y0=max(0,floor(target.y-r-.5)),y1=min(H-1,floor(target.y+r+.5))
      for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
        const i=key(x,y,z),c=a[i]
        if(!c)continue
        const l2=p.set(x,y+.5,z).distanceToSquared(target)
        if(l2>r*r*(.91+random()*.23))continue
        a[i]=0;n++;if(c&glass)glazed++
        touched=true
        this.rubble.scatter(p.applyMatrix4(m),c,center,r,force,b.vel,random()<(kind==='laser'?.42:.18))
      }
      if(touched){
        b.dirty=true
        b.hit=target
        if(b.vel){
          b.vel.addScaledVector(q.subVectors(b.com,center).normalize(),force*.09)
          b.spin+=random()*.15
        }
      }
    }
    this.broken+=n
    if(n||props.length)this.changed=true
    if(n||props.length)this.report('damage',center,n,glazed,props.length)
    return n+props.length
  }
  // Connectivity plus the offset of surviving support from the storey above.
  // A cut on one side creates torque long before the opposite wall is severed.
  supports(b) {
    stamp++
    const {a,cells,rows}=b
    let top=0
    const counts=new Uint16Array(H),sx=new Int32Array(H),sz=new Int32Array(H)
    for(let i=0;i<P;i++)if(a[i]&&seen[i]!==stamp)flood(a,i)
    for(let i of cells)if(a[i]&&seen[i]===stamp){
      const y=Y(i)
      counts[y]++;sx[y]+=X(i);sz[y]+=Z(i);top=max(top,y)
    }
    let cut=H,rx=0,rz=0
    for(let y=0;y<top-2;y++){
      const n=counts[y]
      if(n===0||rows[y]<10||n>=rows[y]*.8)continue
      let ax=sx[y]/n,az=sz[y]/n
      const offset=sqrt(ax*ax+az*az)
      let capacity=n/rows[y]-min(.24,offset*.049)
      if(capacity<.39 && rows[y]-n>=7){cut=y+1;rx=-ax;rz=-az;break}
    }
    let lost=[]
    for(let i of cells)if(a[i]&&(Y(i)>=cut||seen[i]!==stamp)){
      lost.push(i)
    }
    if(lost.length){
      const remaining=counts.slice(0,cut).reduce((a,c)=>a+c,0)
      let chunks=[]
      if(lost.length>38){
        const src=new Uint32Array(N)
        for(let i of lost)src[i]=a[i]
        stamp++
        for(let i of lost)if(seen[i]!==stamp){
          const n=flood(src,i)
          chunks.push(Array.from(queue.subarray(0,n)))
        }
      } else chunks=[lost]
      for(let cells of chunks){
        const big=cells.length>38&&this.falling.length<22
        let cx=0,cy=0,cz=0,base=H
        const data=big?new Uint32Array(N):null
        for(let i of cells){
          const x=X(i),y=Y(i)+.5,z=Z(i)
          if(big){
            data[i]=a[i];cx+=x;cy+=y;cz+=z;base=min(base,y)
          }else{
            this.rubble.spawn(x+b.lot[0],y,z+b.lot[1],a[i],(random()-.5)*8,random()*2,(random()-.5)*8,.93)
            this.broken++
          }
          a[i]=0
        }
        if(!big)continue
        let chunk=section(this.scene,b.lot,data,cells)
        chunk.pivot=vec(cx,cy,cz).divideScalar(cells.length)
        chunk.com=chunk.pivot.clone().add(chunk.mesh.position)
        let dir=vec(rx,0,rz)
        if(dir.length()<.8)dir.set(b.hit.x+.6,0,b.hit.z)
        if(dir.length()<.5)dir.x=1
        dir.normalize().applyAxisAngle(up,(random()-.5)*.51)
        chunk.axis=vec(dir.z,.11*(random()-.5),-dir.x).normalize()
        chunk.vel=dir.multiplyScalar(2.4+random()*3.8)
        chunk.spin=.20+random()*.18
        chunk.age=0;chunk.owner=b.id;chunk.base=base;chunk.size=cells.length
        this.falling.push(chunk)
        this.report('fall',chunk.com,cells.length,b.name)
      }
      if(remaining<b.total*.36&&!b.down){
        b.down=true;this.down++
        this.report('tower',b.mesh.position,b.total,b.name)
      }
    }
    if(!b.down&&cells.filter(i=>a[i]).length<b.total*.18){
      b.down=true;this.down++;this.report('tower',b.mesh.position,b.total,b.name)
    }
    refresh(b)
  }
  shatter(b,contact){
    const vel=vec(),lever=vec(),m=b.mesh.matrixWorld
    let n=0
    for(let i of b.cells)if(b.a[i]){
      p.set(X(i),Y(i)+.5,Z(i)).applyMatrix4(m)
      lever.subVectors(p,b.com)
      vel.crossVectors(b.axis,lever).multiplyScalar(b.spin).add(b.vel)
      vel.y*=.47
      this.rubble.scatter(p,b.a[i],contact,15,7+random()*6,vel)
      n++
    }
    this.broken+=n
    this.scene.remove(b.mesh);b.mesh.geometry.dispose()
    this.changed=true
    return n
  }
  step(dt,well){
    this.rubble.update(dt,this,well)
    for(let b of this.towers)if(b.dirty)this.supports(b)
    for(let j=this.falling.length-1;j>=0;j--){
      const b=this.falling[j],{mesh,com,vel,axis}=b
      if(b.dirty)refresh(b)
      b.age+=dt
      vel.y-=23*dt
      if(well&&well.distanceTo(com)<35)vel.addScaledVector(q.subVectors(well,com).normalize(),dt*32)
      com.addScaledVector(vel,dt)
      b.spin+=.57*dt
      mesh.quaternion.premultiply(rotation.setFromAxisAngle(axis,b.spin*dt))
      mesh.position.copy(com).sub(q.copy(b.pivot).applyQuaternion(mesh.quaternion))
      mesh.updateMatrixWorld()
      let contact=null
      if(b.cells.length<28)contact=com.clone()
      else {
        const stride=max(1,floor(b.cells.length/850))
        for(let k=0;k<b.cells.length;k+=stride){
          const i=b.cells[k]
          p.set(X(i),Y(i)+.5,Z(i)).applyMatrix4(mesh.matrixWorld)
          if(p.y<.46||b.age>.45&&this.solid(p.x,p.y,p.z)&&(abs(p.x-b.lot[0])>11||abs(p.z-b.lot[1])>11||p.y<b.base-5)){
            contact=p.clone();break
          }
        }
      }
      if(contact||b.age>4.7){
        contact??=com.clone()
        this.falling.splice(j,1)
        const n=this.shatter(b,contact)
        if(n>50){
          const r=min(12,2+Math.cbrt(n)*.55)
          this.blast(contact,r,16,'crash')
          this.report('crash',contact,r,n)
        }
      }
    }
  }
  reset(){
    for(let b of this.towers){
      if(b.cells.length!==b.total||b.dirty){
        b.a.set(b.blueprint);b.cells=b.all.slice();refresh(b)
      }
      b.down=false
    }
    for(let b of this.falling){this.scene.remove(b.mesh);b.mesh.geometry.dispose()}
    this.falling.length=0;this.broken=0;this.down=0
    this.rubble.reset();this.island.reset();this.changed=true
  }
}

