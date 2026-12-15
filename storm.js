import * as T from 'three'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {PI,sin,cos,min,max,random}=Math

// Draw over the clear sky only. Both the stars and the cloud ceiling are at
// infinite depth, so neither the flight ceiling nor a moving camera can clip them.
function atmosphere(uniforms) {
  const mesh=new T.Mesh(new T.SphereGeometry(1,32,18),new T.ShaderMaterial({
    uniforms,side:T.BackSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      uniform vec3 weather,bearing;
      uniform float clock;
      varying vec3 ray;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.11369,.13787,.17331));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(ray);
        float storm=weather.x,flash=weather.y,space=weather.z;
        vec3 color=vec3(0.);
        if(storm>0.){
          // Broad wind-driven shelves, smaller scudding bands and a distant
          // rain curtain. Quantised tones follow the edges of the voxel banks.
          float h=max(d.y,0.);
          vec2 uv=2.1*d.xz/(h+.105);
          vec2 wind=clock*vec2(.092,.044);
          vec2 p=floor((uv-wind)*7.)/7.;
          float v=noise(p*.64)*.57+noise((p-wind)*1.27)*.29+noise(2.84*p)*.14;
          float cloud=mix(v,floor(v*8.)/8.,.74);
          vec3 gloom=mix(vec3(.054,.067,.173),vec3(.006,.009,.041),
                         smoothstep(.15,.83,cloud));
          vec3 low=vec3(.136,.172,.34);
          color=mix(low,gloom,smoothstep(.01,.44,h));
          color+=vec3(.056,.026,.097)*exp(-9.*abs(h-.21))*(1.-v);
          float arc=dot(d,bearing);
          float glow=pow(max(0.,arc),9.);
          color+=flash*vec3(.5,.62,.94)*(.20+.80*glow)*(.8+.45*v);
          vec3 horizon=low+flash*vec3(.1,.124,.188);
          color=mix(horizon,color,smoothstep(.01,.17,h));
        }
        if(space>0.){
          vec2 p=vec2(d.x+.6*d.z,d.y-.39*d.z)*4.4;
          float dust=noise(p)*.56+noise(p*4.)*.31+noise(p*11.)*.13;
          float band=max(0.,1.-abs(dot(d,normalize(vec3(-.72,.79,.07)))+.31*(dust-.55)));
          vec3 galaxy=vec3(.0018,.003,.017)+pow(band,5.)*dust*vec3(.043,.024,.13);
          galaxy+=pow(band,16.)*dust*dust*vec3(.012,.075,.216);
          galaxy+=vec3(.005,.095,.47)*(1.-smoothstep(.31,.77,space));
          // Project a thin blue atmosphere just outside the island's ocean.
          if(d.y<0.){
            float radius=502.+1150.*pow(1.-space,3.);
            vec2 shore=cameraPosition.xz-d.xz*(cameraPosition.y+2.65)/d.y;
            float edge=max(0.,length(shore)-radius);
            galaxy+=vec3(.06,.32,.93)*exp(-edge*.049)+vec3(.41,.78,1.)*exp(-edge*.31);
          }
          color=mix(color,galaxy,space/max(.001,max(space,storm)));
        }
        gl_FragColor=vec4(color,smoothstep(0.,.94,max(storm,space)));
        #include <colorspace_fragment>
      }`
  }))
  mesh.renderOrder=-95
  mesh.name='Storm ceiling'
  mesh.frustumCulled=false
  return mesh
}

// Two swirling banks cast a low, stepped silhouette against the sky. Each box
// is shaded by face and height, with a bright underside near the lightning.
function shelf(uniforms) {
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform vec3 weather,bearing;
      uniform float clock;
      varying vec4 tint;
      void main(){
        vec3 base=instanceMatrix[3].xyz;
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float ring=step(517.,length(base.xz));
        float angle=clock*mix(.031,-.017,ring);
        p.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.xz;
        p.y+=10.*sin(clock*.42+base.x*.013);
        float density=smoothstep(.05,.81,weather.x);
        p.y+=mix(320.,0.,density);
        vec3 d=normalize(p);
        float shade=.74+.48*normal.y+.13*normal.x+.1*normal.z;
        float arc=pow(max(0.,dot(d,bearing)),5.);
        vec3 col=mix(vec3(.065,.081,.162),vec3(.018,.012,.066),ring);
        col*=shade*(1.+.21*sin(base.x));
        col=mix(col,vec3(.14,.164,.325),1.-smoothstep(.04,.44,d.y));
        col+=weather.y*vec3(.46,.51,.88)*(.17+.71*arc);
        tint=vec4(col,density*.91);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        gl_FragColor=tint;
        #include <colorspace_fragment>
      }`
  }),312)
  const m=new T.Matrix4()
  let j=0
  for(let ring=1;ring>=0;ring--) for(let i=0;i<26;i++){
    const a=2*PI*(i+random()*.45)/26
    const radius=ring?632:350,base=ring?95:89+random()*186
    const r=radius+random()*55
    for(let n=0;n<6;n++){
      const w=60+random()*83,h=15+random()*42,b=62+random()*72
      m.makeScale(w,h,b)
      m.setPosition(sin(a)*r+random()*115-57,base+random()*52,cos(a)*r+random()*115-57)
      mesh.setMatrixAt(j++,m)
    }
  }
  mesh.renderOrder=-93
  mesh.name='Supercell'
  mesh.frustumCulled=false
  return mesh
}

