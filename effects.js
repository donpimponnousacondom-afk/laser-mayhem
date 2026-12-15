import * as T from 'three'
import {ImpactFX} from './impact-fx.js'

// Effects are authored in display colour, like a small sprite atlas. The batches
// use premultiplied alpha so an emissive fringe and a solid core can share a draw.
const TAU = Math.PI * 2
const rand = Math.random
const range = (a,b) => a+(b-a)*rand()
const clamp = x => Math.max(0, Math.min(1,x))
const plane = new T.PlaneGeometry(2,2)


class Batch {
  constructor(scene, base, max, order, uniforms, vs, fs) {
    const geo = this.geo = new T.InstancedBufferGeometry()
    geo.index = base.index
    for (const [k,v] of Object.entries(base.attributes)) geo.setAttribute(k,v)
    this.data = new Float32Array(max * 12)
    this.buffer = new T.InstancedInterleavedBuffer(this.data,12).setUsage(T.DynamicDrawUsage)
    for(let i=0;i<3;i++) geo.setAttribute('i'+i,new T.InterleavedBufferAttribute(this.buffer,4,4*i))
    geo.instanceCount = this.n = 0
    const transparent = order > 0
    const material = new T.ShaderMaterial({
      vertexShader: 'attribute vec4 i0, i1, i2; uniform float clock;\n'+vs,
      fragmentShader: 'uniform float clock;\n'+fs,
      uniforms, transparent, premultipliedAlpha:true, depthWrite:!transparent,
      side:transparent ? T.DoubleSide : T.FrontSide, forceSinglePass:true,
      toneMapped:false
    })
    this.mesh = new T.Mesh(geo,material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = order
    this.mesh.visible = false
    this.mesh.raycast = ()=>{}
    scene.add(this.mesh)
  }
  put(a,b,c,d,e,f,g,h,i,j,k,l) {
    let n=this.n, t=this.data
    if (n>=t.length) return
    t[n++]=a; t[n++]=b; t[n++]=c; t[n++]=d
    t[n++]=e; t[n++]=f; t[n++]=g; t[n++]=h
    t[n++]=i; t[n++]=j; t[n++]=k; t[n++]=l
    this.n=n
  }
  end() {
    this.mesh.visible = this.n>0
    this.geo.instanceCount = this.n/12
    if (this.n) {
      this.buffer.clearUpdateRanges()
      this.buffer.addUpdateRange(0,this.n)
      this.buffer.needsUpdate = true
    }
    this.n=0
  }
}

// Printed smoke. Four overlapping, slightly different scallops share one
// silhouette. Depth testing keeps little curls tucked behind flying blocks.
// i1 holds the roll, second lobe offset, squash, and a random tone offset.
const pyroVs = /* glsl */`
varying vec2 p;
varying vec3 face, shade;
varying float curl;
void main(){
  vec4 v=viewMatrix*vec4(i0.xyz,1.);
  float c=cos(i1.x),s=sin(i1.x);
  float r=min(i0.w*.87,.46*abs(v.z));
  v.xy+=mat2(c,s,-s,c)*position.xy*r*vec2(1.,i1.z);
  p=position.xy; curl=i1.y;
  face=i2.xyz;
  shade=mix(vec3(.21,.105,.23),vec3(.72,.20,.14),i2.w);
  shade=mix(shade,face,.28+i1.w*.14);
  gl_Position=projectionMatrix*v;
}`
const pyroFs = /* glsl */`
varying vec2 p;
varying vec3 face, shade;
varying float curl;
float puff(vec2 a){
  float t=length(a-vec2(curl,.21))-.62;
  t=min(t,length(a-vec2(-.43,-.14))-.46);
  t=min(t,length(a-vec2(.42,.0))-.49);
  return min(t,length(a-vec2(.12,-.33))-.47);
}
void main(){
  float d=puff(p);
  float aa=clamp(fwidth(p.x),.012,.21);
  if(d>0.)discard;
  float shadow=puff(p-vec2(.13,.25));
  vec3 ink=vec3(.17,.085,.19);
  vec3 c=mix(face,shade,smoothstep(-aa,aa,shadow));
  // Offset circular ink dots remain anchored to the print screen.
  vec2 grid=fract(vec2(gl_FragCoord.x+gl_FragCoord.y,gl_FragCoord.x-gl_FragCoord.y)*.17)-.5;
  float dotInk=1.-smoothstep(.15,.32,length(grid));
  c=mix(c,ink,.38*dotInk*smoothstep(-.19,.04,shadow)*(1.-smoothstep(.06,.16,aa)));
  float glint=length(p-vec2(curl+.092,.092))-.666;
  float rim=smoothstep(-aa,aa,glint)*smoothstep(.25,.68,p.y);
  c=mix(c,vec3(1.,.945,.755),rim*.95);
  float line=smoothstep(-.063-aa,-.053+aa,d);
  float weight=1.-smoothstep(.055,.185,aa);
  gl_FragColor=vec4(mix(c,ink,line*weight*.95),1.);
}`

// View-space billboards. i2 = stretch, rotation, bloom cross, depth bias.
const haloVs = /* glsl */`
varying vec2 p;
varying vec4 col;
varying float star;
void main() {
  vec4 v = viewMatrix*vec4(i0.xyz,1.);
  p = position.xy;
  col = i1;
  star = i2.z;
  float c=cos(i2.y), s=sin(i2.y);
  v.xy += mat2(c,s,-s,c)*vec2(i2.x,1.)*p*i0.w;
  // Pull the bloom out of the solid geometry without moving its centre.
  v.xyz *= 1.-clamp(i2.w/max(.001,-v.z),0.,.45);
  gl_Position=projectionMatrix*v;
}`
const haloFs = /* glsl */`
varying vec2 p;
varying vec4 col;
varying float star;
void main() {
  float d=dot(p,p);
  float bloom=exp(-d*7.)*.6+exp(-d*23.)*.52+exp(-d*200.)*.9;
  if(star<0.){
    // The brightest flying embers catch the sun as a four-point glint.
    vec2 l=abs(p);
    float glint=max(l.x,l.y)+5.*min(l.x,l.y);
    float edge=1.-smoothstep(.76,1.,glint);
    gl_FragColor=vec4((col.rgb*.44+vec3(.64,.62,.48))*col.a*edge,.83*col.a*edge);
    return;
  }
  if (star>0.) {
    vec2 l=abs(p);
    bloom+=.55*star*exp(-min(l.x,l.y)*75.)*(1.-max(l.x,l.y));
  }
  gl_FragColor=vec4(col.rgb*col.a*bloom,0.);
}`

// Expensive plasma shading is restricted to the beam ribbon. Its coordinates
// stay screen-linear even when one end is a few centimetres from the player.
const lineVs = /* glsl */`
varying vec4 color;
varying vec4 q;
void main(){
  vec4 a=viewMatrix*vec4(i0.xyz,1.);
  vec4 b=viewMatrix*vec4(i1.xyz,1.);
  vec2 slope = a.xy*b.z - b.xy*a.z;
  vec2 side=vec2(-slope.y,slope.x)*inversesqrt(max(1.e-10,dot(slope,slope)));
  float t=uv.y;
  vec4 c=mix(a,b,t);
  c.xy+=side*position.x*mix(i0.w,i1.w,t);
  gl_Position=projectionMatrix*c;
  float width=mix(i0.w,i1.w,t);
  q=vec4(position.x*width,t*gl_Position.w,gl_Position.w,width);
  color=i2;
}`
const lineFs = /* glsl */`
varying vec4 color;
varying vec4 q;
float arc(float x,float seed) {
  vec2 h=fract(vec2(floor(x),floor(x)+1.)*.1031+seed);
  h*=h+33.33;
  return mix(fract(h.x*h.x),fract(h.y*h.y),fract(x));
}
void main(){
  vec2 p=q.xy/max(q.wz,vec2(.000001));
  float d=abs(p.x);
  float t=p.y;
  if (color.w<0.) {
    float power=-color.w;
    float wave=sin(clock*36.-t*18.);
    float core=.212+.014*wave;
    vec3 surface=mix(vec3(.035,.49,.5),vec3(.06,1.,.79),1.-smoothstep(.18,.48,d));
    surface=mix(surface,vec3(1.,1.,.91),1.-smoothstep(core-.035,core+.012,d));
    float a=1.-smoothstep(.42,.57,d);
    vec3 glow=vec3(.0,.48,.41)*exp(-d*d*3.9);
    // An uneven dry-brush edge against the hot core.
    float outline=1.-smoothstep(.014,.067,abs(d-.52-.016*wave));
    surface=mix(surface,vec3(.075,.145,.22),outline);
    a=max(a,outline*.91);
    float phase=floor(clock*18.)*.047;
    float bolt=.23+.17*arc(t*11.,phase)+.39*arc(t*25.,.53+phase);
    float live=(.3+.7*max(0.,wave))*smoothstep(0.,.1,t)*(1.-smoothstep(.85,1.,t));
    float gap=abs(d-bolt);
    glow+=live*vec3(.38,1.,1.)*(.6*exp(-gap*42.)+exp(-gap*185.));
    float stripes=max(0.,sin(72.*t-53.*clock));
    glow+=.18*stripes*vec3(0.,1.,1.)*exp(-abs(d-.43)*16.);
    gl_FragColor=vec4((surface*a+glow*(1.-a))*(.8+.2*power),a);
  } else {
    float f=min(1.,t*4.)*color.w*(1.-smoothstep(.5,.99,d));
    vec3 fill=mix(color.rgb,vec3(1.,.98,.75),smoothstep(.58,.85,t));
    gl_FragColor=vec4(fill*f,.85*f);
  }
}`
const fieldVs = /* glsl */`
varying vec2 p;
varying vec4 f;
varying vec4 col;
void main(){
  vec4 v=viewMatrix*vec4(i0.xyz,1.);
  p=position.xy; f=i2; col=i1;
  float c=cos(f.z),s=sin(f.z);
  float radius=i0.w;
  if(f.y>.5) radius=min(radius,.92*length(v.xyz));
  v.xy+=mat2(c,s,-s,c)*p*vec2(1.,f.w)*radius;
  if(f.y>1.5)v.xyz*=1.-clamp(radius*.44/max(.001,-v.z),0.,.32);
  gl_Position=projectionMatrix*v;
}`
const fieldFs = /* glsl */`
varying vec2 p;
varying vec4 f;
varying vec4 col;
void main(){
  float d=length(p);
  float a=atan(p.y,p.x);
  float t=f.x;
  if(f.y>1.5){
    // A cut-paper star. Vary the length and lean of each point, keep a
    // tiny warm outline, then break it into tapered speed marks.
    float teeth=f.y<2.5?14.:9.;
    float wedge=(a/6.2831853+.5)*teeth;
    float n=floor(wedge);
    float tip=.54+.42*fract(n*.618+f.z);
    float x=fract(wedge);
    float mid=.36+.23*fract(n*.39);
    float peak=min(x/mid,(1.-x)/(1.-mid));
    float inner=.32-.23*t;
    float outer=mix(inner,tip,peak*peak);
    float diff=d-outer;
    float aa=clamp(fwidth(d),.004,.065);
    float stroke=max(.018,aa);
    float alpha=1.-smoothstep(-aa,aa,diff);
    float iris=smoothstep(.01,.74,t)*.81;
    alpha*=smoothstep(iris-aa-.12,iris+aa+.005,d);
    vec3 pigment=mix(vec3(1.,1.,.83),col.rgb,smoothstep(-.16,-.065,diff));
    pigment=mix(pigment,vec3(.205,.07,.18),smoothstep(-aa-stroke,-stroke+aa,diff)*.9);
    alpha*=col.a*(1.-smoothstep(.57,1.,t));
    gl_FragColor=vec4(pigment*alpha,alpha);
    return;
  }
  if (f.y<.5) {
    // Compressed-air front, with an uneven, broken secondary wave.
    float w=max(.008,1.3*fwidth(d));
    float edge=abs(d-.89);
    float alpha=(1.-smoothstep(0.,w+.034*(1.-t),edge));
    float gap=step(-.23,sin(a*7.+t)*cos(a*3.+t));
    alpha+=gap*.32*(1.-smoothstep(0.,w+.023,abs(d-.71-t*.15)));
    alpha=alpha*.72+.19*exp(-edge*15.);
    float fade=(1.-t)*(1.-.52*t)*col.a;
    gl_FragColor=vec4(col.rgb*alpha*fade,.44*alpha*fade);
    return;
  }
  // Orbital streaks pull inwards, collapse, and leave the silhouette of
  // a black core behind the approaching half of the luminous disk.
  float core=.253+.009*sin(clock*22.);
  vec3 violet=vec3(.60,.16,.84);
  vec3 hot=vec3(1.,.81,.77);
  float arc=0.;
  float phase=clock*8.;
  for(int i=1;i<=5;i++){
    float s=float(i);
    float r=fract(s*.2-phase*.08)*.71+.28;
    float falloff=smoothstep(.22,.40,r)*(1.-smoothstep(.65,1.,r));
    float pulse=sin(2.*a+s*8.-phase+7.*d)*.5+.5;
    arc+=pow(pulse,4.)*falloff*exp(-abs(d-r-.044*cos(a+s))*88.);
  }
  float ring=abs(d-core);
  float outside=smoothstep(core-.015,core+.01,d);
  float glow=exp(-ring*10.)+.34*exp(-d*2.);
  vec3 rgb=violet*(glow+arc*.88)*outside;
  float opacity=1.-outside*.88;
  rgb+=mix(violet,hot,.6)*exp(-ring*62.);
  rgb+=hot*exp(-ring*180.);
  rgb+=vec3(.075,.035,.15)*(1.-outside);
  float ripple=abs(d-core-.084-.014*sin(3.*a+phase));
  rgb+=vec3(.98,.43,.42)*(1.-smoothstep(.001,.008,ripple))*smoothstep(-.09,.6,sin(a*4.+phase));
  vec2 oval=vec2(p.x,p.y*5.7);
  float angle=atan(oval.y,oval.x);
  float disk=length(oval);
  float spiral=.5+.5*sin(76.*disk-angle*3.+phase*2.)*max(0.,1.-fwidth(disk)*18.);
  float lit=(.76+.24*spiral)+.4*oval.x;
  float band=lit*exp(-abs(disk-.54)*8.);
  float stripe=exp(-abs(p.y)*47.)*(1.-smoothstep(.32,.9,abs(p.x)));
  float diskLight=(band+stripe*.45)*mix(outside,1.,1.-smoothstep(-.02,.02,p.y));
  rgb+=mix(violet,hot,diskLight)*diskLight;
  float feather=1.-smoothstep(.8,1.,d);
  gl_FragColor=vec4(rgb,opacity)*feather;
}`

// The ring buffer replaces the oldest fragment in case of a chain reaction.
class Pool {
  constructor(n) {
    this.items=Array.from({ length:n },()=>({life:0}))
    this.head=0
    this.remaining=0
  }
  get(x,y,z,life,r) {
    const p=this.items[this.head]
    this.head=(this.head+1)%this.items.length
    p.x=x; p.y=y; p.z=z; p.life=life; p.age=0; p.r=r
    this.remaining=Math.max(this.remaining,life)
    return p
  }
  clear(){ this.remaining=this.head=0; for (const p of this.items) p.life=0 }
}

export class Effects {
  constructor(scene) {
    const uniforms=this.uniforms={clock:{value:0}}
    // Room for the pooled puffs plus a full mushroom cloud.
    this.clouds=new Batch(scene,plane,1120,0,uniforms,pyroVs,pyroFs)
    this.halo=new Batch(scene,plane,320,61,uniforms,haloVs,haloFs)
    this.streaks=new Batch(scene,plane,1420,62,uniforms,lineVs,lineFs)
    this.beams=new Batch(scene,plane,8,63,uniforms,lineVs,lineFs)
    this.fields=new Batch(scene,plane,96,64,uniforms,fieldVs,fieldFs)
    this.puff=new Pool(720)
    this.spark=new Pool(1400)
    this.burst=new Pool(32)
    this.impacts=new ImpactFX(this,scene,Batch,Pool,plane)
    this.light=new T.PointLight(0xff9a5c,0,30,2)
    this.light.castShadow=false
    scene.add(this.light)
    this.start=new T.Vector3()
    this.end=new T.Vector3()
    this.dir=new T.Vector3()
    this.offset=new T.Vector3()
    this.lightPoint=new T.Vector3()
    this.reset()
  }

