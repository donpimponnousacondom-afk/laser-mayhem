import * as T from 'three'
import {lamps,cityLight,lightCode} from './facade.js'

// Each lot owns four 21 × 86 façade views and a 21 × 21 roof view.
// 24 lots per row × 11 rows; roofs fit in the remaining 78 atlas rows.
// Orthographic projections retain cutouts, window patterns and roof details
// without keeping the high-resolution meshes of distant buildings in memory.
const W=23, P=W*W, S=21, H=86, F=S*H, SIDE=S*4
const SIZE=2048, ROWS=1024, roofY=11*H
const pixels=new Uint8Array(SIZE*ROWS*4)
const atlas=new T.DataTexture(pixels,SIZE,ROWS)
atlas.colorSpace=T.SRGBColorSpace
atlas.magFilter=atlas.minFilter=T.NearestFilter
atlas.generateMipmaps=false
export const lodMaterial=new T.MeshLambertMaterial({map:atlas,alphaTest:.5})

lodMaterial.onBeforeCompile=s=>{
  s.uniforms.cityLight=cityLight
  s.fragmentShader=lamps+s.fragmentShader.replace('#include <opaque_fragment>',`
    if(cityLight.x>=2.){
      float code=floor(diffuseColor.a*255.+.5)-128.;
      vec2 cell=fract(vMapUv*vec2(2048.,1024.));
      outgoingLight=afterDark(outgoingLight,diffuseColor.rgb,cell,code,true);
    }
    #include <opaque_fragment>`)
}

// Reused scratch space for all lots. Depth is one-based, so zero means sky.
const colors=new Uint32Array(F*4+S*S)
const depth=new Uint8Array(colors.length)
const hull=new Int16Array(H*8), shape=new Int16Array(8)
const {min,max,abs,floor}=Math

function project(i,d,c) {
  if(d<=depth[i])return
  depth[i]=d; colors[i]=c
}
// A hole in the outer wall projects to a cell several metres inside the
// convex footprint. Keep those exposed interiors in shadow at a distance.
function recess(f,x,y,d){
  const i=y*8
  if(f===0)return min(hull[i+1],hull[i+5]+x,hull[i+6]-x)+1-d
  if(f===1)return min(hull[i],hull[i+4]+x,hull[i+7]-x)+S-d
  if(f===2)return min(hull[i+3],hull[i+7]+x,hull[i+6]-x)+1-d
  return min(hull[i+2],hull[i+4]+x,hull[i+5]-x)+S-d
}
function paint(x0,y0,rx,ry,top){
  // A walk across the distance threshold often rebuilds the same proxy.
  // Only upload the shared texture if any of this lot's pixels changed.
  let changed=false
  for(let f=0;f<=4;f++){
    const roof=f===4,n=roof?S:top
    const base=roof?rx+ry*SIZE:x0+f*S+y0*SIZE
    for(let y=0;y<n;y++){
      let i=f*F+y*S,k=4*(base+y*SIZE)
      for(let x=0;x<S;x++,i++,k+=4){
        const d=depth[i]
        if(!d){
          if(pixels[k+3]){pixels[k+3]=0;changed=true}
          continue
        }
        const c=colors[i],g=(c>>24)&1
        const inset=roof?1:max(.29,min(1,1.18-.095*recess(f,x,y,d)))
        const shade=inset*(1-.048*((x>0&&depth[i-1]>d?1:0)+(x<S-1&&depth[i+1]>d?1:0)
          +(y<n-1&&depth[i+S]>d?2:0)+(y>0&&depth[i-S]>d?1:0)))
        const red=floor(min(255,((c>>16&255)+g*12)*shade))
        const green=floor(min(255,((c>>8&255)+g*14)*shade))
        const blue=floor(min(255,((c&255)+g*8)*shade))
        const alpha=128+(c>>>25)
        if(!changed&&red===pixels[k]&&green===pixels[k+1]&&blue===pixels[k+2]&&pixels[k+3]===alpha)continue
        pixels[k]=red;pixels[k+1]=green;pixels[k+2]=blue;pixels[k+3]=alpha
        changed=true
      }
    }
  }
  if(changed)atlas.needsUpdate=true
}

