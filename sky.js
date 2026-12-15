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

// The same bearing lights the water. Keep all seed variation local: a sky
// change never advances the generator that lays out parks or props.
export function skyPalette(seed){
  const sunAxis={value:new T.Vector3()},theme={value:0},horizon={value:new T.Color()}
  let key=seed|0
  function offset(){
    key=(Math.imul(key^(key>>>16),0x45d9f3b)+12345)|0
    return seed?((key>>>0)/2147483648-1):0
  }
  const drift={value:new T.Vector4(offset(),offset(),offset(),offset())}
  const colors=[0xffc4a0,0xbce9ff,0x38467a,0x9c518e]
  const modes=['golden','day','night','neon']
  const mist={value:new T.Vector2()},frost=new T.Color(0xb7d7e8)
  let current
  function setSky(mode,snow=0,fog=0){
    if(mode===current&&mist.value.x===snow&&mist.value.y===fog)return
    current=mode
    mist.value.set(snow,fog)
    const i=Math.max(0,modes.indexOf(mode))
    theme.value=i
    horizon.value.setHex(colors[i]).lerp(frost,.21*snow)
    const shift=drift.value
    sunAxis.value.set(-119+24*shift.y,[86,105,90,77][i]+shift.w*14,-200).normalize()
  }
  setSky('golden')
  return {uniforms:{sunAxis,theme,drift,horizon,mist},setSky}
}

