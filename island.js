import {Terrain} from './terrain.js';
import {firmament,skyPalette} from './sky.js';
import * as T from 'three';
import {lots,parks,districtAt} from './layout.js';

const beachCourt=(x,z)=>Math.abs((x*5+z*13)%7)<3;


// A tile spans a complete city block. All four edges share their registration,
// including paint and aggregate, so lines stay sharp without coplanar meshes.
function streetTile(road, rand) {
  const size = road ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  c.fillStyle = road ? '#514c64' : '#b27a70';
  c.fillRect(0,0,size,size);
  const rect = (x,z,w,d,color) => {
    c.fillStyle = color;
    c.fillRect(x-w/2,z-d/2,w,d);
  };
  c.save();
  c.translate(size/2,size/2);
  c.scale(size/36,size/36);
  if (road) {
    // Tar patches, filled joints, tyre paths and catch basins.
    for (let q = 0; q < 4; q++) {
      c.rotate(Math.PI/2);
      for (let s of [-1,1]) {
        rect(s*4.85,11.8,1.3,12.4,'#50617a');
        rect(s*5.31,11.8,.38,12.4,'#786672');
        rect(s*5.47,11.8,.12,12.4,'#393451');
        rect(s*1,11.6,.38,12.8,'#4d4860');
        rect(s*2.35,11.6,.41,12.8,'#4d4860');
      }
      rect(-3.2,12.6,1.4,2.1,'#5f586e');
      rect(4.96,9.1,.74,1.17,'#38253d');
      for (let i=0;i<6;i++) rect(4.98,8.65+i*.18,.62,.045,'#997779');
      // Faded vermilion beds and a hand-stencilled zebra crossing.
      rect(0,6.61,10.36,2.1,'#a74e53');
      rect(0,6.61,10.36,1.96,'#ce6660');
      for (let side of [-1,1]) {
        rect(side*4.21,12.85,1.28,10.31,'#32636c');
        for(let z=8;z<18;z++)rect(side*5.25,z+.5,.42,.99,z%2?'#f97555':'#f8eab6');
      }
      for (let i=-6; i<=6; i++) rect(i*.75,6.61,.39,1.7,'#fff0c8');
      rect(2.48,7.99,4.52,.23,'#fff0c8');
      for (let s of [-1,1]) {
        rect(s*.135,12.85,.123,10.3,'#ffc450');
        for (let i=0; i<4; i++) rect(s*3.48,9.3+i*2.5,.1,1.34,'#edddc5');
      }
      // Straight arrows on two approaches, a utility hatch on the others.
      if ((q & 1) === 0) {
        rect(1.71,12,.21,1.92,'#f1e7d6');
        c.beginPath(); c.moveTo(1.71,10.02); c.lineTo(1.13,11.34); c.lineTo(2.29,11.34); c.fill();
      } else {
        for(const [r,color] of [[.42,'#373f50'],[.36,'#596475'],[.29,'#3f495a']]) {
          c.beginPath(); c.fillStyle=color; c.arc(-2.72,13.3,r,0,Math.PI*2); c.fill();
        }
      }
    }
  } else {
    for(let i=0;i<32;i++) for(let j=0;j<32;j++) {
      const col=Math.floor(220+rand()*20);
      rect(i*1.125-17.4375,j*1.125-17.4375,1.095,1.095,'rgb('+col+','+(col-24)+','+(col-39)+')');
    }
  }
  if(!road) for(let q=0;q<4;q++) {
    c.rotate(Math.PI/2);
    // Glazed sea-green and terracotta border set into the promenade.
    rect(0,-11.78,23.91,.54,'#bd6650');
    rect(0,-11.78,23.91,.35,'#f8d6a5');
    for(let i=-16;i<=16;i++) {
      c.save(); c.translate(i*.68,-11.78); c.rotate(Math.PI/4);
      rect(0,0,.235,.235,i%2?'#218580':'#ce7357');
      c.restore();
    }
    rect(0,-12.31,24.6,.36,'#fff1c8');
    for(let side of [-1,1]) rect(side*11.35,-12,1.53,.78,'#ffcb45');
  }
  if(road) {
    // Chip the edges of the screen print without changing the layout RNG.
    for(let i=0;i<2900;i++){
      const x=rand()*36-18, z=rand()*36-18;
      rect(x,z,.018+rand()**3*.25,.012+rand()**4*.12,'#48395580');
    }
    c.lineWidth=.084;
    c.strokeStyle='#32133240';
    for(let side of [-1,1]){
      c.beginPath();
      c.moveTo(-2+side*.78,12.8);
      c.bezierCurveTo(-1+side*.8,4,0,1.6+side*.77,12,2+side*.77);
      c.stroke();
    }
  }
  c.restore();
  // Repeat a small grain tile instead of reading back both full-size canvases.
  const grain=document.createElement('canvas');
  grain.width=grain.height=128;
  const g=grain.getContext('2d');
  const pixels=g.createImageData(128,128);
  const d=pixels.data;
  for(let i=0;i<d.length;i+=4) {
    const n=rand()+rand()-1;
    d[i]=d[i+1]=d[i+2]=n>0?255:0;
    d[i+3]=Math.abs(n)*(road?(n>0?27:51):(n>0?49:11));
  }
  g.putImageData(pixels,0,0);
  c.fillStyle=c.createPattern(grain,'repeat');
  c.fillRect(0,0,size,size);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshLambertMaterial({map});
}