export function proxy(a,indices,id,marks){
  const x0=id%24*SIDE,y0=floor(id/24)*H
  const rx=id%97*S,ry=roofY+floor(id/97)*S
  depth.fill(0);hull.fill(-100)
  let minX=S,minZ=S,minY=H,maxX=-1,maxY=-1,maxZ=-1
  for(let j=0;j<indices.length;j++){
    const i=indices[j], color=a[i]
    if(!color)continue
    const x=i%W-1, z=floor(i/W)%W-1, y=floor(i/P)
    const c=color|(lightCode(color,x-10,y,z-10,marks,a,i)<<25)
    minX=min(x,minX);minY=min(y,minY);minZ=min(z,minZ)
    maxX=max(x,maxX);maxY=max(y,maxY);maxZ=max(z,maxZ)
    const col=y*S
    project(col+z,x+1,c);project(F+col+z,S-x,c)
    project(2*F+col+x,z+1,c);project(3*F+col+x,S-z,c)
    project(4*F+z*S+x,y+1,c)
    // Eight support directions preserve the chamfers of the original plans.
    const r=y*8
    hull[r]=max(hull[r],-x);hull[r+1]=max(hull[r+1],x)
    hull[r+2]=max(hull[r+2],-z);hull[r+3]=max(hull[r+3],z)
    hull[r+4]=max(hull[r+4],-x-z);hull[r+5]=max(hull[r+5],x-z)
    hull[r+6]=max(hull[r+6],x+z);hull[r+7]=max(hull[r+7],z-x)
  }
  // The atlas has just one pixel per metre. Retain the enamel silhouette
  // of each sign on its own wall, only where the painted face survives.
  if(marks)for(const [face,mark] of marks){
    const i=face>>3,s=face&7
    if(!a[i])continue
    const x=i%W-1,z=floor(i/W)%W-1
    const f=s<2?s:s-2
    const pixel=f*F+floor(i/P)*S+(s<2?z:x)
    const d=s<2?x:z
    if(depth[pixel]===(s&1?S-d:d+1))colors[pixel]=mark[4]|((56+(marks.lights?.hue||0))<<25)
  }
  paint(x0,y0,rx,ry,maxY+1)
  const pos=[],norm=[],uv=[],idx=[]
  function vertex(x,y,z,nx,ny,nz,u,v){
    pos.push(x-S*.5,y,z-S*.5)
    norm.push(nx,ny,nz)
    uv.push(u/SIZE,v/ROWS)
  }
  function tier(y,end){
    const l=-shape[0],r=shape[1]+1,b=-shape[2],t=shape[3]+1
    const cut=min(r-l,t-b)*.5
    const sw=min(cut,-shape[4]-l-b),se=min(cut,r-1-b-shape[5])
    const ne=min(cut,r+t-2-shape[6]),nw=min(cut,t-1-l-shape[7])
    const X=[l,l+sw,r-se,r,r,r-ne,l+nw,l]
    const Z=[b+sw,b,b,b+se,t-ne,t,t,t-nw]
    const corners=[]
    for(let j=0;j<8;j++){
      const k=(j+1)%8,x=X[j],z=Z[j],u=X[k],v=Z[k]
      if(x===u&&z===v)continue
      corners.push(j)
      const dx=u-x,dz=v-z,inv=1/Math.sqrt(dx*dx+dz*dz)
      const nx=dz*inv,nz=-dx*inv
      const side=abs(dz)>abs(dx),frame=side?(nx>0?0:1):(nz>0?2:3)
      const a=x0+frame*S+(side?z:x),b=x0+frame*S+(side?v:u)
      const n=pos.length/3
      vertex(x,y,z,nx,0,nz,a,y0+y);vertex(x,end,z,nx,0,nz,a,y0+end)
      vertex(u,end,v,nx,0,nz,b,y0+end);vertex(u,y,v,nx,0,nz,b,y0+y)
      idx.push(n,n+1,n+2,n+2,n+3,n)
    }
    const n=pos.length/3
    for(const j of corners)vertex(X[j],end,Z[j],0,1,0,rx+X[j],ry+Z[j])
    for(let j=2;j<corners.length;j++)idx.push(n,n+j,n+j-1)
    if(y>0){
      const base=pos.length/3
      for(const j of corners)vertex(X[j],y,Z[j],0,-1,0,rx+X[j],ry+Z[j])
      for(let j=2;j<corners.length;j++)idx.push(base,base+j-1,base+j)
    }
  }
  // Fold one-cell trim into the storey silhouette, retaining larger setbacks.
  for(let y=minY;y<=maxY;){
    if(hull[y*8]===-100){y++;continue}
    const start=y*8
    for(let j=0;j<8;j++)shape[j]=hull[start+j]
    let end=y+1
    while(end<=maxY){
      let compatible=true
      for(let j=0;j<8;j++){
        if(abs(hull[end*8+j]-shape[j])>1){compatible=false;break}
      }
      if(!compatible)break
      end++
    }
    tier(y,end);y=end
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  // Ray traversal uses true bounds, even for one-cell trim absent from a tier.
  geo.boundingBox=new T.Box3()
  if(maxY>=0){
    geo.boundingBox.min.set(minX-S*.5,minY,minZ-S*.5)
    geo.boundingBox.max.set(maxX+1-S*.5,maxY+1,maxZ+1-S*.5)
  }
  geo.boundingSphere=geo.boundingBox.getBoundingSphere(new T.Sphere())
  return geo
}
