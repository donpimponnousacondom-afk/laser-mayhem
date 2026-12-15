import * as T from 'three'

const {cos,sin,PI,min,max} = Math
const turn = PI*2
const up = new T.Vector3(0,1,0)
const forward = new T.Vector3(0,0,1)
const spinAxis = new T.Vector3(.36,.79,.43).normalize()
const seed = i => (Math.sin(i*81.341+3.45)*8177.42%1+1)%1
const cart = (r,a,y) => new T.Vector3(cos(a)*r,y,sin(a)*r)

// Bake the radial tool and the hot meteor crust into flat-shaded geometries.
// The fourth color channel distinguishes incandescent surfaces from metal.
class Shell {
  constructor(){ this.pos=[]; this.coat=[] }
  triangle(a,b,c,paint,glow=0){
    for(const v of [a,b,c]) {
      this.pos.push(v.x,v.y,v.z)
      this.coat.push(paint>>16,(paint>>8)&255,paint&255,glow*255)
    }
  }
  quad(a,b,c,d,paint,light){
    this.triangle(a,b,c,paint,light)
    this.triangle(c,d,a,paint,light)
  }
  ring(inner,base,outer,top,n,c,l=0,start=0,arc=turn){
    for(let i=0;i<n;i++) {
      const a=start+arc*i/n, b=start+arc*(i+1)/n
      this.quad(cart(inner,a,base),cart(inner,b,base),cart(outer,b,top),cart(outer,a,top),c,l)
    }
  }
  finish(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('coat',new T.Uint8BufferAttribute(this.coat,4,true))
    geo.computeVertexNormals()
    return geo
  }
}

function rotary(){
  const shell=new Shell()
  const lime=0xb2ff12, white=0xeaff9b, teal=0x304653, edge=0x17232f
  const n=18, step=turn/n
  shell.ring(.78,-.054,.78,.054,n*4,lime,1)
  shell.ring(.208,-.139,.208,.139,12,edge)
  for(const s of [-1,1]){
    shell.ring(0,.153*s,.086,.153*s,6,white,1)
    shell.ring(.086,.153*s,.099,.149*s,6,teal)
    shell.ring(.099,.149*s,.157,.149*s,6,edge)
    shell.ring(.157,.149*s,.189,.149*s,12,lime,1)
    shell.ring(.189,.149*s,.208,.139*s,12,0x93abbc)
    shell.ring(.205,.118*s,.286,.109*s,18,0x839bab)
    shell.ring(.286,.109*s,.327,.088*s,18,edge)
    shell.ring(.327,.088*s,.38,.081*s,36,lime,1)
    shell.ring(.38,.081*s,.53,.077*s,36,edge)
    shell.ring(.53,.077*s,.608,.071*s,36,0x708593)
    shell.ring(.608,.071*s,.645,.069*s,36,lime,1)
    shell.ring(.645,.069*s,.74,.055*s,36,teal)
    shell.ring(.74,.055*s,.78,.054*s,n*4,white,1)
    for(let i=0;i<n;i++){
      const a=i*step
      shell.ring(.401,.084*s,.495,.08*s,2,i%3===0?lime:0x566d78,i%3===0?1:0,a,.25)
      shell.ring(.661,.07*s,.722,.063*s,2,edge,0,a,.25)
      // Swept teeth with a contrasting leading edge, top bevel and lit tip.
      const a0=cart(.765,a,.055*s), a1=cart(.765,a+.88*step,.055*s)
      const b0=cart(.934,a+.65*step,.027*s), b1=cart(.89,a+1.09*step,.032*s)
      const point=cart(1,a+1.26*step,.009*s)
      shell.quad(a0,a1,b1,b0,0xadc2c8)
      shell.triangle(b0,b1,point,white,1)
      shell.triangle(a0,b0,cart(.931,a+.8*step,.028*s),lime,1)
      shell.quad(a0,b0,cart(.934,a+.65*step,0),cart(.765,a,0),lime,1)
      shell.quad(a1,b1,cart(.89,a+1.09*step,0),cart(.765,a+.88*step,0),0x6bb619,.7)
      shell.quad(b0,point,cart(1,a+1.26*step,0),cart(.934,a+.65*step,0),white,1)
      shell.quad(b1,point,cart(1,a+1.26*step,0),cart(.89,a+1.09*step,0),lime,1)
    }
  }
  return shell.finish()
}

