import * as T from 'three'

// A cylindrical painted cloud belt. Scalloped edges, horizontal dry-brush
// streaks and hard-cut highlights all share the same tiny, seeded palette.
// Bake it once per session so moving sky banks need only one texture lookup.
let belt
function cloudPrint(){
  if(!belt){
    const c=document.createElement('canvas'), w=c.width=4096, h=c.height=640
    const ctx=c.getContext('2d')
    let state=5851
    const rnd=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
    function dab(x,y,a,b,ink){
      ctx.beginPath()
      ctx.moveTo(x-a,y)
      ctx.quadraticCurveTo(x+a*.1,y-b*1.6,x+a,y)
      ctx.quadraticCurveTo(x-a*.3,y+b*.68,x-a,y)
      ctx.fillStyle=ink
      ctx.fill()
    }
    function cloud(x,y,r,scale,side,colors){
      // Designed like a woodcut. Paint a single silhouette in successive
      // layers with the highlight cutting across the sunward edge.
      ctx.save()
      ctx.translate(x,y)
      ctx.scale(side,scale)
      const [shadow,mid,light,trim]=colors
      const shapes=[]
      function puff(cx,base,a,b){
        shapes.push([cx,base,a,b])
        for(let i=0;i<7;i++){
          const theta=(.06+i*.145+rnd()*.05)*Math.PI
          const t=.1+.29*rnd()
          shapes.push([cx+Math.cos(theta)*a*(1-t*.37),base-Math.sin(theta)*b*(1-t*.42),a*t,b*t*(.44+rnd()*.55)])
        }
      }
      puff(-.18*r,0,r*.5,r*(.59+rnd()*.49))
      puff(.4*r,0,r*.39,r*(.29+rnd()*.42))
      puff(-.7*r,0,r*.33,r*(.25+rnd()*.14))
      puff(.74*r,0,r*.26,.16*r)
      const silhouette=new Path2D()
      for(const [a,b,u,v] of shapes){
        silhouette.moveTo(a+u,b)
        silhouette.ellipse(a,b,u,v,0,Math.PI,Math.PI*2)
      }
      ctx.fillStyle=trim;ctx.fill(silhouette)
      ctx.save()
      ctx.clip(silhouette)
      function layer(dx,dy,ink){
        ctx.save();ctx.translate(r*dx,r*dy)
        ctx.fillStyle=ink;ctx.fill(silhouette);ctx.restore()
      }
      layer(-.018,.034,light)
      layer(-.081,.115,mid)
      layer(-.143,.38,shadow)
      // Short banks breaking across the flank.
      for(let i=0;i<8;i++){
        const a=r*(i*.105-.22),b=-r*(.17+.12*Math.sin(i*.72))
        dab(a,b,r*(.035+i*.016),r*.015,i%3?mid:light)
      }
      for(let i=0;i<19;i++){
        const a=r*(rnd()*2-1),b=r*(rnd()-.6)*.42
        dab(a,b,r*(.08+rnd()*.23),r*(.023+rnd()*.045),i%4?shadow:mid)
      }
      ctx.restore()
      for(let i=0;i<13;i++){
        const a=r*(rnd()*2-1),b=-r*rnd()*.096
        dab(a,b,r*(.21+rnd()*.29),r*(.017+rnd()*.029),i%5?shadow:mid)
      }
      dab(.56*r,-.025*r,.83*r,r*.024,mid)
      dab(.74*r,-.038*r,.7*r,r*.01,trim)
      ctx.restore()
    }
    const dusk=['#d68195','#ff9f87','#ffcf93','#fff6bd']
    const high=['#c87f99','#ffaea0','#ffdeac','#fff9d2']
    const far=['#fb9f88','#ffba81','#ffe49a','#fff2c0']
    for(let i=0;i<65;i++){
      const x=120+rnd()*(w-240),y=h-80-rnd()**1.85*460,r=12+rnd()*87
      dab(x,y,r,1+rnd()*4,'#ffe7c83d')
      dab(x+r*.51,y-4,r*.67,1.3,'#fff2bb5e')
    }
    // Paint each silhouette again at the wrap seam without advancing the RNG.
    function bank(u,e,r,s,colors){
      const x=u*w,y=h-e*w/(Math.PI*2)
      const seed=state
      for(const shift of [0,x<.5*w?w:-w]){
        state=seed
        cloud(x+shift,y,r,s,x<1702?1:-1,colors)
      }
    }
    for(let i=0;i<24;i++)bank((i+rnd()*.5)/24,.031+rnd()*.04,49+rnd()*125,.57,far)
    for(const [u,e,r,s] of [
      [.006,.17,154,.88],[.056,.095,143,.62],[.111,.29,183,1.11],[.171,.116,131,.58],
      [.215,.4,139,.93],[.265,.23,179,.81],[.343,.28,147,1.14],[.371,.17,82,.6],
      [.454,.155,107,.63],[.505,.37,86,.38],[.595,.192,223,1.19],[.626,.09,122,.78],
      [.663,.52,115,.69],[.729,.139,148,1],[.818,.235,178,1.25],[.892,.123,98,.64],
      [.943,.297,135,1.24]
    ])bank(u,e,r,s,e>.22?high:dusk)
    // Wind streaks catching the last light.
    for(let i=0;i<17;i++){
      const x=150+rnd()*(w-300),y=h-100-rnd()*280,r=28+rnd()*84
      dab(x,y,r,5,'#ffb192b0')
      dab(x+.19*r,y+2,r,3,'#ffdcacb3')
      dab(x+.37*r,y-6,.58*r,2,'#ffe9b791')
    }
    belt=c
  }
  const map=new T.CanvasTexture(belt)
  map.wrapS=T.RepeatWrapping
  map.premultiplyAlpha=true
  map.generateMipmaps=false
  map.minFilter=T.LinearFilter
  return map
}

