import * as T from 'three'

// One point cloud, wrapped at three different scales. Each flake has a
// world-space track, including its little sideways slip as it tumbles.
// The camera follows the tracks without dragging the snow along with it.
function snow(uniforms){
  const count=8700,seeds=new Float32Array(count*3)
  let state=55387
  for(let i=0;i<seeds.length;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0
    seeds[i]=state/4294967296
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(seeds,3))
  const mesh=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock,strength,screenHeight;
      varying vec4 flake;
      void main(){
        float key=fract(position.z*251.93);
        float mass=fract(position.x*327.76);
        float layer=fract(position.y*871.87);
        float span=layer<.22?17.:layer<.53?36.:75.;
        float phase=key*6.283+clock*(.74+.86*mass);
        float gust=sin(.71*clock+.63*key);
        vec3 wind=vec3(.76+key*.55,-.84-mass*2.02,.16+.52*key);
        vec3 drift=vec3(.8*gust+.42*sin(phase),.19*cos(phase*1.6),.54*cos(phase));
        vec3 rel=mod(position*span+clock*wind+drift-cameraPosition,span)-.5*span;
        float d=length(rel);
        float fade=smoothstep(.57,2.4,d)*(1.-smoothstep(.32,.5,d/span));
        float worldY=rel.y+cameraPosition.y;
        fade*=smoothstep(-16.1,-15.86,worldY);
        // Keep the immediate sight line legible while preserving parallax.
        vec3 eye=mat3(viewMatrix)*rel;
        float size=(.043+.092*mass*mass)*(.8+.2*sin(phase*2.4));
        float projected=.5*screenHeight*projectionMatrix[1][1]*size/max(.6,-eye.z);
        gl_Position=projectionMatrix*vec4(eye,1.);
        gl_PointSize=clamp(projected+1.,1.5,26.);
        fade*=smoothstep(.05,.81,projected);
        fade*=.37+.63*smoothstep(.01,.12,length(eye.xy)/max(1.,d));
        flake=vec4(strength*fade*(.68+.3*mass),phase,gl_PointSize,key);
      }`,
    fragmentShader:`
      varying vec4 flake;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        float aa=1.48/flake.z;
        float coverage=1.-smoothstep(.67-aa,.82+aa,r);
        // Opening out a nearby spot reveals a revolving six-point crystal.
        if(flake.z>6.){
          float a=flake.y;
          vec2 q=abs(mat2(cos(a),sin(a),-sin(a),cos(a))*p);
          vec2 n=vec2(.8660254,-.5);
          q-=2.*max(dot(n,q),0.)*n;
          float width=abs(q.x)-.087;
          float spur=abs(q.y-.4-abs(q.x))-.075;
          float branch=max(spur,abs(q.x)-.245);
          float crystal=max(min(width,branch),r-.91);
          float alpha=1.-smoothstep(-aa,aa,crystal);
          coverage=mix(coverage,alpha,smoothstep(6.,12.,flake.z));
        }
        vec3 tint=mix(vec3(.57,.84,1.),vec3(1.,.992,.951),flake.w);
        gl_FragColor=vec4(tint,flake.x*coverage);
        #include <colorspace_fragment>
      }`
  }))
  mesh.name='Flurries'
  mesh.frustumCulled=false
  mesh.renderOrder=5
  const screen=new T.Vector2()
  mesh.onBeforeRender=renderer=>{
    uniforms.screenHeight.value=renderer.getDrawingBufferSize(screen).y
  }
  return mesh
}

// Pale wind-scoured strips along the kerbs. The road and snow share the
// excavation mask, so digging through a drift removes both at the same time.
function drifts(terrain,strength){
  const material=new T.ShaderMaterial({
    uniforms:{strength},transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      varying vec2 street;
      void main(){
        street=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float strength;
      varying vec2 street;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1241,.1431,.1948));
        a+=dot(a,a.zyx+31.7);
        return fract((a.x+a.z)*a.y);
      }
      float noise(vec2 p){
        vec2 u=fract(p),k=floor(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(k),hash(k+vec2(1.,0.)),u.x),
                   mix(hash(k+vec2(0.,1.)),hash(k+1.),u.x),u.y);
      }
      void main(){
        vec2 dist=abs(mod(street+18.,36.)-18.);
        float edge=min(dist.x,dist.y);
        vec2 uv=mat2(.93,.37,-.37,.93)*street;
        float ridge=noise(uv*vec2(.23,.83))*.74+noise(uv*vec2(.73,3.8))*.26;
        float buildup=1.-smoothstep(.0,4.2,abs(edge-5.73));
        float powder=ridge*.79+buildup*.45+smoothstep(5.5,10.,edge)*.14;
        vec3 ice=mix(vec3(.43,.64,.91),vec3(.91,.97,1.),smoothstep(.52,.77,powder));
        float blur=min(.28,fwidth(powder)*.55);
        float cover=.08+.21*smoothstep(.36-blur,.43+blur,powder)
                          +.49*smoothstep(.59-blur,.66+blur,powder);
        cover*=1.-smoothstep(90.,184.,distance(cameraPosition.xz,street));
        gl_FragColor=vec4(ice,strength*cover);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(576,576).rotateX(-Math.PI/2),terrain.clip(material))
  mesh.position.y=.012
  mesh.name='Curb drifts'
  mesh.renderOrder=-2
  return mesh
}

export class Flurries {
  constructor(scene,terrain){
    this.uniforms={clock:{value:0},strength:{value:0},screenHeight:{value:720}}
    this.flakes=snow(this.uniforms)
    this.flakes.visible=false
    scene.add(this.flakes)
    if(terrain?.clip){
      this.drifts=drifts(terrain,this.uniforms.strength)
      this.drifts.visible=false
      scene.add(this.drifts)
    }
  }
  update(time,camera,amount=0){
    this.uniforms.clock.value=time
    this.uniforms.strength.value=amount
    this.flakes.visible=amount>.001
    if(this.drifts)this.drifts.visible=this.flakes.visible&&camera.position.y>0
  }
}
