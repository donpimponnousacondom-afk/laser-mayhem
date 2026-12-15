import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// The three arcade tools live in their own camera. Each rigid part is a
// single batch including the fasteners, panel edges and luminous sections.
const PI = Math.PI, TAU = 2 * PI, { sin, cos } = Math;
const black = 0x101324, rubber = 0x151d2b, casing = 0x2a364c, steel = 0x667790,
  rim = 0xacbdd1, ceramic = 0xe9f3fa, gold = 0xff970f,
  amber = 0xffbf22, red = 0xf0381b, grape = 0x6034a6;
const colors = [0x00c5ff, 0xff5210, 0xa025ff];
const bright = [0x74ffff, 0xffd340, 0xff79ff];
const iter = (n, fn) => { for (let i=0; i<n; i++) fn(TAU*i/n, i); };

// Painted panels and blue-sky reflections, evaluated in camera space. The
// lighting stays readable while the player whips the camera around.
function enamel(i) {
  return new T.ShaderMaterial({
    uniforms: {
      boost: { value: 0 },
      clock: { value: 0 },
      tint: { value: new T.Color(colors[i]).convertLinearToSRGB() },
      hot: { value: i === 2 ? .74 : 1.16 }
    },
    vertexShader: `
      attribute vec4 finish;
      varying vec4 paint;
      varying vec3 norm, eye, loc;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mv;
        eye = -mv.xyz;
        norm = normalMatrix * normal;
        paint = finish;
        loc = position;
      }`,
    fragmentShader: `
      varying vec4 paint;
      varying vec3 norm, eye, loc;
      uniform float boost, hot, clock;
      uniform vec3 tint;
      void main() {
        vec3 n = normalize(norm), v = normalize(eye), r = reflect(-v,n);
        vec3 sun = normalize(vec3(-.32,.90,.30));
        float up = n.y*.5+.5, sky = smoothstep(-.36,.68,r.y);
        float key = max(dot(sun,n),0.);
        float spec = max(dot(r,sun),0.);
        float edge = pow(1.-clamp(dot(n,v),.0,1.), 3.);
        vec3 albedo = paint.rgb;
        float metal = paint.a;
        vec3 light = mix(vec3(.24,.23,.33),vec3(.63,.75,.99),up);
        vec3 col = albedo*(light*.80 + vec3(.56,.46,.37)*key);
        float horizon = 1.-smoothstep(.0,.13,abs(r.y-.15));
        float strip = pow(max(0.,dot(r, normalize(vec3(.53,.73,-.42)))),18.);
        col += metal * (vec3(.18,.24,.34)*(sky*.68+horizon*.74 + strip)
              + vec3(.3,.52,.65)*edge
              + vec3(.62,.67,.68)*(pow(spec,64.) + .3*pow(spec,9.)));
        float radial = length(loc.xy);
        float recess = 1.-smoothstep(.0,.11,abs(loc.z-3.49));
        float collar = 1.-smoothstep(.0,.20,abs(loc.z-2.17));
        col *= .69 + .31*smoothstep(.31,.77,radial);
        col *= 1.-.24*(recess+collar);
        col += vec3(.90,.74,.66)*max(r.y-.60,0.)*metal*.57;
        // A faint rubbed lacquer and reflected streak along the upper edge.
        float grain = fract(52.982*fract(dot(floor(loc*453.),vec3(.06711,.00584,.2727))));
        col += (.028*grain-.014) * smoothstep(.2,1.,metal);
        col += vec3(.04,.06,.12)*metal*smoothstep(.21,.41,abs(r.z))*(1.-abs(n.z));
        col += (1.-smoothstep(.0,.36,abs(loc.z-hot))) * tint * (.10+.35*boost);
        if (metal < -29.) {
          vec3 q = loc-vec3(0.,0.,.702);
          float spiral = 7.*atan(q.y,q.x)-clock*4.+q.z*30.;
          float haze = .46 + .48*sin(spiral+sin(3.*spiral+.7*clock));
          float dome = 1.-abs(dot(v,n));
          col = mix(vec3(.22,.015,.54),vec3(.92,.10,1.),haze);
          col += vec3(.58,.78,.70)*smoothstep(.11,.72,dome);
          col += vec3(.92,.68,.99)*(1.-smoothstep(.0,.095,length(q.xy)));
        } else if (metal < -9.) {
          float pulse = .69+.26*cos(.74*metal+clock*(2.+boost*8.));
          float tick = 1.-smoothstep(0.,1.15,abs((-metal-10.)-mod(clock*10.,12.)));
          col = albedo*(pulse+.26 + .34*tick+boost*.04);
        } else if (metal<0.) col = mix(albedo,vec3(1.),.14*boost)*-metal;
        gl_FragColor = vec4(pow(max(vec3(.0),col),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`
  });
}

