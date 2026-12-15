import * as T from 'three';

// A tile spans a complete city block. All four edges share their registration,
// including paint and aggregate, so lines stay sharp without coplanar meshes.
function streetTile(road, rand) {
  const size = road ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  c.fillStyle = road ? '#485369' : '#cbbfac';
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
        rect(s*4.85,11.8,1.3,12.4,'#59647a');
        rect(s*5.31,11.8,.38,12.4,'#838b92');
        rect(s*5.47,11.8,.12,12.4,'#424752');
        rect(s*1,11.6,.38,12.8,'#465166');
        rect(s*2.35,11.6,.41,12.8,'#465166');
      }
      rect(-3.2,12.6,1.4,2.1,'#515b6d');
      rect(4.96,9.1,.74,1.17,'#282e3a');
      for (let i=0;i<6;i++) rect(4.98,8.65+i*.18,.62,.045,'#737982');
      // Crosswalk at one end of the lane.
      for (let i=-6; i<=6; i++) rect(i*.75,6.61,.39,1.7,'#eeeadd');
      rect(2.48,7.99,4.52,.23,'#eeeadd');
      for (let s of [-1,1]) {
        rect(s*.135,12.85,.123,10.3,'#ffb932');
        for (let i=0; i<4; i++) rect(s*3.48,9.3+i*2.5,.1,1.34,'#e7e5cd');
      }
      // Straight arrows on two approaches, a utility hatch on the others.
      if ((q & 1) === 0) {
        rect(1.71,12,.21,1.92,'#e7e5d6');
        c.beginPath(); c.moveTo(1.71,10.02); c.lineTo(1.13,11.34); c.lineTo(2.29,11.34); c.fill();
      } else {
        for(const [r,color] of [[.42,'#373f50'],[.36,'#596475'],[.29,'#3f495a']]) {
          c.beginPath(); c.fillStyle=color; c.arc(-2.72,13.3,r,0,Math.PI*2); c.fill();
        }
      }
    }
  } else {
    for(let i=0;i<24;i++) for(let j=0;j<24;j++) {
      const col = Math.floor(207+rand()*12);
      rect(i*1.5-17.25,j*1.5-17.25,1.474,1.474,'rgb('+col+','+(col+2)+','+(col+1)+')');
    }
  }
  c.restore();
  const pixels = c.getImageData(0,0,size,size);
  const d = pixels.data;
  for(let i=0;i<d.length;i+=4) {
    const n=(rand()+rand()-1)*(road?18:9);
    d[i]+=n; d[i+1]+=n; d[i+2]+=n;
  }
  c.putImageData(pixels,0,0);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshLambertMaterial({map});
}