export function firmament(scene,clock,uniforms){
  const sky=new T.Mesh(new T.SphereGeometry(900,32,18),new T.ShaderMaterial({
    uniforms:{uTime:clock,clouds:{value:cloudPrint()},...uniforms},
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
      uniform float uTime,theme;
      uniform vec3 sunAxis,horizon;
      uniform vec2 mist;
      uniform vec4 drift;
      uniform sampler2D clouds;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.11369,.13787,.17331));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      // Scatter two populations of stars across a stereographic projection.
      // Keep them locked to the actual sky as the player turns or flies.
      float stars(vec2 p,float bright){
        vec2 cell=floor(p);
        float a=hash(cell),b=hash(cell+21.4);
        vec2 v=abs(fract(p)-.2-.60*vec2(a,b));
        float r=length(v);
        float flare=max(0.,1.-max(v.x,v.y)*5.-min(v.x,v.y)*60.);
        float pulse=.77+.23*sin(uTime*(1.+3.*b)+a*47.);
        float intensity=(1.-smoothstep(.006,.069,r)+bright*flare)*pulse;
        return intensity*step(.81,hash(cell-18.7));
      }
      // Distant arcades in silhouette cut across the bottom of the neon sun.
      // The window grid remains fixed to each facade.
      vec3 arcade(vec3 c,float x,float y,float layer){
        float i=floor(x);
        float w=fract(x);
        float a=hash(vec2(i,layer)),b=hash(vec2(i+3.,layer+5.));
        float h=.034+.076*a+.046*step(.82,b)-.018*layer;
        float cap=.016*step(.22, min(w,1.-w))*step(.5,b);
        float mast=.026*step(abs(w-.5),.05)*step(.75,b);
        if(y>h+cap+mast)return c;
        vec3 shade=mix(vec3(78.,37.,119.),vec3(34.,24.,84.),layer);
        vec3 tint=b>.5?vec3(255.,61.,164.):vec3(85.,252.,255.);
        if(w<.075||abs(y-h)<.0025)shade+=tint*.45;
        vec2 pane=vec2(w*4.,y*100.);
        if(y<h-.008&&min(fract(pane.x),fract(pane.y))>.44&&hash(floor(pane)+i)>.55)shade+=tint*.7;
        return shade;
      }
      void main(){
        vec3 d=normalize(vRay);
        float r=length(d-sunAxis),e=max(0.,d.y);
        float az=atan(d.x,-d.z)*.15915494+.5;
        float glow=1.-smoothstep(.06,.68,r);
        vec2 printUV=vec2(az+drift.x*.42-uTime*.00041,e*(1.0186+drift.w*.092));
        vec4 paint=texture2D(clouds,printUV);
        vec3 colour=paint.rgb/max(.001,paint.a);
        float bank=smoothstep(.48,.84,colour.g);
        float trim=smoothstep(.74,.97,colour.g);
        float cloudCover=paint.a*smoothstep(.015,.05,e);
        // Keep the solar and lunar discs round in a wide field of view.
        vec3 eye=mat3(viewMatrix)*d, light=mat3(viewMatrix)*sunAxis;
        vec2 radial=eye.xy/max(.1,-eye.z)-light.xy/max(.1,-light.z);
        vec2 disc=radial*(-light.z);
        r=mix(r,length(disc),smoothstep(.23,.55,-light.z));
        float angle=atan(radial.y,radial.x);
        vec3 sky,cotton;
        if(theme<.5){
          vec3 peach=vec3(255.,196.,160.);
          sky=mix(peach,vec3(255.,136.,117.),smoothstep(.02,.23,e));
          sky=mix(sky,vec3(187.,143.,185.),smoothstep(.26,.555,e));
          sky=mix(sky,vec3(36.,152.,181.),smoothstep(.49,.714,e));
          sky=mix(sky,vec3(16.,71.,108.),smoothstep(.69,1.,e));
          sky+=vec3(-12.,15.,-20.)*drift.z;
          sky=mix(sky,vec3(255.,154.,93.),.85*glow*glow);
          sky=mix(sky,vec3(255.,206.,102.),.88*(1.-smoothstep(.11,.39,r)));
          sky+=vec3(9.,10.,4.)*max(0.,sin(21.*angle))*smoothstep(.085,.18,r)*(1.-smoothstep(.18,.58,r));
          sky+=vec3(18.,18.,9.)*(1.-smoothstep(.126,.13,r));
          sky+=vec3(24.,24.,15.)*(1.-smoothstep(.138,.141,r))*smoothstep(.136,.138,r);
          sky=mix(sky,vec3(255.,242.,175.),1.-smoothstep(.111,.114,r));
          cotton=mix(colour*255.,vec3(255.,229.,139.),.83*(1.-smoothstep(.1,.29,r)));
          cloudCover*=.3+.7*smoothstep(.11,.12,r);
        }else if(theme<1.5){
          sky=mix(vec3(179.,239.,255.),vec3(32.,175.,243.),smoothstep(.02,.39,e));
          sky=mix(sky,vec3(10.,85.,194.),smoothstep(.33,1.,e));
          sky+=vec3(4.,15.,-11.)*drift.z;
          float spokes=pow(abs(cos(9.*angle)),12.);
          sky=mix(sky,vec3(244.,255.,247.),glow*glow*(.86+.14*spokes));
          sky+=vec3(34.,27.,6.)*(1.-smoothstep(.092,.16,r));
          sky=mix(sky,vec3(255.,255.,242.),1.-smoothstep(.088,.091,r));
          cotton=mix(vec3(137.,193.,239.),vec3(237.,251.,255.),bank);
          cotton=mix(cotton,vec3(255.,255.,250.),trim);
          cotton+=vec3(64.,29.,0.)*glow*glow;
          cloudCover*=.18+.82*smoothstep(.087,.13,r);
        }else{
          bool night=theme<2.5;
          vec2 coords=d.xz/(1.+e)+drift.xy;
          float flecks=stars(coords*32.,1.)+stars(coords*93.,0.)*.71;
          if(night){
            sky=mix(vec3(95.,94.,163.),vec3(25.,57.,122.),smoothstep(.014,.22,e));
            sky=mix(sky,vec3(9.,13.,52.),smoothstep(.21,.77,e));
            sky+=vec3(9.,16.,6.)*drift.z;
            float band=dot(d,normalize(vec3(.68,-.49,-.41)));
            sky+=vec3(29.,14.,61.)*exp(-19.*band*band)*e;
            sky+=vec3(180.,224.,255.)*flecks;
            sky+=vec3(59.,109.,111.)*glow*glow*glow;
            sky+=vec3(25.,38.,48.)*(1.-smoothstep(.139,.143,r))*smoothstep(.134,.139,r);
            vec2 q=disc/.11;
            float phase=dot(q,vec2(.79,-.61))-.46*sqrt(max(0.,1.-dot(q,q)));
            vec3 moon=mix(vec3(255.,250.,212.),vec3(119.,165.,222.),smoothstep(.05,.101,phase+.25*drift.w));
            float pit=min(min(length(q-vec2(-.52,.25))-.18,length(q-vec2(.07,.55))-.09),
                          min(length(q-vec2(.26,-.27))-.22,length(q-vec2(-.42,-.45))-.09));
            moon-=vec3(29.,27.,13.)*(1.-smoothstep(-.012,.02,pit));
            moon+=vec3(26.,34.,40.)*smoothstep(.96,.99,r/.11);
            sky=mix(sky,moon,1.-smoothstep(.109,.112,r));
            cotton=mix(vec3(32.,40.,93.),vec3(70.,86.,148.),bank);
            cotton=mix(cotton,vec3(152.,196.,248.),trim);
            cloudCover*=.76*(.15+.85*smoothstep(.1,.2,r));
          }else{
            sky=mix(vec3(255.,150.,110.),vec3(247.,48.,143.),smoothstep(.01,.22,e));
            sky=mix(sky,vec3(118.,38.,194.),smoothstep(.18,.46,e));
            sky=mix(sky,vec3(24.,9.,85.),smoothstep(.38,.75,e));
            sky+=vec3(24.,-5.,17.)*drift.z;
            sky+=vec3(112.,234.,255.)*flecks*smoothstep(.25,.55,e);
            sky+=vec3(92.,15.,-32.)*glow;
            float y=disc.y/.237;
            float stripe=fract(y*5.+.4);
            float slot=smoothstep(.01,.03,stripe)*(1.-smoothstep(.37-.28*y,.40-.28*y,stripe));
            vec3 sun=mix(vec3(255.,37.,94.),vec3(255.,244.,128.),smoothstep(-.94,.72,y));
            float visible=(1.-smoothstep(.235,.238,r))*(1.-slot*(1.-smoothstep(.12,.14,y)));
            sky=mix(sky,sun,visible);
            sky+=vec3(18.,19.,25.)*exp(-180.*abs(r-.238));
            cotton=mix(vec3(97.,25.,133.),vec3(245.,57.,166.),bank);
            cotton=mix(cotton,vec3(255.,159.,183.),trim);
            cloudCover*=.74*smoothstep(.218,.279,r);
          }
        }
        sky=mix(sky,cotton,cloudCover);
        vec2 dotUV=fract(mat2(.8,.6,-.6,.8)*gl_FragCoord.xy*.20)-.5;
        float ink=(1.-smoothstep(.06,.23,length(dotUV)))*cloudCover*(1.-smoothstep(134.,197.,cotton.g));
        sky-=vec3(25.,15.,12.)*ink;
        if(theme>2.5&&e<.22){
          sky=arcade(sky,az*227.+drift.x*29.,e,0.);
          sky=arcade(sky,az*145.+drift.w*37.,e,1.);
        }
        vec3 c=pow(clamp(sky/255.,0.,1.),vec3(2.2));
        // A low sea mist veils the horizon. Snow softens highlights and
        // brightens the cloud ceiling without erasing the underlying sky.
        c=mix(c,horizon,.14*mist.x+.17*mist.y);
        float falloff=.075+mist.x*.14+mist.y*.41;
        c=mix(horizon,c,smoothstep(.0,falloff,e));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=3
  sky.name='Trade winds'
  scene.add(sky)
}