function magma(){
  const shell=new Shell()
  const facets=new T.IcosahedronGeometry(1,2), attr=facets.attributes.position
  // Take the dual of an irregular geodesic sphere. Each shared corner of
  // the source mesh becomes a plate of crust with its own heat and relief.
  const plates=new Map()
  const sample=i=>new T.Vector3().fromBufferAttribute(attr,i)
  for(let i=0;i<attr.count;i+=3){
    const verts=[sample(i),sample(i+1),sample(i+2)]
    const corner=new T.Vector3()
    for(let j=0;j<3;j++)corner.addScaledVector(verts[j],.62+seed(i+j)*.87)
    corner.normalize().multiplyScalar(.79+.09*seed(i+8)+.06*cos(5*corner.x-3*corner.z))
    for(const v of verts){
      const key=[v.x,v.y,v.z].map(a=>Math.round(a*8192)).join()
      if(!plates.has(key))plates.set(key,{v,corners:[]})
      plates.get(key).corners.push(corner)
    }
  }
  let i=0
  for(const {v,corners} of plates.values()){
    const xAxis=new T.Vector3().crossVectors(v,Math.abs(v.y)>.9?forward:up).normalize()
    const yAxis=new T.Vector3().crossVectors(v,xAxis)
    const theta=p=>Math.atan2(p.dot(yAxis),p.dot(xAxis))
    corners.sort((a,b)=>theta(a)-theta(b))
    const center=v.clone().multiplyScalar(.79+.08*seed(i)+.061*cos(5*v.x-3*v.z))
    const inset=.046+.125*seed(i)
    const height=1.046+.12*seed(i+3)
    const foot=corners.map(v=>v.clone().lerp(center,inset).multiplyScalar(1.002))
    const face=corners.map(v=>v.clone().lerp(center,inset+.083).multiplyScalar(height))
    const crest=center.clone().multiplyScalar(height*1.042)
    const tint=seed(i+1)
    const stone=tint<.18?0x9d3413:tint<.47?0x642127:tint<.83?0x38212a:0x26192a
    for(let j=0;j<corners.length;j++){
      const k=(j+1)%corners.length
      shell.triangle(center,corners[j],corners[k],tint<.19?0xff7310:0xffcd39,1)
      if(tint<.019)continue
      shell.quad(foot[j],foot[k],face[k],face[j],seed(i+j)<.48?0xd9230a:0xff6608,.8)
      shell.triangle(crest,face[j],face[k],stone)
    }
    i++
  }
  facets.dispose()
  return shell.finish()
}

const solidVs=/*glsl*/`
  attribute vec4 coat;
  varying vec3 pigment;
  uniform float t;
  void main(){
    vec4 c=viewMatrix*instanceMatrix[3];
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    vec3 v=normalize(cameraPosition-instanceMatrix[3].xyz);
    if(dot(n,v)<0.)n=-n;
    float amount=dot(n,vec3(-.44,.78,.44));
    vec3 albedo=coat.rgb;
    float heat=coat.a;
    #ifdef FRAGMENT
      albedo=instanceColor;
      heat=smoothstep(.57,.98,albedo.r);
    #endif
    vec3 shaded=albedo*(.75+.29*amount);
    float grazing=pow(max(0.,1.-abs(dot(v,n))),3.);
    #ifdef METEOR
      shaded+=vec3(.7,.12,.02)*grazing;
      heat*=.96+.04*cos(17.*t+position.y*6.);
    #else
      shaded+=vec3(.09,.16,.29)*grazing;
    #endif
    pigment=mix(shaded,albedo,heat);
    vec3 offset=mat3(viewMatrix)*mat3(instanceMatrix)*position;
    // Keep an oversized disc readable as it leaves the first-person rig.
    float limit=length(instanceMatrix[0].xyz);
    #ifdef SAW
      offset*=min(1.,.53*length(c.xyz)/limit);
    #endif
    #ifdef FRAGMENT
      offset*=smoothstep(.75,2.,length(c.xyz));
    #endif
    gl_Position=projectionMatrix*vec4(c.xyz+offset,1.);
  }`