  reset(){
    this.puff.clear(); this.spark.clear(); this.burst.clear()
    this.impacts.reset()
    this.on=false
    this.light.intensity=0
    this.pending=0
    this.time=0
    this.lastCrash=-1
    for(const b of [this.clouds,this.halo,this.streaks,this.beams,this.fields]){
      b.n=0; b.end()
    }
  }

  beam(from,to,power=1,hit=true){
    this.start.copy(from)
    this.end.copy(to)
    this.on=power>.001
    this.power=clamp(power)
    this.hit=hit
  }

  _flare(x,y,z,r,red,green,blue,opacity,bias=0,cross=0,stretch=1,angle=0){
    this.halo.put(x,y,z,r,red,green,blue,opacity,stretch,angle,cross,bias)
  }

  _illuminate(point,intensity,radius,color) {
    if(intensity<=this.pending) return
    this.pending=intensity
    this.lightPoint.copy(point)
    this.light.distance=radius
    this.light.color.setHex(color)
  }

  _beam(camera,time){
    const from=this.start, to=this.end
    const k=.48+.52*this.power
    const dir=this.dir.setFromMatrixColumn(camera.matrixWorld,2).negate()
    const near=Math.max(.08,this.offset.subVectors(from,camera.position).dot(dir))
    const far=Math.max(near,this.offset.subVectors(to,camera.position).dot(dir))
    const angle=1/camera.projectionMatrix.elements[5]
    // The plasma widens in world space but tapers on screen.
    const r0=near*angle*(.164+.008*Math.cos(time*70))*k
    const r1=Math.min(1.35+far*angle*.031,far*angle*.079)*k
    this.beams.put(from.x,from.y,from.z,r0,to.x,to.y,to.z,r1,0,0,0,-this.power)
    this._flare(from.x,from.y,from.z,r0*2.1,.02,.79,.64,.8,0,1.7)
    this._flare(from.x,from.y,from.z,r0*.88,.75,1,1,.88)
    // Moving knots are distributed uniformly along the screen projection.
    for(let i=0;i<21;i++){
      const u=(time*(1.15+.09*(i%5))+i*.381966)%1
      const t=near*u/(far*(1-u)+near*u)
      const r=r0+(r1-r0)*t
      const theta=i*19.89+time*(1+i%4)
      this.offset.lerpVectors(from,to,t)
      this.offset.x+=Math.cos(theta)*r*1.12
      this.offset.y+=Math.sin(theta)*r*1.12
      const brightness=Math.sin(u*Math.PI)
      this._flare(this.offset.x,this.offset.y,this.offset.z,r*.195,.22,.93,1,brightness)
    }
    if (!this.hit) return
    const d=Math.min(3.1,far*.19,.97+far*.049)*k
    this._flare(to.x,to.y,to.z,d*2.26,.07,.87,.57,.95,d*.51)
    this._flare(to.x,to.y,to.z,d,.72,.95,1,1,d*.91,1.5)
    this._flare(to.x,to.y,to.z,d*.12,.34,.8,1,.67,d*.93,.08,16)
    this._illuminate(to,31*k,10,0x28ffd6)
  }

