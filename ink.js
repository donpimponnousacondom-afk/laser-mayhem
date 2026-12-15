import * as T from 'three'

// One screen-space printing pass. Compare scene depth instead of albedo:
// window lights and painted signs keep their fine detail inside a silhouette.
const vertexShader=`
varying vec2 vUV;
void main(){
  vUV=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`
const fragmentShader=`
varying vec2 vUV;
uniform sampler2D paint,depthMap;
uniform vec2 pixel;
uniform float zNear,zFar,scale;
float depth(vec2 offset){
  float d=texture2D(depthMap,vUV+pixel*offset).x;
  return zNear*zFar/(zFar-(zFar-zNear)*d);
}
void main(){
  float z=depth(vec2(0));
  vec3 c=linearToOutputTexel(texture2D(paint,vUV)).rgb;
  float lum=dot(c,vec3(.27,.58,.15));
  float shadow=1.-smoothstep(.16,.68,lum);
  float paper=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  // A small print screen on shadowed faces, tilted to the right.
  vec2 p=gl_FragCoord.xy*mat2(.866,.5,-.5,.866)/(4.2*scale);
  float ink=1.-smoothstep(.11,.35,length(fract(p)-.5));
  float solid=1.-smoothstep(80.,218.,z);
  c+=(paper-.5)*.032;
  c+=vec3(.085,.034,.082)*shadow;
  c=mix(c,vec3(.18,.062,.17),ink*shadow*solid*.23);

  // Taper line weight over distance. Draw inside the closer shape, leave
  // nearby cut faces visible and skip depth edges on the sky itself.
  float a=depth(vec2(1.,0.)),b=depth(vec2(-1.,0.));
  float d=depth(vec2(0.,1.)),e=depth(vec2(0.,-1.));
  float dx=max(a,b)-z,dy=max(d,e)-z;
  float edge=smoothstep(.011,.05,max(dx,dy)/max(z,15.));
  float stroke=edge*(.36+.56*solid)*(1.-smoothstep(148.,275.,z));
  c=mix(c,vec3(.18,.062,.165),stroke*.93);
  gl_FragColor=vec4(c,1.);
}`

export class Ink {
  constructor(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    this.uniforms={paint:{value:null},depthMap:{value:null},pixel:{value:new T.Vector2()},
      zNear:{value:.07},zFar:{value:1850},scale:{value:1}}
    this.page=new T.Mesh(geo,new T.ShaderMaterial({uniforms:this.uniforms,vertexShader,fragmentShader,
      depthTest:false,depthWrite:false,toneMapped:false}))
    this.page.frustumCulled=false
    this.eye=new T.Camera()
  }
  resize(renderer,enabled,high){
    if(!enabled){
      this.target?.dispose()
      this.target=null
      this.uniforms.paint.value=this.uniforms.depthMap.value=null
      return
    }
    const {x:w,y:h}=renderer.getDrawingBufferSize(new T.Vector2())
    const samples=high?4:0
    if(!this.target||this.target.samples!==samples){
      this.target?.dispose()
      this.target=new T.WebGLRenderTarget(w,h,{depthTexture:new T.DepthTexture(w,h),samples,
        colorSpace:T.SRGBColorSpace,generateMipmaps:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    }else this.target.setSize(w,h)
    const u=this.uniforms
    u.paint.value=this.target.texture
    u.depthMap.value=this.target.depthTexture
    u.scale.value=T.MathUtils.clamp(h/875,.88,2)
    u.pixel.value.set(1/w,1/h).multiplyScalar(Math.max(1,u.scale.value))
  }
  draw(renderer,scene,camera){
    if(this.target)renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene,camera)
    if(!this.target)return
    this.uniforms.zNear.value=camera.near
    this.uniforms.zFar.value=camera.far
    renderer.setRenderTarget(null)
    renderer.render(this.page,this.eye)
  }
}