export function firmament(scene,clock){
  const sky=new T.Mesh(new T.SphereGeometry(900,32,18),new T.ShaderMaterial({
    uniforms:{uTime:clock,clouds:{value:cloudPrint()}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 vRay;
      void main(){
        vRay=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 vRay;
      uniform float uTime;
      uniform sampler2D clouds;
      void main(){
        vec3 d=normalize(vRay);
        vec3 sun=normalize(vec3(-119.,86.,-200.));
        float r=length(d-sun),e=max(0.,d.y);
        float az=atan(d.x,-d.z)*.15915494+.5;
        float orange=1.-smoothstep(.06,.68,r);
        // Work in print colours before converting once for the scene.
        vec3 peach=vec3(255.,196.,160.);
        vec3 coral=vec3(255.,136.,117.);
        vec3 blue=vec3(36.,152.,181.);
        vec3 sky=mix(peach,coral,smoothstep(.02,.23,e));
        sky=mix(sky,vec3(187.,143.,185.),smoothstep(.26,.555,e));
        sky=mix(sky,blue,smoothstep(.49,.714,e));
        sky=mix(sky,vec3(16.,71.,108.),smoothstep(.69,1.,e));
        sky=mix(sky,vec3(255.,154.,93.),.85*orange*orange);
        sky=mix(sky,vec3(255.,206.,102.),.88*(1.-smoothstep(.11,.39,r)));
        // Keep the printed solar disc round through wide-angle projection.
        vec3 eye=mat3(viewMatrix)*d, light=mat3(viewMatrix)*sun;
        vec2 radial=eye.xy/max(.1,-eye.z)-light.xy/max(.1,-light.z);
        r=mix(r,length(radial)*(-light.z),smoothstep(.23,.55,-light.z));
        float rays=sin(21.*atan(radial.y,radial.x));
        sky+=vec3(9.,10.,4.)*max(0.,rays)*smoothstep(.085,.18,r)*(1.-smoothstep(.18,.58,r));
        sky+=vec3(18.,18.,9.)*(1.-smoothstep(.126,.13,r));
        sky+=vec3(24.,24.,15.)*(1.-smoothstep(.138,.141,r))*smoothstep(.136,.138,r);
        sky=mix(sky,vec3(255.,242.,175.),1.-smoothstep(.111,.114,r));
        vec4 paint=texture2D(clouds,vec2(az-uTime*.00041,e*1.0186));
        vec3 cotton=mix(paint.rgb/max(.001,paint.a)*255.,vec3(255.,229.,139.),.83*(1.-smoothstep(.1,.29,r)));
        sky=mix(sky,cotton,paint.a*smoothstep(.015,.05,e)*(1.-.7*(1.-smoothstep(.11,.12,r))));
        // A touch of screen ink in shaded cloud pockets.
        vec2 dotUV=fract(mat2(.8,.6,-.6,.8)*gl_FragCoord.xy*.20)-.5;
        float ink=(1.-smoothstep(.06,.23,length(dotUV)))*paint.a*(1.-smoothstep(134.,197.,cotton.g));
        sky-=vec3(25.,15.,12.)*ink;
        sky=mix(peach,sky,smoothstep(.0,.075,e));
        gl_FragColor=vec4(pow(clamp(sky/255.,0.,1.),vec3(2.2)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=3
  sky.name='Trade winds'
  scene.add(sky)
}