function firmament(scene) {
  const sky = new T.Mesh(new T.SphereGeometry(620,32,18),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    vertexShader:`
    varying vec3 vRay;
    void main() {
      vRay = position;
      gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position,1.);
      gl_Position.z = gl_Position.w;
    }`,
    fragmentShader:`
    varying vec3 vRay;
    void main() {
      vec3 d = normalize(vRay);
      vec3 sun = normalize(vec3(-130.,90.,-200.));
      float dist = length(d-sun);
      float e = max(d.y, 0.);
      vec3 sky = mix(vec3(.74,.924,.976),vec3(.08,.528,.993),pow(smoothstep(0.,.32,e),.52));
      sky = mix(sky,vec3(.012,.139,.671),smoothstep(.15,.83,e));
      float veil = .22*exp(-dist*2.7)+.50*exp(-dist*14.)+.74*exp(-dist*36.);
      sky += vec3(1.,.86,.69)*(veil + 3.*(1.-smoothstep(.032,.035,dist)));
      gl_FragColor=vec4(sky,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=3;
  sky.name='Trade winds';
  scene.add(sky);
}

function ocean(scene) {
  const clock={value:0};
  const geometry=new T.PlaneGeometry(1450,1450,80,80).rotateX(-Math.PI/2);
  const sea = new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{uTime:clock},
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
        vec3 d=normalize(vWorld-cameraPosition);
        float t=uTime;
        float range=length(vWorld-cameraPosition);
        vec2 shore=max(abs(p)-83.,0.);
        float sand=length(shore);
        float r=ripple(p*vec2(.31,.82)+vec2(.34*t,.49*t));
        float w=ripple(p*vec2(.12,.26)+vec2(-.18*t,-.26*t));
        float u=ripple(p*vec2(.67,1.9)+vec2(-.25*t,t));
        float far=smoothstep(.0,83.,sand+5.*w);
        vec3 color=mix(vec3(.006,.633,.637),vec3(.006,.22,.555),far);
        color*=.89 + .08*floor(w*4.);
        color+=.033*step(.63,r);
        float sf=sand+.57*w+.36*r;
        float foam=(1.-smoothstep(1.1,1.33,sf+sin(t*1.7)*.32))+.5*(1.-smoothstep(.13,.25,abs(sf-2.-sin(t*1.9)*.3)));
        color=mix(color,vec3(.78,1.,1.),clamp(foam*(.35+u),0.,1.));
        float sun=max(0.,dot(d,normalize(vec3(-130.,-90.,-200.))));
        float light=pow(sun,28.);
        color+=vec3(.86,.95,1.)*(.13*light+smoothstep(.76,.815,r*.33+u*.44+w*.23+.13*light))*(1.-smoothstep(85.,225.,range));
        // The water's far edge meets the same haze as the sky below horizontal.
        float veil=.22*exp(-2.7*length(d-normalize(vec3(-130.,90.,-200.))));
        color=mix(color,vec3(.74,.924,.976)+veil*vec3(1.,.86,.69),smoothstep(65.,400.,range));
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  sea.name='Lagoon';
  sea.renderOrder=2;
  scene.add(sea);
  return clock;
}

// Boxes are axis-aligned even when rotated onto another street. This makes the
// collider, visible geometry and pieces returned to the debris solver identical.
export function makeIsland(scene) {
  let seed=63871;
  function rand() {
    seed=Math.imul(seed,1664525)+1013904223|0;
    return (seed>>>0)/4294967296;
  }
  const pick=a=>a[Math.floor(rand()*a.length)];
  const TAU=2*Math.PI;
  const unit=new T.BoxGeometry();
  const white=new T.MeshLambertMaterial();
  const temp=new T.Matrix4(), tint=new T.Color();
  const fixed=[], props=[], islands=[], clouds=[], chunks=[];
  let ox=0,oz=0,ex=1,ez=0;
  let active=fixed;
  let owner=null;
  function place(x,z,q=0,collection=fixed){
    ox=x; oz=z;
    ex=[1,0,-1,0][q]; ez=[0,1,0,-1][q];
    owner=null;
    active=collection;
  }
  function prop() {
    active=chunks;
    owner={parts:[],dead:false,x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity,z0:Infinity,z1:-Infinity};
    props.push(owner);
  }
  function box(x,y,z,w,h,d,color){
    const block={
      x:ox+ex*x-ez*z,y,z:oz+ez*x+ex*z,
      w:ex?w:d,h,d:ex?d:w,color
    };
    if (owner) {
      block.index=active.length;
      owner.parts.push(block);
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

  firmament(scene);
  const clock=ocean(scene);

  // The pavement UVs wrap every 36 metres.
  const asphalt=streetTile(true,rand), paving=streetTile(false,rand);
  const floor=new T.PlaneGeometry(155,155).rotateX(-Math.PI/2);
  const uv=floor.getAttribute('uv');
  for(let i=0;i<uv.count;i++) uv.setXY(i,.5+(uv.getX(i)-.5)*155/36,.5+(uv.getY(i)-.5)*155/36);
  const roads=new T.Mesh(floor,asphalt);
  roads.name='Beach boulevard';
  roads.position.y=-.08;
  roads.receiveShadow=true;
  scene.add(roads);

  const tilePositions=[], tileUV=[];
  function plaza(x,z,width,depth) {
    const a=x-width/2,b=x+width/2,c=z-depth/2,d=z+depth/2;
    for(const [xx,zz] of [[a,c],[a,d],[b,d],[a,c],[b,d],[b,c]]) {
      tilePositions.push(xx,0,zz);
      tileUV.push(xx/36,-zz/36);
    }
  }
  const lots=[-54,-18,18,54];
  for(const x of lots) for(const z of lots) {
    plaza(x,z,25,25);
    for(let q=0;q<4;q++){
      place(x,z,q);
      box(0,-.087,-12.43,24.99,.16,.14,0xb7b9b5);
      // A contrasting row of stone just inside the curb.
      box(0,.006,-12.31,24.6,.02,.36,0xe6e1d3);
      for (let side of [-1,1]) box(side*11.35,.021,-12.0,1.53,.036,.78,0xffcb45);
    }
  }
  for(const i of [-1,1]) {
    plaza(i*80.25,0,5.5,155);
    plaza(0,i*80.25,166,5.5);
  }
  const footpath=new T.BufferGeometry();
  footpath.setAttribute('position',new T.Float32BufferAttribute(tilePositions,3));
  footpath.setAttribute('uv',new T.Float32BufferAttribute(tileUV,2));
  footpath.computeVertexNormals();
  const pavement=new T.Mesh(footpath,paving);
  pavement.receiveShadow=true;
  pavement.name='Promenade';
  scene.add(pavement);
  for(let q=0;q<4;q++) {
    place(0,0,q);
    box(0,-.09,-77.61,155,.174,.22,0xc0beba);
    box(0,.004,-77.68,155,.02,.36,0xffdd97);
    // Harbour walls with inset capstones, parted joints, and high water mark.
    box(0,-2.16,-82.41,165.56,4.2,.87,0x596777);
    for(let i=0;i<42;i++) {
      const x=-83+(i+.5)*166/42;
      box(x,-.1,-82.7,3.934,.28,.7,0xe5d6b7);
      box(x,-1.22,-82.67,3.912,1.93,.652,pick([0x98969a,0x888d90,0xa6a7a4]));
      box(x,-2.48,-82.675,3.927,.58,.656,0x577a77);
      if (i%2===0) {
        box(x,-1.69,-83.12,.47,3.42,.51,0x473b3c);
        box(x,-.19,-83.12,.52,.24,.56,0xbeaba0);
        box(x,-1.05,-83.37,.6,1.33,.25,0x293449);
      }
    }
  }

  function palm(x,z,q,scale=1) {
    place(x,z,q);
    prop();
    const h=(4.5+rand()*2.2)*scale;
    const ring=[0x9b5a37,0xaa6745,0x754133,0x8c5435];
    box(0,.055,0,1.42,.11,1.42,0x865834);
    box(0,.131,0,1.23,.1,1.23,0x6dad3d);
    for(let i=0;i<7;i++) {
      const w=(.515-.036*i)*scale;
      const shift=i<3 ? 0 : i<5 ? .106 : .21;
      box(shift,(i+.5)*h/7,0,w,h/7+.002,w,ring[i%4]);
    }
    const swatches=[
      [0x73bc24,0x46a629,0x12833f,0x14794c],
      [0x8fc62e,0x58ab28,0x188d4e,0x137642],
      [0xa7d515,0x6daf13,0x20943b,0x297245]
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
    prop();
    const h=2+rand();
    box(0,.06,0,1.42,.12,1.42,0x699940);
    box(0,h/2,0,.44,h,.44,0x774632);
    const leaves=pick([[0x1d8f56,0x5ebd3d,0x99d947],[0x3e9b33,0x74bc2d,0xb5dc17]]);
    box(0,h+.1,0,2.52,1.3,2.08,leaves[0]);
    box(0,h+.42,-.8,1.68,1.55,1.46,leaves[1]);
    box(.51,h+.75,.32,1.89,1.95,1.98,leaves[1]);
    box(-.8,h+.87,.34,1.19,1.32,1.38,leaves[1]);
    box(.12,h+1.6,.14,1.8,1.16,1.52,leaves[2]);
  }
  function hedge(x,z,q) {
    place(x,z,q);
    prop();
    box(0,.22,0,4,.44,1.32,0xc6adaa);
    box(0,.4,0,4.12,.16,1.44,0xf3e9dc);
    box(0,.74,0,3.85,.56,1.19,0x40954a);
    box(.04,1.05,-.05,3.56,.29,1,0x86c631);
    const petal=pick([0xff773f,0xf34176,0xffffbf]);
    for(let i=-1;i<=1;i++) {
      box(i*1.08,1.235,.16,.27,.25,.27,petal);
      box(i*1.08+.33,1.2,-.26,.24,.24,.24,petal);
    }
  }

  function lamp(x,z,q,signal=false){
    place(x,z,q);
    prop();
    const dark=0x30445a;
    box(0,.35,0,.37,.7,.37,dark);
    box(0,2.87,0,.158,5.74,.158,0x465b68);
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
    prop();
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
    prop();
    box(0,.36,0,.27,.72,.27,0xd73728);
    box(0,.53,0,.54,.18,.18,0xed3c2c);
    box(0,.81,0,.33,.13,.33,0xff5727);
    box(0,.919,0,.21,.115,.21,0xffb835);
    box(0,.51,0,.56,.11,.14,0xd3c494);
  }
  function car(x,z,q){
    place(x,z,q);
    prop();
    const paint=pick([0xff5040,0x169589,0xebedf0,0x16b8d5,0x2466cc,0xffb705,0xf05784,0xf3edde,0x374978,0xff8a30]);
    const glass=0x21405b;
    const lower=0x192331;
    // Local front faces in the direction of positive x.
    box(0,.235,0,4.13,.185,1.75,lower);
    box(0,.605,0,4.24,.583,1.79,paint);
    box(-.24,1.13,0,2.54,.616,1.665,glass);
    box(-.28,1.46,0,2.44,.115,1.71,paint);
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
        box(1.39*end,.278,.94*s,.356,.357,.066,0x9dabb8);
      }
    }
  }

  for(const x of lots) for(const z of lots) {
    if (x===18 && z===54) continue;
    for(let q=0;q<4;q++) {
      const a=[1,0,-1,0][q],b=[0,1,0,-1][q];
      const at=(f,s,t=11.5,rot=q)=>f(x+a*s-b*t,z+b*s+a*t,rot);
      // A street's two driving directions have their own curb furniture.
      // Keep the first view from the launch pad open even at street level.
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

  // Seafront. The double palm row opens into rest spots above the quay.
  for(let q=0;q<4;q++) {
    const a=[1,0,-1,0][q],b=[0,1,0,-1][q];
    for(let i=0;i<8;i++) {
      const s=-63+i*18;
      palm(a*s-b*80,b*s+a*80,q,1.12);
      if(i%2===0) {
        seat(a*(s+4)-b*81,b*(s+4)+a*81,q);
        hedge(a*(s-4)-b*80,b*(s-4)+a*80,q);
      }
      if(i%2===1) lamp(a*(s+3)-b*78.23,b*(s+3)+a*78.23,(q+2)%4);
      const park=s+(i%2===0?6.5:-6.5);
      if(rand()<.43 && i%2===1) car(a*park-b*76.38,b*park+a*76.38,q);
    }
  }
  batch(fixed,'Breakwater');
  const street=batch(chunks,'Street furniture',true);
  street.instanceMatrix.setUsage(T.DynamicDrawUsage);
  street.instanceColor.setUsage(T.DynamicDrawUsage);
  // A single instanced pass grounds the street props, including when a device
  // has dynamic shadows disabled. Bounds come just from the near-ground voxels.
  const contact=new T.InstancedMesh(
    new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      depthWrite:false,transparent:true,polygonOffset:true,
      polygonOffsetUnits:-1,polygonOffsetFactor:-1,
      vertexShader:`
        varying vec2 coord;
        void main(){
          coord=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 coord;
        void main(){
          vec2 v=abs(coord);
          float d=length(max(vec2(0.),v-.28));
          gl_FragColor=vec4(.04,.07,.17,.58*(1.-smoothstep(.0,.72,d)));
        }`
    }),props.length);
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
  // Swap removal keeps the submitted instance count equal to the surviving boxes.
  function remove(b) {
    const last=--street.count;
    if(last!==b.index) {
      const slot=b.index, swap=chunks[last];
      chunks[slot]=swap; swap.index=slot;
      chunks[last]=b; b.index=last;
      write(street,slot,swap);
    }
  }
  function reset() {
    for(let i=street.count;i<chunks.length;i++) write(street,i,chunks[i]);
    street.count=chunks.length;
    street.instanceMatrix.needsUpdate=street.instanceColor.needsUpdate=true;
    for(const o of props) {
      if(o.dead) contactShadow(o);
      o.dead=false;
    }
    contact.instanceMatrix.needsUpdate=true;
  }
  function damage(x,y,z,r){
    const hits=[];
    for(const o of props) {
      if(o.dead || x+r<o.x0 || x-r>o.x1 || z+r<o.z0 || z-r>o.z1 || y+r<o.y0 || y-r>o.y1) continue;
      for(const b of o.parts) {
        const dx=Math.max(0,Math.abs(b.x-x)-b.w/2);
        const dy=Math.max(0,Math.abs(b.y-y)-b.h/2);
        const dz=Math.max(0,Math.abs(b.z-z)-b.d/2);
        if(dx*dx+dy*dy+dz*dz>r*r) continue;
        o.dead=true;
        contact.setMatrixAt(o.index,temp.makeScale(0,0,0));
        contact.instanceMatrix.needsUpdate=true;
        for(const piece of o.parts) {
          const {x,y,z,w,h,d,color}=piece;
          hits.push({x,y,z,w,h,d,color});
          remove(piece);
        }
        break;
      }
    }
    if(hits.length) street.instanceMatrix.needsUpdate=street.instanceColor.needsUpdate=true;
    return hits;
  }
  function blocked(x,z,r=.36,y=0) {
    for(const o of props) {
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
    const x=origin.x,y=origin.y,z=origin.z;
    let closest=Infinity;
    for(const o of props) {
      if(o.dead) continue;
      const tx=(o.x0-x)*ix,ux=(o.x1-x)*ix,ty=(o.y0-y)*iy,uy=(o.y1-y)*iy,tz=(o.z0-z)*iz,uz=(o.z1-z)*iz;
      const near=Math.max(Math.min(tx,ux),Math.min(ty,uy),Math.min(tz,uz),0);
      const far=Math.min(Math.max(tx,ux),Math.max(ty,uy),Math.max(tz,uz),maxDist,closest);
      if(near>far) continue;
      for(const b of o.parts) {
        const dx=(b.x-x)*ix,dy=(b.y-y)*iy,dz=(b.z-z)*iz;
        const hw=b.w*.5*Math.abs(ix),hh=b.h*.5*Math.abs(iy),hd=b.d*.5*Math.abs(iz);
        const enter=Math.max(0,dx-hw,dy-hh,dz-hd);
        if(enter<=Math.min(dx+hw,dy+hh,dz+hd,maxDist,closest)) closest=enter;
      }
    }
    return closest;
  }
  function heightAt(x,z) {
    const size=Math.max(Math.abs(x),Math.abs(z));
    if(size>83) return -2.65;
    if(size>77.5) return 0;
    return Math.abs(x-Math.round(x/36)*36)<5.5||Math.abs(z-Math.round(z/36)*36)<5.5?-.08:0;
  }

  // Distant green tablelands. A broad terraced silhouette breaks up the
  // horizon without resembling another playable city.
  for(let i=0;i<11;i++) {
    const theta=(i+rand()*.63)*TAU/11;
    const r=200+rand()*70,x=Math.cos(theta)*r,z=Math.sin(theta)*r;
    const center=rand()*27+3;
    place(x,z,0,islands);
    for(let j=0;j<21;j++) {
      const t=rand()*TAU,d=5+rand()*35,dx=Math.cos(t)*d,dz=Math.sin(t)*d*.67;
      const w=10+rand()*15,l=10+rand()*14;
      const h=3+(1-d/43)*center*(rand()*.7+.54);
      box(dx,-2.5,dz,w+6,1.92+rand()*.29,l+6,0xffdc93);
      if(h>9) {
        box(dx,-.5,dz,w+2.55,3.84+rand(),l+2.333,0xa99787);
        box(dx,h*.23-2,dz,w+1.388,h*.55,l+1.42,0x5d748b);
      }
      box(dx,h/2-3,dz,w,h,l,pick([0x425976,0x597390,0x526986]));
      box(dx,h-3.1,dz+.05,w+.8,1.5,l+.6,pick([0x47a944,0x64bf43,0x94cc55]));
      if(j%2===0) {
        const height=2.8+rand()*4.4;
        box(dx,h+height*.5-2.6,dz,.78,height+.7,.78,0x765d47);
        box(dx,h+height-2.6,dz,7,.95,1.93,0x378545);
        box(dx,h+height-2.62,dz,1.95,.95,7,0x378545);
        box(dx,h+height-1.98,dz,3.51,1.68,3.5,0x51af37);
      }
    }
  }
  batch(islands,'Outer keys');

  // Coloured undersides give the passing cumulus banks their soft shade.
  for(let i=0;i<30;i++) {
    const theta=(i+rand()*.63)*TAU/30;
    const r=317+rand()*95;
    const y=37+rand()**1.5*186;
    const x=Math.cos(theta)*r,z=Math.sin(theta)*r;
    if(Math.abs(x/r+.545)<.25&&Math.abs(z/r+.84)<.25&&Math.abs(y/r-.38)<.13) continue;
    place(x,z,rand()<.5?0:1,clouds);
    const w=55+rand()*100,h=8+rand()*27;
    box(0,y,0,w,h*.48,44,0xe5f6ff);
    for(let k=0;k<7;k++) {
      const dx=(rand()-.5)*w*1.1,t=rand()*h;
      box(dx,y+t*.48,(rand()-.5)*47,16+rand()*32,t+6,21+rand()*31,0xffffff);
    }
    if(i%2===0) box(-w*.54,y-4,19,w*.7,6,16,0xecfaff);
  }
  const geo=unit.clone();
  const normals=geo.getAttribute('normal'),colors=[];
  for(let i=0;i<normals.count;i++) {
    const ny=normals.getY(i),nx=normals.getX(i);
    const c=tint.set(ny<0?0xc0e6ff:ny>0?0xffffff:nx>0?0xe1f2ff:0xf9fcff);
    colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const banks=batch(clouds,'Cumulus',false,new T.MeshBasicMaterial({fog:false,vertexColors:true}),geo);
  // Gulls in lazy, phase-shifted circles.
  const birds=new T.InstancedMesh(unit,new T.MeshBasicMaterial({color:0x394b60}),28);
  birds.frustumCulled=false;
  birds.name='Gulls';
  scene.add(birds);
  const corners=new T.Vector3(), rotation=new T.Quaternion(),euler=new T.Euler(),scale=new T.Vector3(.82,.072,.237);
  function update(dt,time) {
    clock.value=time;
    banks.rotation.y=.005*time;
    for(let i=0;i<14;i++) {
      const t=time*.065+i*.025+Math.floor(i/5)*2.09;
      const r=108+Math.sin(i*12.23)*8;
      const a=Math.sin(t),b=Math.cos(t),y=13+Math.floor(i/5)*10+Math.cos(i*13.9)*4+Math.sin(time+i)*.37;
      const wing=.16+.5*Math.sin(time*5.36+i*3.7);
      for(let j=0;j<2;j++) {
        const sign=j>0?1:-1;
        corners.set((r+sign*.36)*a,y+.3*wing,(r+sign*.36)*b);
        rotation.setFromEuler(euler.set(0,t-Math.PI*.5,sign*wing,'YXZ'));
        birds.setMatrixAt(2*i+j,temp.compose(corners,rotation,scale));
      }
    }
    birds.instanceMatrix.needsUpdate=true;
  }
  update(0,0);
  return {update,heightAt,damage,blocked,raycast,reset};
}
