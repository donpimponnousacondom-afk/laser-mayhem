import * as T from 'three'

const {sin,cos,min,max,exp,PI}=Math
const TAU=2*PI
const clip=t=>min(1,max(0,t))

// A second, lensed image of the far half of the disk curves above
// and below the horizon. Each stream has its own orbital velocity.
const diskVs=/*glsl*/`
varying vec2 p;
varying float phase;
void main(){
  vec4 v=viewMatrix*vec4(i0.xyz,1.);
  float a=i1.y;
  p=position.xy;phase=i1.x;
  float r=min(i0.w,.94*length(v.xyz));
  v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*p*r;
  // Bring the front edge clear of the wall the player aimed at.
  v.xyz*=1.-clamp(.36*r/max(.01,-v.z),0.,.43);
  gl_Position=projectionMatrix*v;
}`
export const diskFs=/*glsl*/`
varying vec2 p;
varying float phase;

float stream(float r,float angle){
  float shear=angle-phase*6.86/(.26+r*r);
  float hot=sin(shear*4.+r*42.);
  float rough=sin(shear*9.+r*71.)+sin(shear*17.-r*93.);
  float bands=sin(r*217.+rough+hot);
  float narrow=sin(r*514.+rough*2.-hot);
  float aa=1.-smoothstep(.007,.03,fwidth(r));
  return .69+.14*hot+.077*rough+aa*(.18*bands+.091*narrow);
}

void main(){
  float radius=length(p);
  float fade=1.-smoothstep(.78,1.,radius);
  if(fade<.003) discard;
  float x=p.x,y=p.y;
  float theta=atan(y,x);
  float edge=.246+.004*sin(clock*11.);
  float radial=radius-edge;
  float outside=smoothstep(-.004,.003,radial);
  float bend=exp(-x*x*10.);
  // The head-on side of the disk sweeps across the black core.
  vec2 ringCoord=vec2(x,(y+.012-.016*bend)*4.85);
  float disc=length(ringCoord);
  float orbit=atan(ringCoord.y,ringCoord.x);
  float tilting=sin(clock*2.+3.*disc);
  float inner=.305+.013*tilting;
  float mainBand=smoothstep(inner-.031,inner,disc)*(1.-smoothstep(.52,.97,disc));
  mainBand*=mix(outside,1.,1.-smoothstep(-.02,.04,y));
  float turbulence=stream(disc,orbit);
  float dust=mainBand*turbulence;
  // Light from the far rim, strongest above the horizon.
  float upper=smoothstep(-.05,.05,y);
  float distanceToArc=length(vec2(x*.85,y*(1.105-.24*upper)))-.263;
  float arc=smoothstep(-.024,.012,distanceToArc)*(1.-smoothstep(.01,.132,distanceToArc));
  arc*=smoothstep(.02,.14,abs(y))*outside;
  arc*=stream(.39+distanceToArc*2.,theta)*(.66+.26*upper);
  float hot=max(0.,max(arc,dust));
  float approach=.5-.5*x;
  vec3 cool=vec3(.39,.075,.94),warm=vec3(1.,.165,.034);
  vec3 rim=mix(cool,warm,smoothstep(.04,.62,approach));
  vec3 fire=mix(rim,vec3(1.,.83,.29),smoothstep(.135,.81,hot)*(.41+.74*approach));
  fire=mix(fire,vec3(1.,.99,.84),smoothstep(.59,.98,hot));
  float opacity=mix(1.,.73*exp(-abs(radial)*5.7),outside);
  vec3 color=mix(vec3(.003,.001,.012),vec3(.11,.017,.19)*opacity,outside);
  float bandLight=exp(-abs(y+.0015)*146.)*(1.-smoothstep(.45,.99,abs(x)));
  color+=rim*(.42*exp(-abs(radial)*24.)+.22*bandLight);
  float thin=exp(-abs(radial)*166.);
  color+=vec3(1.,.87,.59)*thin*1.9;
  color+=vec3(.57,.4,.89)*exp(-abs(radial-.023)*306.)*outside;
  float filament=smoothstep(.04,.35,hot);
  color=mix(color,fire*min(1.2,hot+.52),filament);
  color+=rim*(.11*outside+bandLight*.53)*exp(-abs(y)*5.);
  opacity=max(opacity,filament);
  // A pair of broken eddies and a spray of spiralling star trails.
  float winding=theta+14.*radius-5.*clock;
  float sweep=sin(9.*winding+sin(7.*radius));
  float flecks=pow(.5+.5*sweep,15.)*sin(34.*radius-10.*clock);
  float wisp=max(0.,flecks)*smoothstep(.31,.47,radius)*fade;
  color+=mix(rim,cool,.45)*(.23*wisp+.12*outside*exp(-abs(radial-.15)*7.));
  color+=vec3(1.,.68,.34)*pow(bandLight,5.)*.88;
  gl_FragColor=vec4(color*mix(vec3(.38),color,.62),opacity)*fade;
}`