  punch(origin,direction,distance,scale){
    this.impacts.punch(origin,direction,distance,scale)
  }

  slam(point,radius,axis){
    this.impacts.slam(point,radius,axis)
  }

  well(point,radius,age01,mega=false){
    const t=clamp(age01)
    if(mega)return this.impacts.well(point,radius,t)
    const r=radius*(.75+.067*Math.sin(16*t))*Math.min(1,.1+t*6, .05+(1-t)*9)
    const {x,y,z}=point
    this.fields.put(x,y,z,r,.61,.23,1,.96,t,1,.25+.23*Math.sin(t*5),1)
    this._illuminate(point,2.4*r*r,2*radius,0xb042ff)
    for(let i=0;i<52;i++){
      const phase=(i*.382+t*2)%1
      const theta=i*6.92+t*TAU*(1+.08*(i%5))
      const q=r*(1.68-1.42*phase)
      const yy=1.8*Math.sin(i*12.33)
      const w=r*(.002+.003*(i%3))*Math.sin(phase*Math.PI)
      this.streaks.put(x+(q+r*.14)*Math.cos(theta-.19), y+yy*(q+r*.14)*.45,z+(q+r*.14)*Math.sin(theta-.19),0,
        x+q*Math.cos(theta),y+yy*q*.45,z+q*Math.sin(theta),w,.76,.35,1,1)
    }
  }