// One small texture atlas gives each district its own open spaces. Drawing the
// floor markings here avoids hundreds of tiny meshes and z-fighting at altitude.
function parkAtlas() {
  const size=384, canvas=document.createElement('canvas');
  canvas.width=3*size;
  canvas.height=3*size;
  const c=canvas.getContext('2d');
  function rect(x,y,w,h,color) {
    c.fillStyle=color;
    c.fillRect(x-w/2,y-h/2,w,h);
  }
  function frame(x,y,w,h,color='#fffbe7',line=.15) {
    c.strokeStyle=color;
    c.lineWidth=line;
    c.strokeRect(x-w/2,y-h/2,w,h);
  }
  for(let i=0;i<7;i++) {
    c.save();
    c.translate((i%3+.5)*size,(Math.floor(i/3)+.5)*size);
    c.scale(size/25,size/25);
    rect(0,0,25,25,'#dcd7ca');
    rect(0,0,22,22,['#369794','#9bc463','#665566','#ffce87','#cf7155','#534566','#f7dc99'][i]);
    for(let n=0;n<11;n++) rect(0,n*2-10,22,2,n%2?'#ffffff0d':'#09233107');
    if(i===0 || i===3) {
      // Tennis club or beach volleyball.
      if(i===0) {
        rect(0,0,13,22,'#cd5a56');
        rect(0,0,10,18,'#ee7555');
        frame(0,0,7.8,18);
        frame(0,0,7.8,10);
        rect(0,0,.14,10,'#fffbe7');
      }
      frame(0,0,10,18,i===0?'#ffffee':'#da581e',.16);
    } else if(i===6) {
      for(let j=0;j<20;j++) rect(j-9.5,0,.96,2.2,'#dca465');
      for(const s of [-1,1]) for(const t of [-1,1]) rect(3*s,5.75*t,3.8,4.91,'#fffcdd');
    } else if(i===1) {
      rect(0,0,2.4,22,'#e8c994');
      rect(0,0,22,2.4,'#e8c994');
      for(const s of [-1,1]) for(const t of [-1,1]) {
        rect(5.8*s,5.8*t,6.6,6.6,'#76b765');
        rect(5.8*s,5.8*t,5.8,5.8,'#319372');
      }
    } else if(i===2) {
      for(let j=0;j<4;j++) {
        c.rotate(Math.PI/2);
        for(let k=-4;k<=4;k++) {
          c.save();
          c.translate(k*2,9.3);
          c.rotate(-Math.PI/4);
          rect(0,0,.64,1.9,'#ffb923');
          c.restore();
        }
      }
      frame(0,0,16,16,'#f1cc7d',.19);
      rect(0,0,.24,16,'#f1cc7d');
    } else if(i===4) {
      for(let a=-10;a<11;a++) for(let b=-10;b<11;b++) {
        rect(a,b,.93,.93,((a+b)&1)?'#e5b489':'#eec8a2');
      }
      frame(0,0,18,18,'#ae6741',.26);
      frame(0,0,14,14,'#ae6741',.2);
      c.rotate(Math.PI/4);
      frame(0,0,12.76,12.76,'#8a6151',.35);
      frame(0,0,11.67,11.67,'#fff6d2',.21);
    } else {
      frame(0,0,21,21,'#35ffd1',.18);
      frame(0,0,19,19,'#ffab40',.18);
      c.strokeStyle='#e7eaea';
      c.lineWidth=.48;
      c.beginPath(); c.arc(0,0,8,0,Math.PI*2); c.stroke();
      for(const s of [-1,1]) rect(s*2.7,0,1.1,8,'#fffadd');
      rect(0,0,5.4,1.14,'#fffadd');
      for(let j=0;j<4;j++) {
        c.rotate(Math.PI/2);
        for(let k=-4;k<=4;k++) rect(k*1.72,10,.8,.46,'#ffbd33');
      }
    }
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return new T.MeshLambertMaterial({map});
}

// Sun, surf and a pair of gulls. A weathered road mural at selected junctions
// breaks the grid up from the air. All junctions share one instanced pass.
function murals(scene,rand) {
  const size=384, canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d');
  const cream='#ffefb5', yolk='#ffbc34', mango='#fc7a3d', coral='#e7574c';
  const ink='#402d49', jade='#09928d', foam='#8be4c1';
  const path=(p,col)=>{c.fillStyle=col;c.fill(new Path2D(p))};
  function ring(radius,width,col){
    c.strokeStyle=col;c.lineWidth=width;
    c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();
  }
  c.translate(192,192);
  ring(158,4,cream); ring(169,3,cream);
  for(let i=0;i<48;i++){
    c.rotate(Math.PI/24);
    c.fillStyle=cream;
    c.fillRect(-2,-184,4,i%3?7:13);
  }
  c.save();
  c.beginPath();c.arc(0,0,145,0,Math.PI*2);c.clip();
  c.fillStyle=jade;c.fillRect(-152,-152,304,304);
  c.fillStyle=yolk;c.fillRect(-152,-150,304,166);
  for(let i=0;i<9;i++){
    c.fillStyle=i<3?mango:coral;
    c.fillRect(-152,-116+i*16,304,1.68*i+3);
  }
  c.fillStyle=cream;
  c.beginPath();c.arc(0,-21,77,0,Math.PI*2);c.fill();
  path('M-150 4 Q-108 -25 -55 -8 T36 -9 T121 -1 L160 -4 V154 H-150Z',foam);
  path('M-150 19 Q-109 -8 -57 8 T36 6 T121 12 L160 11 V154 H-150Z',jade);
  path('M-154 68 Q-136 38 -83 51 T21 49 T127 52 L160 48 Q109 30 55 38 T-36 39 Q-113 13 -154 68Z',cream);
  path('M-122 110 Q-64 75 4 91 T100 99 Q57 98 0 80 Q-80 62 -122 110Z',foam);
  path('M-75 -77 Q-33 -84 -11 -53 Q4 -98 54 -106 Q19 -89 -9 -26 Q-37 -65 -75 -77 Z',ink);
  path('M18 -38 Q43 -46 56 -31 Q69 -51 102 -53 Q75 -41 57 -13 Q42 -34 18 -38 Z',ink);
  c.restore();
  c.globalCompositeOperation='destination-out';
  for(let i=0;i<7600;i++){
    c.fillStyle='rgba(0,0,0,'+rand()+')';
    c.fillRect(rand()*384-192,rand()*384-192,1+rand()**5*8,.6+rand()*1.7);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const stamps=new T.InstancedMesh(new T.PlaneGeometry(8,8).rotateX(-Math.PI/2),
    new T.MeshLambertMaterial({map,transparent:true,opacity:.88,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),80);
  const m=new T.Matrix4();
  let n=0;
  for(let x=-7;x<=7;x++)for(let z=-7;z<=7;z++)if((x+3*z+1)%4===0){
    m.makeRotationY(Math.PI*.5*(Math.abs(x)%4)).setPosition(x*36,-.078,z*36);
    stamps.setMatrixAt(n++,m);
  }
  stamps.count=n;
  stamps.name='Promenade murals';
  stamps.receiveShadow=true;
  scene.add(stamps);
  return stamps.material;
}

// The same weather signal that darkens the sea wets the asphalt. A shallow
// grazing angle catches coloured glints in broken strokes across the lane.
function wetStreets(material,sky,weather,clock){
  const cutRoad=material.onBeforeCompile
  material.onBeforeCompile=s=>{
    cutRoad(s)
    Object.assign(s.uniforms,{weather,theme:sky.theme,sunAxis:sky.sunAxis,uTime:clock})
    s.fragmentShader=`
      uniform vec3 weather,sunAxis;
      uniform float theme,uTime;
      float wetHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.11369,.13787,.17331));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(weather.x>.001){
        vec2 point=(streetUV-.5)*576.;
        vec3 view=vec3(point.x,-.08,point.y)-cameraPosition;
        vec3 ray=normalize(view*vec3(1.,-1.,1.));
        vec2 lane=mod(point+18.,36.)-18.;
        vec2 tracks=abs(lane.x)<abs(lane.y)?point:point.yx;
        float fleck=wetHash(floor(tracks*vec2(1.7,23.)));
        float run=wetHash(floor(tracks*vec2(3.2,.87)));
        float wet=smoothstep(.02,.60,weather.x)*(1.-smoothstep(68.,148.,length(view)));
        float pools=smoothstep(.22,.38,fleck*.21+run*.26+.22*sin(point.y*.84+point.x*.62));
        float angle=1.-smoothstep(.0,.83,abs(ray.y));
        pools=mix(pools,.31,smoothstep(20.,50.,length(view)));
        float gleam=pow(max(0.,dot(ray,sunAxis)),36.)*(1.-.78*weather.x);
        vec3 shine=vec3(.26,.41,.62);
        if(theme>1.5){
          float offset=tracks.x+2.7*sin(tracks.y*.152);
          float warmth=fract(offset*.137+run*.018);
          shine=mix(vec3(.015,.42,.68),vec3(.79,.055,.34),smoothstep(.40,.58,warmth));
          if(theme<2.5)shine=mix(vec3(.12,.22,.46),vec3(.75,.35,.12),step(.74,warmth));
        }
        outgoingLight*=1.-wet*(.21+.18*pools);
        outgoingLight+=shine*wet*angle*(.09+.38*pools+.24*step(.91,fleck));
        outgoingLight+=vec3(.57,.72,.91)*wet*gleam*(.12+fleck);
        vec2 rain=point*1.74;
        vec2 jitter=vec2(wetHash(floor(rain)),wetHash(floor(rain)+796.));
        float age=fract(uTime*2.7+jitter.x);
        float ring=abs(length(fract(rain)-.33-jitter*.34)-(.052+age*.26));
        float ripple=(1.-smoothstep(.029,.044,ring))*(1.-age);
        outgoingLight+=wet*ripple*.11*(1.-smoothstep(6.,17.,length(view)));
      }
      #include <opaque_fragment>`)
  }
}

function ocean(scene,sky) {
  const clock={value:0};
  const geometry=new T.PlaneGeometry(1910,1910,52,52).rotateX(-Math.PI/2);
  const sea = new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{uTime:clock,weather:{value:new T.Vector3()},...sky},
    vertexShader:`
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        p.y = -2.65 + .13*sin(p.x*.31+p.z*.153+uTime*1.35) + .1*sin(p.z*.21-uTime*1.2);
        vWorld = p;
        gl_Position=projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 vWorld;
      uniform float uTime;
      uniform vec3 weather,sunAxis,horizon;
      uniform vec2 mist;
      uniform float theme;
      uniform vec4 drift;
      float hash(vec2 p) {
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float ripple(vec2 p) {
        vec2 i=floor(p);
        vec2 f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=vWorld.xz;
        if(max(abs(p.x),abs(p.y))<298.) discard;
        vec3 d=normalize(vWorld-cameraPosition);
        float t=uTime;
        float range=length(vWorld-cameraPosition);
        vec2 shore=max(abs(p)-299.,0.);
        float sand=length(shore);
        float r=ripple(p*vec2(.31,.82)+vec2(.34*t,.49*t));
        float w=ripple(p*vec2(.12,.26)+vec2(-.18*t,-.26*t));
        float u=ripple(p*vec2(.67,1.9)+vec2(-.25*t,t));
        float far=smoothstep(.0,83.,sand+5.*w);
        vec3 shoal=vec3(.081,.756,.502),deepWater=vec3(.021,.235,.307);
        vec3 spray=vec3(.98,.94,.717),reflection=vec3(1.,.72,.24);
        if(theme>2.5){
          shoal=vec3(.036,.395,.624);deepWater=vec3(.097,.024,.289);
          spray=vec3(.181,.859,1.);reflection=vec3(1.,.049,.335);
        }else if(theme>1.5){
          shoal=vec3(.014,.166,.291);deepWater=vec3(.008,.023,.124);
          spray=vec3(.131,.573,.772);reflection=vec3(.586,.877,1.);
        }else if(theme>.5){
          shoal=vec3(.039,.849,.763);deepWater=vec3(.015,.237,.553);
          spray=vec3(.91,.993,1.);reflection=vec3(1.,.981,.817);
        }
        vec3 color=mix(shoal,deepWater,far);
        color*=vec3(1.+.14*drift.x,1.+.15*drift.z,1.-.14*drift.z);
        color*=.89 + .08*floor(w*4.);
        color+=.033*step(.63,r);
        float sf=sand+.57*w+.36*r;
        float foam=(1.-smoothstep(1.1,1.33,sf+sin(t*1.7)*.32))+.5*(1.-smoothstep(.13,.25,abs(sf-2.-sin(t*1.9)*.3)));
        color=mix(color,spray,clamp(foam*(.35+u),0.,1.));
        float sun=max(0.,dot(d,sunAxis*vec3(1.,-1.,1.)));
        float light=pow(sun,28.);
        // A broken path of sun on water. Wider swells catch long, flat
        // strokes of gold and scattered ivory glints near the shoreline.
        float ref=dot(d.xz,normalize(sunAxis.xz))/max(.001,length(d.xz));
        float glare=smoothstep(.86,1.,ref)*(1.-smoothstep(.32,.98,-d.y));
        float flecks=r*.33+u*.44+w*.23;
        float bars=ripple(vec2(dot(p,vec2(.86,-.51))*.07,dot(p,vec2(.51,.86))*.85+t*.5));
        float trail=smoothstep(.87,.91,bars*.56+glare*.52+flecks*.13);
        float glints=smoothstep(.76,.82,flecks+.09*light);
        color+=reflection*(.19*light+.14*glare);
        color=mix(color,reflection,.83*trail);
        color+=mix(vec3(1.),reflection,.42)*(glints+.62*smoothstep(.63,.77,bars)*trail);
        if(theme>2.5){
          // Broad magenta trail broken into bars by the crests.
          color+=vec3(.58,.013,.26)*glare*step(.41,bars);
          float lines=fract((p.x+p.y*.23)*.148+u*.16+t*.31);
          color+=vec3(.28,.023,.19)*step(.915,lines)*step(.45,w);
        }else if(theme>1.5){
          color+=vec3(.031,.126,.255)*glare*step(.42,bars);
          color+=vec3(.03,.287,.366)*step(.76,w)*step(.54,r);
        }else if(theme>.5){
          color+=vec3(.58,.61,.56)*smoothstep(.76,.80,flecks+.06*glare);
        }
        float veil=dot(mist,vec2(.37,.73));
        color=mix(color,horizon,smoothstep(87.-veil*96.,372.-veil*334.,range));
        if(weather.x>0.){
          vec3 haze=vec3(.136,.172,.34)+weather.y*vec3(.1,.124,.188);
          vec3 sea=color*vec3(.12,.22,.38)+weather.y*vec3(.08,.14,.24);
          vec3 angry=mix(sea,haze,smoothstep(55.,225.,range));
          // Match the composited sky across the full storm transition.
          vec3 blend=mix(sqrt(color),sqrt(angry),smoothstep(0.,.94,weather.x));
          color=blend*blend;
        }
        if(weather.z>0.){
          // Pull the atmospheric rim into view as the camera enters orbit.
          float rho=length(p)/(502.+1150.*pow(1.-weather.z,3.));
          if(rho>1.) discard;
          vec3 deep=mix(vec3(.006,.37,.62),vec3(.004,.045,.23),smoothstep(0.,125.,sand));
          deep*=.86+.04*floor(6.*w);
          deep+=vec3(.07,.31,.52)*pow(rho,6.);
          deep+=vec3(.31,.6,.75)*pow(rho,32.);
          color=mix(color,deep,smoothstep(.03,.93,weather.z));
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sea.name='Lagoon';
  sea.renderOrder=2;
  scene.add(sea);
  return sea.material.uniforms;
}

// Boxes are axis-aligned even when rotated onto another street. This makes the
// collider, visible geometry and pieces returned to the debris solver identical.
export function makeIsland(scene, islandSeed=0, palette=0) {
  let seed=63871;
  const style=Math.abs(palette|0)%6;
  // Spring blossom, autumn, lagoon, lemon and lilac in addition to the original leaves.
  const hues=[0,-.276,-.18,.104,-.09,.427];
  const recolors=new Map();
  function recolor(color,turn) {
    if(!style) return color;
    const key=color+turn*0x1000000;
    if(!recolors.has(key)) recolors.set(key,tint.setHex(color).offsetHSL(turn,0,0).getHex());
    return recolors.get(key);
  }
  function rand() {
    seed=Math.imul(seed,1664525)+1013904223|0;
    return (seed>>>0)/4294967296;
  }
  const pick=a=>a[Math.floor(rand()*a.length)];
  const TAU=2*Math.PI;
  const unit=new T.BoxGeometry();
  const white=new T.MeshLambertMaterial();
  const temp=new T.Matrix4(), tint=new T.Color();
  const props=[];
  let curb=null;
  let ox=0,oz=0,ex=1,ez=0;
  let active=null;
  let owner=null;
  function place(x,z,q=0,collection=null){
    ox=x; oz=z;
    ex=[1,0,-1,0][q]; ez=[0,1,0,-1][q];
    owner=null;
    active=collection;
  }
  function prop(kind='misc') {
    active=[];
    owner={kind,parts:active,dead:false,x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z0:Infinity,z1:-Infinity};
    props.push(owner);
  }
  function box(x,y,z,w,h,d,color){
    if(style&&owner) {
      if(owner.kind==='car' || owner.kind==='container') color=recolor(color,hues[style]*.31);
      else if(owner.kind==='tree'||owner.kind==='palm'||owner.kind==='hedge'||owner.kind==='pine') {
        const green=(color>>8)&255;
        if(green>Math.max(color>>16,color&255)) color=recolor(color,hues[style]);
      }
    }
    const block={
      x:ox+ex*x-ez*z,y,z:oz+ez*x+ex*z,
      w:ex?w:d,h,d:ex?d:w,color
    };
    if (owner) {
      // A palm frond may overhang the kerb, but never a building footprint.
      if(curb) {
        const side=Math.abs(ox-curb.x)>Math.abs(oz-curb.z)?'x':'z';
        const length=side==='x'?'w':'d';
        const sign=(side==='x'?ox:oz)>curb[side]?1:-1;
        const margin=(block[side]-curb[side])*sign-10.505-block[length]*.5;
        if(margin<0){
          if(block[length]+margin<.025) return;
          block[side]-=sign*margin*.5;
          block[length]+=margin;
        }
      }
      owner.x0=Math.min(owner.x0,block.x-block.w*.5);
      owner.x1=Math.max(owner.x1,block.x+block.w*.5);
      owner.z0=Math.min(owner.z0,block.z-block.d*.5);
      owner.z1=Math.max(owner.z1,block.z+block.d*.5);
      owner.y0=Math.min(owner.y0,y-h*.5);
      owner.y1=Math.max(owner.y1,y+h*.5);
    }
    active.push(block);
  }
  function write(mesh,i,b) {
    temp.makeScale(b.w,b.h,b.d).setPosition(b.x,b.y,b.z);
    mesh.setMatrixAt(i,temp);
    mesh.setColorAt(i,tint.set(b.color));
  }
  function batch(arr,name,shadow=false,material=white,geometry=unit) {
    const mesh=new T.InstancedMesh(geometry,material,arr.length);
    mesh.name=name;
    for(let i=0;i<arr.length;i++) write(mesh,i,arr[i]);
    mesh.castShadow=shadow;
    mesh.receiveShadow=material===white;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return mesh;
  }

  const terrain=new Terrain(scene);
  const {uniforms:sky,setSky}=skyPalette(islandSeed);
  const {uTime:clock,weather}=ocean(scene,sky);
  firmament(scene,clock,sky);

  // Keeping the original 36 m UV phase locks the old centre to the new avenues.
  const asphalt=streetTile(true,rand), paving=streetTile(false,rand);
  // Keep the original downtown layout independent of texture resolution.
  const blockSeed=-1919773761^Math.imul(islandSeed,2654435761);
  seed=blockSeed;
  const floor=new T.PlaneGeometry(587,587).rotateX(-Math.PI/2);
  const uv=floor.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setXY(i,.5+(uv.getX(i)-.5)*587/36,.5+(uv.getY(i)-.5)*587/36);
  const roads=new T.Mesh(floor,terrain.clip(asphalt));
  wetStreets(asphalt,sky,weather,clock);
  asphalt.addEventListener('dispose',()=>terrain.soil.dispose());
  roads.name='Beach boulevard';
  roads.position.y=-.08;
  roads.receiveShadow=true;
  scene.add(roads);
  terrain.clip(murals(scene,rand));
  seed=blockSeed;

  const tilePositions=[], tileUV=[], tileColor=[], parkPositions=[], parkUV=[];
  function plaza(x,z,width,depth,park=false) {
    const a=x-width/2,b=x+width/2,c=z-depth/2,d=z+depth/2;
    let style=districtAt(x,z);
    if(park&&style===3&&!beachCourt(x,z)) style=6;
    tint.setHex([0xffffff,0xeff8f5,0xb7c4c7,0xfff0d7,0xffdfc4,0xc3d6f2][style]||0xffffff);
    for(const [xx,zz] of [[a,c],[a,d],[b,d],[a,c],[b,d],[b,c]]) {
      if(park){
        parkPositions.push(xx,0,zz);
        parkUV.push((style%3+.5+(xx-x)/25)/3,1-(Math.floor(style/3)+.5+(zz-z)/25)/3);
      }else{
        tilePositions.push(xx,0,zz);
        tileUV.push(xx/36,-zz/36);
        tileColor.push(tint.r,tint.g,tint.b);
      }
    }
    // A single strip on each edge closes the eight-centimetre kerb.
    for(const [x0,z0,x1,z1] of [[a,c,b,c],[b,c,b,d],[b,d,a,d],[a,d,a,c]]) {
      tilePositions.push(x0,0,z0, x1,0,z1, x0,-.08,z0, x1,0,z1, x1,-.08,z1, x0,-.08,z0);
      for(let i=0;i<6;i++){
        tileUV.push(.5,.5);
        tileColor.push(.55,.55,.55);
      }
    }
  }
  for(const [x,z] of lots) plaza(x,z,25,25);
  for(const [x,z] of parks) plaza(x,z,25,25,true);
  plaza(18,54,25,25);
  for(const i of [-1,1]) {
    plaza(i*296.25,0,5.5,587);
    plaza(0,i*296.25,598,5.5);
  }
  function ground(name,positions,uv,material,colors) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    if(colors) {
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      material.vertexColors=true;
    }
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,terrain.clip(material));
    mesh.name=name;
    mesh.receiveShadow=true;
    scene.add(mesh);
  }
  ground('Promenade',tilePositions,tileUV,paving,tileColor);
  if(parks.length) ground('Recreation',parkPositions,parkUV,parkAtlas());

  // A culled batch per waterfront section. Cut stone, timber pilings and rubber fenders.
  const offshore=[];
  for(let q=0;q<4;q++) {
    for(let j=0;j<6;j++) {
      const wall=[];
      place(0,0,q,wall);
      const step=598/6, base=-299+step*(j+.5);
      box(base,-2.16,-298.41,step,4.2,.87,0x596777);
      box(base,-2.48,-298.675,step,.58,.656,0x577a77);
      for(let i=0;i<20;i++) {
        const x=base+((i+.5)/20-.5)*step;
        box(x,-.1,-298.7,step/20-.022,.28,.7,0xe5d6b7);
        box(x,-1.22,-298.67,step/20-.04,1.93,.652,pick([0x98969a,0x888d90,0xa6a7a4]));
        if (i%2===0) {
          box(x,-1.69,-299.12,.47,3.42,.51,0x473b3c);
          box(x,-.19,-299.12,.52,.24,.56,0xbeaba0);
          box(x,-1.05,-299.37,.6,1.33,.25,0x402640);
        }
      }
      offshore.push(batch(wall,'Breakwater'));
    }
  }

  // Four walk-through transfer gates. The lit sides, fins and lane arrows are
  // batched. One animated field material powers all four arches.
  const gateGlow=new T.MeshBasicMaterial();
  const field=new T.ShaderMaterial({
    uniforms:{uTime:clock},transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      varying float range;
      void main(){
        coord=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        range=length(p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float uTime;
      varying vec2 coord;
      varying float range;
      void main(){
        vec2 p=coord*2.-1.;
        float t=uTime;
        float edge=max(abs(p.x),abs(p.y));
        float pulse=.5+.5*cos(24.*edge+5.*t);
        float lane=floor(p.x*34.);
        float speed=fract(sin(lane*13.4)*43.7);
        float dust=step(.968,fract(p.y*.69+speed-t*(.16+.2*speed)));
        float lines=step(.945,fract(18.*p.y+t*.6));
        vec3 col=mix(vec3(.006,.17,.45),vec3(.02,.91,1.),edge*edge);
        col+=vec3(.28,.64,1.)*(dust*.91+lines*.13+pulse*.29+pow(edge,11.));
        float alpha=.52+.35*edge*edge+.09*lines+.35*dust;
        gl_FragColor=vec4(col,min(1.,alpha)*(1.-smoothstep(102.,255.,range)));
        #include <colorspace_fragment>
      }`
  });
  const door=new T.PlaneGeometry(9.46,9.98);
  for(let q=0;q<4;q++){
    const frame=[],glow=[],steel=0x452542,rim=0xa94348,gold=0xffac20,ice=0x5dffff;
    place(0,0,q,frame);
    const panel=new T.Mesh(door,field);
    panel.name='Crossing';
    panel.position.set(-ez*297,5.02,ex*297);
    panel.rotation.y=-q*Math.PI/2;
    panel.renderOrder=1;
    scene.add(panel);
    box(0,-.22,299.24,10.8,.60,11.5,steel);
    box(0,.068,299.24,9.7,.054,11.49,rim);
    box(0,10.69,297,9.7,1.81,2.4,steel);
    box(0,11.52,297,6.12,.52,2.55,rim);
    box(0,10.77,297,4.59,2.57,2.72,steel);
    for(const s of [-1,1]){
      box(s*5.69,4.35,297,1.87,8.7,2.26,steel);
      box(s*5.97,1.17,297,2.48,2.34,3.98,rim);
      box(s*6.51,4.25,297,.91,6.85,2.57,rim);
      box(s*6.56,6.47,297,.96,.91,2.67,gold);
      box(s*5.71,8.61,297,1.94,1.59,2.58,rim);
      box(s*4.77,9.45,297,1.93,1.95,2.45,steel);
      box(s*4.13,10.43,297,1.87,1.88,2.44,gold);
      box(s*6.68,1.16,297,1.24,.57,4.08,gold);
      box(s*5.03,.15,299.24,.47,.27,11.48,steel);
    }
    active=glow;
    box(0,9.65,297,7.88,.37,2.16,ice);
    for(const s of [-1,1]){
      box(s*4.66,4.33,297,.35,8.54,2.53,ice);
      box(s*4.18,8.35,297,1.27,.45,2.51,ice);
      box(s*3.68,8.93,297,.34,1.11,2.48,ice);
      box(s*5.54,5.16,297,.36,5.51,2.39,0x24d4ff);
      box(s*5.48,1.36,297,.67,1.66,4.09,0xffcb43);
      box(s*5.02,.303,299.24,.25,.06,11.48,ice);
      for(let k=0;k<8;k++) box(s*3.97,.115,294.33+k*1.41,.84,.05,.67,k%2?gold:ice);
      for(let j=0;j<2;j++) for(let i=0;i<5;i++){
        box(s*(.19+i*.34),11.53-j*.86-i*.13,297,.35,.41,2.82,j?ice:gold);
      }
    }
    for(let j=0;j<3;j++) for(let i=-5;i<=5;i++){
      box(i*.38,.126,296.4+3.1*j-Math.abs(i)*.34,.384,.044,.83,j===1?gold:ice);
      box(i*.38,-.073,285.5+3.42*j-Math.abs(i)*.34,.384,.034,.83,j===1?gold:ice);
    }
    offshore.push(batch(frame,'Transit arch',true),batch(glow,'Guidance lights',false,gateGlow));
  }

  function palm(x,z,q,scale=1) {
    place(x,z,q);
    prop('palm');
    const h=(4.5+rand()*2.2)*scale;
    const ring=[0x88473b,0xc37044,0x643341,0x9d5433];
    box(0,.055,0,1.42,.11,1.42,0x865834);
    box(0,.131,0,1.23,.1,1.23,0x6dad3d);
    for(let i=0;i<7;i++) {
      const w=(.515-.036*i)*scale;
      const shift=i<3 ? 0 : i<5 ? .106 : .21;
      box(shift,(i+.5)*h/7,0,w,h/7+.002,w,ring[i%4]);
    }
    const swatches=[
      [0x77ca74,0x25a983,0x147978,0x14586a],
      [0xa1d758,0x55af59,0x298156,0x285b60],
      [0xd0db62,0x7cc25d,0x278766,0x175e64]
    ];
    const leaf=pick(swatches);
    const f=(a,b,c,w,y,d,col)=>box(.21+a*scale,h+b*scale,c*scale,w*scale,y*scale,d*scale,col);
    for(let i=0;i<8;i++) {
      const a=[1,1,0,-1,-1,-1,0,1][i],b=[0,1,1,1,0,-1,-1,-1][i];
      const diag=i%2;
      if(diag) {
        const d=rand()*.45;
        f(a*.55,.36+d,b*.55,.72,.36,.72,leaf[1]);
        f(a*1.04,.52+d,b*1.04,.67,.38,.67,leaf[0]);
        f(a*1.5,.36+d,b*1.5,.59,.32,.59,leaf[1]);
        f(a*1.86,.07+d,b*1.86,.445,.46,.445,leaf[2]);
      } else {
        const stretch=rand()*.25+.91;
        f(a*.96*stretch,.08,b*.96*stretch,a ? 1.67*stretch : .73,.39,b ? 1.67*stretch : .73,leaf[1]);
        f(a*1.89*stretch,-.2,b*1.89*stretch,a ? .96 : .69,.42,b ? .96 : .69,leaf[2]);
        f(a*2.39*stretch,-.54,b*2.39*stretch,a ? .63 : .45,.44,b ? .63 : .45,leaf[2]);
        f(a*2.62*stretch,-.95,b*2.62*stretch,.33,.62,.33,leaf[3]);
      }
    }
    f(0,.42,0,.76,1.07,.79,leaf[0]);
    f(-.14,1.14,.12,.43,.68,.39,leaf[0]);
    f(.28,-.4,.25,.35,.37,.31,0xc68439);
    f(-.28,-.27,.28,.32,.41,.38,0x794329);
  }

  function tree(x,z,q){
    place(x,z,q);
    prop('tree');
    const h=2+rand();
    box(0,.06,0,1.42,.12,1.42,0x287a61);
    box(0,h/2,0,.44,h,.44,0x774632);
    const leaves=pick([[0x126961,0x1e9e71,0x8acc56],[0xba4355,0xf06060,0xffac79]]);
    box(0,h+.1,0,2.52,1.3,2.08,leaves[0]);
    box(0,h+.42,-.8,1.68,1.55,1.46,leaves[1]);
    box(.51,h+.75,.32,1.89,1.95,1.98,leaves[1]);
    box(-.8,h+.87,.34,1.19,1.32,1.38,leaves[1]);
    box(.12,h+1.6,.14,1.8,1.16,1.52,leaves[2]);
  }
  function hedge(x,z,q) {
    place(x,z,q);
    prop('hedge');
    box(0,.22,0,4,.44,1.32,0xc6adaa);
    box(0,.4,0,4.12,.16,1.44,0xf3e9dc);
    box(0,.74,0,3.85,.56,1.19,0x197e67);
    box(.04,1.05,-.05,3.56,.29,1,0x4ab56c);
    const petal=pick([0xff773f,0xf34176,0xffffbf]);
    for(let i=-1;i<=1;i++) {
      box(i*1.08,1.235,.16,.27,.25,.27,petal);
      box(i*1.08+.33,1.2,-.26,.24,.24,.24,petal);
    }
  }

  function lamp(x,z,q,signal=false){
    place(x,z,q);
    prop('lamp');
    const dark=0x382344;
    box(0,.35,0,.37,.7,.37,dark);
    box(0,2.87,0,.158,5.74,.158,0x583855);
    box(0,5.67,1,.16,.17,2.1,dark);
    box(0,5.64,2.12,.47,.23,1.15,dark);
    box(0,5.51,2.18,.39,.07,.87,0xfffce4);
    if(signal) {
      box(0,4.99,1.58,.4,1.23,.63,0xffaf18);
      for(let i=0;i<3;i++) {
        const c = i===((q%2)*2)? (i===0?0xff3931:0x50ffa3):0x182b39;
        box(0,5.34-i*.35,1.58,.58,.28,.32,0x1e2b3a);
        box(0,5.34-i*.35,1.58,.614,.225,.21,c);
      }
      box(0,3.1,-.38,.118,.41,1.16,0x167a62);
      for(let i=0;i<5;i++) box(0,3.11,-.74+.145*i,.15,.154,.09,0xffffe7);
    }
  }
  function seat(x,z,q){
    place(x,z,q);
    prop('seat');
    const steel=0x233d55;
    for(let i of [-1,1]){
      box(i*.76,.35,0,.1,.7,.47,steel);
      box(i*.76,.73,-.235,.1,.54,.11,steel);
    }
    for(let i=0;i<3;i++) box(0,.49,.185*(i-1),2,.09,.16,0xb87342);
    box(0,.75,-.198,2,.157,.088,0xd78c5e);
    box(0,.956,-.198,2,.157,.088,0xd78c5e);
  }
  function hydrant(x,z){
    place(x,z);
    prop('hydrant');
    box(0,.36,0,.27,.72,.27,0xd73728);
    box(0,.53,0,.54,.18,.18,0xed3c2c);
    box(0,.81,0,.33,.13,.33,0xff5727);
    box(0,.919,0,.21,.115,.21,0xffb835);
    box(0,.51,0,.56,.11,.14,0xd3c494);
  }
  function car(x,z,q){
    place(x,z,q);
    prop('car');
    const paint=pick([0xec4337,0x118489,0xffdb94,0x45d4be,0x326795,0xffad00,0xd6465e,0xf8ebd9,0x67374d,0xf28532]);
    const glass=0x412b50;
    const lower=0x192331;
    // Local front faces in the direction of positive x.
    box(0,.235,0,4.13,.185,1.75,lower);
    box(0,.605,0,4.24,.583,1.79,paint);
    box(-.24,1.13,0,2.54,.616,1.665,glass);
    box(-.28,1.46,0,2.44,.115,1.71,(paint&1)?0xffecc8:paint);
    box(-.25,1.17,0,.114,.56,1.72,paint);
    box(-1.45,1.195,0,.19,.53,1.72,paint);
    box(1.025,1.02,0,.32,.3,1.6,glass);
    box(2.135,.529,0,.058,.31,.72,lower);
    box(-2.123,.54,0,.066,.14,.42,0xffdf83);
    for(const s of [-1,1]) {
      box(2.117,.699,s*.603,.05,.22,.46,0xffffcd);
      box(-2.116,.706,s*.57,.05,.233,.52,0xc4192b);
      box(.779,.997,s*.94,.22,.12,.237,paint);
      for(const end of [-1,1]) {
        box(1.39*end,.278,.799*s,.659,.658,.31,lower);
        box(1.39*end,.278,.94*s,.356,.357,.066,0xffe6bc);
      }
    }
  }

  function fir(x,z,q) {
    place(x,z,q); prop('pine');
    const t=.78+rand()*.63, icy=rand()<.42;
    box(0,.82*t,0,.53,1.64*t,.53,0x743c2e);
    for(let i=0;i<4;i++) {
      const w=(3.6-i*.72)*t, y=(1.87+i*1.04)*t;
      box(0,y,0,w,1.21*t,w,[0x194350,0x196566,0x238a77,0x45a572][i]);
      if(icy) box(0,y+.61*t,0,w+.03,.17*t,w+.03,0xe7f7ff);
    }
    box(0,6.12*t,0,.56*t,1.44*t,.56*t,icy?0xe7f7ff:0x359853);
  }
  function gas(x,z,q) {
    place(x,z,q); prop('pod');
    const paint=pick([0xdf5422,0x148797,0x174679]);
    box(0,.54,0,.81,1.08,.81,paint);
    for(const y of [.08,.44,.98]) box(0,y,0,.85,.085,.85,0x364755);
    box(.21,1.1,.19,.16,.062,.16,0xffffff);
    box(0,.7,.41,.35,.32,.035,0xfdd359);
  }
  function beacon(x,z,q) {
    place(x,z,q); prop('lamp');
    box(0,.32,0,.86,.64,.86,0x26314f);
    box(0,2.1,0,.47,3.55,.47,0x596884);
    box(0,2.26,.24,.14,2.66,.08,0x17faff);
    box(0,4.29,0,.72,1.4,.72,0x6addef);
    for(const side of [-1,1]) box(side*.389,4.49,0,.13,1.95,.49,0xecf6ff);
  }
  function gaslight(x,z,q) {
    place(x,z,q); prop('lamp');
    box(0,.39,0,.43,.78,.43,0x32433e);
    box(0,1.99,0,.18,3.88,.18,0x274448);
    box(0,3.87,0,.77,.24,.77,0x334549);
    box(0,4.46,0,.65,.99,.65,0xffcb59);
    box(0,4.99,0,.95,.18,.95,0x344c49);
    box(0,5.19,0,.53,.26,.53,0x29403e);
    box(0,5.48,0,.14,.42,.14,0xfac349);
  }
  function parasol(x,z,q) {
    place(x,z,q); prop('parasol');
    const paint=pick([0xed466b,0x05b5ed,0xff9d14,0x129d96]);
    box(0,1.4,0,.11,2.8,.11,0xf6f1cf);
    box(0,.085,0,.66,.17,.66,0xece7c1);
    for(let i=-2;i<=2;i++) {
      box(i*.76,2.35,0,.76,.26,Math.abs(i)===2?2.36:3.85,i%2?0xfff6ea:paint);
      if(Math.abs(i)<2) box(i*.76,2.6,0,.76,.25,2.36,i%2?0xfff6ea:paint);
    }
    box(0,2.84,0,.82,.26,.87,paint);
    for(const d of [-1,1]) {
      box(d*.83,.23,.46,.88,.29,2.11,0xf9f4e3);
      box(d*.83,.42,.46,.79,.16,2.07,paint);
      box(d*.83,.61,-.37,.78,.35,.42,paint);
    }
  }
  function net(x,z,beach) {
    place(x,z); prop('net');
    const top=beach ? 2.5 : 1.15;
    for(const s of [-1,1]) box(s*5,top*.5,0,.14,top,.14,0x2d3e56);
    box(0,top,0,10.17,.12,.099,0xffffff);
    for(let j=1;j<=4;j++) box(0,top-j*.21,0,10,.041,.045,0x303d5c);
    for(let j=-6;j<=6;j++) box(j*.76,top-.42,0,.042,.86,.047,0x33394d);
  }
  function container(x,z,q,stack) {
    place(x,z,q); prop('container');
    for(let i=0;i<stack;i++) {
      const paint=pick([0xe25a1c,0xf9a224,0x136e9e,0x109c81,0xa32839]);
      const y=1.28+2.56*i;
      box(0,y,0,6.11,2.54,2.51,paint);
      for(const s of [-1,1]) {
        box(s*3,y,0,.18,2.58,2.61,0x343f51);
        box(0,y+s*1.2,0,6.22,.16,2.62,0x4f5665);
        box(s*3.1,y,0,.075,2.24,2.18,paint);
        box(s*3.16,y,0,.08,2.28,.14,0xe7e3da);
      }
      for(let j=-3;j<=3;j++) box(.76*j,y,0,.13,2.19,2.6,paint);
      box(-1.06,y+.35,0,2.49,.62,2.63,0xe4e5e2);
    }
  }
  function market(x,z,q) {
    place(x,z,q); prop('market');
    const paint=pick([0xdd4d39,0x088a67,0x1675bc]);
    box(0,.43,0,4.5,.86,1.59,0x9e572f);
    box(0,.91,0,4.72,.13,1.8,0xefbf76);
    for(let s of [-1,1]) box(2.13*s,1.81,0,.15,1.83,.14,0x67452b);
    for(let j=-3;j<=3;j++) {
      const c=j%2 ? paint : 0xfff4d8;
      box(j*.7,2.77,0,.7,.22,2.78,c);
      box(j*.7,2.98,0,.7,.2,1.63,c);
      box(j*.7,2.53,1.34,.7,.27,.12,c);
      box(j*.58,1.13,.14,.49,.33,1.06,pick([0xffcc18,0xe84d17,0x76ba19]));
    }
  }
  function fountain(x,z) {
    place(x,z); prop('fountain');
    box(0,.25,0,6,.5,6,0xc79962);
    box(0,.5,0,6.36,.19,6.36,0xf7dfb3);
    box(0,.61,0,5.9,.09,5.9,0x3bbde7);
    box(0,1.99,0,1.15,3.27,1.15,0xe6ca99);
    for(let i=0;i<2;i++) {
      const size=3.09-i*1.28, y=2.17+i*1.6;
      box(0,y,0,size,.35,size,0xffe1ad);
      box(0,y+.19,0,size-.16,.11,size-.16,0x5be2ff);
      for(let s of [-1,1]) {
        box(s*size/2,y-.7,0,.16,1.81,.42,0x63d9fa);
        box(0,y-.71,s*size/2,.41,1.81,.16,0x87e9ff);
      }
    }
    box(0,4.36,0,.27,.98,.27,0x6ddefe);
    box(0,4.94,0,.69,.32,.69,0xb0f2ff);
  }
  function shuttle(x,z,q) {
    place(x,z,q); prop('shuttle');
    const shell=0xd6e9ff, dark=0x20335a;
    box(0,1.81,0,2.71,2.22,8.52,shell);
    box(0,1.75,4.89,2.2,1.46,1.4,shell);
    box(0,1.71,5.91,1.14,.91,.86,dark);
    box(0,2.99,2.54,1.98,.66,2.07,0x046395);
    box(0,3.46,2.29,1.42,.4,1.34,0x16b8f2);
    box(0,3.56,-3.42,.63,1.66,1.73,dark);
    box(0,4.78,-3.82,.54,1.03,1.04,0xff8126);
    for(let s of [-1,1]) {
      box(s*.87,.46,2.5,.45,.92,.72,dark);
      box(s*1.83,.47,-2,.54,.94,.75,dark);
      for(let i=0;i<4;i++) box(s*(1.99+i*1.22),1.51,-i*.63,1.28,.52,5.8-i,shell);
      box(s*2.7,1.78,-2.62,1.63,1.55,3.73,dark);
      box(s*2.7,1.78,-4.53,1,1.08,.31,0x5ce8ff);
      box(s*6.28,1.67,-1.89,.44,.84,3.66,0xf96030);
    }
  }

  // The original downtown is populated in its original order, leaving the
  // launch pad clear and keeping the boulevard from the pad to the tower open.
  seed=blockSeed;
  for(let n=0;n<168;n++) rand();
  for(const x of [-54,-18,18,54]) for(const z of [-54,-18,18,54]) {
    if (x===18 && z===54) continue;
    curb={x,z};
    for(let q=0;q<4;q++) {
      const a=[1,0,-1,0][q],b=[0,1,0,-1][q];
      const at=(f,s,t=11.5,rot=q)=>f(x+a*s-b*t,z+b*s+a*t,rot);
      if (q===0) at(lamp,-10.65,11.86,q);
      else at((xx,zz,r)=>lamp(xx,zz,r,true),-10.65,11.86,q);
      const featured=(x===18&&z===18&&q===0);
      if (featured || rand()<.78) at(palm,8.35);
      else at(tree,8.35);
      if (rand()<.52) at(hedge,-4.2);
      else if (!featured) at(seat,-4.3);
      if(!featured) {
        const feature=rand();
        if (feature<.42) at(tree,3.98);
        else if (feature<.70) at(hydrant,3.4,11.86);
        if (rand()<.59) at(car,rand()*8-4,13.68,(q+2)%4);
      }
    }
  }
  const plants=[tree,fir,gas,palm,tree,beacon];
  const lights=[lamp,lamp,lamp,lamp,gaslight,beacon];
  const furnishings=[hedge,seat,gas,seat,hedge,gas];
  for(const [x,z] of lots) {
    if(Math.max(Math.abs(x),Math.abs(z))<72) continue;
    curb={x,z};
    const style=districtAt(x,z), offset=rand()<.5?1:0;
    for(let q=0;q<4;q++) {
      const a=[1,0,-1,0][q], b=[0,1,0,-1][q];
      const at=(f,s,t=11.5,rot=q)=>f(x+a*s-b*t,z+b*s+a*t,rot);
      if(q%2===offset) {
        at(lights[style],-10.65,11.86);
        at(plants[style],7.28);
      } else {
        at(plants[style],rand()<.5?6.9:-7.9);
        if(rand()<.43) at(furnishings[style],-4.28);
      }
      if(rand()<.29) at(car,rand()*10-5,13.68,(q+2)%4);
    }
  }
  curb=null;
  for(const [x,z] of parks) {
    const district=districtAt(x,z);
    if(district===0 || district===3) {
      const beach=district===3;
      if(!beach || beachCourt(x,z)) net(x,z,beach);
      for(let s of [-1,1]) {
        (beach?palm:tree)(x+s*9,z-8,0);
        (beach?palm:tree)(x-s*9,z+8,2);
        if(beach) {
          parasol(x+8*s,z+1,0);
          if(!beachCourt(x,z)) {
            parasol(x+3*s,z-6,0);
            parasol(x+3*s,z+6,2);
          }
        } else seat(x+8*s,z,2+s);
      }
    } else if(district===1) {
      for(let a of [-1,1]) for(let b of [-1,1]) {
        fir(x+a*8,z+b*8,0);
        fir(x+a*4,z+b*5,0);
        fir(x+a*7.7,z+b*3.8,0);
        if(b<0) seat(x+a*4,z-1.97,0);
      }
    } else if(district===2) {
      const q=rand()<.5?0:1;
      for(let s of [-1,1]) {
        for(let i=-1;i<=1;i++) {
          const a=4.25*s,b=i*5.7;
          if(rand()>.26) container(x+(q?b:a),z+(q?a:b),q,1+Math.floor(rand()*3));
        }
        gas(x+9*s,z+6,0);
        lamp(x+10*s,z-9,0);
      }
    } else if(district===4) {
      fountain(x,z);
      for(const s of [-1,1]) {
        market(x+7*s,z,2+s);
        tree(x+8*s,z-8,1);
        tree(x-8*s,z+8,0);
        gaslight(x+4*s,z+10,1);
      }
    } else {
      if(rand()<.78) shuttle(x,z,Math.floor(rand()*4));
      for(let s of [-1,1]) for(let t of [-1,1]) beacon(x+10*s,z+10*t,0);
    }
  }

  // Seafront promenades around all four edges.
  for(let q=0;q<4;q++) {
    const a=[1,0,-1,0][q],b=[0,1,0,-1][q];
    for(let i=0;i<32;i++) {
      const s=-279+i*18,x=a*s-b*296,z=b*s+a*296;
      const style=districtAt(x,z);
      if(Math.abs(s)<10) continue;
      (style===1?fir:style===5?beacon:palm)(x,z,q,1.1);
      if(i%2===0) seat(x+4*a-b,z+4*b+a,q);
      else lights[style](x+3*a+1.6*b,z+3*b-1.6*a,(q+2)%4);
    }
  }
  // A single instanced pass grounds the street props, including when a device
  // has dynamic shadows disabled. Bounds come just from the near-ground voxels.
  const contact=new T.InstancedMesh(
    new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      depthWrite:false,transparent:true,polygonOffset:true,
      polygonOffsetUnits:-1,polygonOffsetFactor:-1,
      vertexShader:`
        varying vec2 coord;
        varying float opacity;
        void main(){
          coord=uv*2.-1.;
          vec4 view=modelViewMatrix*instanceMatrix*vec4(position,1.);
          opacity=.58*(1.-smoothstep(74.,188.,-view.z));
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec2 coord;
        varying float opacity;
        void main(){
          vec2 v=abs(coord);
          float d=length(max(vec2(0.),v-.28));
          gl_FragColor=vec4(.14,.02,.16,opacity*(1.-smoothstep(.0,.72,d)));
        }`
    }),props.length);
  terrain.clip(contact.material);
  contact.name='Contact shading';
  function contactShadow(o) {
    let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
    for(const b of o.parts) {
      if(b.y-b.h/2>.4) continue;
      x0=Math.min(x0,b.x-b.w*.5);
      x1=Math.max(x1,b.x+b.w*.5);
      z0=Math.min(z0,b.z-b.d*.5);
      z1=Math.max(z1,b.z+b.d*.5);
    }
    const x=(x0+x1)/2,z=(z0+z1)/2;
    temp.makeScale(1.34*(x1-x0)+.94,1,1.34*(z1-z0)+.94);
    contact.setMatrixAt(o.index,temp.setPosition(x,heightAt(x,z)+.007,z));
  }
  props.forEach((o,i)=>{o.index=i;contactShadow(o)});
  scene.add(contact);
  // Physics and graphics use separate grids. Queries visit only 18 m cells
  // touching the shape or ray. The renderer works in four-cell-wide sectors;
  // switching their detail level never changes collision accuracy.
  const bins=Array.from({length:34*34},()=>[]);
  const sectors=Array.from({length:81},(_,i)=>({
    x:(i%9-4)*72,z:(Math.floor(i/9)-4)*72,items:[],count:0,lite:0,near:false
  }));
  function bin(v){return Math.max(0,Math.min(33,Math.floor((v+306)/18)))}
  function proxy(o){
    const x=(o.x0+o.x1)*.5,z=(o.z0+o.z1)*.5;
    const w=o.x1-o.x0,d=o.z1-o.z0,h=o.y1-o.y0;
    const result=[];
    function solid(y,width,height,depth,color) {
      result.push({x,y,z,w:width,h:height,d:depth,color});
    }
    const kind=o.kind;
    if(kind==='palm' || kind==='tree' || kind==='pine') {
      solid(.36*h,.43,h*.73,.43,0x855338);
      if(kind==='palm') {
        solid(.83*h,w,1.08,d*.37,recolor(0x429e37,hues[style]));
        solid(.84*h,w*.38,1.2,d,recolor(0x71b831,hues[style]));
      } else if (kind==='pine') {
        solid(.5*h,w*.9,h*.52,d*.9,recolor(0x19735b,hues[style]));
        solid(.81*h,w*.52,h*.39,d*.52,recolor(0x278859,hues[style]));
      } else solid(.72*h,w*.92,h*.51,d*.92,recolor(0x69af33,hues[style]));
    } else if(kind==='lamp') {
      let b=o.parts[0];
      solid(h-.21,w>.99?w:.44,.33,d>.99?d:.44,0x583855);
      result.push({x:b.x,y:h*.5,z:b.z,w:.23,d:.23,h,color:0x36455a});
    } else if(kind==='car') {
      solid(.56,w,.76,d,o.parts[1].color);
      result.push(o.parts[2]);
    } else if(kind==='parasol') {
      solid(1.2,.19,2.4,.19,0xeedcaf);
      solid(2.42,w,.43,d,o.parts[2].color);
    } else if(kind==='net') {
      result.push(o.parts[0],o.parts[1],o.parts[2]);
    } else {
      const bySize=o.parts.slice().sort((a,b)=>b.w*b.h*b.d-a.w*a.h*a.d);
      const n=kind==='container'?Math.round(h/2.56):kind==='shuttle'?8:kind==='market'||kind==='fountain'?5:2;
      result.push(...bySize.slice(0,n));
    }
    return result;
  }
  let ceiling=0;
  for(const o of props) {
    for(let i=bin(o.x0);i<=bin(o.x1);i++) for(let j=bin(o.z0);j<=bin(o.z1);j++) bins[i+34*j].push(o);
    ceiling=Math.max(ceiling,o.y1);
    const sx=Math.round((o.x0+o.x1)/144)+4, sz=Math.round((o.z0+o.z1)/144)+4;
    const sector=sectors[sx+sz*9];
    o.sector=sector;
    o.proxy=proxy(o);
    sector.items.push(o);
    sector.count+=o.parts.length;
    sector.lite+=o.proxy.length;
  }
  function sectorMesh(sector,count,name) {
    const mesh=new T.InstancedMesh(unit,white,count);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.name=name;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(sector.x,4,sector.z),60);
    scene.add(mesh);
    return mesh;
  }
  function refresh(sector) {
    const {full,lod}=sector;
    let a=0,b=0;
    for(const o of sector.items){
      if(o.dead) continue;
      for(const block of o.parts) write(full,a++,block);
      for(const block of o.proxy) write(lod,b++,block);
    }
    full.count=a;
    lod.count=b;
    full.instanceMatrix.needsUpdate=lod.instanceMatrix.needsUpdate=true;
    full.instanceColor.needsUpdate=lod.instanceColor.needsUpdate=true;
  }
  for(const sector of sectors) {
    if(!sector.count) continue;
    sector.full=sectorMesh(sector,sector.count,'Street furniture');
    sector.lod=sectorMesh(sector,sector.lite,'Distant street furniture');
    refresh(sector);
  }
  const dirty=new Set();
  function flush() {
    if(!dirty.size) return;
    for(const sector of dirty) refresh(sector);
    contact.instanceMatrix.needsUpdate=true;
    dirty.clear();
  }
  // A cut can reach the base of a prop from below, missing the prop
  // itself. Retire unsupported scenery rather than leave it floating.
  terrain.onDig=(x,z,r)=>{
    const hiX=bin(x+r),hiZ=bin(z+r);
    for(let i=bin(x-r);i<=hiX;i++) for(let j=bin(z-r);j<=hiZ;j++) for(const o of bins[i+j*34]){
      if(o.dead||x+r<o.x0||x-r>o.x1||z+r<o.z0||z-r>o.z1)continue;
      let supported=false;
      for(const b of o.parts){
        if(b.y-b.h*.5>o.y0+.13)continue;
        if(!terrain.heightAt(b.x,b.z)||!terrain.heightAt(b.x-b.w*.42,b.z-b.d*.42)||
           !terrain.heightAt(b.x+b.w*.42,b.z+b.d*.42)){
          supported=true;
          break;
        }
      }
      if(supported)continue;
      o.dead=true;
      contact.setMatrixAt(o.index,temp.makeScale(0,0,0));
      dirty.add(o.sector);
    }
    flush();
  };
  function reset() {
    terrain.reset();
    for(const o of props) if(o.dead) {
      contactShadow(o);
      o.dead=false;
      dirty.add(o.sector);
    }
    flush();
  }
  function snapshot() {
    const ids=[];
    for(const o of props) if(o.dead) ids.push(o.index);
    return ids;
  }
  function restore(indices=[]) {
    const removed=new Set(indices);
    for(const o of props) {
      const dead=removed.has(o.index);
      if(dead===o.dead) continue;
      o.dead=dead;
      if(dead) contact.setMatrixAt(o.index,temp.makeScale(0,0,0));
      else contactShadow(o);
      dirty.add(o.sector);
    }
    flush();
  }
  // A swinging chunk can span several bins. Test each prop once, in the
  // first bin shared with the chunk, without marking or copying scenery.
  function propContact({min:lo,max:hi},touches) {
    if(lo.y>ceiling || hi.y<-.1) return null;
    const x0=bin(lo.x), x1=bin(hi.x), z0=bin(lo.z), z1=bin(hi.z);
    for(let i=x0;i<=x1;i++) for(let j=z0;j<=z1;j++) for(const o of bins[i+j*34]) {
      if(o.dead || hi.x<o.x0 || lo.x>o.x1 || hi.z<o.z0 || lo.z>o.z1 || hi.y<o.y0 || lo.y>o.y1) continue;
      if((i>x0 && bin(o.x0)<i) || (j>z0 && bin(o.z0)<j)) continue;
      for(const b of o.parts) {
        if(hi.x<b.x-b.w*.5 || lo.x>b.x+b.w*.5 || hi.z<b.z-b.d*.5 || lo.z>b.z+b.d*.5 ||
           hi.y<b.y-b.h*.5 || lo.y>b.y+b.h*.5) continue;
        if(touches(b)) return b;
      }
    }
    return null;
  }
  function damage(x,y,z,r){
    const hits=[];
    if(y-r>ceiling || y+r<-.1) return hits;
    const ix=bin(x+r), iz=bin(z+r), z0=bin(z-r);
    for(let i=bin(x-r);i<=ix;i++) for(let j=z0;j<=iz;j++) for(const o of bins[i+j*34]) {
      if(o.dead || x+r<o.x0 || x-r>o.x1 || z+r<o.z0 || z-r>o.z1 || y+r<o.y0 || y-r>o.y1) continue;
      for(const b of o.parts) {
        const dx=Math.max(0,Math.abs(b.x-x)-b.w/2);
        const dy=Math.max(0,Math.abs(b.y-y)-b.h/2);
        const dz=Math.max(0,Math.abs(b.z-z)-b.d/2);
        if(dx*dx+dy*dy+dz*dz>r*r) continue;
        o.dead=true;
        contact.setMatrixAt(o.index,temp.makeScale(0,0,0));
        dirty.add(o.sector);
        // Return copies so the particle system can't mutate a later rebuild.
        for(const piece of o.parts) hits.push({...piece});
        break;
      }
    }
    flush();
    return hits;
  }
  function blocked(x,z,r=.36,y=0) {
    if(y>=ceiling) return false;
    const ix=bin(x+r), iz=bin(z+r), z0=bin(z-r);
    for(let i=bin(x-r);i<=ix;i++) for(let j=z0;j<=iz;j++) for(const o of bins[i+j*34]) {
      if(o.dead||x+r<o.x0||x-r>o.x1||z+r<o.z0||z-r>o.z1||y>o.y1||y+1.85<o.y0) continue;
      for(const b of o.parts) {
        if(b.y+b.h*.5<y+.2||b.y-b.h*.5>y+1.85) continue;
        const dx=Math.max(0,Math.abs(b.x-x)-b.w*.5);
        const dz=Math.max(0,Math.abs(b.z-z)-b.d*.5);
        if(dx*dx+dz*dz<r*r) return true;
      }
    }
    return false;
  }
  function raycast(origin,dir,maxDist=Infinity) {
    const ix=1/(dir.x||1e-12),iy=1/(dir.y||1e-12),iz=1/(dir.z||1e-12);
    const {x,y,z}=origin;
    // Clip the ray to the 3D envelope of the street furniture first. Vertical
    // rays visit one cell, and most airborne shots never touch the grid.
    const ax=(-306-x)*ix,bx=(306-x)*ix,ay=(-.1-y)*iy,by=(ceiling-y)*iy,az=(-306-z)*iz,bz=(306-z)*iz;
    let t=Math.max(0,Math.min(ax,bx),Math.min(ay,by),Math.min(az,bz));
    const end=Math.min(maxDist,Math.max(ax,bx),Math.max(ay,by),Math.max(az,bz));
    if(t>end) return Infinity;
    let i=bin(x+dir.x*t),j=bin(z+dir.z*t);
    const sx=dir.x>=0?1:-1,sz=dir.z>=0?1:-1;
    let nextX=dir.x ? ((i+(sx>0?1:0))*18-306-x)*ix : Infinity;
    let nextZ=dir.z ? ((j+(sz>0?1:0))*18-306-z)*iz : Infinity;
    let closest=Infinity;
    while(i>=0&&i<34&&j>=0&&j<34&&t<=end&&t<=closest) {
      for(const o of bins[i+34*j]) {
        if(o.dead) continue;
        const tx=(o.x0-x)*ix,ux=(o.x1-x)*ix,ty=(o.y0-y)*iy,uy=(o.y1-y)*iy,tz=(o.z0-z)*iz,uz=(o.z1-z)*iz;
        const near=Math.max(Math.min(tx,ux),Math.min(ty,uy),Math.min(tz,uz),0);
        const far=Math.min(Math.max(tx,ux),Math.max(ty,uy),Math.max(tz,uz),end,closest);
        if(near>far) continue;
        for(const b of o.parts) {
          const dx=(b.x-x)*ix,dy=(b.y-y)*iy,dz=(b.z-z)*iz;
          const hw=b.w*.5*Math.abs(ix),hh=b.h*.5*Math.abs(iy),hd=b.d*.5*Math.abs(iz);
          const enter=Math.max(0,dx-hw,dy-hh,dz-hd);
          if(enter<=Math.min(dx+hw,dy+hh,dz+hd,maxDist,closest)) closest=enter;
        }
      }
      if(nextX<nextZ) {t=nextX;nextX+=18*Math.abs(ix);i+=sx}
      else {t=nextZ;nextZ+=18*Math.abs(iz);j+=sz}
    }
    return closest;
  }
  function heightAt(x,z,radius=0) {
    const size=Math.max(Math.abs(x),Math.abs(z));
    if(size>=293.5 && size<305 && Math.min(Math.abs(x),Math.abs(z))<5.4) return .08;
    if(size>299) return -2.65;
    if(size>293.5) return 0;
    if(terrain.count){
      const h=terrain.heightAt(x,z);
      if(h<0){
        if(!radius)return h;
        const r=radius;
        return Math.max(h,terrain.heightAt(x-r,z-r),terrain.heightAt(x+r,z-r),
          terrain.heightAt(x-r,z+r),terrain.heightAt(x+r,z+r));
      }
    }
    return Math.abs(x-Math.round(x/36)*36)<5.5||Math.abs(z-Math.round(z/36)*36)<5.5?-.08:0;
  }
  // Distant green tablelands. A broad terraced silhouette breaks up the
  // horizon without resembling another playable city.
  const keys=new T.Group();
  keys.name='Outer banks';
  scene.add(keys);
  for(let i=0;i<26;i++) {
    const islands=[];
    const theta=(i+rand()*.63)*TAU/26;
    const r=(390+rand()*69)/Math.max(Math.abs(Math.cos(theta)),Math.abs(Math.sin(theta)));
    const x=Math.cos(theta)*r,z=Math.sin(theta)*r;
    const alpine=z < -290 && x < 0;
    const center=alpine ? 63+rand()*52 : rand()*27+3;
    place(x,z,0,islands);
    for(let j=0;j<16;j++) {
      const t=rand()*TAU,d=5+rand()*35,dx=Math.cos(t)*d,dz=Math.sin(t)*d*.67;
      const w=10+rand()*15,l=10+rand()*14;
      const h=3+(1-d/43)*center*(rand()*.7+.54);
      box(dx,-2.5,dz,w+6,1.92+rand()*.29,l+6,0xffdc93);
      if(h>9) {
        box(dx,-.5,dz,w+2.55,3.84+rand(),l+2.333,0xa99787);
        box(dx,h*.23-2,dz,w+1.388,h*.55,l+1.42,0x845265);
      }
      box(dx,h/2-3,dz,w,h,l,pick([0x774565,0x71466c,0x583658]));
      box(dx,h-3.1,dz+.05,w+.8,1.5,l+.6,alpine&&h>41?0xf9fcff:pick([0x159877,0x3cab75,0x6fbd67]));
      if(j%2===0 && (!alpine||h<41)) {
        const height=2.8+rand()*4.4;
        box(dx,h+height*.5-2.6,dz,.78,height+.7,.78,0x765d47);
        box(dx,h+height-2.6,dz,7,.95,1.93,0x20665b);
        box(dx,h+height-2.62,dz,1.95,.95,7,0x20665b);
        box(dx,h+height-1.98,dz,3.51,1.68,3.5,0x218b71);
      }
    }
    const key=batch(islands,'Outer keys');
    keys.add(key);
    offshore.push(key);
  }

  // Shoreline flocks with white bodies, amber bills and black-tipped wings.
  // Twelve flocks share one instance buffer, only the local ones need animation.
  const flocks=Array.from({length:12},(_,i)=>{
    const a=TAU*i/12+.08;
    const r=324/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
    return {x:r*Math.cos(a),z:r*Math.sin(a),phase:i*3.25};
  });
  const birds=new T.InstancedMesh(unit,new T.MeshBasicMaterial(),flocks.length*5*7);
  birds.frustumCulled=false;
  birds.name='Gulls';
  scene.add(birds);
  const corners=new T.Vector3(),rotation=new T.Quaternion(),euler=new T.Euler(),scale=new T.Vector3();
  const whiteBird=0xfffbeb,darkTips=0x243451;
  const plumage=[whiteBird,whiteBird,0xff9503,0xb7c9de,darkTips,0xb7c9de,darkTips];
  for(let i=0;i<birds.count;i++) birds.setColorAt(i,tint.set(plumage[i%7]));
  let wingPart=0;
  function birdPart(x,y,z,yaw,roll,w,h,d){
    rotation.setFromEuler(euler.set(0,yaw,roll,'YXZ'));
    temp.compose(corners.set(x,y,z),rotation,scale.set(w,h,d));
    birds.setMatrixAt(wingPart++,temp);
  }
  function update(dt,time,camera) {
    terrain.flush();
    clock.value=time;
    const eye=camera?.position || camera || {x:8,y:23,z:69};
    const altitude=eye.y || 0;
    for(const sector of sectors) {
      if(!sector.count) continue;
      const dx=sector.x-eye.x,dz=sector.z-eye.z;
      const distance2=dx*dx+dz*dz+.55*altitude*altitude;
      // A hysteresis band avoids visible detail toggles near a sector boundary.
      sector.near=distance2<(sector.near?12996:11236);
      sector.full.visible=sector.near;
      sector.lod.visible=!sector.near&&distance2<360*360;
    }
    for(const mesh of offshore) {
      const bound=mesh.boundingSphere, x=bound.center.x-eye.x, z=bound.center.z-eye.z;
      mesh.visible=x*x+z*z<(310+bound.radius)**2;
    }
    wingPart=0;
    for(const flock of flocks) {
      if((flock.x-eye.x)**2+(flock.z-eye.z)**2>292*292) continue;
      for(let i=0;i<5;i++) {
        const t=time*.142+flock.phase+i*.088;
        const r=39+Math.sin(i*12.23)*6;
        const a=Math.sin(t),b=Math.cos(t),yaw=t-Math.PI*.5;
        const x=flock.x+r*a,z=flock.z+r*b;
        const y=16+Math.cos(i*13.9)*4+Math.sin(time+i)*.37;
        const wing=.15+.59*Math.sin(time*5.36+i*3.7);
        birdPart(x,y,z,yaw,0,.32,.24,.92);
        birdPart(x+.42*b,y+.1,z-.42*a,yaw,0,.29,.26,.31);
        birdPart(x+.64*b,y+.07,z-.64*a,yaw,0,.15,.13,.23);
        for(let k=0;k<2;k++) {
          const s=k>0?1:-1;
          const reach=.43*Math.cos(wing)+.09;
          birdPart(x+s*a*reach,y+.43*Math.sin(wing),z+s*b*reach,yaw,s*wing,.88,.102,.41);
          birdPart(x+s*a*reach*1.98,y+.86*Math.sin(wing),z+s*b*reach*1.98,yaw,s*wing*.72,.31,.095,.34);
        }
      }
    }
    birds.count=wingPart;
    birds.instanceMatrix.needsUpdate=!!wingPart;
  }
  update(0,0);
  return {terrain,setSky,update,heightAt,damage,propContact,blocked,raycast,reset,snapshot,restore};
}