// A strip mounted perpendicular to the actual punch or surface normal.
// Keep the middle empty, so the player can watch the masonry split.
function annulus(){
  const pos=[],uv=[],ix=[]
  for(let n=0;n<=96;n++){
    const a=TAU*n/96,j=n*2
    for(const r of [.49,1]){
      pos.push(r*cos(a),r*sin(a),0)
      uv.push(n/96,r)
    }
    if(n)ix.push(j-2,j-1,j,j,j-1,j+1)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(ix)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return geo
}
const waveVs=/*glsl*/`
varying vec2 p;
varying vec4 style;
void main(){
  vec3 axis=i1.xyz;
  vec3 side=normalize(cross(axis,abs(axis.y)>.9?vec3(0,0,1):vec3(0,1,0)));
  vec3 up=cross(side,axis);
  vec3 w=i0.xyz+(side*position.x+up*position.y)*i0.w;
  vec4 v=viewMatrix*vec4(w,1.);
  p=vec2(uv.x*6.2831853+i1.w,uv.y);
  style=i2;
  gl_Position=projectionMatrix*v;
}`
const waveFs=/*glsl*/`
varying vec2 p;
varying vec4 style;
void main(){
  float t=style.x, bright=style.y, orange=style.z, seed=style.w;
  float a=p.x, r=p.y;
  float strokes=sin(7.*a+seed)+.55*sin(11.*a+seed)+.33*sin(24.*a-t*7.);
  float wobble=sin(6.*a-t*3.)+.5*sin(14.*a+t);
  float band=.813+wobble*.02+strokes*.01;
  float width=(.049+.024*strokes)*(.96-.3*t);
  float edge=abs(r-band)-width;
  float secondary=abs(r-(.603+.09*t+.026*strokes))-.028*max(0.,wobble);
  float outer=abs(r-(.922+.016*wobble))-.019*max(0.,strokes);
  float d=min(edge,min(outer,secondary));
  float aa=clamp(fwidth(r),.001,.023);
  float fade=smoothstep(-1.48,-1.11,strokes-.69*t)*bright;
  float print=1.-smoothstep(.003,.01+aa,d);
  float fill=1.-smoothstep(-aa,aa,d+.005);
  vec3 ink=vec3(.21,.045,.147);
  vec3 c=mix(vec3(1.,.32,.06),vec3(1.,.83,.21),orange);
  c=mix(c,vec3(1.,.995,.86),smoothstep(-.032,.04,r-band+.017));
  vec3 color=mix(ink,c,fill)*print;
  color+=vec3(.65,.23,.04)*exp(-abs(r-band)*15.)*(1.-fill);
  gl_FragColor=vec4(color,print)*fade;
}`

export class ImpactFX{
  constructor(fx,scene,Batch,Pool,plane){
    this.fx=fx
    this.rings=new Batch(scene,annulus(),28,65,fx.uniforms,waveVs,waveFs)
    // Write the horizon into the depth map so comic outlines on distant
    // debris stop at the silhouette. Leave plasma and outer arcs translucent.
    this.horizon=new Batch(scene,new T.CircleGeometry(.244,96),1,59,fx.uniforms,diskVs,
      'void main(){gl_FragColor=vec4(0.,0.,0.,1.);}')
    this.horizon.mesh.material.depthWrite=true
    this.disks=new Batch(scene,plane,1,60,fx.uniforms,diskVs,diskFs)
    this.impacts=new Pool(12)
    this.point=new T.Vector3()
    this.up=new T.Vector3(0,1,0)
    this.side=new T.Vector3()
    this.axis=new T.Vector3()
    this.cross=new T.Vector3()
  }
  reset(){
    this.impacts.clear()
    this.rings.n=this.horizon.n=this.disks.n=0
    this.rings.end()
    this.horizon.end()
    this.disks.end()
    this.lastSlam=-1
  }

  well(point,radius,t){
    const {x,y,z}=point, {fx}=this
    const scale=min(1,.08+5.8*t,.04+9*(1-t))
    const r=radius*scale*(.95+.035*sin(29*t))
    const roll=.29+.078*sin(t*7)
    this.horizon.put(x,y,z,r,t,roll,0,0,0,0,0,0)
    this.disks.put(x,y,z,r,t,roll,0,0,0,0,0,0)
    fx._illuminate(point,1.52*r*r,2.1*r,0xff7840)
    // Tapered orbital trails in world space, shrinking and speeding up as
    // they plunge inward. Tilt different stream planes to suggest depth.
    for(let i=0;i<116;i++){
      const u=(i*.382+t*(1.8+i%6*.13))%1
      const a=i*2.4+u*(4.4+u*5.2)
      const reach=r*(1.38-1.11*u)
      const tilt=(.17+.59*(i%11)/11)*sin(i*4.74)
      const s=sin(tilt),c=cos(tilt)
      const ca=cos(a),sa=sin(a)
      const width=r*(.0017+.0014*(i%4))*sin(u*PI)
      let xx=x+reach*ca,yy=y+reach*sa*s,zz=z+reach*sa*c
      const warm=i%3, red=warm?1:.52, green=warm?.49:.27, blue=warm?.12:1
      if(i%4===0)fx._flare(xx,yy,zz,width*7,red,green,blue,.83,0,-1,.87,a)
      for(let j=1;j<=3;j++){
        const angle=a-.084*j
        const l=reach+r*.014*j
        const nx=x+l*cos(angle),ny=y+l*sin(angle)*s,nz=z+l*sin(angle)*c
        fx.streaks.put(nx,ny,nz,width*(1-j/3), xx,yy,zz,width*(1-(j-1)/3),red,green,blue,.9-j*.12)
        xx=nx;yy=ny;zz=nz
      }
    }
  }

  punch(from,dir,distance,scale){
    if(distance<.5||!dir.lengthSq())return
    const duration=.072+.59*clip(distance/75)**.75
    const p=this.impacts.get(from.x,from.y,from.z,duration,scale)
    p.distance=distance
    p.dx=dir.x;p.dy=dir.y;p.dz=dir.z
  }

  _orient(p){
    const axis=this.axis.set(p.dx,p.dy,p.dz)
    if(Math.abs(p.dy)>.9)this.side.set(-p.dy,p.dx,0)
    else this.side.crossVectors(axis,this.up)
    this.side.normalize()
    this.cross.crossVectors(this.side,axis)
  }

  slam(point,radius,dir){
    const {fx}=this
    // Many chunks can hit the pavement in the same physics tick.
    if(fx.time-this.lastSlam<.046)return
    this.lastSlam=fx.time
    const r=max(1.4,min(14,radius))
    const {x,y,z}=point
    const p=this.impacts.get(x,y+.14,z,.57,r)
    p.distance=0
    p.spin=Math.random()*TAU
    p.air=!!dir
    const n=dir||this.up
    p.dx=n.x;p.dy=n.y;p.dz=n.z
    this._orient(p)
    const {side,cross}=this
    for(let i=0;i<26;i++){
      const a=TAU*i/26+p.spin
      const c=cos(a),s=sin(a)
      const xx=side.x*c+cross.x*s, yy=side.y*c+cross.y*s, zz=side.z*c+cross.z*s
      const lift=r*(.17+.46*(i%3))*.52
      const q=r*(.6+.7*(i%7)/6)
      const l=r*(.117+.133*(i%5)/4)
      fx._cloud(x+xx*r*.42,y+.16+yy*r*.42,z+zz*r*.42,
        xx*q+p.dx*lift,yy*q+p.dy*lift,zz*q+p.dz*lift,l,.53+.14*(i%4),0,1)
    }
    for(let i=0;i<48;i++){
      const a=i*2.39996, speed=r*(1.8+3.1*(i%4)/3)
      const s=fx.spark.get(x,y+.18,z,.35+.085*(i%7),r*.019)
      const u=speed*cos(a),v=speed*sin(a),w=(.6+1.62*(i%6)/5)*r
      s.vx=side.x*u+cross.x*v+w*p.dx
      s.vy=side.y*u+cross.y*v+w*p.dy
      s.vz=side.z*u+cross.z*v+w*p.dz
      s.tail=.045
      s.tint=0;s.drag=2;s.glint=i%7===0
    }
  }

  _impact(p,t,eye){
    const {x,y,z,r}=p,{fx}=this
    const gain=clip(eye.distanceTo(p)/(1.65*r))
    const front=1-(1-t)**3
    const flare=(1-t)**5
    const radius=r*(.66+2.25*front)
    this.rings.put(x,y+r*.07,z,radius,p.dx,p.dy,p.dz,p.spin+t,t,(1-t)**1.4*gain,1,p.spin)
    if(t<.5){
      const size=r*(.94+1.96*front)
      fx.fields.put(x,y+.19*r,z,size,1,.65,.085,.96*gain,t*2,2,p.spin,.68)
      fx._flare(x,y+.26*r,z,r*2.7*gain,1,.45,.07,.74*flare*gain,.65*r,1.25)
      fx._illuminate(p,11*r*r*flare*gain,r*5,0xff9634)
    }
    if(p.air)return
    for(let i=0;i<15;i++){
      const a=i*2.39996+p.spin
      const l=r*(.37+(i%7)*.15)
      const dx=cos(a)*l,dz=sin(a)*l
      const dy=r*(.58+(i%5)*.24)
      const start=.23+1.67*front, end=.84+1.21*front
      if(end>start)fx.streaks.put(x+dx*start,y+dy*start*.44,z+dz*start,r*.145*(1-t)*gain,
        x+dx*end,y+dy*end*.68,z+dz*end,.001,1,.67,.15,(1-t)**2)
    }
  }

  _sonic(p,t){
    const {fx}=this
    const {x,y,z,dx,dy,dz,r,distance}=p
    this._orient(p)
    const {axis,side,cross}=this
    const gain=clip(distance/18)
    // Pressure fronts race down the shot, then peel off and dissipate.
    for(let i=0;i<5;i++){
      const delay=i*.083
      const u=clip((t-delay)*1.58)
      if(!u||u===1)continue
      const l=distance*(.064+.936*(1-(1-u)**1.55))
      const q=(.66+l*(.116+.23*r))*(.86+.25*i)
      const age=u*.84+i*.036
      const opacity=clip(1.42-u*1.58)*clip(u*18)*gain
      this.rings.put(x+dx*l,y+dy*l,z+dz*l,q,dx,dy,dz,2.4*i+u,age,opacity,i%2,i*2.39)
    }
    if(t<.42){
      const d=distance*(.13+t*.59)
      const f=(1-t/.42)*gain
      fx.fields.put(x+dx*d,y+dy*d,z+dz*d,d*(.63+.29*r),1,.40,.05,.97*f,t/.42,2,.22,.93)
      fx._flare(x+dx*d,y+dy*d,z+dz*d,d*1.35,1,.55,.13,.86*f*f,d*.26,.85)
    }
    this.point.set(x,y,z).addScaledVector(axis,distance*(.093+1.1*t))
    fx._illuminate(this.point,1350*r*(1-t)**3*gain*gain,34,0xffac54)
    // World-space streaks remain aligned with the blow if the player turns.
    for(let i=0;i<94;i++){
      const a=i*2.39996
      const u=clip(1.76*t-(i%13)*.045)
      if(!u||u===1)continue
      const l=distance*(.028+.92*u)
      const length=distance*(.04+.037*(i%6))
      const q=distance*(.041+.014*(i%12))*(.85+.22*r)
      const w=q*.028*(1-u)
      const c=cos(a)*q,s=sin(a)*q
      const xx=side.x*c+cross.x*s, yy=side.y*c+cross.y*s, zz=side.z*c+cross.z*s
      fx.streaks.put(x+dx*l+xx,y+dy*l+yy,z+dz*l,w,
        x+dx*(l+length)+xx*1.33,y+dy*(l+length)+yy*1.33,z+dz*(l+length)+zz*1.33,
        .001,1,i%3?.77:.32,i%3?.3:.06,clip((1-u)*2))
    }
  }

  update(dt,eye){
    for(const p of this.impacts.items){
      if(!p.life)continue
      const t=(p.age+.013)/p.life
      p.age+=dt
      if(t>=1){p.life=0;continue}
      if(p.distance)this._sonic(p,t)
      else this._impact(p,t,eye)
    }
    this.rings.end()
    this.horizon.end()
    this.disks.end()
  }
}