  // A funnel of wind strokes that widens with height and snakes as it climbs.
  // The spiral matches the blasts in payloads.js, so cuts follow the visible column.
  twister(point,time,fade){
    const {x,y,z}=point
    const n=210
    for(let i=0;i<n;i++){
      const h=i/n
      const lean=Math.sin(time*.9+h*2.4)*h*h*6
      const cx=x+lean, cz=z+Math.cos(time*.7+h*2)*h*h*4.5
      const yy=y+h*64+.7*Math.sin(time*2.3+i)
      const r=(1.6+h*3.8+h*h*16)*fade
      const spin=time*(6.6-3.6*h)+i*2.39996
      const arc=.5+.22*(i%3)
      const w=(.38+h*1.7)*fade
      // Mostly dusty violet strokes so the column reads against a bright sky,
      // with a few pale ones catching the light.
      const light=i%4===0
      const tone=.85+.05*(i%4)
      const R=light?.93:.25*tone, G=light?.9:.17*tone, B=light?.86:.27*tone
      this.streaks.put(cx+Math.cos(spin)*r,yy,cz+Math.sin(spin)*r,w*.25,
        cx+Math.cos(spin+arc)*r,yy+.9+h*1.6,cz+Math.sin(spin+arc)*r,w,
        R,G,B,(light?.75:.92)*fade)
    }
    // Dust carried up and around the column gives the funnel some body.
    for(let i=0;i<4;i++){
      const h=Math.sqrt(rand())*.85
      const r=(1.6+h*3.8+h*h*16)*fade*range(.55,.95)
      const a=range(0,TAU), s=Math.sin(a), c=Math.cos(a)
      const lean=Math.sin(time*.9+h*2.4)*h*h*6
      this._cloud(x+lean+c*r,y+h*64,z+Math.cos(time*.7+h*2)*h*h*4.5+s*r,-s*r*1.6,range(2,5),c*r*1.6,
        (1.2+h*3.6)*fade,range(.45,.8),0,1)
    }
    // A churning skirt of dust where the column meets the street.
    for(let i=0;i<3;i++){
      const a=range(0,TAU), d=range(1.2,6.5)
      const s=Math.sin(a), c=Math.cos(a)
      this._cloud(x+c*d,y+.35,z+s*d,-s*7+c*1.5,range(1.4,5.2),c*7+s*1.5,range(1.3,2.8)*fade,range(.55,1.05),0,1)
    }
  }