// Reuse a single indexed chamfer topology. Rebuilding RoundedBoxGeometry
// for every plate and vent would also regenerate hundreds of unused UVs.
const panelShape = mergeVertices(new RoundedBoxGeometry(1,1,1,1,.25).deleteAttribute('uv'));
function bevelPanel(w,h,d,b) {
  const panel = new T.BufferGeometry().copy(panelShape);
  const pos = panel.attributes.position.array;
  const n = panel.attributes.normal.array;
  const r = Math.min(b,w/2,h/2,d/2);
  for (let i=0;i<pos.length;i+=3) {
    pos[i] = Math.sign(pos[i])*(w/2-r)+n[i]*r;
    pos[i+1] = Math.sign(pos[i+1])*(h/2-r)+n[i+1]*r;
    pos[i+2] = Math.sign(pos[i+2])*(d/2-r)+n[i+2]*r;
  }
  return panel;
}

class Parts {
  constructor(parent, material) {
    this.parent = parent;
    this.material = material;
    this.geo = [];
  }
  put(g, color, sheen) {
    if (sheen == null) sheen = color === steel || color === rim ? .92
      : color === casing ? .63 : color === black || color === rubber ? .18 : .35;
    if (!g.index) g.setIndex(Array.from({length:g.attributes.position.count}, (_,i)=>i));
    const a = new Float32Array(g.attributes.position.count * 4);
    const r = (color >> 16) / 255, b = (color & 255) / 255, v = ((color >> 8) & 255) / 255;
    for (let k=0; k<a.length; k+=4) { a[k]=r; a[k+1]=v; a[k+2]=b; a[k+3]=sheen; }
    g.deleteAttribute('uv');
    g.setAttribute('finish',new T.BufferAttribute(a,4));
    this.geo.push(g);
  }
  // Local +z runs from the beam origin back towards the viewer. Angular
  // offsets are measured counterclockwise from the upper edge.
  panel(a,r,z,w,h,d,c,bevel=.014,slide=0,tilt=0,sheen) {
    const g = bevel > 0 ? bevelPanel(w,h,d,bevel) : new T.BoxGeometry(w,h,d);
    g.rotateX(tilt).translate(slide,r,z).rotateZ(a);
    this.put(g,c,sheen);
  }
  lug(a,r,z,size=.032,slide=0) {
    const bolt = (rd,dep,y,c,n) => this.put(new T.CylinderGeometry(rd,rd,dep,n)
      .translate(slide,y,z).rotateZ(a),c);
    bolt(size*1.35,.007,r,black,10);
    bolt(size,.014,r+.002,rim,6);
    bolt(size*.54,.004,r+.009,rubber,6);
  }
  // Revolved profiles allow abrupt grooves and smooth curved surfaces to
  // share a single draw. The end face may be annular for open hoops.
  band(start,end,r,c,b=.01,hole=0,sheen,count=28) {
    const bevel = Math.min(b, (end-start)*.46, (r-hole)*.43);
    const pts = bevel ? [[start,hole],[start,r-bevel],[start+bevel,r],
      [end-bevel,r],[end,r-bevel],[end,hole]] : [[start,hole],[start,r],[end,r],[end,hole]];
    if (hole) pts.push(pts[0]);
    const pos = [], norm = [], idx = [];
    for(let i=1;i<pts.length;i++) {
      const [a,ra] = pts[i-1], [z,rz] = pts[i];
      const slope = Math.atan2(ra-rz,z-a);
      const n = cos(slope), nz = sin(slope);
      for(let j=0;j<=count;j++) {
        const x = cos(j/count*TAU), y = sin(j/count*TAU), k = pos.length/3;
        pos.push(x*ra,y*ra,a, x*rz,y*rz,z);
        norm.push(x*n,y*n,nz,x*n,y*n,nz);
        if(j && ra) idx.push(k-2,k,k-1);
        if(j && rz) idx.push(k,k+1,k-1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    g.setIndex(idx);
    this.put(g,c,sheen);
  }
  finish() {
    const mesh = new T.Mesh(mergeGeometries(this.geo),this.material);
    this.geo.length = 0;
    this.parent.add(mesh);
    return mesh;
  }
}

function label(parent, a, r, z, width, height, paint, slide=0) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 192;
  const ctx = canvas.getContext('2d');
  paint(ctx);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const plane = new T.PlaneGeometry(width,height)
    .rotateY(-PI/2).rotateZ(a-PI/2);
  const mark = new T.Mesh(plane,new T.MeshBasicMaterial({map:texture,
    transparent:true, depthWrite:false, toneMapped:false}));
  mark.position.set(slide*cos(a)-r*sin(a),slide*sin(a)+r*cos(a),z);
  parent.add(mark);
}

function serial(index) {
  return ctx => {
    ctx.fillStyle = index===1 ? '#19233a' : '#f5efef';
    ctx.save();
    ctx.transform(1,0,-.17,1,25,0);
    ctx.font = '900 178px Arial, sans-serif';
    ctx.fillText('0'+(index+1),22,162);
    ctx.restore();
    for(let i=0;i<3;i++) {
      ctx.beginPath();
      const x=251+62*i;
      ctx.moveTo(x,127); ctx.lineTo(x+55,29); ctx.lineTo(x+101,29); ctx.lineTo(x+46,127); ctx.fill();
    }
    for(let i=0;i<32;i++) ctx.fillRect(251+7*i,142,1+((i*3)%6),24);
  };
}
function pop(ctx) {
  ctx.save();
  ctx.translate(256,96);
  ctx.strokeStyle='#131b2b'; ctx.fillStyle='#ff471c'; ctx.lineWidth=8;
  ctx.beginPath();
  iter(26,(a,i)=>ctx.lineTo(cos(a)*(i%2?174:238),sin(a)*(i%2?63:92)));
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.transform(1,-.059,-.19,1,0,0);
  ctx.font='900 107px Arial,sans-serif';ctx.textAlign='center';
  ctx.lineWidth=16; ctx.fillStyle='#fff9d8';
  ctx.strokeText('BOOM!',0,37);ctx.fillText('BOOM!',0,37);
  ctx.restore();
}
function hazard(ctx) {
  ctx.fillStyle = '#141a28';
  for(let i=-1;i<6;i++) {
    ctx.beginPath();
    const y = i*43;
    ctx.moveTo(0,y); ctx.lineTo(512,y+48);
    ctx.lineTo(512,y+71); ctx.lineTo(0,y+23); ctx.fill();
  }
}
function caution(ctx) {
  ctx.fillStyle = '#171d2b';
  for(let i=-1;i<5;i++) {
    ctx.beginPath(); ctx.moveTo(i*116,0); ctx.lineTo(i*116+61,0);
    ctx.lineTo(i*116+172,192); ctx.lineTo(i*116+111,192); ctx.fill();
  }
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [x,a] of [[0,1],[.21,.54],[.45,.19],[.7,.046],[1,0]])
    g.addColorStop(x,`rgba(255,255,255,${a})`);
  ctx.fillStyle=g; ctx.fillRect(0,0,128,128);
  return new T.CanvasTexture(canvas);
}

class Tool {
  constructor(index, glow) {
    this.index = index;
    this.mat = enamel(index);
    this.color = colors[index];
    this.hot = bright[index];
    this.group = new T.Group();
    this.flares = [];
    this.glow = glow;
    this.body = new Parts(this.group,this.mat);
    this.rotor = new Parts(this.group,this.mat);
    if(index===0) this.laser();
    if(index===1) this.rocket();
    if(index===2) this.gravity();
    this.body.band(4.21,5.97,.587,rubber,.017);
    this.body.finish();
    this.spin = this.rotor.finish();
    this.speed = 0;
  }
  halo(a,r,z,size,intensity=.4) {
    const mat = new T.SpriteMaterial({map:this.glow,color:this.color,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,opacity:intensity});
    const s = new T.Sprite(mat);
    s.position.set(-sin(a)*r,cos(a)*r,z);
    s.scale.setScalar(size);
    this.group.add(s);
    this.flares.push({s,size,intensity});
  }
  // Chamfered telemetry module with inset luminous status bars.
  meter(a,z,r) {
    const b = this.body;
    const phi=-.57;
    const face = (x,y,w,h,d,f,c,bevel=.012,gloss) =>
      b.panel(a,r+y*cos(phi)-f*sin(phi),z+y*sin(phi)+f*cos(phi),
        w,h,d,c,bevel,x,phi,gloss);
    face(0,0,.59,.312,.40,0,rubber,.055);
    face(0,0,.54,.27,.25,.112,steel,.045);
    face(0,0,.50,.236,.22,.141,black,.029);
    face(0,0,.44,.187,.055,.228,0x0d1523,.018,.12);
    for(let i=0;i<8;i++) {
      face((i-3.5)*.047,0,.034,.103,.015,.254,this.color,.004,-10-i);
      face((i-3.5)*.047,.008,.024,.075,.015,.256,this.hot,0,-10-i);
    }
    for(const side of [-1,1]) {
      face(side*.25,0,.027,.093,.017,.24,this.color,.008,-1);
      face(side*.266,0,.055,.19,.19,.088,casing,.021);
    }
    this.halo(a,r+.207,z+.243,.59,.22);
  }
  jacket(a,z,r,paint) {
    const b=this.body;
    b.panel(a,r-.063,z,.524,.195,1.08,rubber,.034);
    b.panel(a,r,z,.465,.143,1.028,paint,.037);
    if (a<0) return; // Far side only contributes its silhouette.
    if (this.index===0) {
      b.panel(a,r+.073,z+.245,.452,.008,.201,amber,.003);
      label(this.group,a,r+.078,z+.245,.197,.449,hazard);
    } else {
      b.panel(a,r+.072,z+.34,.455,.004,.046,this.index===2?ceramic:rubber,0);
      b.panel(a,r+.072,z+.254,.455,.004,.088,this.index===2?ceramic:rubber,0);
    }
    if (this.index===1) label(this.group,a,r+.074,z-.085,.65,.383,pop);
    else label(this.group,a,r+.074,z-.145,.457,.191,serial(this.index));
    for (const x of [-.159,.159]) for(const o of [-.431,.408]) b.lug(a,r+.072,z+o,.024,x);
    b.panel(a+.58,r-.065,z,.16,.13,.98,casing,.02);
    for(let k=0;k<8;k++) b.panel(a+.58,r,z-.36+k*.103,.111,.022,.061,black,.008);
  }
  laser() {
    const b=this.body, s=this.rotor;
    b.band(.01,.68,.362,black,.042);
    b.band(.025,.114,.407,casing,.018);
    b.band(.115,.173,.407,this.hot,.008,0,-1);
    b.band(.182,.54,.44,rubber,.033);
    b.band(.498,.577,.447,steel,.013);
    b.band(.575,.635,.422,this.color,.009,0,-1.25);
    b.band(.637,.73,.407,casing,.017);
    iter(10,a=>{
      b.panel(a,.435,.346,.215,.059,.30,casing,.025);
      b.panel(a,.463,.328,.092,.008,.183,black,0);
      b.lug(a,.465,.437,.018);
    });
    this.halo(1.0,.428,.14,.77,.56);
    // Open ribbed energy sleeve
    s.band(.685,1.58,.312,this.color,.014,0,-1.2);
    s.band(.764,1.507,.323,this.hot,.014,0,-1);
    for (let i=0;i<5;i++) s.band(.845+i*.14,.88+i*.14,.343,this.color,.004,0,-.81);
    iter(8,a=>{
      s.panel(a,.36,1.136,.09,.092,.823,rubber,.019);
      s.panel(a,.409,1.136,.056,.018,.77,steel,.008);
      s.panel(a,.42,1.136,.047,.01,.524,casing,.003);
    });
    b.band(1.53,1.61,.426,casing,.013);
    b.band(1.60,1.68,.442,this.hot,.008,0,-1);
    b.band(1.68,1.828,.47,rubber,.02);
    iter(24,a=>b.panel(a,.47,1.758,.076,.027,.111,casing,.007));
    for(let i=0;i<3;i++) this.halo(.06+i*1.09,.429,1.13,1.04,.47);
    b.band(1.814,1.983,.513,steel,.048);
    b.band(1.961,3.98,.543,casing,.063);
    b.band(1.996,2.088,.553,black,.014);
    b.band(2.023,2.061,.554,this.hot,.006,0,-1.1);
    b.band(2.116,2.208,.563,black,.011);
    iter(8,a=>{
      b.panel(a,.551,2.196,.294,.105,.156,gold,.021);
      b.panel(a,.548,2.672,.37,.09,.743,rubber,.018);
    });
    this.jacket(1.27,2.827,.583,casing);
    this.jacket(-1.27,2.827,.583,casing);
    b.panel(.326,.531,2.87,.612,.282,1.165,casing,.045);
    b.panel(.326,.645,2.91,.558,.139,1.07,ceramic,.033);
    b.panel(.326,.718,2.93,.435,.039,.873,rubber,.016);
    for(const x of [-.187,.187])
      b.panel(.326,.735,2.95,.026,.008,.69,this.color,0,x,0,-1);
    b.panel(.817,.563,2.819,.103,.081,.896,black,.017);
    b.panel(.817,.605,2.781,.035,.01,.721,this.hot,.004,0,0,-1.13);
    b.panel(.326,.737,3.126,.297,.013,.32,black,.006);
    for(let i=0;i<5;i++) {
      b.panel(.326,.749,3.01+.059*i,.268,.024,.031,steel,.006);
      b.panel(.326,.757,3.01+.059*i,.233,.011,.029,casing,.003);
    }
    for(const x of [-.235,.235]) b.lug(.326,.716,3.327,.016,x);
    this.meter(.326,2.684,.765);
    this.halo(.326,.943,2.97,.56,.27);
    this.halo(1.16,.592,2.043,.55,.31);
    b.band(3.382,3.519,.586,steel,.022);
    b.band(3.511,3.635,.58,black,.017);
    b.band(3.543,3.589,.594,this.hot,.006,0,-1);
    b.band(3.637,4.27,.664,rubber,.074);
    iter(12,a=>{
      b.panel(a,.651,3.946,.308,.085,.434,casing,.023);
      b.panel(a,.692,3.867,.213,.015,.033,this.color,.004,0,0,-.92);
    });
  }
  rocket() {
    const b=this.body, s=this.rotor;
    // A toy fireworks cartridge and big yellow rollover guards.
    s.put(new T.SphereGeometry(.362,24,14).scale(1,1,1.31).translate(0,0,.47),red);
    s.band(.474,.819,.362,red,.018);
    s.band(.516,.597,.373,ceramic,.008);
    s.band(.615,.68,.373,ceramic,.008);
    b.band(.74,1.16,.52,rubber,.05);
    b.band(.818,1.079,.54,amber,.024);
    iter(12,a=>{
      b.panel(a,.54,.941,.137,.012,.233,black,.005);
      b.panel(a,.539,1.128,.223,.09,.121,casing,.016);
    });
    b.band(1.195,3.8,.485,black,.034);
    b.band(1.216,1.3,.506,steel,.016);
    b.band(1.30,1.975,.503,gold,.021);
    b.band(1.411,1.891,.509,amber,.016);
    iter(6,a=>{
      b.panel(a,.501,1.617,.176,.124,.709,rubber,.021);
      b.panel(a,.559,1.584,.098,.021,.517,casing,.006);
      b.lug(a,.574,1.451,.03);
      b.lug(a,.574,1.793,.03);
    });
    b.band(1.95,2.139,.56,rubber,.027);
    b.band(2.013,2.096,.564,red,.011);
    b.band(2.146,3.52,.554,gold,.027);
    this.jacket(1.35,2.808,.575,amber);
    b.panel(.379,.583,2.885,.65,.25,1.294,rubber,.056);
    b.panel(.379,.68,2.9,.567,.149,1.229,amber,.036);
    b.panel(.379,.75,2.89,.478,.04,.961,black,.017);
    b.panel(.379,.774,2.71,.365,.024,.469,casing,.012);
    b.panel(.379,.815,2.725,.313,.098,.389,red,.038);
    for(let i=0;i<4;i++) b.panel(.379,.864,2.636+.061*i,.22,.025,.032,0xd53513,.008);
    for(const x of [-.228,.228]) b.lug(.379,.814,3.072,.022,x);
    for(const x of [-.238,.238])
      b.panel(.379,.766,2.742,.074,.105,.836,casing,.022,x);
    // Smile for the blast.
    label(this.group,.379,.778,3.118,.391,.341,ctx=>{
      ctx.save(); ctx.translate(256,96); ctx.scale(2.66,1);
      ctx.beginPath(); ctx.arc(0,0,85,0,TAU); ctx.fillStyle='#ffcb10'; ctx.fill();
      ctx.strokeStyle='#141b2c'; ctx.lineWidth=11; ctx.lineCap='round';
      ctx.beginPath(); ctx.arc(0,-4,52,.24,PI-.24); ctx.stroke();
      for(const x of [-28,28]) {
        ctx.beginPath();ctx.moveTo(x-9,-34);ctx.lineTo(x+9,-14);
        ctx.moveTo(x+9,-34);ctx.lineTo(x-9,-14);ctx.stroke();
      }
      ctx.restore();
    });
    b.panel(.84,.59,2.743,.117,.127,.919,casing,.027);
    for(let i=0;i<5;i++) b.panel(.84,.651,2.49+.111*i,.074,.021,.053,
      i<2?red:this.hot,.009,0,0,-1);
    b.band(3.43,3.59,.608,black,.025);
    b.band(3.5,3.54,.616,steel,.008);
    b.band(3.596,4.26,.652,red,.026);
    iter(10,a=>{
      b.panel(a,.635,3.878,.386,.104,.443,amber,.021);
      if(a<PI) label(this.group,a,.69,3.879,.409,.362,caution);
    });
    this.halo(.84,.701,2.871,.43,.21);
  }
  gravity() {
    const b=this.body, s=this.rotor;
    // Floating orrery with two independently precessing hoops
    s.put(new T.IcosahedronGeometry(.361,4).translate(0,0,.702),this.hot,-30);
    this.orbits = [];
    for(let j=0;j<2;j++) {
      const o=new Parts(this.group,this.mat), r=.52+j*.132;
      o.band(-.042,.042,r,steel,.013,r-.072);
      o.band(-.016,.016,r+.007,this.hot,.004,r-.016,-1.13);
      iter(5,a=>{
        o.panel(a,r,.013,.21,.091,.156,casing,.018);
        o.panel(a,r+.042,.013,.118,.023,.069,this.color,.01,0,0,-1.25);
        o.lug(a,r+.051,.013,.016,.079);
      });
      const ring=o.finish();
      ring.position.z=.704;
      this.orbits.push(ring);
    }
    this.halo(1,.17,1.084,1.56,.53);
    this.halo(1,.09,1.099,.88,.42);
    b.band(1.244,1.617,.356,black,.052);
    b.band(1.286,1.345,.381,ceramic,.018);
    b.band(1.418,1.525,.401,this.color,.012,0,-1.24);
    b.band(1.559,3.732,.484,rubber,.028);
    for(let k=0;k<4;k++) b.band(1.595+.124*k,1.674+.124*k,.51,
      k%2 ? grape : casing,.023);
    iter(4,a=>{
      a+=.29;
      b.panel(a,.517,1.824,.296,.183,.579,casing,.045);
      b.panel(a,.604,1.848,.208,.088,.491,ceramic,.031);
      b.panel(a,.648,1.887,.113,.019,.265,black,.007);
      b.panel(a,.658,1.899,.058,.02,.182,this.hot,.008,0,0,-1);
      b.panel(a,.554,1.489,.158,.218,.314,grape,.024,0,.37);
      b.panel(a,.599,1.362,.12,.167,.094,this.hot,.021,0,.37,-1.29);
    });
    b.band(2.084,2.232,.549,steel,.018);
    b.band(2.116,2.181,.553,this.hot,.006,0,-1.12);
    b.band(2.23,3.468,.548,grape,.043);
    this.jacket(1.292,2.817,.57,grape);
    b.panel(.306,.612,2.897,.64,.224,1.302,ceramic,.048);
    b.panel(.306,.723,2.862,.531,.036,1.176,casing,.017);
    for(const x of [-.193,0,.193]) b.panel(.306,.742,2.89,.062,.025,.995,this.color,.01,x,0,-1.06);
    b.panel(.306,.776,2.971,.487,.117,.721,rubber,.038);
    for(let k=0;k<6;k++) {
      const z=2.74+k*.091;
      b.panel(.306,.848,z,.378,.037,.052,grape,.014);
      b.panel(.306,.862,z,.295,.018,.032,this.hot,.008,0,0,-10-k);
    }
    b.panel(.853,.554,2.674,.173,.108,.83,casing,.023);
    b.panel(.853,.603,2.68,.112,.031,.74,this.color,.01,0,0,-1.09);
    this.halo(.306,.898,2.94,.78,.42);
    b.band(3.396,3.473,.585,black,.016);
    b.band(3.474,3.652,.609,ceramic,.028);
    b.band(3.661,4.26,.622,grape,.027);
    iter(11,a=>{
      b.panel(a,.613,3.932,.291,.124,.431,black,.023);
      b.panel(a,.666,3.931,.156,.036,.322,grape,.014);
      b.panel(a,.687,3.866,.137,.013,.045,this.hot,0,0,0,-1);
    });
    this.halo(1,.583,2.135,.49,.33);
  }
  animate(dt,t,fire,kick) {
    this.speed += (fire-this.speed)*(1-Math.exp(-dt*12));
    this.mat.uniforms.boost.value = this.speed;
    this.mat.uniforms.clock.value = t;
    if(this.index===0) {
      this.spin.rotation.z += dt*(.42+this.speed*7);
      this.spin.position.z = sin(t*27)*.026*this.speed;
    } else if(this.index===1) {
      this.spin.position.z = .83*kick;
    } else {
      this.spin.rotation.z += dt*(.92+this.speed*3);
      this.spin.position.z = .038*sin(t*4);
      this.orbits.forEach((hoop,i)=>{
        const dir=i?1:-1;
        hoop.rotation.z += dt*dir*(2.2+this.speed*5);
        hoop.rotation.x = .55*dir+.31*sin(t*2+i);
        hoop.rotation.y = .39*cos(t*1.72+i);
      });
    }
    for(const {s,size,intensity} of this.flares) {
      const power = .93 + .07*sin(t*5) + this.speed*(.63+.13*sin(t*23));
      s.material.opacity = intensity*power;
      s.scale.setScalar(size*Math.sqrt(power));
    }
  }
}

export class Rig {
  constructor() {
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(70,16/9,.025,20);
    const glow = glowTexture();
    this.tools = [0,1,2].map(i=>new Tool(i,glow));
    this.carriage = new T.Group();
    this.tools.forEach(t=>this.carriage.add(t.group));
    this.scene.add(this.carriage);
    this.last = 0;
    this.drop = 0;
    this.stride = 0;
    this.update(0,16/9,0,0,0,0,0);
  }
  update(dt,aspect,index,fire,kick,move,time,aim=0) {
    if(this.camera.aspect !== aspect){
      this.camera.aspect=aspect;
      this.camera.updateProjectionMatrix();
    }
    if(this.last!==index) {
      this.last = index;
      this.drop = 1;
    }
    this.drop *= Math.exp(-dt*13);
    const selected = this.tools[index];
    for (const t of this.tools) t.group.visible = t===selected;
    selected.animate(dt,time,fire,kick);
    this.stride += dt*(7+move*3);
    const ratio = aspect/(16/9);
    const narrow = 1-T.MathUtils.smoothstep(aspect,.44,1.33);
    const sway = move*.052*sin(this.stride);
    const lift = .011*sin(time*1.85)+move*.049*sin(2*this.stride+.6);
    const force = kick * [ .19,1,.69 ][index];
    const jitter = index===0 ? .008*fire : 0;
    const g = this.carriage;
    g.position.set(
      1.352*Math.pow(ratio,.439)*(1-.27*aim)+sway+.036*force+jitter*sin(time*89),
      -1.024-.578*narrow+lift-.13*aim+.177*force-.88*this.drop+jitter*cos(time*67),
      -5.155-2.95*narrow+.278*force-.16*aim
    );
    g.rotation.set(.058+.257*narrow+.071*force-.152*this.drop,
      .162+.043*narrow+.115*(ratio-1)*(1-narrow)+.01*sway-.026*force,
      .039-.385*narrow-sway*.41+.012*sin(time*1.36)+.41*this.drop+.053*force,'YXZ');
    g.updateMatrixWorld(true);
  }
  muzzle() {
    return this.carriage.position.clone();
  }
}