const solidFs=/*glsl*/`varying vec3 pigment; void main(){ gl_FragColor=vec4(pigment,1.); }`

function body(scene,geo,kind,capacity,uniforms){
  const mat=new T.ShaderMaterial({
    uniforms,defines:{[kind]:1},vertexShader:solidVs,fragmentShader:solidFs,
    side:kind==='FRAGMENT'?T.FrontSide:T.DoubleSide,toneMapped:false
  })
  const mesh=new T.InstancedMesh(geo,mat,capacity)
  mesh.count=0;mesh.visible=false
  mesh.frustumCulled=false;mesh.raycast=()=>{}
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return mesh
}

// A shared quad batch contains all coronas, the tractor beam and speed trails.
// The ribbon uses screen-linear texture coordinates even at extreme depth ratios.
const ribbonVs=/*glsl*/`
  attribute vec4 origin, target, rgba;
  varying vec4 coordinates, tint;
  varying float kind;
  uniform float t;
  void main(){
    vec4 a=viewMatrix*vec4(origin.xyz,1.);
    tint=rgba;
    kind=target.w;
    coordinates=vec4(position.xy,1.,1.);
    if(kind<.5){
      float radius=min(origin.w,length(a.xyz)*.74);
      a.xy+=position.xy*radius;
      a.xyz*=1.-min(.47,target.x/max(-a.z,.01));
      gl_Position=projectionMatrix*a;
    }else if(kind<1.5){
      vec4 b=viewMatrix*vec4(target.xyz,1.);
      vec2 slope=a.xy*b.z-b.xy*a.z;
      vec2 side=vec2(-slope.y,slope.x)*inversesqrt(max(dot(slope,slope),.0000001));
      float u=uv.y;
      vec4 c=mix(a,b,u);
      float width=mix(-a.z*.064,-b.z*.054,u)/projectionMatrix[1][1];
      c.xy+=side*position.x*width;
      gl_Position=projectionMatrix*c;
      coordinates=vec4(position.x,u,1.,1.)*gl_Position.w;
    }else if(kind<2.5){
      // A rotating lock around the held mass stays legible at long range.
      float radius=clamp(2.1,-a.z*.072,-a.z*.18)/projectionMatrix[1][1];
      a.xy+=position.xy*radius;
      a.xyz*=.58;
      gl_Position=projectionMatrix*a;
    }else{
      vec4 b=projectionMatrix*viewMatrix*vec4(origin.xyz+target.xyz,1.);
      vec2 center=b.xy/max(.01,b.w);
      float id=origin.w;
      float phase=fract(id*.37+t*(1.9+.67*fract(id*7.68)));
      float angle=id*2.39996+.19*sin(id*74.);
      vec2 ray=vec2(cos(angle),sin(angle));
      vec2 dir=ray/max(abs(ray.x),abs(ray.y));
      float offset=(.56+phase*.69)+uv.y*(.03+.16*fract(id*35.68));
      vec2 perp=vec2(-dir.y,dir.x);
      perp.x*=projectionMatrix[0][0]/projectionMatrix[1][1];
      gl_Position=vec4(center+dir*offset+position.x*perp*.0029,0.,1.);
      tint.a*=sin(3.141592*phase);
    }
  }`