  // Fat exhaust behind the super nuke shell.
  exhaust(point,dir){
    const {x,y,z}=point
    for(let i=0;i<2;i++){
      this._cloud(x-dir.x*range(1,3),y-dir.y*range(1,3),z-dir.z*range(1,3),range(-.8,.8),range(.4,1.4),range(-.8,.8),
        range(.9,1.6),range(.9,1.5),i?0:.22,i?1:3)
    }
    this._flare(x,y,z,4.2,1,.62,.12,.95,.3,.5)
    this._flare(x,y,z,1.4,1,1,.75,1,.4)
  }

  // A mushroom cloud drawn fresh each frame from fixed seeds, so it can grow,
  // roll and cool without spending pooled puffs. `age` counts from the flash and
  // `wave` is the shockwave radius, which carries the dust surge along the ground.
  mushroom(point,age,wave){
    const fade=clamp((24-age)/6)
    if(fade<=0) return
    const {x,y,z}=point
    const seed=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453; return s-Math.floor(s)}
    const rise=1-Math.exp(-age/3.4)
    const top=y+34+176*rise
    const R=(16+64*(1-Math.exp(-age/2.8)))
    const tube=R*.44
    // Fire cools to dusty mauve, but the cap's underside keeps glowing longer.
    const shade=(heat,i)=>{
      const h=clamp(heat), tone=.06*(seed(i+900)-.5)
      const ash=[.62+tone,.5+tone,.55+tone]
      if(h<=0) return ash
      if(h<.5){const k=h*2; return [ash[0]+(1-ash[0])*k, ash[1]+(.42-ash[1])*k, ash[2]+(.15-ash[2])*k]}
      const k=(h-.5)*2
      return [1, .42+.38*k, .15+.43*k]
    }
    const put=(px,py,pz,size,heat,i)=>{
      const [r,g,b]=shade(heat,i)
      this.clouds.put(px,py,pz,size*fade,seed(i+70)*TAU+age*.05*(seed(i+40)-.5),(seed(i+20)-.6)*.4,
        .8+.3*seed(i+30),seed(i+50)*.8+.4,r,g,b,clamp(heat))
    }
    // The fireball balloons and climbs into the base of the stem.
    if(age<3.2){
      const f=1-age/3.2, size=22+36*Math.min(1,age/.5)
      for(let i=0;i<34;i++){
        const a=seed(i)*TAU, c=seed(i+300)*2-1, k=Math.sqrt(1-c*c)
        const s=size*(.75+.25*seed(i+600))
        put(x+Math.cos(a)*k*s*.7,y+s*.55+age*14+c*s*.6,z+Math.sin(a)*k*s*.7,s*(.42+.2*seed(i+5)),.6+f*.9,i)
      }
    }
    // Stem: a churning column from the ground to the cap.
    const stem=44
    for(let i=0;i<stem;i++){
      const h=(i+seed(i+10))/stem
      const py=y+4+(top-y-8)*h
      const wide=(9+7*(1-h)**3+5*h*h)*(.55+.45*Math.min(1,age))
      const a=seed(i+100)*TAU+age*(.6+.5*seed(i+110))
      put(x+Math.cos(a)*wide*.45,py,z+Math.sin(a)*wide*.45,wide*(.7+.35*seed(i+120)),1.1-age*.2-h*.3,i+1000)
    }
    // Cap: a rolling vortex ring under a domed crown.
    const ring=124, centre=R*.7
    for(let i=0;i<ring;i++){
      const theta=seed(i+200)*TAU+age*.04
      const phi=seed(i+210)*TAU-age*(.55+.2*seed(i+220))
      const reach=centre+tube*Math.cos(phi)
      const under=Math.max(0,-Math.sin(phi))
      put(x+Math.cos(theta)*reach,top+tube*.8*Math.sin(phi),z+Math.sin(theta)*reach,
        tube*(.62+.28*seed(i+230)),1.25+.7*under-age*(.2-.08*under),i+2000)
    }
    for(let i=0;i<30;i++){
      const a=seed(i+400)*TAU, d=Math.sqrt(seed(i+410))*centre
      put(x+Math.cos(a)*d,top+tube*(.65+.25*seed(i+420)),z+Math.sin(a)*d,tube*(.7+.3*seed(i+430)),1.1-age*.2,i+3000)
    }
    // Base surge: a dust wall riding the shockwave, then a settling blanket.
    const surge=Math.min(wave,620)
    if(surge>8){
      const thin=clamp((620-surge)/180)
      for(let i=0;i<72;i++){
        const a=(i+seed(i+500)*.8)/72*TAU, d=surge*(.9+.1*seed(i+510))
        put(x+Math.cos(a)*d,y+3+6*seed(i+520),z+Math.sin(a)*d,(9+9*seed(i+530))*(.4+.6*thin),.25-age*.1,i+4000)
      }
      for(let i=0;i<48;i++){
        const a=seed(i+600)*TAU, d=surge*(.18+.72*Math.sqrt(seed(i+610)))
        put(x+Math.cos(a)*d,y+2+4*seed(i+620),z+Math.sin(a)*d,10+10*seed(i+630),-.1,i+5000)
      }
    }
    // The flash and afterglow.
    if(age<4){
      const k=1-age/4
      const glow=top-(top-y)*.55
      this._flare(x,glow,z,180+260*k,1,.82,.5,Math.min(1,1.3*k*k),0,.35)
      this._flare(x,y+30,z,120*k*k+20,1,1,.92,k*k,0,.8)
      this._illuminate({x,y:y+40,z},90000*k*k,800,0xffb060)
    }
  }