function stars(uniforms) {
  const n=7500,points=new Float32Array(n*3)
  for(let i=0;i<n;i++){
    const y=2*random()-1,a=PI*2*random(),r=Math.sqrt(1-y*y)
    points.set([r*cos(a),y,r*sin(a)],3*i)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  const mesh=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform vec3 weather;
      uniform float clock;
      varying vec3 tint;
      varying float strength;
      void main(){
        float key=fract(abs(position.z*5291.74));
        float star=pow(key,11.);
        strength=smoothstep(.15,.83,weather.z)*(.5+.24*sin(position.x*437.+clock*(1.+key*3.))+.4*star);
        tint=mix(vec3(.51,.79,1.),vec3(1.,.84,.77),key);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
        gl_PointSize=1.27+star*5.7;
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying float strength;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float halo=1.-smoothstep(.01,.88,dot(p,p));
        float arms=1.-smoothstep(.13,.25,min(abs(p.x),abs(p.y)));
        gl_FragColor=vec4(tint,strength*(halo*.72+arms*.58));
        #include <colorspace_fragment>
      }`
  }))
  mesh.renderOrder=-92
  mesh.frustumCulled=false
  mesh.name='Stars'
  return mesh
}

// A fixed-size set of world-space streaks follows the player using modular
// wrapping. Rain keeps its velocity while flying, and stops at street level.
function rain(uniforms) {
  const n=3900,geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  geo.instanceCount=n
  const drops=new Float32Array(n*4)
  for(let i=0;i<drops.length;i++) drops[i]=random()
  geo.setAttribute('drop',new T.InstancedBufferAttribute(drops,4))
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec4 drop;
      uniform float clock;
      uniform vec3 weather;
      varying float opacity;
      void main(){
        vec3 wind=vec3(5.5,-25.-8.*drop.w,1.4);
        vec3 size=vec3(44.,35.,44.);
        vec3 rel=mod(drop.xyz*size+wind*clock-cameraPosition,size)-.5*size;
        float range=length(rel);
        vec3 side=normalize(cross(rel,wind));
        rel+=wind*position.y*(.015+.025*drop.w)+side*position.x*(.017+.0013*range);
        opacity=weather.x*(.24+.38*drop.w+.24*weather.y)*smoothstep(1.3,4.,range);
        opacity*=1.-smoothstep(12.,21.,range);
        opacity*=smoothstep(-.2,.3,cameraPosition.y+rel.y)*(.63-.73*position.y);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*rel,1.);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        gl_FragColor=vec4(.55,.78,1.,opacity);
        #include <colorspace_fragment>
      }`
  }))
  mesh.name='Squall'
  mesh.frustumCulled=false
  mesh.renderOrder=5
  return mesh
}

// A white core and widening electric-blue halo share a single pass. The
// generator writes just a few dozen segments per discharge, with no new meshes.
function lightning(uniforms) {
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry())
  const start=new T.InstancedBufferAttribute(new Float32Array(4*128),4)
  const end=new T.InstancedBufferAttribute(new Float32Array(3*128),3)
  geo.setAttribute('aStart',start)
  geo.setAttribute('aEnd',end)
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    side:T.DoubleSide,
    vertexShader:`
      attribute vec4 aStart;
      attribute vec3 aEnd;
      varying float lateral;
      void main(){
        vec3 p=mix(aStart.xyz,aEnd,.5+position.y*1.09);
        vec3 side=normalize(cross(aEnd-aStart.xyz,p-cameraPosition));
        lateral=position.x*2.;
        p+=side*lateral*aStart.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 weather;
      varying float lateral;
      void main(){
        float r=abs(lateral);
        float core=1.-smoothstep(.086,.145,r);
        float glow=exp(-4.2*r);
        gl_FragColor=vec4(mix(vec3(.12,.35,1.),vec3(1.),core),weather.y*(glow+core*3.));
        #include <colorspace_fragment>
      }`
  }))
  mesh.renderOrder=3
  mesh.name='Forked lightning'
  mesh.frustumCulled=false
  return mesh
}