const ribbonFs=/*glsl*/`
  varying vec4 coordinates, tint;
  varying float kind;
  uniform float t;
  void main(){
    vec2 p=coordinates.xy/coordinates.z;
    if(kind<.5){
      float r=dot(p,p);
      float a=tint.a*(.81*exp(-r*4.5)+.57*exp(-r*21.));
      gl_FragColor=vec4(tint.rgb*a,0.);
    }else if(kind<1.5){
      float twist=p.y*17.+t*11.;
      float phase=.52*sin(twist);
      float f=abs(abs(p.x)-abs(phase));
      float a=max(.025,min(.14,fwidth(f)));
      float wire=1.-smoothstep(.04,.04+a,f);
      float core=.55*exp(-abs(p.x)*18.);
      float trail=.34*exp(-f*6.)+.18*exp(-p.x*p.x*5.);
      float pulse=pow(.5+.5*cos(p.y*26.+t*21.),8.);
      float glow=trail+pulse*.26;
      vec3 mint=vec3(.0,1.,.68);
      gl_FragColor=vec4((mint+.2)*(wire+core)+mint*glow,.96*wire+core*.5);
    }else if(kind<2.5){
      float r=length(p);
      float a=atan(p.y,p.x);
      float edge=abs(r-.78);
      float span=smoothstep(.02,.13,cos(a*4.-3.2*t));
      float arc=(1.-smoothstep(.014,.036,edge))*span;
      float dial=(1.-smoothstep(.005,.022,abs(r-.92)))*step(.89,sin(24.*a+5.*t));
      float h=.37*exp(-edge*24.)+arc+.72*dial;
      gl_FragColor=vec4(vec3(.12,1.,.79)*h,arc*.89+dial*.53);
    }else{
      float h=(1.-p.x*p.x)*(1.-p.y*p.y)*tint.a;
      gl_FragColor=vec4(tint.rgb*h,h*.42);
    }
  }`

class Planes {
  constructor(scene,uniforms){
    const plane=new T.PlaneGeometry(2,2)
    const geo=new T.InstancedBufferGeometry()
    geo.index=plane.index
    geo.setAttribute('position',plane.attributes.position)
    geo.setAttribute('uv',plane.attributes.uv)
    this.data=new Float32Array(552*12)
    this.buffer=new T.InstancedInterleavedBuffer(this.data,12).setUsage(T.DynamicDrawUsage)
    for(const [i,name] of ['origin','target','rgba'].entries())geo.setAttribute(name,new T.InterleavedBufferAttribute(this.buffer,4,i*4))
    const mat=new T.ShaderMaterial({uniforms,vertexShader:ribbonVs,fragmentShader:ribbonFs,depthWrite:false,transparent:true,premultipliedAlpha:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false})
    this.mesh=new T.Mesh(geo,mat)
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=65
    this.mesh.raycast=()=>{}
    scene.add(this.mesh)
  }
  put(point,radius,x,y,z,kind,red,green,blue,opacity){
    let n=this.n, d=this.data
    if(n>=d.length) return
    d[n++]=point.x;d[n++]=point.y;d[n++]=point.z;d[n++]=radius
    d[n++]=x;d[n++]=y;d[n++]=z;d[n++]=kind
    d[n++]=red;d[n++]=green;d[n++]=blue;d[n++]=opacity
    this.n=n
  }
  flush(){
    this.mesh.visible=this.n>0
    this.mesh.geometry.instanceCount=this.n/12
    if(this.n>0) {
      this.buffer.clearUpdateRanges()
      this.buffer.addUpdateRange(0,this.n)
      this.buffer.needsUpdate=true
    }
  }
}