  _cloud(x,y,z,vx,vy,vz,r,life,heat,mode) {
    const p=this.puff.get(x,y,z,life,r)
    p.vx=vx; p.vy=vy; p.vz=vz
    p.mode=mode; p.heat=heat
    p.angle=range(-.43,.43); p.spin=range(-.36,.36)
    p.drift=range(.65,1.2)
    p.curl=range(-.24,.15);p.squash=range(.72,1.14)
  }

  trail(point,previous=null){
    const {x,y,z}=point
    const n=previous ? Math.max(1,Math.min(10,Math.ceil(point.distanceTo(previous)/.46))) : 1
    for(let i=0;i<n;i++) {
      const spot=i?this.offset.lerpVectors(point,previous,i/n):point
      this._cloud(spot.x,spot.y,spot.z,range(-.18,.18),.34,range(-.16,.16),range(.23,.45),range(.29,.55),.15,3)
    }
    this._flare(x,y,z,1.55,1,.45,.045,.93,.12,.33)
    this._flare(x,y,z,.57,1,1,.5,.95,.16)
  }

  boom(point,radius,kind='blast'){
    const {x,y,z}=point
    const crash=kind==='crash', laser=kind==='laser', gravity=kind==='gravity'
    if(crash && this.time-this.lastCrash<.046) return
    if(crash) this.lastCrash=this.time
    const r=Math.max(.15,radius)
    const p=this.burst.get(x,y,z,laser?.21:crash?.51:.56,r)
    p.kind=kind
    p.angle=range(-.36,.36)
    const n=laser?24:crash?49:gravity?154:121
    for (let i=0;i<n;i++) {
      const polar=range(0,TAU), yy=range(crash?0:-.78,1)
      const k=Math.sqrt(1-yy*yy), xx=k*Math.cos(polar),zz=k*Math.sin(polar)
      const speed=r*range(1.95,crash?4.65:13.8)
      const s=this.spark.get(x,y,z,range(.43,1.15)*(laser?.67:1),r*range(.007,.018))
      s.vx=speed*xx; s.vy=speed*yy; s.vz=speed*zz
      s.tail=range(.023,.077)
      s.tint=gravity?2:laser&&rand()<.48?1:0
      s.drag=range(1.05,3.8)
      s.glint=(i%13===1)
    }
    const lobes=gravity?9:laser?5:crash?11:15
    for(let i=0;i<lobes;i++){
      const theta=i*2.39996, yy=range(crash?0:-.78,1)
      const k=Math.sqrt(1-yy*yy), xx=k*Math.cos(theta),zz=k*Math.sin(theta)
      const reach=r*range(.35,crash?1.12:.9)
      const count=gravity?2:laser?1:crash?2:4
      for(let j=0;j<count;j++){
        const gain=(j===0?.73:range(.64,1.35))*reach
        const scale=r*(j===0? .38:range(.12,.29))*(laser?.72:gravity?.5:1)
        const life=range(.82,1.65)*(laser?.38:gravity?.64:crash?.74:1)
        const heat=crash?0:range(.17,.61)*(j===0?1.52:.85)
        const vx=(xx+range(-.17,.17))*gain
        const vy=(yy+range(-.17,.23))*gain*(crash?.52:1)
        const vz=(zz+range(-.17,.17))*gain
        this._cloud(x,y,z,vx,vy,vz,scale,life,heat,crash?1:gravity?2:0)
      }
    }
  }

