import * as T from 'three'

// One metre per cell. The 11 m strip at the perimeter carries the seawall
// and transfer gates and stays intact. Only the exposed surfaces are meshed.
const HALF=288, SIZE=HALF*2, BOTTOM=16, TILE=18, PATCH=72
const {floor,ceil,min,max,abs}=Math
function inBounds(x,z){return x>=-HALF&&x<HALF&&z>=-HALF&&z<HALF}
const index=(x,z)=>floor(x)+HALF+(floor(z)+HALF)*SIZE

export class Terrain {
  constructor(scene){
    this.depth=new Uint8Array(SIZE*SIZE)
    this.dirty=new Set()
    this.tiles=new Set()
    this.patches=new Map()
    this.count=0
    if(scene){
      this.scene=scene
      this.mask=new T.DataTexture(this.depth,SIZE,SIZE,T.RedFormat)
      this.mask.needsUpdate=true
      this.soil=strata(this.mask)
      this.soil.addEventListener('dispose',()=>this.mask.dispose())
    }
  }
  // The byte map is shared by the road surface, curb, park courts, street
  // murals and contact shadows. All of these must end at exactly the same cut.
  clip(material){
    const mask=this.mask
    material.onBeforeCompile=shader=>{
      shader.uniforms.excavation={value:mask}
      const main=/void\s+main\s*\(\s*\)\s*\{/
      shader.vertexShader=shader.vertexShader.replace(main,`
        varying vec2 streetUV;
        void main(){
          vec4 surfacePoint=vec4(position,1.);
          #ifdef USE_INSTANCING
            surfacePoint=instanceMatrix*surfacePoint;
          #endif
          streetUV=(modelMatrix*surfacePoint).xz/576.+.5;`)
      shader.fragmentShader=shader.fragmentShader.replace(main,`
        varying vec2 streetUV;
        uniform sampler2D excavation;
        void main(){
          if(all(greaterThanEqual(streetUV,vec2(0.))) && all(lessThan(streetUV,vec2(1.)))
             && texture2D(excavation,streetUV).r>0.)discard;`)
    }
    return material
  }
  heightAt(x,z){
    return inBounds(x,z)?0-this.depth[index(x,z)]:0
  }
  touch(x,z){
    const i=x+HALF, j=z+HALF
    this.tiles.add(floor(i/TILE)+floor(j/TILE)*32)
    const patch=floor(i/PATCH)+floor(j/PATCH)*8
    this.dirty.add(patch)
    if(i>0&&i%PATCH===0)this.dirty.add(patch-1)
    if(i<SIZE-1&&i%PATCH===PATCH-1)this.dirty.add(patch+1)
    if(j>0&&j%PATCH===0)this.dirty.add(patch-8)
    if(j<SIZE-1&&j%PATCH===PATCH-1)this.dirty.add(patch+8)
  }
  // The physics world consumes these before a fixed step. Rendering has a
  // separate queue so a flurry of impacts only remeshes each patch once.
  consumeChanges(){
    const ids=Array.from(this.tiles)
    this.tiles.clear()
    return ids
  }
  carve(point,radius,depth=radius){
    const {x,y,z}=point
    if(!(depth>0&&radius>0)||y>=depth||y+depth<-BOTTOM)return 0
    const x0=max(-HALF,floor(x-radius)),x1=min(HALF,ceil(x+radius))
    const z0=max(-HALF,floor(z-radius)),z1=min(HALF,ceil(z+radius))
    let dug=0
    for(let b=z0;b<z1;b++)for(let a=x0;a<x1;a++){
      // Sample near the cell centre, with a small allowance for thin laser
      // cuts aimed directly at an integer corner.
      const dx=max(0,abs(a+.5-x)-.18),dz=max(0,abs(b+.5-z)-.18)
      const q=1-(dx*dx+dz*dz)/(radius*radius)
      if(q<=0)continue
      const i=index(a,b),old=this.depth[i]
      const extent=Math.sqrt(q)*depth
      if(y+extent < -BOTTOM)continue
      const next=min(BOTTOM,Math.round(extent-y))
      if(next<=old)continue
      if(!old)this.count++
      this.depth[i]=next
      this.touch(a,b)
      dug+=next-old
    }
    if(dug)this.onDig?.(x,z,radius+1)
    return dug
  }
  // Enter the cut at grade and step only through excavated columns. A ray
  // from underground can strike the side of a step, even when aimed up.
  raycast(o,d,maxDist=Infinity){
    if(o.y>=0&&d.y>=0)return Infinity
    let t=o.y>0?-o.y/d.y:0
    const end=d.y>0?min(maxDist,-o.y/d.y):maxDist
    if(t>end)return Infinity
    let x=floor(o.x+d.x*t),z=floor(o.z+d.z*t)
    const sx=d.x<0?-1:1,sz=d.z<0?-1:1
    let tx=d.x?(x+(sx>0?1:0)-o.x)/d.x:Infinity
    let tz=d.z?(z+(sz>0?1:0)-o.z)/d.z:Infinity
    const stepX=abs(1/d.x),stepZ=abs(1/d.z)
    while(t<=end){
      const h=this.heightAt(x,z)
      if(o.y+d.y*t<=h+1e-8)return t
      const edge=min(tx,tz)
      if(d.y<0){
        const hit=(h-o.y)/d.y
        if(hit<=edge&&hit<=end)return hit
      }
      if(edge>end||edge===Infinity)break
      if(tx<=edge){x+=sx;tx+=stepX}
      if(tz<=edge){z+=sz;tz+=stepZ}
      t=edge
    }
    return Infinity
  }
  // Runs of equal depth pack into a 32 bit word: 19 bits for the first
  // cell, eight for length minus one, and five for the number of layers.
  snapshot(){
    if(!this.count)return new Uint32Array(0)
    const runs=[]
    for(let i=0;i<this.depth.length;){
      const h=this.depth[i]
      if(!h){i++;continue}
      let end=i+1
      while(end<i+256&&this.depth[end]===h)end++
      runs.push((i<<13)|((end-i-1)<<5)|h)
      i=end
    }
    return Uint32Array.from(runs)
  }
  restore(runs=[]){
    this.reset()
    for(const run of runs){
      const start=run>>>13,n=1+((run>>>5)&255)
      this.depth.fill(run&31,start,start+n)
      this.count+=n
      for(let i=start;i<start+n;i++)this.touch(i%SIZE-HALF,floor(i/SIZE)-HALF)
    }
  }
  reset(){
    if(!this.count)return
    for(let i=0;i<this.depth.length;i++)if(this.depth[i])this.touch(i%SIZE-HALF,floor(i/SIZE)-HALF)
    this.depth.fill(0)
    this.count=0
  }
  flush(){
    if(!this.dirty.size||!this.scene)return
    this.mask.needsUpdate=true
    for(const id of this.dirty){
      const old=this.patches.get(id)
      const geometry=this.count?this.mesh(id):null
      if(old){
        old.geometry.dispose()
        if(geometry)old.geometry=geometry
        else{
          old.removeFromParent()
          this.patches.delete(id)
        }
      }else if(geometry){
        const mesh=new T.Mesh(geometry,this.soil)
        mesh.name='Excavation'
        mesh.receiveShadow=true
        this.scene.add(mesh)
        this.patches.set(id,mesh)
      }
    }
    this.dirty.clear()
  }
  mesh(id){
    const x0=id%8*PATCH-HALF,z0=floor(id/8)*PATCH-HALF
    const pos=[],norm=[],ids=[]
    function face(nx,ny,nz){
      const n=norm.length/3
      for(let j=0;j<4;j++)norm.push(nx,ny,nz)
      ids.push(n,n+1,n+2,n,n+2,n+3)
    }
    function wall(x,z,dx,dz,lo,hi){
      if(hi<=lo)return
      pos.push(x,lo,z, x,hi,z, x+dx,hi,z+dz, x+dx,lo,z+dz)
      face(dz,0,-dx)
    }
    for(let z=z0;z<z0+PATCH;z++){
      let start=x0
      for(let x=x0;x<x0+PATCH;x++){
        const i=index(x,z),y=-this.depth[i]
        if(!y){start=x+1;continue}
        wall(x,z,0,1,y,x===-HALF?0:-this.depth[i-1])
        wall(x+1,z+1,0,-1,y,x===HALF-1?0:-this.depth[i+1])
        wall(x+1,z,-1,0,y,z===-HALF?0:-this.depth[i-SIZE])
        wall(x,z+1,1,0,y,z===HALF-1?0:-this.depth[i+SIZE])
        // Merge contiguous floor strips, leaving the printed metre grid
        // to the material instead of adding geometry in a large crater.
        if(x===x0+PATCH-1||y!==-this.depth[i+1]){
          pos.push(start,y,z, start,y,z+1, x+1,y,z+1, x+1,y,z)
          face(0,1,0)
          start=x+1
        }
      }
    }
    if(!ids.length)return null
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Int8BufferAttribute(norm,3))
    g.setIndex(ids)
    g.computeBoundingSphere()
    return g
  }
}

