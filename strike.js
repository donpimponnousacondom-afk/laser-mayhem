import * as T from 'three'

// All particles are functions of the cinematic clock. A skipped frame, a
// pause, or a shot change never accumulates a trail at the old location.
const {sin,cos,min,max,sqrt,exp,PI}=Math
const TAU=2*PI
const axis=new T.Vector3(-.34,1,-.12)
const unit=axis.clone().normalize(), up=new T.Vector3(0,1,0)
const clamp=x=>max(0,min(1,x))
const ramp=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const height=t=>{const u=clamp((t-2.4)/2.6);return 750*(1-u)*(1+.27*u)}
export const boltPosition=(target,elapsed)=>target.clone().addScaledVector(axis,height(elapsed))

// A single faceted shell. Embedded seams, recessed dark plates, luminous
// runes and the white-hot front cap retain their silhouette at high speed.
function makeBolt(){
  const pos=[],code=[]
  function band(y,r,Y,R,material=0,start=0,end=TAU,count=12){
    for(let i=0;i<count;i++){
      const a=start+(end-start)*i/count,b=start+(end-start)*(i+1)/count
      const p=[r*cos(a),y,r*sin(a)],q=[r*cos(b),y,r*sin(b)]
      const h=[R*cos(a),Y,R*sin(a)],k=[R*cos(b),Y,R*sin(b)]
      pos.push(...p,...h,...q,...q,...h,...k)
      for(let j=0;j<6;j++)code.push(material)
    }
  }
  function plate(y,Y,r,R,a,b,material){
    band(y,r,y,R,1,a,b,1)
    band(y,R,Y,R,material,a,b,1)
    band(Y,R,Y,r,1,a,b,1)
    for (const edge of [a,b]) {
      const x=cos(edge),z=sin(edge)
      pos.push(r*x,y,r*z, R*x,y,R*z, r*x,Y,r*z, r*x,Y,r*z, R*x,y,R*z, R*x,Y,R*z)
      code.push(1,1,1,1,1,1)
    }
  }
  let y=0,r=.095
  // Material indices: tungsten, polished edge, ceramic, hot seam, warning gold.
  for(const [Y,R,m] of [
    [1.8,2.4,3],[5.3,4.52,0],[6.2,4.8,1],[6.9,4.8,2],[7.38,4.84,3],
    [8.44,4.87,2],[8.8,5.25,1],[9.65,5.25,0],[10,4.7,1],
    [11.8,4.69,2],[12.15,4.98,1],[24.6,4.98,2],[25,4.52,0],
    [25.8,4.52,3],[26,5.11,1],[27.2,5.11,2],[27.6,4.68,1],
    [30.1,4.68,2],[30.7,5.35,1],[32.6,5.35,4],[33,5.17,0],
    [33.7,5.12,3],[34.3,5.41,1],[36.3,5.41,2],[37,4.76,1],
    [37.4,4.68,3],[37.4,0,2]
  ]){band(y,r,Y,R,m); y=Y;r=R}
  for(let i=0;i<12;i++){
    const a=TAU*i/12,b=a+TAU/12
    plate(12.37,24.51,4.91,5.23,a+.027,b-.027,i%3===0?1:0)
    if(i%3===0) {
      for(let k=0;k<4;k++) plate(13+k*.66,13.43+k*.66,5.17,5.31,a+.09,b-.09,2)
      plate(16.46,22.94,5.12,5.31,a+.168,b-.168,2)
      plate(16.84,22.57,5.27,5.36,a+.225,b-.225,3)
    }else{
      plate(12.47,24.3,5.13,5.28,a+.066,a+.10,1)
      plate(13,17,5.12,5.21,a+.16,b-.16,2)
      plate(19.8,24.32,5.12,5.26,a+.16,b-.16,2)
      for(let k=0;k<3;k++)plate(20.3+k*1.14,20.72+k*1.14,5.21,5.32,a+.19,b-.19,k===0?4:1)
    }
    plate(10.24,11.38,4.61,4.92,a+.09,b-.09,4)
    plate(27.79,29.8,4.61,5.25,a+.039,b-.039,0)
    if(i%2===0)plate(30.76,32.53,5.14,5.46,a+.07,b-.07,2)
    for(let k=0;k<3;k++)plate(34.56,36.16,5.34,5.52,a+.046+k*.165,a+.131+k*.165,1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('finish',new T.Float32BufferAttribute(code,1))
  geo.computeVertexNormals()
  return geo
}

const shellVS=/*glsl*/`
  attribute float finish;
  varying float mat;
  varying vec3 p,n,eye;
  void main(){
    p=position;
    mat=finish;
    n=mat3(modelMatrix)*normal;
    vec4 world=modelMatrix*vec4(position,1.);
    eye=cameraPosition-world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`
const shellFS=/*glsl*/`
  varying float mat;
  varying vec3 p,n,eye;
  uniform float t;
  void main(){
    if(p.y<391.*(t-5.))discard;
    vec3 normal=normalize(n), v=normalize(eye);
    float lit=dot(normal,vec3(-.66,.57,.46))*.5+.5;
    float rim=pow(1.-clamp(abs(dot(v,normal)),0.,1.),2.);
    vec3 sky=reflect(-v,normal);
    vec3 rgb=vec3(.18,.21,.27)+lit*vec3(.22,.24,.31);
    if(mat>.5)rgb=vec3(.54,.62,.75)+lit*.27;
    if(mat>1.5)rgb=vec3(.045,.054,.084)+lit*.082;
    rgb+=vec3(.3,.31,.38)*pow(max(0.,dot(sky,normalize(vec3(-.41,.2,-.91)))),10.);
    rgb+=vec3(.084,.097,.142)*smoothstep(.05,.18,sky.y);
    float scratch=fract(sin(dot(floor(p*16.),vec3(3.43,6.21,9.54)))*1234.56);
    rgb+=.044*(scratch-.5);
    if(mat>2.5)rgb=vec3(1.,.79,.27);
    if(mat>3.5)rgb=vec3(1.,.57,.026)*(.83+.18*lit);
    float heat=1.-smoothstep(.0,7.8,p.y);
    heat=max(heat,smoothstep(29.,39.,p.y)*.45);
    rgb+=vec3(1.,.41,.04)*heat*1.17;
    rgb+=vec3(1.,.5,.064)*rim*.74;
    rgb+=vec3(.38,.17,.025)*exp(-abs(p.y-7.15)*1.84);
    gl_FragColor=vec4(rgb,1.);
  }`

// Screen-facing plasma sheets use the projected axis, so the stream remains
// attached to the obelisk as the camera passes its shoulder.
const streamVS=/*glsl*/`
  varying vec2 p;
  uniform float t;
  void main(){
    float y=uv.y*490.;
    vec4 c=modelViewMatrix*vec4(0.,y,0.,1.);
    vec3 v=modelViewMatrix[1].xyz;
    vec2 side=vec2(-v.y,v.x)*c.z+vec2(c.y,-c.x)*v.z;
    side*=inversesqrt(max(.00001,dot(side,side)));
    float r=2.+14.*smoothstep(0.,13.,y)+18.*smoothstep(40.,310.,y);
    c.xy+=side*position.x*r;
    p=vec2(position.x,y);
    gl_Position=projectionMatrix*c;
  }`
const streamFS=/*glsl*/`
  varying vec2 p;
  uniform float t;
  float noise(float v){
    float a=floor(v);vec2 h=fract(sin(vec2(a,a+1.)*47.13)*138.39);
    float u=fract(v);return mix(h.x,h.y,u*u*(3.-2.*u));
  }
  void main(){
    float y=p.y;
    if(y<391.*(t-5.))discard;
    float col=sign(p.x)*31.;
    float wave=.7*noise(y*.057-t*13.+col)+.3*noise(y*.24-t*37.+col);
    float q=y/490.;
    float d=abs(p.x);
    float core=.31*(1.-q)*(.74+.7*wave);
    float tongues=pow(.5+.5*cos(p.x*45.+3.*wave),3.);
    float edge=d-core-tongues*.085;
    float a=(1.-smoothstep(.002,.18,edge))*smoothstep(22.,44.,y);
    vec3 skin=mix(vec3(1.,.17,.02),vec3(1.,.81,.06),1.-smoothstep(-.16,.11,edge));
    skin=mix(skin,vec3(1.,.985,.81),1.-smoothstep(-.31,-.069,edge));
    vec3 haze=vec3(1.,.18,.022)*exp(-d*d*3.8)*(.65+.4*wave);
    haze+=vec3(1.,.64,.18)*exp(-abs(d-.3)*9.)*(1.-smoothstep(30.,79.,y))*.67;
    float fade=smoothstep(.15,2.,y)*(1.-smoothstep(.45,1.,q+.13*(1.-wave)));
    vec3 rgb=a*skin+haze*(1.-a*.7);
    rgb=mix(rgb,vec3(.85,.935,1.)*rgb.r,smoothstep(4.99,5.04,t));
    gl_FragColor=vec4(rgb,a)*fade*(1.-smoothstep(5.,5.18,t));
  }`

const glowVS=/*glsl*/`
  varying vec2 p;
  void main(){
    vec4 c=modelViewMatrix*vec4(0.,2.2,0.,1.);
    c.z+=3.8;
    c.xy+=position.xy*15.;
    p=position.xy;
    gl_Position=projectionMatrix*c;
  }`
const glowFS=/*glsl*/`
  varying vec2 p;
  uniform float t;
  void main(){
    float r=length(p);
    float f=1.+.04*sin(68.*t);
    vec3 rgb=vec3(1.,.165,.013)*exp(-r*r*5.4)*.69;
    rgb+=vec3(1.,.71,.19)*exp(-r*r*26.)*.64;
    gl_FragColor=vec4(rgb*f,0.);
  }`

const planeVS=/*glsl*/`
  varying vec2 p;
  void main(){
    p=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const markerFS=/*glsl*/`
  varying vec2 p;
  uniform float t;
  float stripe(float d,float w){return 1.-smoothstep(w,w+max(fwidth(d)*1.12,.08),abs(d));}
  void main(){
    float d=length(p);
    float a=atan(p.y,p.x);
    float scan=fract(.93*t+.089*t*t);
    float fade=smoothstep(0.,.24,t);
    float pulse=1.-smoothstep(0.,.45,scan);
    float q=clamp(1.-t*.2,0.,1.);
    float s=fract((a+.15*t)*7.63944);
    float tick=step(.16,s)*step(s,.84);
    float outline=stripe(d-45.,.33)+.67*stripe(d-40.,.067);
    float dial=stripe(d-42.55,1.07)*tick*step(.5+.5*cos(a+.15*t),q+.004);
    float inner=stripe(d-(8.+29.*q),.21)*step(.2,fract((a-t*.54)*2.54648));
    float sweep=stripe(d-45.*scan,.22)*(1.-scan);
    vec2 b=abs(p);
    float dots=min(b.x,b.y);
    float arrow=stripe(d-47.-dots*.84-1.6*scan,.75)*step(dots,4.3);
    float crossMark=stripe(dots,.21)*step(4.,d)*step(d,50.);
    float rings=stripe(d-8.,.44)+stripe(d-4.,.23)+stripe(d-36.,.045)*.55;
    float h=min(1.,outline+inner+dial+crossMark+arrow+rings+sweep);
    float glow=.35*exp(-abs(d-45.)*.44)+.5*exp(-d*.1);
    float wash=(.088+.087*pulse)*step(d,45.);
    vec3 tint=mix(vec3(1.,.061,.012),vec3(1.,.40,.028),.27+pulse*.41);
    vec3 rgb=tint*(h+glow+wash)+vec3(.0,.68,.38)*arrow;
    gl_FragColor=vec4(rgb,min(.96,h+.79*wash+.56*glow))*fade;
  }`

const pillarVS=/*glsl*/`
  varying vec2 p;
  void main(){
    vec4 v=modelViewMatrix*vec4(0.,uv.y*138.,0.,1.);
    vec3 axis=modelViewMatrix[1].xyz;
    vec2 side=vec2(-axis.y,axis.x)*v.z+vec2(v.y,-v.x)*axis.z;
    v.xy+=side*inversesqrt(max(.0001,dot(side,side)))*position.x*11.;
    p=vec2(position.x,uv.y);
    gl_Position=projectionMatrix*v;
  }`
const pillarFS=/*glsl*/`
  varying vec2 p;
  uniform float t;
  void main(){
    float x=abs(p.x);
    float f=fract(6.*p.y+2.2*t);
    float chevron=(1.-smoothstep(.032,.086,abs(f-.08-x*.39)))*(1.-smoothstep(.4,.6,x));
    float laser=exp(-x*27.);
    float glow=exp(-x*4.55);
    float haze=(1.-smoothstep(.47,1.,p.y))*smoothstep(0.,.25,t);
    vec3 rgb=vec3(1.,.17,.02)*(glow+chevron)+vec3(1.,.88,.55)*laser;
    gl_FragColor=vec4(rgb,min(.94,glow*.52+laser+chevron*.9))*haze*(1.-.86*smoothstep(4.61,4.87,t));
  }`

// Low, rippling condensation fronts, offset in height as well as time.
const waveVS=/*glsl*/`
  varying vec2 p;
  varying float fade;
  uniform float t;
  void main(){
    float phase=position.z;
    float u=max(0.,t-5.-phase*.195);
    float h=1.-exp(-3.52*u);
    float radius=h*(99.-phase*17.);
    float s=position.x;
    float angle=position.y;
    float wobble=sin(13.*angle)+.5*sin(32.*angle+4.*u);
    float d=radius*(.75+.27*s+.004*wobble);
    float y=(13.+phase*21.+(1.-s)*9.+wobble*.64)*h+u*6.;
    p=vec2(s,angle);
    fade=smoothstep(0.,.06,u)*(1.-smoothstep(.17,1.08,u));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(d*cos(angle),y,d*sin(angle),1.);
  }`
const waveFS=/*glsl*/`
  varying vec2 p;
  varying float fade;
  void main(){
    float edge=p.x-.912;
    float noise=sin(33.*p.y+4.*p.x)*.5+.5;
    float line=1.-smoothstep(.01,.045,abs(edge));
    float wake=pow(p.x,2.)*(1.-smoothstep(.87,.98,p.x));
    float h=(line*.73+wake*(.25+.11*noise)+.25*exp(-abs(edge)*15.))*fade;
    gl_FragColor=vec4(.91,1.,1.,.74)*h;
  }`
function makeWaves(){
  const pos=[]
  for(let i=0;i<192;i++){
    const a=TAU*i/192,b=TAU*(i+1)/192
    for(const j of [0,1])pos.push(0,a,j,1,a,j,0,b,j,0,b,j,1,a,j,1,b,j)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  return geo
}
const groundFS=/*glsl*/`
  varying vec2 p;
  uniform float t;
  float wave(float d, float u, float speed) {
    float gap=d-(1.-exp(-3.2*u))*speed;
    float air=exp(-abs(gap)*.44);
    float front=1.-smoothstep(.12,1.13,abs(gap));
    return step(0.,u)*(1.-smoothstep(.18,1.,u))*(.48*air+.75*front);
  }
  void main(){
    float age=t-5.;
    float a=atan(p.y,p.x), d=length(p);
    float wobble=sin(a*16.)*.14+.06*cos(a*35.);
    float h=wave(d+wobble,age,94.)+wave(d-wobble,age-.144,81.)+wave(d,age-.336,68.);
    float fade=1.-smoothstep(2.42,3.49,age);
    float reach=48.*(1.-exp(-4.4*age));
    float shadow=(1.-smoothstep(.49,1.31,d/max(.015,reach)))*fade;
    float fissure=.5+.5*cos(31.*a+sin(a*39.)*2.+1.2*sin(d*.78)+sin(d*1.6));
    float dark=shadow*(.46+.47*pow(fissure,12.));
    float flash=exp(-12.*age)*exp(-d*.036);
    gl_FragColor=vec4(vec3(.052,.073,.11)*dark+vec3(.93,.99,1.)*(h+flash),min(1.,dark+h*.82));
  }`
const particlesVS=/*glsl*/`
  varying vec3 pigment;
  void main(){
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float sun=dot(n,vec3(-.55,.76,.35));
    vec3 tint=instanceColor;
    #ifdef DUST
      vec3 center=mat3(instanceMatrix)*position;
      float ambient=clamp(.65+n.y*.11+center.y*.019+sun*.16,.47,1.14);
      pigment=tint*ambient+vec3(.076,.097,.141)*(1.-sun*.41);
    #else
      pigment=tint*(.81+.22*sun)+vec3(.012,.024,.058)*max(0.,-sun);
      if(tint.r>1.)pigment=tint;
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`
const particlesFS=/*glsl*/`
  varying vec3 pigment;
  void main(){gl_FragColor=vec4(pigment,1.);}`

// A much softer layer of fine dust rides the same billows as the coarse
// geometry and shares its instance transforms.
const hazeVS=/*glsl*/`
  varying vec2 p;
  varying vec3 tint;
  varying float fade;
  void main(){
    float size=length(instanceMatrix[1].xyz);
    vec4 c=modelViewMatrix*instanceMatrix[3];
    p=position.xy;
    c.xy+=p*size*2.35;
    c.z+=size*.96;
    tint=instanceColor*(.95+.2*p.y);
    fade=smoothstep(.04,1.65,size);
    gl_Position=projectionMatrix*c;
  }`
const hazeFS=/*glsl*/`
  varying vec2 p;
  varying vec3 tint;
  varying float fade;
  void main(){
    float alpha=max(0.,1.-dot(p,p));
    gl_FragColor=vec4(tint,alpha*alpha*.245*fade);
  }`

class Pool {
  constructor(parent,dust,capacity){
    const geometry=dust?new T.IcosahedronGeometry(1,0):new T.BoxGeometry()
    if(dust){
      const p=geometry.attributes.position
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),c=p.getZ(i)
        p.setXYZ(i,a+.16*b*c,b-.2*a*c,c+.16*a*b)
      }
      geometry.computeVertexNormals()
    }
    const mat=new T.ShaderMaterial({vertexShader:particlesVS,fragmentShader:particlesFS,defines:dust?{DUST:1}:{}})
    const mesh=this.mesh=new T.InstancedMesh(geometry,mat,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.col=new T.Color()
    mesh.setColorAt(0,this.col)
    mesh.instanceColor.setUsage(T.DynamicDrawUsage)
    this.mat=new T.Matrix4()
    this.q=new T.Quaternion()
    this.euler=new T.Euler()
    this.p=new T.Vector3()
    this.scale=new T.Vector3()
    mesh.raycast=()=>{}
    mesh.frustumCulled=false
    parent.add(mesh)
  }
  put(x,y,z,w,h,d,r,g,b,ax=0,ay=0,az=0){
    const mesh=this.mesh
    if(min(w,h,d)<.002||mesh.count>=mesh.instanceMatrix.count)return
    this.q.setFromEuler(this.euler.set(ax,ay,az,'YXZ'))
    mesh.setMatrixAt(mesh.count,this.mat.compose(this.p.set(x,y,z),this.q,this.scale.set(w,h,d)))
    mesh.setColorAt(mesh.count++,this.col.setRGB(r,g,b))
  }
  begin(){this.mesh.count=0}
  end(){
    const m=this.mesh
    m.visible=m.count>0
    if(!m.visible)return
    for(const a of [m.instanceMatrix,m.instanceColor]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,m.count*a.itemSize)
      a.needsUpdate=true
    }
  }
}

function layer(parent,geometry,uniforms,vs,fs,order,through=false){
  const mat=new T.ShaderMaterial({
    uniforms,vertexShader:vs,fragmentShader:fs,transparent:!!order,depthWrite:!order,depthTest:!through,
    side:T.DoubleSide,forceSinglePass:true,premultipliedAlpha:true,toneMapped:false
  })
  const m=new T.Mesh(geometry,mat)
  m.renderOrder=order
  m.frustumCulled=false
  m.raycast=()=>{}
  parent.add(m)
  return m
}

const profile=Array.from({length:1600},(_,i)=>{
  let state=(i*677+24301)>>>0
  const rand=()=>{state=Math.imul(state^(state>>>13),0x5bd1e995)>>>0;return state/4294967296}
  const a=rand()*TAU
  return {a,cs:cos(a),sn:sin(a),j:rand(),k:rand(),l:rand(),m:rand(),n:rand(),o:rand()}
})

export class StrikeFX {
  constructor(scene){
    const uniforms=this.uniforms={t:{value:0}}
    const root=this.root=new T.Group()
    root.name='Orbital strike'
    scene.add(root)
    const bolt=this.bolt=new T.Group()
    bolt.quaternion.setFromUnitVectors(up,unit)
    root.add(bolt)
    this.shell=layer(bolt,makeBolt(),uniforms,shellVS,shellFS,0)
    this.stream=layer(bolt,new T.PlaneGeometry(2,2,1,112),uniforms,streamVS,streamFS,50)
    this.glow=layer(bolt,new T.PlaneGeometry(2,2),uniforms,glowVS,glowFS,51)
    this.embers=new Pool(bolt,false,530)
    this.ring=layer(root,new T.PlaneGeometry(112,112),uniforms,planeVS,markerFS,70,true)
    this.ring.rotation.x=-PI/2
    this.ring.position.y=.32
    this.column=layer(root,new T.PlaneGeometry(2,2),uniforms,pillarVS,pillarFS,71,true)
    this.earth=layer(root,new T.PlaneGeometry(200,200),uniforms,planeVS,groundFS,52)
    this.earth.rotation.x=-PI/2
    this.earth.position.y=.34
    this.waves=layer(root,makeWaves(),uniforms,waveVS,waveFS,53)
    this.dust=new Pool(root,true,1200)
    const haze=new T.ShaderMaterial({vertexShader:hazeVS,fragmentShader:hazeFS,transparent:true,depthWrite:false})
    this.haze=new T.InstancedMesh(new T.PlaneGeometry(2,2),haze,0)
    this.haze.instanceMatrix=this.dust.mesh.instanceMatrix
    this.haze.instanceColor=this.dust.mesh.instanceColor
    this.haze.frustumCulled=false
    this.haze.renderOrder=51
    this.haze.raycast=()=>{}
    root.add(this.haze)
    this.stone=new Pool(root,false,1450)
    this.reset()
  }
  reset(){
    this.root.visible=false
    this.bolt.visible=this.column.visible=this.ring.visible=this.earth.visible=this.waves.visible=this.haze.visible=false
    for(const p of [this.stone,this.dust,this.embers]){p.begin();p.end()}
  }
  update(dt,elapsed,target,camera){
    if(elapsed<0||elapsed>=8.5){this.reset();return}
    const t=this.uniforms.t.value=elapsed
    this.root.visible=true
    this.root.position.copy(target)
    this.bolt.visible=t>=2.4&&t<5.18
    this.ring.visible=this.column.visible=t<5
    this.earth.visible=t>=5
    this.waves.visible=t>=5&&t<6.28
    this.stone.begin();this.dust.begin();this.embers.begin()
    if(this.bolt.visible)this.flight(t)
    if(t>=5){
      // Gradually accelerate settling as the camera pulls away, revealing
      // the permanent crater just before control returns to the player.
      const u=max(0,t-6.18)
      this.impact(t-5+(u<.84?u*u*.8:1.344*(u-.42)))
    }
    this.stone.end();this.dust.end();this.embers.end()
    this.haze.count=this.dust.mesh.count
    this.haze.visible=this.haze.count>0
  }
  flight(t){
    // Let the tail of the obelisk follow its tip into the pavement.
    // Residual re-entry light cools to white, then dissipates.
    this.bolt.position.copy(axis).multiplyScalar(height(t)).addScaledVector(unit,-391*max(0,t-5))
    this.shell.rotation.y=t*1.31
    this.glow.visible=t<5
    this.shell.visible=t<5.096
    if(t>=5)return
    for(let i=0;i<510;i++){
      const {cs,sn,j,k,l,m,n,o}=profile[i]
      const u=(o+(t-2.4)*(.71+k*.6))%1
      const depth=u**1.67
      const y=4+depth*398
      const x=5.1+depth*28
      const radius=x*(.73+.96*j)+min(1,depth*8)*l*7
      const width=(.036+.29*n)*(.98+depth*1.8)*(1-u**4)
      this.embers.put(cs*radius,y,sn*radius,width,(.31+12*m)*min(1,y*.029),width,1.25,.25+.56*l,.03+.09*m,.048*sn,t,.048*-cs)
    }
  }
  impact(t){
    const {stone,dust}=this
    const age=t
    // Slabs are levered up by successive travelling ridges. They sink back
    // under loose material instead of hanging in the air behind the wave.
    for(let i=0;i<224;i++){
      const {a,cs,sn,j,k,l,m,n,o}=profile[i]
      const radius=7+sqrt(j)*38
      const u=age-radius*.0063
      if(u<=0)continue
      const wave=sin(PI*clamp(u/(.41+.62*l)))
      const fade=ramp(0,.089,u)*(1-ramp(3.73+o,5.55,u))
      const d=(radius+wave*3.4)
      const w=(2.65+k*4.1)*fade
      const c=.23+.37*l
      stone.put(d*cs,-.43+(wave*(1.9+5.23*n)+.91)*fade,d*sn,w,.36+1.23*m,w*.86,c,c*.91,c*.86,.35*k,-a,-(.21+wave)*(.81+l))
    }
    // A broad annular avalanche and its finer, expanding shock front.
    for(let i=0;i<410;i++){
      const {a,cs,sn,j,k,l,m,n,o}=profile[i+250]
      const outer=i<185
      const u=t-j*(outer?.11:.32)
      if(u<=0)continue
      const drift=outer?60+15*k:29+23*k
      const d=drift*(1-exp(-u*(outer?3.5:2.2)))
      const scale=(outer?3.3:8.3)*(.32+.81*l)
      const open=ramp(0,outer?.22:.42,u)
      const fade=1-ramp(outer?.44+.49*n:1.55+o,outer?1.52+.49*n:3.87+o,u)
      const v=scale*open*fade
      if(v<.025)continue
      const y=v*(.21+.68*n)+min(10,u*3.4)*m
      const tone=(outer?1.02:.67)+.24*j
      dust.put(cs*d,y,sn*d,v*1.35,v*(.69+k),v,tone,tone*.914,tone*.826,a,-a+u*.36,u*.33)
    }
    // Rising curtain. Each column has a different trajectory and a tapered
    // serrated edge, made of coarse angular billows and small satellites.
    for(let col=0;col<30;col++){
      const base=profile[col+896]
      const a=col*2.399963,cs=cos(a),sn=sin(a)
      const depth=.22+.78*base.l
      const u=t-base.m*.171
      if(u<=0)continue
      const h=(81.-depth*52)*(1.-exp(-u*2.98))
      const radius=depth*37*(1.-exp(-u*2.17))
      const fall=1.5*max(0,u-1.2)**2
      for(let k=0;k<22;k++){
        const {j,l,m,n,o}=profile[22*col+k+28]
        const s=(k+1)/22
        const reach=radius*(.21+.79*s)
        const fade=1-ramp(1.7+1.2*m,4.21+1.43*m,u)
        const lift=h*s-fall+min(5.,u)*n*2.3
        const size=(2.9+5.23*l)*(1.26-.68*s)*ramp(0,.18+o*.38,u)*fade
        if(lift<-.22||size<.02)continue
        const hue=.54+.25*m+.112*s+.13*base.j
        dust.put(reach*cs+(j-.5)*size*1.58,lift,reach*sn+(n-.5)*size*1.58,
          size,size*(.82+.73*o),size,hue,hue*.94,hue*.88,n+u*.21,a+.24*u,o+.24*u)
      }
    }
    // Ballistic ejecta leave narrow lines in the dust, loft and rain back
    // down through it. Coarse blocks remain on the pavement a little longer.
    for(let i=0;i<1032;i++){
      const {a,cs,sn,j,k,l,m,n,o}=profile[i+135]
      const u=age-j*.32
      if(u<0)continue
      const speed=(i%3?21:53)*(1.+m*.73)
      const lift=10+65*l
      const y=lift*u-19.8*u*u
      const d=3.+(1-exp(-u*1.34))*speed
      const fade=1-ramp(3.6+k,5.23+o*.58,u)
      const s=(.23+1.31*n*n)*fade
      if(s<.012||y<0&&i%3)continue
      const tone=.14+.46*k
      const angle=y>0?n+u*(2.1+6.*l):0
      stone.put(cs*d,max(s*.32,y),sn*d,s,s*.71,s*(.42+.71*l),tone,tone*.94,tone*.89,angle,a+angle,angle*.76)
    }
  }
}