export class Ordnance {
  constructor(scene){
    const uniforms=this.uniforms={t:{value:0}}
    this.discs=body(scene,rotary(),'SAW',8,uniforms)
    this.rocks=body(scene,magma(),'METEOR',8,uniforms)
    const cube=new T.BoxGeometry()
    // The fragmentation batch uses the same shader but supplies instance color.
    cube.setAttribute('coat',new T.Uint8BufferAttribute(new Uint8Array(cube.attributes.position.count*4),4,true))
    this.fragments=body(scene,cube,'FRAGMENT',1536,uniforms)
    this.fragments.setColorAt(0,new T.Color())
    this.fragments.instanceColor.setUsage(T.DynamicDrawUsage)
    this.bodies=[this.discs,this.rocks,this.fragments]
    this.planes=new Planes(scene,uniforms)
    this.m=new T.Matrix4()
    this.q=new T.Quaternion()
    this.spin=new T.Quaternion()
    this.side=new T.Vector3()
    this.cross=new T.Vector3()
    this.p=new T.Vector3()
    this.scale=new T.Vector3()
    this.rgb=new T.Color()
    this.reset()
  }
  reset(){
    this.begin(0)
    this.end()
  }
  begin(time){
    this.time=this.uniforms.t.value=time
    for(const b of this.bodies)b.count=0
    this.planes.n=0
  }
  end(){
    for(const b of this.bodies) {
      b.visible=b.count>0
      if(!b.visible)continue
      b.instanceMatrix.clearUpdateRanges()
      b.instanceMatrix.addUpdateRange(0,b.count*16)
      b.instanceMatrix.needsUpdate=true
      if(b.instanceColor) {
        b.instanceColor.clearUpdateRanges()
        b.instanceColor.addUpdateRange(0,b.count*3)
        b.instanceColor.needsUpdate=true
      }
    }
    this.planes.flush()
  }
  _chip(position,w,h,d,r,g,b){
    const m=this.fragments
    if(m.count>=m.instanceMatrix.count)return
    this.m.compose(position,this.q,this.scale.set(w,h,d))
    m.setMatrixAt(m.count,this.m)
    m.setColorAt(m.count++,this.rgb.setRGB(r,g,b))
  }
  _plane(dir){
    this.side.crossVectors(dir,Math.abs(dir.y)>.96?forward:up).normalize()
    this.cross.crossVectors(dir,this.side)
  }
  saw(position,dir,radius){
    const {discs,planes,p,q,time}=this
    if(discs.count>=discs.instanceMatrix.count)return
    const t=time+discs.count*.19
    const yaw=Math.atan2(dir.x,dir.z)
    const pitch=(dir.y>0?1:-1)*(.285+.046*sin(t*16))
    q.setFromAxisAngle(up,yaw).multiply(this.spin.setFromAxisAngle(forward,.086*sin(t*8)))
    q.multiply(this.spin.setFromAxisAngle(this.side.set(1,0,0),pitch))
    q.multiply(this.spin.setFromAxisAngle(up,15.2*t))
    this.m.compose(position,q,this.scale.setScalar(radius))
    discs.setMatrixAt(discs.count++,this.m)
    planes.put(position,radius*1.65,radius*.42,0,0,0,.32,1,.012,.27)
    for(let i=0;i<9;i++){
      const a=turn*i/9
      p.set(cos(a)*.872*radius,0,sin(a)*.872*radius).applyQuaternion(q).add(position)
      planes.put(p,radius*.6,radius*.12,0,0,0,.43,1,.025,.52)
    }
    // A lime wake peels off the two extremities of the spinning cutter.
    this._plane(dir)
    q.setFromUnitVectors(forward,dir)
    for(let i=0;i<28;i++){
      const u=(i*.382+t*4.7)%1
      const x=(i%2?1:-1)*(.78+.18*seed(i)+.29*u)
      const y=seed(i+2)*.24-.12+sin(7*u+i)*.18*u
      const w=(.009+.013*seed(i+7))*(1-u)*radius
      p.copy(position).addScaledVector(this.side,x*radius).addScaledVector(this.cross,y*radius).addScaledVector(dir,-u*radius*3.2)
      this._chip(p,w,w,radius*(.11+.47*seed(i+5))*(1-u),.69,1,.12)
    }
  }
  meteor(position,dir,radius){
    const {rocks,planes,p,q,time}=this
    if(rocks.count>=rocks.instanceMatrix.count)return
    const t=time+rocks.count*.21
    q.setFromAxisAngle(spinAxis,t*3.8)
    q.multiply(this.spin.setFromAxisAngle(up,t*.83))
    rocks.setMatrixAt(rocks.count++,this.m.compose(position,q,this.scale.setScalar(radius)))
    planes.put(position,radius*2.42,radius*.86,0,0,0,1,.18,.012,.31)
    this._plane(dir)
    // Hot gas is sheared backwards before cooling to a sooty plume. A
    // distance-based wake stays continuous, even on a stuttering frame.
    for(let i=0;i<82;i++){
      const a=i*2.4
      const phase=(i*.618034+t*(1.77+.34*seed(i)))%1
      const u=phase**1.25
      const d=(1.03-u*.7)*(.39+.53*seed(i+2))
      const trail=radius*(.21+6.65*u)
      p.copy(position).addScaledVector(dir,-trail)
        .addScaledVector(this.side,radius*d*cos(a+.58*u)).addScaledVector(this.cross,radius*d*sin(a+.58*u))
      const w=radius*(.18+.35*seed(i+21))*(1-u**1.8)
      const soot=max(0,min(1,(u-.46)*4+seed(i+1)*.52))
      const bright=1-soot
      const ash=.16+seed(i+3)*.19
      q.setFromAxisAngle(spinAxis,a+u*5)
      this._chip(p,w,w*1.26,w,
        bright*1.25+ash*soot,
        bright*(.9-u*1.5)*(.61+seed(i+5)*.49)+ash*.76*soot,
        bright*.025+ash*.73*soot)
      if(i%4===0&&u<.65){
        planes.put(p,radius*1.52,w*.85,0,0,0,1,.29,.02,.41*bright)
      }
    }
    q.setFromUnitVectors(forward,dir)
    for(let i=0;i<14;i++){
      const a=i*turn/14
      const d=radius*(.92+.044*cos(27.*t+3*i))
      p.copy(position).addScaledVector(dir,radius*.076)
        .addScaledVector(this.side,d*cos(a)).addScaledVector(this.cross,d*sin(a))
      planes.put(p,radius*.86,radius*.19,0,0,0,.96,.25,.006,.44+.16*sin(24*t+i))
    }
    for(let i=0;i<48;i++){
      const u=(i*.382+t*(1.68+seed(i+6)*.52))%1
      const a=i*2.4
      const d=radius*(.82+.45*seed(i)+u*.47)
      p.copy(position).addScaledVector(dir,-radius*(u*5.7-.16))
        .addScaledVector(this.side,d*cos(a)).addScaledVector(this.cross,d*sin(a))
      const w=radius*(.018+.046*seed(i+3))*(1-u)
      this._chip(p,w,w,radius*(.15+.71*seed(i+21))*(1-u),1,.74-.45*u,.08)
      if(i%4===0)planes.put(p,w*7,w,0,0,0,1,.39,.01,.76)
    }
  }
  tether(from,to,time=this.time){
    this.uniforms.t.value=time
    this.planes.put(from,1,to.x,to.y,to.z,1,0,1,.7,1)
    this.planes.put(to,1,0,0,0,2,0,1,.7,1)
    this.planes.put(to,2.4,1.6,0,0,0,.016,1,.58,.72)
    this.planes.put(from,.148,.02,0,0,0,.016,1,.58,.64)
  }
  jet(from,dir,time=this.time){
    this.uniforms.t.value=time
    for(let i=0;i<44;i++)this.planes.put(from,i,dir.x,dir.y,dir.z,3,.57,.88,.99,.48)
  }
}