// Match the printed skyline with a cutaway through asphalt, sand, clay and
// deep volcanic rock. A few dark cells carry seams of lagoon-green minerals.
function strata(mask){
  const mat=new T.MeshLambertMaterial()
  mat.onBeforeCompile=s=>{
    s.uniforms.excavation={value:mask}
    s.vertexShader='varying vec3 rockPos; varying vec3 rockDir;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rockPos=position;rockDir=normal;
    `)
    s.fragmentShader=`
      varying vec3 rockPos;
      varying vec3 rockDir;
      uniform sampler2D excavation;
      float fleck(vec3 v){
        v=fract(v*vec3(.1031,.103,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      vec3 p=rockPos-rockDir*.005;
      vec3 cell=floor(p);
      float seed=fleck(cell);
      float d=-cell.y;
      vec2 uv=rockDir.y>.5?p.xz:vec2(rockDir.x==0.?p.x:p.z,p.y);
      vec2 b=fract(uv);
      vec2 edge=min(b,1.-b);
      float line=min(edge.x,edge.y);
      float blur=max(.004,fwidth(line));
      vec3 base=vec3(.79,.367,.138);
      if(d<1.5)base=vec3(.232,.165,.197);
      if(d>=3.5)base=vec3(.55,.168,.099);
      if(d>=6.5)base=vec3(.301,.105,.126);
      if(d>=10.5)base=vec3(.133,.078,.147);
      if(d>=15.5)base=vec3(.067,.043,.095);
      if(d>7.5&&d<15.5&&seed>.94)base=vec3(.034,.401,.366);
      base*=.80+.35*seed;
      float mark=fleck(cell+floor(vec3(b*11.,0.)));
      base*=1.+.32*step(.91,mark)-.32*step(mark,.08);
      if(rockDir.y>.5){
        vec2 uvCell=(cell.xz+288.5)/576.;
        vec2 u=vec2(1./576.,0.);
        float ao=step(texture2D(excavation,uvCell+u).r*255.,d-1.5)
                +step(texture2D(excavation,uvCell-u).r*255.,d-1.5)
                +step(texture2D(excavation,uvCell+u.yx).r*255.,d-1.5)
                +step(texture2D(excavation,uvCell-u.yx).r*255.,d-1.5);
        base*=1.-.112*ao;
      }else{
        base*=.65+.35*b.y;
        if(d<1.5&&b.y>.78)base=vec3(.097,.066,.132);
        if(b.y>.93)base+=vec3(.194,.11,.075);
      }
      base*=mix(.45,1.,smoothstep(.017-blur,.017+blur,line));
      diffuseColor.rgb*=base;
    `)
  }
  return mat
}