  _advanceClouds(dt,eye) {
    for(const p of this.puff.items){
      if(!p.life) continue
      const u=p.age/p.life
      if(u>=1){p.life=0;continue}
      const t=p.age+.013
      p.age+=dt
      const travel=1-Math.exp(-t*(p.mode===1?3.9:6.7))
      const x=p.x+p.vx*travel+.37*t*t
      const z=p.z+p.vz*travel
      const y=Math.max(Math.min(.12,p.y),p.y+p.vy*travel+t*t*p.drift*(p.mode===1?1.05:2.17))
      const dist2=(eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2
      const view=clamp((dist2-.55)/(1.1+p.r*p.r*1.6))
      if (view<=0) continue
      let length=p.r*(.28+Math.min(.8,t*6.9))*view*(1-Math.pow(u,2.1))
      let r,g,b,hot=0
      if (p.mode===1) {
        const dust=p.drift*.15
        r=.80+dust; g=.60+dust+.11*u; b=.46+dust+.15*u
      } else if (p.mode===2) {
        const flare=1-u
        r=.37+.47*flare; g=.14+.36*flare*flare; b=.48+.51*flare
      } else if(p.mode===3) {
        hot=(1-u)**7
        r=.99; g=.90-.32*hot; b=.78-.61*hot
        length=p.r*(.43+u*1.35)*(1-u**3)*view
      } else {
        const pulse=clamp(1-u/p.heat)
        hot=clamp(3.35*pulse)
        // Fire rolls from a cream centre through marigold and tomato to
        // aubergine cinders. Vary cool-down time among neighboring lobes.
        const soot=.22+.33*u
        r=(soot+.11)*(1-hot)+hot
        g=(soot-.04)*(1-hot)+.16*hot+.78*pulse**1.28
        b=(soot+.075)*(1-hot)+.065*hot+.58*pulse**5
        length*=.89+.44*pulse
        if(pulse>.28 && dist2>length*length*11) {
          this._flare(x,y,z,length*1.25,1,.26,.028,.25*pulse,length*.6)
        }
      }
      this.clouds.put(x,y,z,length,p.angle+t*p.spin,p.curl,p.squash+.15*u,p.drift,r,g,b,hot)
    }
  }

  _advanceSparks(dt,eye) {
    for(const p of this.spark.items){
      if(!p.life) continue
      const u=p.age/p.life
      if(u>=1){p.life=0;continue}
      const t=p.age+.018
      p.age+=dt
      const v=Math.exp(-p.drag*t)
      const reach=(1-v)/p.drag
      const gravity=p.tint===2?3:12.5
      const x=p.x+p.vx*reach, z=p.z+p.vz*reach, y=p.y+p.vy*reach-gravity*t*t
      if(y<Math.min(-.22,p.y-.26)){ p.life=0; continue }
      const dist2=(eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2
      if(dist2<.15) continue
      const width=(1.52*p.r+.00115*Math.sqrt(dist2))*(1-.59*u)
      const tail=Math.min(p.tail,t)*v
      const r=p.tint===1?.17:p.tint===2?.88:1
      const g=p.tint===1?.87:p.tint===2?.34:.27+.56*(1-u)**3
      const b=p.tint===0?.06:p.tint===1?.77:1
      const brightness=Math.min(1,(1-u)*2.1)
      this.streaks.put(x-p.vx*tail,y-(p.vy-2*gravity*t/v)*tail,z-p.vz*tail,width*.17,
        x,y,z,width,r,g,b,brightness)
      if (width>.019 && u<.61 && this.halo.n<210*12){
        if(p.glint)this._flare(x,y,z,width*7.2,r,g,b,.95*brightness,0,-1,.72,.24)
        else this._flare(x,y,z,width*6.7,r,g,b,.46*brightness)
      }
    }
  }

  _advanceBursts(dt,eye) {
    for(const p of this.burst.items) {
      if(!p.life) continue
      const u=p.age/p.life
      if(u>=1){p.life=0;continue}
      p.age+=dt
      const {x,y,z,kind,r}=p
      const dist=Math.sqrt((eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2)
      const gain=Math.min(1,dist/(r*1.45))
      const pressure=(1-u)**3
      const pen=kind==='laser',dust=kind==='crash',violet=kind==='gravity'
      const age=u*(pen?1.38:dust?2.36:1.55)
      if(age<1 && gain>.15){
        const size=r*(pen?1.3:dust?1.2:violet?1.55:1.91)*(.46+.54*(1-(1-age)**4))
        const R=pen?.19:violet?.93:1, G=pen?.99:violet?.47:dust?.77:.49, B=pen?.78:violet?1:dust?.32:.05
        this.fields.put(x,y,z,size,R,G,B,gain*(dust?.69:.96),age,pen||dust?3:2,p.angle,.86)
      }
      if(kind==='laser') {
        this._flare(x,y,z,r,1,.46,.02,.69*pressure*gain,.52*r)
      } else if (kind!=='crash') {
        const purple=kind==='gravity'
        const red=purple?.6:1, green=purple?.14:.43, blue=purple?1:.046
        const reach=r*(.33+1.52*(1-(1-u)**2))
        if(reach<dist*1.6){
          this.fields.put(x,y,z,reach,red,green+.23,blue+.35,gain*.89,u,0,p.angle,.86)
          this.fields.put(x,y,z,reach*1.15,red,green+.1,blue+.15,gain*.62,u,0,p.angle*.3,.26)
        }
        if(pressure*gain>.017) {
          const glow=Math.min(r,dist*.65)
          this._flare(x,y,z,glow*2.3,red,green,blue,(purple?.76:1.04)*pressure*gain,r*.5,.34)
          this._flare(x,y,z,glow*1.18,1,purple?.68:.82,purple?1:.42,1.5*pressure*gain,.72*r,.69)
          this._flare(x,y,z,glow*.17,red,green,blue,.96*pressure*gain,.82*r,.06,14)
        }
        this._illuminate(p,pressure*(purple?3:12)*r*r,4*r,purple?0xb043ff:0xff7b1d)
      }
    }
  }

  update(dt,time,camera) {
    this.uniforms.clock.value=time
    this.time+=dt
    this.impacts.update(dt,camera.position)
    const eye=camera.position
    if(this.on)this._beam(camera,time)
    this.on=false
    if(this.burst.remaining>0) this._advanceBursts(dt,eye)
    if(this.puff.remaining>0) this._advanceClouds(dt,eye)
    if(this.spark.remaining>0) this._advanceSparks(dt,eye)
    this.burst.remaining-=dt
    this.puff.remaining-=dt
    this.spark.remaining-=dt
    this.light.intensity=this.pending
    if(this.pending){
      this.light.position.copy(this.lightPoint).lerp(eye,Math.min(.046,1.6/Math.max(1,eye.distanceTo(this.lightPoint))))
      this.pending=0
    }
    this.clouds.end()
    this.halo.end()
    this.streaks.end()
    this.beams.end()
    this.fields.end()
  }
}