export class Storm {
  constructor(scene,sound){
    this.sound=sound
    const sea=scene.getObjectByName('Lagoon')
    this.gulls=scene.getObjectByName('Gulls')
    this.keys=scene.getObjectByName('Outer banks')
    this.day=scene.getObjectByName('Cumulus')
    if(this.day){
      this.day.material.transparent=true
      this.day.renderOrder=-91
    }
    const uniforms={
      weather:sea?.material.uniforms.weather||{value:V()},
      clock:{value:0},
      bearing:{value:V(0,.5,-1)}
    }
    this.weather=uniforms.weather.value
    this.bearing=uniforms.bearing.value
    this.clock=uniforms.clock
    this.sky=atmosphere(uniforms)
    this.cloud=shelf(uniforms)
    this.stars=stars(uniforms)
    this.rain=rain(uniforms)
    this.bolt=lightning(uniforms)
    this.soundPos=V()
    scene.add(this.sky,this.cloud,this.stars,this.rain,this.bolt)
    this.reset()
  }
  reset(){
    this.weather.set(0,0,0)
    this.flash=0
    this.delay=.32
    this.age=9
    this.thunder=-1
    this.sky.visible=this.cloud.visible=this.stars.visible=this.rain.visible=this.bolt.visible=false
    if(this.day){
      this.day.visible=true
      this.day.material.opacity=1
      this.day.material.color.setHex(0xffffff)
    }
    if(this.gulls) this.gulls.visible=true
    if(this.keys) this.keys.visible=true
  }
  strike(camera){
    const g=this.bolt.geometry
    const {aStart,aEnd}=g.attributes
    const dir=camera.getWorldDirection(V())
    const side=random()<.5?-1:1
    const heading=Math.atan2(dir.x,dir.z)+side*(.21+random()*.34)
    const dist=76+random()*54
    const x=camera.position.x+dist*sin(heading),z=camera.position.z+dist*cos(heading)
    const top=camera.position.y+100+random()*61
    let i=0
    function line(a,b,width){
      aStart.setXYZW(i,a.x,a.y,a.z,width)
      aEnd.setXYZ(i++,b.x,b.y,b.z)
    }
    const root=V(x,top,z)
    let a=root
    for(let n=1;n<=28;n++){
      const b=V(a.x+(random()-.5)*12,top*(1-n/28),a.z+(random()-.5)*12)
      line(a,b,3.8-.065*n)
      if(n%4===2&&n<23){
        const drift=(random()<.5?-1:1)*(2.1+random()*4)
        let p=a
        for(let j=0;j<7;j++){
          const q=V(p.x+drift*cos(heading)+(random()-.5)*8,p.y-2-random()*5,
                    p.z-drift*sin(heading)+(random()-.5)*8)
          line(p,q,1.95-j*.24)
          p=q
        }
      }
      a=b
    }
    g.instanceCount=i
    aStart.needsUpdate=aEnd.needsUpdate=true
    this.bearing.copy(root).sub(camera.position).normalize()
    this.soundPos.set(x,camera.position.y+6,z)
    this.thunder=dist/343
    this.delay=3.1+random()*4.6
    this.age=0
  }
  update(dt,time,camera,amount=0,space=0,lightning=true){
    const storm=amount*(1-space)
    this.clock.value=time
    this.sky.visible=space>0||storm>0
    this.cloud.visible=storm>.05
    this.rain.visible=storm>.08
    this.stars.visible=space>0
    if(this.day){
      this.day.material.opacity=1-T.MathUtils.smoothstep(max(space*2,storm),.24,.97)
      this.day.visible=this.day.material.opacity>.001
      const shade=max(0,1-max(storm,space*.72))
      this.day.material.color.setRGB(.055+.945*shade**2,.081+.919*shade**2,.19+.81*shade**2)
    }
    if(this.gulls) this.gulls.visible=storm<.68&&space<.16
    if(this.keys) this.keys.visible=space<.36
    if(lightning&&storm>.31){
      this.delay-=dt
      this.age+=dt
      if(this.delay<=0) this.strike(camera)
      if(this.thunder>=0){
        this.thunder-=dt
        if(this.thunder<0) this.sound?.event('thunder',this.soundPos)
      }
    }else{
      this.delay=.32
      this.age=9
      this.thunder=-1
    }
    const age=this.age
    this.flash=age<.92?min(1,storm*1.6)*max(Math.exp(-age*6.6),
      .56*Math.exp(-Math.abs(age-.19)*14)):0
    this.bolt.visible=this.flash>.071
    this.weather.set(storm,this.flash,space)
  }
}
