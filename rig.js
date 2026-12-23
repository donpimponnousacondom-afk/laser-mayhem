import * as T from 'three';
import { diskFs } from './impact-fx.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// The arcade tools live in their own camera. Each rigid part is a
// single batch including the fasteners, panel edges and luminous sections.
const PI = Math.PI, TAU = 2 * PI, { sin, cos } = Math;
const black = 0x221626, rubber = 0x341e32, casing = 0x523044, steel = 0x8e6061,
  rim = 0xefbd94, ceramic = 0xffe6ae, gold = 0xec7923, amber = 0xffbc22,
  red = 0xe43922, grape = 0x824185, lacquer=0xff4121, lagoon=0x008c83;
// Slots 0-6 are the tools, 7 the Bijan Bazooka and 8 the orbital wrist terminal.
const colors = [0x00d7b5, 0xff660f, 0xde3c98, 0xc3eb38, 0xff4a20, 0x00f6b6, 0xff9a26, 0xffc21a, 0x13ffbd];
const bright = [0x8bffea, 0xffdf6c, 0xff94d3, 0xfff980, 0xffb43d, 0x89ffe2, 0xffec79, 0xfff3a0, 0x88ffca];
export const WRIST = 8;
const iter = (n, fn) => { for (let i=0; i<n; i++) fn(TAU*i/n, i); };

// Painted panels and sunset reflections, evaluated in camera space. The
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
        vec3 n = normalize(norm), v = normalize(eye);
        if(paint.a< -39.)n=normalize(cross(dFdx(eye),dFdy(eye)));
        vec3 r = reflect(-v,n);
        vec3 sun = normalize(vec3(-.32,.90,.30));
        float sky = smoothstep(-.36,.68,r.y);
        float key = max(dot(sun,n),0.);
        float spec = max(dot(r,sun),0.);
        float edge = pow(1.-clamp(dot(n,v),.0,1.), 3.);
        vec3 albedo = paint.rgb;
        float metal = paint.a;
        // Two painted shadow steps and a warm, narrow reflection like the
        // inked specular shapes on a tin toy catalogue cover.
        float lit=smoothstep(.15,.24,key);
        float cap=smoothstep(.71,.81,key);
        vec3 light=mix(vec3(.69,.50,.66),vec3(.99,.88,.79),lit);
        light+=cap*vec3(.13,.14,.08);
        vec3 col=albedo*light+vec3(.06,.018,.062)*(1.-lit);
        float line=1.-smoothstep(.0,.13,abs(r.y-.15));
        float strip=dot(r,normalize(vec3(.53,.73,-.42)));
        col+=metal*(vec3(.29,.215,.176)*(sky*.71+line*.74+smoothstep(.84,.9,strip))
          +vec3(.46,.22,.21)*edge
          +vec3(.99,.89,.53)*(smoothstep(.93,.964,spec)+.4*pow(spec,12.)));
        float radial=length(loc.xy);
        float recess=1.-smoothstep(.0,.11,abs(loc.z-3.49));
        float collar=1.-smoothstep(.0,.20,abs(loc.z-2.17));
        col*=.76+.24*smoothstep(.31,.77,radial);
        col*=1.-.24*(recess+collar);
        col+=vec3(.68,.58,.47)*max(r.y-.67,0.)*metal*.5;
        // Printed dots in the shadows, tiny worn flecks in the enamel.
        vec2 screen=mat2(.866,.5,-.5,.866)*gl_FragCoord.xy*.222;
        float dots=1.-smoothstep(.18,.36,length(fract(screen)-.5));
        col*=1.-dots*.21*(1.-cap)*(.64+.36*(1.-lit));
        vec3 cell=floor(vec3(loc.xy*104.,loc.z*41.));
        float wear=fract(52.982*fract(dot(cell,vec3(.06711,.00584,.2727))));
        col=mix(col,vec3(1.,.84,.62),.44*step(.986,wear)*smoothstep(.17,.61,edge+key*.28));
        col=mix(col,vec3(.116,.055,.132),smoothstep(.69,.84,edge));
        col+=(1.-smoothstep(.0,.36,abs(loc.z-hot)))*tint*(.08+.31*boost);
        if (metal < -59.) {
          float filled=smoothstep(-metal-60.,-metal-59.23,boost*5.);
          col=mix(vec3(.26,.08,.102),vec3(1.,.865,.226),filled);
          col+=.52*filled*smoothstep(.87,.98,boost)*(.73+.24*sin(clock*19.));
        } else if (metal < -39.) {
          float glint=pow(max(0.,dot(r,normalize(vec3(-.25,.84,-.38)))),5.);
          float flare=.5+.5*sin(clock*2.9+1.35*loc.x+loc.y*6.);
          float vein=abs(sin(loc.y*8.+loc.x*2.5+sin(loc.z*11.+clock)*.8));
          col=mix(vec3(.82,.042,.105),vec3(1.,.51,.068),.18+.75*key);
          col+=vec3(.44,.63,.24)*(.25*flare+edge*.65+glint+boost*.34);
          col+=vec3(.41,.44,.28)*(1.-smoothstep(.0,.091,vein));
        } else if (metal < -29.) {
          vec3 q = loc-vec3(0.,0.,.702);
          float spiral = 7.*atan(q.y,q.x)-clock*4.+q.z*30.;
          float haze = .46 + .48*sin(spiral+sin(3.*spiral+.7*clock));
          float dome = 1.-abs(dot(v,n));
          col = mix(vec3(.26,.021,.43),vec3(.96,.143,.61),haze);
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

// An inverted ink shell follows each animated section, including the three
// independently closing fingers. It reuses that section's indexed geometry.
const inkPass=new T.ShaderMaterial({
  side:T.BackSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2,
  vertexShader:`
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      vec3 n=normalMatrix*normal;
      float w=clamp(-mv.z*.0036,.005,.024);
      mv.xyz+=normalize(n)*w;
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader:`
    void main(){
      gl_FragColor=vec4(.018,.006,.020,1.);
      #include <colorspace_fragment>
    }`
});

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
    mesh.add(new T.Mesh(mesh.geometry,inkPass));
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

// Printed badges on the enamel. Ink, cream and gold are shared between the
// designs. These paths are rasterised once; the marks travel with their plates.
const ink='#321c31', bone='#fff3c9', butter='#ffca44', cherry='#e63825';
function emblem(ctx) {
  function stroke(path,col,width){
    ctx.strokeStyle=col; ctx.lineWidth=width; ctx.stroke(new Path2D(path));
  }
  function paint(path,col,width=0){
    ctx.fillStyle=col; ctx.fill(new Path2D(path));
    if(width)stroke(path,ink,width);
  }
  function dot(x,y,r,col){
    ctx.fillStyle=col; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill();
  }
  function star(x,y,r,col){
    ctx.save();ctx.translate(x,y);ctx.scale(r,r);
    paint('M0 -1 Q.1 -.1 1 0 Q.1 .1 0 1 Q-.1 .1 -1 0 Q-.1 -.1 0 -1',col);
    ctx.restore();
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  return {stroke,paint,dot,star};
}
function gull(ctx){
  // Windswept gull with a crooked grin, flying in front of racing stripes.
  const {paint,dot,star,stroke}=emblem(ctx);
  ctx.scale(1.05,1);
  paint('M26 51 H478 L420 80 H26Z M23 92 H410 L372 113 H23Z M37 124 H331 L292 141 H37Z',bone);
  ctx.translate(27,0);
  dot(189,95,92,ink);dot(189,95,84,'#008779');
  const head='M118 103 C102 28 199 -3 258 39 Q275 43 304 23 Q301 46 281 55 Q316 56 332 45 Q324 73 288 76 Q301 83 318 81 Q306 99 266 99 Q266 131 282 145 Q261 139 241 127 Q223 154 204 162 Q183 183 135 164 Z';
  paint(head,bone,9);
  paint('M241 90 Q254 127 261 130 L239 117 Q224 150 194 155 Q222 136 216 110Z','#e7a060');
  // Open bill, black mouth, pink tongue.
  paint('M51 137 Q54 112 108 91 Q136 79 174 103 L205 102 Q189 119 177 145 Q173 185 128 177 Q127 159 149 142 Q90 137 51 149Z',butter,8);
  paint('M120 133 Q164 133 203 103 Q172 138 170 150 Q141 169 135 163 L155 141Z',ink);
  paint('M143 157 Q149 143 167 144 L158 154Z','#ff5360');
  stroke('M69 126 Q87 112 107 109',bone,6);
  dot(137,113,5,ink);
  paint('M92 64 L165 53 L179 57 L284 39 L285 56 L262 62 Q248 103 220 107 Q188 111 174 77 L162 75 Q158 101 136 101 Q115 102 105 81 L93 81Z',ink);
  paint('M114 72 L140 67 L122 85Z M192 70 L229 62 L204 90Z', '#79f6dc');
  star(243,63,17,bone);star(72,73,25,butter);star(303,114,19,butter);
}
function eclipse(ctx){
  const {paint,dot,star,stroke}=emblem(ctx);
  ctx.scale(1,.97);
  const orbit='M203 55 C-35 113 -46 223 280 146 C484 98 509 3 322 42';
  dot(237,96,93,ink);dot(237,96,84,'#e47193');dot(256,77,63,ink);
  star(258,65,41,butter);star(297,98,17,bone);
  stroke(orbit,ink,39);stroke(orbit,butter,23);stroke(orbit,bone,8);
  star(128,49,26,bone);star(388,149,36,butter);star(427,133,13,bone);
}
function shark(ctx){
  const {paint,dot,stroke}=emblem(ctx);
  paint('M22 64 Q170 89 461 16 Q418 139 327 165 Q210 199 22 64Z',cherry,12);
  paint('M42 73 Q172 91 442 30 Q341 202 42 73Z',ink);
  paint('M52 72 Q245 81 442 30 L394 80 L381 55 L329 102 L317 70 L271 110 L257 75 L220 109 L198 83 L174 101 L141 78 L121 94Z',bone);
  paint('M115 113 L175 124 L189 111 L235 134 L254 115 L281 129 L311 107 L326 119 L358 88 L372 98 L410 67 Q333 208 115 113Z',bone);
  paint('M71 13 Q97 53 198 30 Q153 82 96 53Z',bone,9);
  dot(137,42,15,ink);
  stroke('M245 28 L320 15 M272 42 L327 31',ink,8);
}
function rubberDuck(ctx){
  const {paint,dot,star,stroke}=emblem(ctx);
  paint('M27 81 H466 L443 102 H21Z M32 114 H410 L384 132 H41Z M49 142 H360 L326 154 H67Z','#ffd653');
  ctx.translate(47,-1);
  const shape='M94 111 C60 63 98 10 151 10 Q235 8 222 97 Q282 99 320 61 C335 99 312 170 261 180 L128 180 Q83 151 94 111Z';
  stroke(shape,bone,20);
  paint(shape,butter,9);
  paint('M94 96 Q74 103 57 91 Q53 100 61 108 L51 110 Q60 134 107 123Z',cherry,8);
  dot(133,76,15,ink); dot(137,71,5,bone);
  stroke('M108 45 Q142 16 179 36',bone,9);
  paint('M164 131 C188 114 242 120 265 108 Q257 163 178 154Z','#ed852d',7);
  star(324,39,30,bone);star(357,92,19,bone);
}
function pop(ctx) {
  ctx.save();
  ctx.translate(256,96);
  ctx.strokeStyle='#2d1b32'; ctx.fillStyle='#ff471c'; ctx.lineWidth=8;
  ctx.beginPath();
  iter(26,(a,i)=>ctx.lineTo(cos(a)*(i%2?174:238),sin(a)*(i%2?63:92)));
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.transform(1,-.059,-.19,1,0,0);
  ctx.font='900 107px Arial,sans-serif';ctx.textAlign='center';
  ctx.lineWidth=16; ctx.fillStyle='#fff9d8';
  ctx.strokeText('BOOM!',0,37);ctx.fillText('BOOM!',0,37);
  ctx.restore();
}
function caution(ctx) {
  ctx.fillStyle = '#361e32';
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

// A static navigational chart under a shader-driven radar sweep. Only time
// and pulse intensity change, so the display needs no texture uploads in play.
function orbitalDisplay(uniforms) {
  const page=document.createElement('canvas');
  page.width=768; page.height=416;
  const c=page.getContext('2d');
  c.fillStyle='#321a2e'; c.fillRect(0,0,768,416);
  c.fillStyle='#083e39'; c.fillRect(0,0,528,416);
  c.save();
  c.beginPath(); c.rect(0,0,528,416); c.clip();
  c.translate(264,208); c.rotate(.37);
  // A waterfront, diagonal boulevard and bright outlines of city blocks.
  const lots=[
    [-4,-2,2,1],[-4,-1,1,1],[-3,-1,1,1],[-5,1,2,2],[-3,1,1,2],
    [-2,-4,1,2],[-2,-2,1,1],[-2,-1,1,1],[-2,1,1,1],[-2,2,1,1],
    [-1,-4,1,1],[-1,-3,1,2],[-1,-1,1,1],[-1,1,1,2],
    [0,-5,2,1],[0,-4,2,2],[0,-2,1,1],[1,-2,1,1],[0,-1,2,1],
    [0,1,1,1],[0,2,2,2],[1,1,1,1],[2,1,1,2],[2,-3,1,3],[3,-3,2,3],
    [3,1,2,2],[3,3,2,1],[4,-4,1,1]
  ];
  for(const [x,y,w,h] of lots){
    c.fillStyle='#0d7969'; c.strokeStyle='#48ab78'; c.lineWidth=2;
    c.fillRect(x*59+4,y*59+4,w*59-8,h*59-8);
    c.strokeRect(x*59+4,y*59+4,w*59-8,h*59-8);
  }
  c.restore();
  c.lineWidth=1.5; c.strokeStyle='#68f3ff36';
  for(let i=0;i<18;i++){
    c.beginPath(); c.moveTo(i*32+8,0); c.lineTo(i*32+8,416); c.stroke();
    c.beginPath(); c.moveTo(0,i*32+16); c.lineTo(528,i*32+16); c.stroke();
  }
  c.strokeStyle='#6dffe7'; c.lineWidth=3;
  for(const r of [78,132,174]){
    c.beginPath(); c.arc(264,208,r,0,TAU); c.stroke();
    c.setLineDash([6,7]);
  }
  c.setLineDash([]);
  c.translate(264,208);
  for(let i=0;i<4;i++){
    c.rotate(PI/2); c.fillStyle='#a5fff0'; c.fillRect(-2,56,4,144);
    c.fillStyle='#26ffba'; c.fillRect(-5,93,10,26);
  }
  c.setTransform(1,0,0,1,0,0);
  for(const [x,y] of [[15,15],[513,15],[15,401],[513,401]]){
    c.fillStyle='#cffff5';c.fillRect(x,y,x>264?-33:33,y>208?-5:5);
    c.fillRect(x,y,x>264?-5:5,y>208?-33:33);
  }
  c.fillStyle='#31dcd8'; c.fillRect(536,0,3,416);
  c.fillStyle='#0a4d3e'; c.fillRect(550,12,206,392);
  c.textAlign='center'; c.fillStyle='#fff5cd';
  c.font='900 45px Arial, sans-serif'; c.fillText('ORBIT',654,68);
  // Paired solar panels and transmitter.
  c.save(); c.translate(652,165); c.rotate(-.53);
  c.fillStyle='#9fffee'; c.fillRect(-24,-21,48,42); c.fillRect(-65,-5,130,10);
  for(const s of [-1,1]) {
    c.fillStyle='#b6faad'; c.fillRect(37*s,-31,47*s,62);
    c.fillStyle='#0a6179'; c.fillRect(57*s,-31,4*s,62); c.fillRect(37*s,-2,47*s,4);
  }
  c.fillStyle='#ff9156';
  c.beginPath(); c.arc(0,31,26,0,PI); c.fill();
  c.fillRect(-3,48,6,18); c.fillRect(-7,62,14,9);
  c.restore();
  c.fillStyle='#55ffe0'; c.font='900 36px Arial, sans-serif'; c.fillText('LINK',655,301);
  c.fillStyle='#321a2e'; c.fillRect(565,319,177,70);
  const chart=new T.CanvasTexture(page);
  chart.anisotropy=4;
  const glass=new T.ShaderMaterial({
    uniforms:{chart:{value:chart},clock:uniforms.clock,boost:uniforms.boost},
    vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform sampler2D chart;
      uniform float clock,boost;
      void main(){
        vec3 col=texture2D(chart,st).rgb;
        vec2 p=st*vec2(768.,416.)-vec2(264.,208.);
        if(p.x<264.){
          float r=length(p);
          float angle=mod(atan(p.y,p.x)+clock*2.7,6.283185);
          float sweep=exp(-angle*1.65)*(1.-smoothstep(161.,194.,r));
          float wave=abs(r-mod(clock*108.,168.));
          col+=vec3(.02,.84,.42)*(sweep+.33*(1.-smoothstep(0.,6.,wave)));
          float target=max(abs(p.x),abs(p.y));
          float cross=1.-smoothstep(4.,8.,min(abs(p.x),abs(p.y)));
          float lock=1.-smoothstep(1.,6.,abs(target-38.+11.*boost));
          col=mix(col,vec3(1.,.72,.09),max(lock,cross*(1.-smoothstep(18.,23.,target))));
          col+=vec3(1.,.62,.24)*exp(-r*.036)*(.85+.35*sin(clock*7.));
        }else if(p.y< -124.&&p.y> -180.&&p.x>310.&&p.x<472.){
          float b=(p.x-310.)/27.;
          if(fract(b)<.76)col=mix(vec3(.13,.41,.42),vec3(.16,1.,.66),step(floor(b),4.8+.65*sin(clock*5.)));
        }
        col*=.94+.06*sin(st.y*407.+clock*8.);
        col+=vec3(.06,.22,.21)*pow(max(0.,cos(st.x*4.+st.y*2.+clock)),35.);
        gl_FragColor=vec4(pow(col,vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`
  });
  const face=new T.Mesh(new T.PlaneGeometry(1.954,1.058),glass);
  face.position.set(-.043,0,.03);
  return face;
}

// Camera-facing energy strokes are sized in hand space, so the arcs tighten
// with the glove as it travels away from the player on the forward swing.
function knuckleSparks(uniforms){
  const vertices=[],bits=[],triangles=[];
  const ribbon=(angle,kind,points)=>{
    const start=vertices.length/3;
    for(const [x,y,w] of points){
      const k=vertices.length/3;
      vertices.push(x-w,y,-1,x+w,y,1);
      bits.push(angle,kind,angle,kind);
      if(k>start)triangles.push(k-2,k-1,k,k-1,k+1,k);
    }
  };
  iter(8,a=>{
    ribbon(a,0,[[.066,.79,0],[-.079,1.08,.059],[.104,1.159,.069],[-.071,1.445,0]]);
    ribbon(a+.45,1,[[0,-.116,0],[0,-.03,.024],[0,0,.074],[0,.03,.024],[0,.116,0]]);
  });
  iter(14,(a,i)=>ribbon(a,2,[[0,.95,0],[.052,1.5,.034],[.31,2.1+.98*(i%3),0]]));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('stroke',new T.Float32BufferAttribute(bits,2));
  g.setIndex(triangles);
  const m=new T.ShaderMaterial({
    uniforms:{clock:uniforms.clock,boost:uniforms.boost,drive:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec2 stroke;
      uniform float clock, boost, drive;
      varying float line,shine;
      void main(){
        float a=stroke.x;
        float flicker=.5+.5*sin(a*15.+clock*14.);
        float charge=smoothstep(.22,.96,boost);
        float sparks=smoothstep(.72,1.,boost);
        vec2 p=position.xy;
        if(stroke.y>1.5){
          a+=drive*.38;
          p.y=mix(.95,p.y,drive);
          shine=drive*(.4+.55*flicker);
        }else if(stroke.y>.5){
          a-=clock*1.72;
          p=p*(.73+.52*flicker);
          p.y+=1.13+.21*flicker;
          shine=max(sparks,drive)*(.61+.39*flicker);
        }else{
          a+=.79*clock;
          p.y=.81+(p.y-.81)*charge*(.71+.31*flicker);
          shine=charge*(.64+.36*flicker);
        }
        line=position.z;
        vec4 mv=modelViewMatrix[3];
        mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*p;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float line,shine;
      void main(){
        vec3 color=mix(vec3(1.,.98,.63),vec3(1.,.285,.015),smoothstep(.42,.82,abs(line)));
        color=mix(color,vec3(.135,.021,.036),smoothstep(.77,1.,abs(line)));
        gl_FragColor=vec4(color,shine);
        #include <colorspace_fragment>
      }`
  });
  m.forceSinglePass=true;
  const mesh=new T.Mesh(g,m);
  mesh.renderOrder=2;
  return mesh;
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
    if(index===3) this.saw();
    if(index===4) this.meteor();
    if(index===5) this.glove();
    if(index===WRIST) this.wrist();
    else if(index===7) this.bazooka();
    else if(index===6) this.haymaker();
    else this.body.band(4.21,5.97,.587,rubber,.017);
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
    return s;
  }
  // Chamfered telemetry module with inset luminous status bars.
  meter(a,z,r) {
    const b = this.body;
    const phi=-.57;
    const face = (x,y,w,h,d,f,c,bevel=.012,gloss) =>
      b.panel(a,r+y*cos(phi)-f*sin(phi),z+y*sin(phi)+f*cos(phi),
        w,h,d,c,bevel,x,phi,gloss);
    face(0,0,.59,.312,.40,0,rubber,.055);
    face(0,0,.54,.27,.25,.112,amber,.045);
    face(0,0,.50,.236,.22,.141,black,.029);
    face(0,0,.44,.187,.055,.228,0x27192a,.018,.12);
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
    const c=this.index===1?rubber:ceramic;
    b.panel(a,r+.072,z+.335,.455,.004,.046,c,0);
    b.panel(a,r+.072,z+.254,.455,.004,.067,this.index===0?amber:c,0);
    const decal=[gull,pop,eclipse][this.index];
    label(this.group,a,r+.074,z-.105,.657,.399,decal);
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
    b.band(.498,.577,.447,ceramic,.013);
    b.band(.575,.635,.422,this.color,.009,0,-1.25);
    b.band(.637,.73,.407,casing,.017);
    iter(10,a=>{
      b.panel(a,.435,.346,.215,.059,.30,lacquer,.025);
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
    b.band(1.961,3.98,.543,red,.063);
    b.band(1.996,2.088,.553,black,.014);
    b.band(2.023,2.061,.554,this.hot,.006,0,-1.1);
    b.band(2.116,2.208,.563,black,.011);
    iter(8,a=>{
      b.panel(a,.551,2.196,.294,.105,.156,amber,.021);
      b.panel(a,.548,2.672,.37,.09,.743,rubber,.018);
    });
    this.jacket(1.27,2.827,.583,lacquer);
    this.jacket(-1.27,2.827,.583,lacquer);
    b.panel(.326,.531,2.87,.612,.282,1.165,red,.045);
    b.panel(.326,.645,2.91,.558,.139,1.07,ceramic,.033);
    b.panel(.326,.718,2.93,.435,.039,.873,red,.016);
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
    b.band(3.382,3.519,.586,ceramic,.022);
    b.band(3.511,3.635,.58,black,.017);
    b.band(3.543,3.589,.594,this.hot,.006,0,-1);
    b.band(3.637,4.27,.664,rubber,.074);
    b.band(3.647,3.74,.671,red,.015);
    b.band(3.738,3.784,.671,amber,.01);
    iter(12,a=>{
      b.panel(a,.651,3.946,.308,.085,.434,red,.023);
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
      ctx.strokeStyle='#361e32'; ctx.lineWidth=11; ctx.lineCap='round';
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
  // Changing the upgrade at the shop swaps the enamel on the existing
  // meshes. No second rig, and no new shader branch on the ordinary tools.
  supermassive(enabled){
    if(!!this.mega===enabled)return;
    this.mega=enabled;
    if(!this.eventHorizon){
      const palette=new Map([[grape,0xf19a23],[ceramic,0x54295d],[steel,0xe68c32],
        [this.hot,0xffdb70],[this.color,0xfe5429],[casing,0x4b2757]]);
      this.livery=[];
      this.group.traverse(mesh=>{
        if(mesh.material!==this.mat)return;
        const regular=mesh.geometry.getAttribute('finish'),gilt=regular.clone();
        for(let i=0;i<regular.count;i++){
          const c=(Math.round(regular.getX(i)*255)<<16)|
            (Math.round(regular.getY(i)*255)<<8)|Math.round(regular.getZ(i)*255);
          const paint=palette.get(c);
          if(paint)gilt.setXYZ(i,(paint>>16)/255,(paint>>8&255)/255,(paint&255)/255);
        }
        this.livery.push({geometry:mesh.geometry,regular,gilt});
      });
      // Match the tiny captive singularity to the one it will launch.
      this.eventHorizon=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
        uniforms:{clock:this.mat.uniforms.clock},depthWrite:false,transparent:true,
        premultipliedAlpha:true,toneMapped:false,
        vertexShader:`
          varying vec2 p;
          varying float phase;
          uniform float clock;
          void main(){
            p=position.xy;phase=fract(clock*.238);
            float a=.31+.076*sin(clock*1.67);
            vec4 v=modelViewMatrix[3];
            v.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*p*(1.59+.035*sin(clock*6.));
            gl_Position=projectionMatrix*v;
          }`,
        fragmentShader:'uniform float clock;\n'+diskFs
      }));
      this.eventHorizon.position.set(0,.068,-.273);
      this.group.add(this.eventHorizon);
    }
    for(const {geometry,regular,gilt} of this.livery)geometry.setAttribute('finish',enabled?gilt:regular);
    this.eventHorizon.visible=enabled;
    this.spin.visible=!enabled;
    for(const hoop of this.orbits){
      hoop.scale.setScalar(enabled?1.49:1);
      hoop.position.set(0,enabled?.068:0,enabled?-.122:.704);
    }
    for(const {s} of this.flares)s.material.color.setHex(enabled?0xff7c25:this.color);
    this.mat.uniforms.tint.value.setHex(enabled?0xff7c25:this.color).convertLinearToSRGB();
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
    b.panel(.306,.776,2.971,.487,.117,.721,grape,.038);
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
  saw() {
    // Suspended lime rotor, with a different tooth colour on each face.
    const b=this.body, s=this.rotor, lime=0xc3dc33;
    const disc=new T.Shape();
    const arc=(a,r)=>disc.lineTo(cos(a)*r,sin(a)*r);
    disc.moveTo(.684,0);
    iter(15,a=>{
      arc(a+.019,.705); arc(a+.04,.904);
      arc(a+.248,.78); arc(a+.333,.695);
    });
    disc.closePath();
    const plate=(d,bevel,c,shine) => {
      const g=new T.ExtrudeGeometry(disc,{depth:d,bevelEnabled:true,bevelSegments:1,
        bevelSize:bevel,bevelThickness:bevel});
      s.put(g.translate(0,0,-.5*d),c,shine);
    };
    plate(.033,.016,this.hot,-1.03);
    plate(.091,.001,rim,1);
    s.band(.04,.071,.694,this.color,.01,0,-1.14,45);
    s.band(.07,.096,.621,casing,.013,0,.79,45);
    s.band(.09,.113,.491,rubber,.006);
    s.band(.11,.125,.402,this.hot,.008,0,-1.16);
    s.band(.12,.174,.322,steel,.025,0,.82,10);
    s.band(.161,.195,.221,lime,.013,0,.22,10);
    s.band(.19,.212,.133,black,.012,0,.28,6);
    iter(12,(a,i)=>{
      s.panel(a,.548,.096,.043,.125,.023, i%3 ? black : this.hot,.006,0,0, i%3 ? .15 : -1.02);
      if(i%2===0)s.panel(a,.277,.17,.038,.057,.014,black,0);
    });
    this.rimGlow=this.halo(0,0,0,.735,.44);
    this.coreGlow=this.halo(0,0,0,.806,.37);
    // Flat feed bed and twin rails leave the spinning face exposed.
    b.panel(0,-.231,1.577,1.16,.19,1.905,rubber,.064);
    b.panel(0,-.16,1.429,1.033,.136,1.837,steel,.033);
    for(const side of [-1,1]) {
      b.panel(0,-.193,1.53,.174,.22,1.66,lime,.039,side*.56);
      b.panel(0,-.097,1.634,.128,.077,1.36,black,.016,side*.573);
      b.panel(0,-.062,1.635,.063,.023,1.24,this.hot,.005,side*.573,0,-1);
      b.panel(0,.003,2.14,.268,.333,1.074,casing,.04,side*.55);
      b.panel(0,.145,2.143,.223,.126,.953,lime,.026,side*.55);
      for(let i=0;i<5;i++)b.panel(0,.207,1.875+i*.111,.164,.015,.05,rubber,.005,side*.55);
      b.lug(0,.206,2.48,.039,side*.55);
    }
    b.panel(0,-.04,2.95,1.154,.827,1.79,black,.093);
    b.panel(0,.168,2.784,1.039,.468,1.27,casing,.079);
    b.panel(0,.411,2.793,.855,.155,1.19,lime,.056);
    b.panel(0,.481,2.761,.649,.064,.888,rubber,.024);
    b.panel(0,.509,2.779,.52,.028,.75,black,.008);
    // Three bright arrows point down the track.
    for(let i=0;i<3;i++) for(const side of [-1,1]) {
      const chevron=bevelPanel(.259,.027,.114,.012)
        .rotateY(-side*.48).translate(side*.105,.536,2.536+i*.217);
      b.put(chevron,this.hot,-10-i*2);
    }
    for(const side of [-1,1]) {
      b.panel(0,.331,2.958,.192,.33,1.375,steel,.049,side*.523);
      b.panel(0,.448,2.953,.162,.125,1.351,rubber,.027,side*.523);
      b.panel(0,.512,2.904,.065,.016,1.077,lime,.008,side*.523,0,-1.08);
    }
    const a=PI/2;
    b.panel(a,.565,3.051,.586,.172,1.442,lime,.046);
    b.panel(a,.646,2.931,.478,.09,.718,0xffd24a,.026);
    label(this.group,a,.695,2.931,.672,.386,shark);
    for(let i=0;i<4;i++) b.panel(a,.655,3.344+.09*i,.381,.015,.041,rubber,.005);
    for(const z of [2.431,3.69]) for(const x of [-.207,.207]) b.lug(a,.652,z,.028,x);
    b.panel(0,0,3.994,1.305,1.084,.771,casing,.08);
    b.panel(0,0,3.855,1.343,1.104,.219,rubber,.028);
    b.panel(0,0,3.851,1.354,1.115,.103,lime,.017);
    b.panel(0,0,4.124,1.356,1.191,.32,black,.061);
    this.halo(0,.614,2.824,.649,.26);
  }
  meteor() {
    const b=this.body, s=this.rotor, coral=0xfe4c2b, lava=0x91213a, bronze=0xffb839;
    // A faceted sunstone with a hot interior and a cloud of drifting fragments.
    const stone=(r,h)=>{
      const g=new T.OctahedronGeometry(r,0);
      // Corners share ink contours across all four adjoining facets.
      g.attributes.normal.copy(g.attributes.position);
      g.normalizeNormals();
      return g.scale(1,h,1);
    };
    s.put(stone(.493,1.78),coral,-40);
    iter(6,(a,i)=>{
      const x=.658*cos(a),z=.658*sin(a);
      s.put(stone(.062+i%3*.034,1.52).rotateZ(.33*cos(a*3))
        .translate(x,.335*sin(a*2),z),i%2 ? this.hot : coral,-1.22);
    });
    this.coreGlow=this.halo(0,0,0,1.683,.48);
    this.rimGlow=this.halo(0,0,0,.814,.43);
    // Crown prongs frame the crystal without covering the centre.
    b.band(1.509,1.711,.431,black,.037);
    b.band(1.525,1.585,.452,this.hot,.013,0,-1.17);
    b.band(1.696,1.934,.51,lava,.066);
    b.band(1.761,1.823,.542,bronze,.013);
    b.band(1.906,3.793,.497,black,.028);
    iter(5,a=>{
      a+=.264;
      b.panel(a,.484,1.794,.305,.236,.633,coral,.047,0,.176);
      b.panel(a,.611,1.727,.167,.089,.549,bronze,.019,0,.176,.78);
      b.panel(a,.662,1.737,.084,.013,.316,lava,.006,0,.176);
      const shard=new T.ConeGeometry(.166,.788,4)
        .rotateX(-1.25).translate(0,.669,1.195).rotateZ(a);
      b.put(shard,bronze,.91);
    });
    b.band(2.072,2.321,.488,this.color,.023,0,-1.08);
    b.band(2.137,2.208,.511,this.hot,.008,0,-1.21);
    b.band(2.331,3.547,.54,lava,.022);
    iter(8,a=>{
      a+=.308;
      b.panel(a,.546,2.914,.415,.13,1.146,coral,.042);
      b.panel(a,.572,2.932,.239,.14,.903,lava,.028);
      b.panel(a,.648,2.934,.051,.022,.788,this.hot,.008,0,0,-1.02);
      b.panel(a,.562,2.36,.281,.115,.118,bronze,.018);
      b.panel(a,.566,3.461,.284,.119,.105,bronze,.017);
    });
    // Brass sun medallion and floating jewel.
    const dial=new Parts(this.group,this.mat);
    dial.band(-.12,.024,.432,black,.035,0,.29,12);
    dial.band(.013,.079,.4,bronze,.013,0,.72,12);
    dial.band(.074,.105,.339,lava,.01);
    dial.band(.087,.132,.208,rubber,.012);
    dial.band(.119,.143,.183,this.hot,.006,0,-1.11);
    dial.put(stone(.163,1).scale(1,1,.793).translate(0,0,.15),coral,-40);
    iter(12,(a,i)=>{
      dial.panel(a,.272,.114,i%3 ? .037 : .088,.097,.027,i%3?bronze:this.hot,.009,0,0,i%3?.62:-1.07);
    });
    const plate=dial.finish();
    plate.rotation.set(-PI/2,0,.17);
    plate.rotateOnWorldAxis(new T.Vector3(0,0,1),.622);
    plate.position.set(-.37,.52,2.895);
    this.halo(.622,.893,2.926,.721,.37);
    b.band(3.49,3.817,.572,casing,.026);
    b.band(3.513,3.631,.588,bronze,.018);
    b.band(3.676,3.754,.584,this.color,.016,0,-1.13);
    b.band(3.795,4.303,.655,lava,.042);
    iter(10,a=>{
      b.panel(a,.638,4.067,.337,.096,.418,rubber,.034);
      b.panel(a,.681,4.057,.127,.022,.373,bronze,.009);
    });
  }
  glove() {
    const b=this.body, s=this.rotor, teal=lagoon;
    this.claws=[];
    // Three fingers hinge inward independently around a floating field cage.
    iter(3,(a,i)=>{
      a-=.19;
      const f=new Parts(this.group,this.mat);
      f.panel(0,.15,-.345,.322,.259,.897,rubber,.049,0,.419);
      f.panel(0,.231,-.363,.352,.235,.651,i===0?teal:ceramic,.035,0,.419);
      f.panel(0,.348,-.374,.199,.058,.489,red,.016,0,.419);
      f.panel(0,.379,-.37,.072,.028,.362,this.hot,.008,0,.419,-1.06);
      // Circular knuckles with dark axles and paired mint lights.
      for(const [x,r,c] of [[.33,.193,black],[.376,.138,steel],[.402,.095,teal],[.41,.054,this.hot]]){
        f.put(new T.CylinderGeometry(r,r,x,10).rotateZ(PI/2)
          .translate(0,.324,-.781),c,c===this.hot?-1.24:null);
      }
      f.panel(0,.248,-1.031,.289,.24,.579,teal,.039,0,-.318);
      f.panel(0,.353,-1.024,.199,.068,.313,ceramic,.023,0,-.318);
      f.panel(0,.144,-1.031,.244,.034,.39,this.hot,.009,0,-.318,-1);
      f.panel(0,.068,-1.385,.201,.202,.361,casing,.032,0,-.796);
      f.panel(0,-.012,-1.454,.195,.175,.192,this.hot,.029,0,-.796,-1.1);
      const joint=f.finish();
      joint.position.set(-.409*sin(a),.409*cos(a),1.751);
      this.claws.push({joint,a});
      this.halo(a,.49,.28,.59,.35);
      b.panel(a,.468,1.834,.423,.244,.569,rubber,.041);
      b.panel(a,.591,1.856,.276,.089,.432,teal,.029);
      b.lug(a,.638,1.866,.056);
    });
    s.put(new T.IcosahedronGeometry(.153,1),this.hot,-1.31);
    s.put(new T.TorusGeometry(.292,.016,6,24),this.color,-1.17);
    s.put(new T.TorusGeometry(.249,.011,5,21).rotateX(1.32),this.hot,-1.13);
    this.halo(0,.021,.748,1.042,.53);
    b.band(1.43,1.787,.399,this.color,.023,0,-.9);
    b.band(1.772,2.178,.47,casing,.042);
    b.band(2.096,2.221,.564,black,.023);
    b.band(2.215,2.625,.436,rubber,.026);
    for(let i=0;i<4;i++) b.band(2.259+i*.101,2.322+i*.101,.471,steel,.011);
    b.band(2.612,4.363,.519,black,.031);
    b.band(2.628,2.753,.561,teal,.021);
    b.band(2.672,2.717,.576,this.hot,.008,0,-1.12);
    // Armoured cuff with a lit capacitive strip and two braided leads.
    iter(6,a=>{
      a+=.387;
      b.panel(a,.501,3.356,.519,.219,1.131,ceramic,.047);
      b.panel(a,.611,3.71,.499,.016,.063,red,.006);
      b.panel(a,.611,3.795,.49,.016,.054,amber,.006);
      const z=Math.abs(a-1.434)<.01 ? 3.586 : 2.961;
      for(const x of [-.151,.151])b.lug(a,.613,z,.038,x);
    });
    for(const a of [.887,1.937]) {
      const pts=[];
      for(let j=0;j<=10;j++) {
        const r=.476+.193*sin(PI*j/10);
        pts.push(new T.Vector3(-sin(a)*r,cos(a)*r,1.917+j*.113));
      }
      b.put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),14,.057,8),teal,.61);
    }
    const a=.387;
    b.panel(a,.608,3.285,.464,.133,.691,teal,.038);
    b.panel(a,.673,3.288,.376,.047,.571,black,.023);
    for(let i=0;i<5;i++) b.panel(a,.697,3.102+i*.093,.283,.029,.048,this.hot,.006,0,0,-10-i);
    b.panel(1.434,.617,3.173,.448,.021,.649,teal,.01,.025);
    label(this.group,1.434,.631,3.173,.614,.409,rubberDuck,.025);
    b.band(3.948,4.017,.647,teal,.011);
    b.band(4.036,4.342,.671,teal,.034);
    this.halo(.95,.582,2.704,.566,.36);
  }
  haymaker(){
    // The seams, stripes and badge all follow one padded, tapered shell.
    // The local Z axis runs from the knuckles back along the forearm.
    const b=this.body, s=this.rotor, oxblood=0x9d1830, tomato=0xfa2921, navy=0x372037;
    const rings=[
      [-.791,.005,.006,-.08],[-.738,.32,.28,-.057],[-.63,.628,.527,-.035],
      [-.38,.815,.696,0],[-.155,.919,.785,.047],[.075,.923,.791,.067],
      [.31,.888,.742,.098],[.56,.795,.654,.122],[.77,.717,.597,.126],
      [.95,.658,.56,.065],[1.046,.586,.535,.021],[1.08,.42,.404,0]
    ];
    const pow=x=>Math.sign(x)*Math.pow(Math.abs(x),.789);
    const point=(a,j,extra=0)=>{
      const [z,w,h,c]=rings[j];
      return new T.Vector3(-pow(sin(a))*(w+extra),pow(cos(a))*(h+extra)+c,z);
    };
    function pad(start,end,paint,gloss){
      const pos=[],idx=[],steps=40;
      for(let j=0;j<rings.length;j++){
        for(let i=0;i<=steps;i++){
          const v=point(start+i*(end-start)/steps,j);
          const k=pos.length/3, p=k-steps-1;
          pos.push(v.x,v.y,v.z);
          if(i&&j)idx.push(p-1,p,k-1,p,k,k-1);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setIndex(idx);g.computeVertexNormals();
      b.put(g,paint,gloss);
    }
    const pipe=(pts,r,c,gloss)=>b.put(new T.TubeGeometry(
      new T.CatmullRomCurve3(pts),pts.length*2,r,6),c,gloss);
    const seam=1.542;
    pad(-seam,seam,tomato,.52);
    pad(seam,TAU-seam,oxblood,.22);
    for(const side of [-1,1]) {
      pipe(rings.map((_,j)=>point(side*seam,j,.002)),.03,navy);
      pipe(rings.map((_,j)=>point(side*seam,j,.022)),.019,ceramic);
    }
    // A curled thumb tucked against the palm and an offset welt.
    const thumb=(x,y,z,rx,ry,rz,c,tilt)=>{
      b.put(new T.SphereGeometry(1,20,14).scale(rx,ry,rz)
        .rotateY(tilt).rotateX(-.118).translate(x,y,z),c,.44);
    };
    thumb(-.741,-.339,.337,.386,.421,.719,navy,.54);
    thumb(-.781,-.321,.34,.37,.398,.707,tomato,.54);
    const welt=[];
    for(let i=0;i<17;i++){
      const a=i/16*PI;
      welt.push(new T.Vector3(-.368*sin(a),.045,.707*cos(a))
        .applyEuler(new T.Euler(-.118,.54,0)).add(new T.Vector3(-.781,-.321,.34)));
    }
    pipe(welt,.019,ceramic);
    const print=new T.PlaneGeometry(1,1,24,7);
    const pos=print.attributes.position;
    for(let j=0;j<8;j++)for(let i=0;i<=24;i++){
      const v=point(1.40-i*2.52/24,j+3,.009);
      pos.setXYZ(25*j+i,v.x,v.y,v.z);
    }
    // Directly wrap the printed badge across the back of the hand.
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=512;
    const ctx=canvas.getContext('2d');
    ctx.scale(1.5,1.5);
    const {paint,stroke,star}=emblem(ctx);
    ctx.save();ctx.translate(69,43);ctx.scale(.71,.74);
    const burst='M63 193L138 149 80 114 172 114 163 43 219 85 266 17 282 86 378 34 347 108 447 124 369 166 432 220 332 207 336 291 273 242 202 303 205 232 105 273 140 210Z';
    stroke(burst,bone,20);
    paint(burst,butter,9);
    ctx.save();ctx.translate(-9,6);ctx.transform(1,-.12,-.12,1,25,11);
    const ko='M163 134H202V175L236 134H281L234 187 268 240H221L202 204V240H163Z M320 134Q373 134 373 186 Q373 240 320 240 Q267 240 267 186 Q267 134 320 134Z M320 164Q307 164 307 186Q307 210 320 210Q333 210 333 186Q333 164 320 164Z';
    ctx.save();ctx.translate(0,9);paint(ko,ink,13);ctx.restore();
    paint(ko,bone,11);
    ctx.restore();
    ctx.restore();
    // Distressed gold racing stripes either side of the logo.
    for(let i=0;i<2;i++){
      ctx.save();
      if(i){ctx.translate(512,0);ctx.scale(-1,1)}
      paint('M32 343L24 45L53 343Z',bone);
      paint('M60 343L50 138L79 343Z',butter);
      ctx.restore();
    }
    star(89,86,24,bone);star(119,52,9,bone);star(404,244,28,bone);
    const tex=new T.CanvasTexture(canvas);
    tex.anisotropy=4;tex.colorSpace=T.SRGBColorSpace;
    const patch=new T.Mesh(print,new T.MeshBasicMaterial({map:tex,transparent:true,
      depthWrite:false,toneMapped:false,side:T.DoubleSide}));
    this.group.add(patch);

    // Gilt wrist piping, a charge drum, and a ribbed sleeve.
    b.band(.922,1.135,.66,rubber,.065);
    b.band(1.005,1.119,.684,amber,.033);
    b.band(1.115,1.875,.648,navy,.04);
    b.band(1.132,1.736,.659,ceramic,.043);
    b.band(1.206,1.246,.665,tomato,.011);
    b.band(1.283,1.337,.665,tomato,.01);
    b.band(1.735,1.815,.688,gold,.021);
    b.band(1.82,2.284,.493,black,.023);
    b.band(2.21,2.287,.61,amber,.018);
    b.band(2.264,2.875,.573,oxblood,.053);
    b.band(2.811,2.99,.58,black,.033);
    b.band(2.94,7.838,.545,navy,.021);
    for(let i=0;i<8;i++){
      const z=2.936+i*.234;
      b.band(z,z+.182,.574,i%3===0?casing:rubber,.058);
    }
    // Five embossed brass windows light up individually as the punch winds up.
    for(let i=0;i<5;i++){
      const a=.67-(i-2)*.325;
      b.panel(a,.662,1.46,.21,.115,.47,navy,.036);
      b.panel(a,.711,1.46,.159,.079,.394,amber,.021);
      b.panel(a,.755,1.46,.115,.028,.304,0xffca44,.01,0,0,-60-i);
    }
    for(const a of [-.335,1.675]){
      b.panel(a,.656,1.46,.292,.112,.515,tomato,.039);
      b.lug(a,.713,1.46,.092);
    }
    for(const a of [.28,1.53]){
      b.panel(a,.554,4.717,.193,.055,3.407,black,.026);
      b.panel(a,.585,4.675,.113,.028,3.229,tomato,.013);
      b.panel(a,.599,3.869,.037,.019,1.229,amber,.007);
    }
    iter(9,a=>{
      b.panel(a,.552,2.565,.32,.131,.461,navy,.04);
      b.panel(a,.61,2.56,.207,.064,.38,tomato,.022);
      b.lug(a,.642,2.61,.043);
    });
    s.band(1.873,2.144,.568,amber,.031,.485);
    iter(12,a=>{
      s.panel(a,.561,2.01,.167,.093,.245,navy,.028);
      s.panel(a,.613,2.01,.097,.022,.171,this.hot,.008,0,0,-1);
    });
    this.sparks=knuckleSparks(this.mat.uniforms);
    this.group.add(this.sparks);
    this.halo(.18,.759,1.47,.815,.18);
    this.halo(1.2,.72,1.47,.815,.18);
  }
  wrist(){
    const b=this.body, s=this.rotor, navy=0x422535, enamel=0xeb4528, flame=0xa6202e, mint=0x72ffb9;
    // The local X axis follows the forearm. The glass sits at Z=0.
    const knuckles=new Parts(this.group,this.mat);
    const panel=(part,shift)=>(x,y,z,w,h,d,c,r=.021,shine,ry=0,rz=0)=>{
      const g=r?bevelPanel(w,h,d,r):new T.BoxGeometry(w,h,d);
      part.put(g.rotateY(ry).rotateZ(rz).translate(x-shift.x,y,z-shift.z),c,shine);
    };
    const hinge={x:2.41,z:-.831};
    const plate=panel(b,{x:0,z:0}), digit=panel(knuckles,hinge);
    plate(-2.31,0,-1.03,7.53,1.18,1.12,navy,.175);
    plate(-3.79,0,-1.04,4.76,1.344,1.219,ceramic,.19);
    for(const x of [-3.02,-2.83,-1.62,1.44]){
      plate(x,0,-1.04,.138,1.412,1.274,rubber,.05);
      plate(x,0,-1.04,.067,1.436,1.292,casing,.025);
    }
    plate(-2.56,0,-1.035,.308,1.417,1.272,enamel,.082);
    plate(-2.09,0,-.415,.808,.781,.125,navy,.062);
    for(let i=0;i<4;i++)plate(-2.33+.161*i,0,-.341,.069,.612,.018,amber,.004,.28,0,-.235);
    // Split straps pass behind the case and close with orange buckles.
    for(const side of [-1,1]){
      const x=side*1.056;
      plate(x,0,-1.017,.586,1.512,1.383,rubber,.113);
      plate(x,0,-1.025,.471,1.566,1.439,casing,.08);
      for(const y of [-.698,.698]){
        plate(x,y,-.643,.493,.215,.799,black,.049);
        plate(x,y,-.689,.31,.234,.543,enamel,.022);
        plate(x,y,-.763,.137,.242,.067,steel,.015);
      }
    }
    // Glove and folded fingers. The thumb curls around the lower edge.
    plate(1.604,0,-1.04,.348,1.383,1.162,flame,.083);
    plate(1.693,0,-1.024,.117,1.41,1.217,black,.038);
    plate(2.205,-.002,-1.041,1.319,1.462,.926,rubber,.182);
    plate(2.149,.048,-.599,.858,1.159,.209,navy,.092);
    plate(2.062,.084,-.487,.595,1.044,.117,enamel,.049);
    plate(2.044,.084,-.426,.477,.844,.062,ceramic,.036);
    plate(2.044,.084,-.385,.145,.612,.047,navy,.018);
    plate(2.044,.084,-.356,.067,.424,.018,mint,.005,-1.1);
    for(let i=0;i<4;i++){
      const y=-.532+i*.357, x=2.752+[.044,.12,.037,-.143][i];
      digit(x,y,-.918,.74,.336,.694,navy,.083);
      digit(x+.248,y,-1.27,.494,.313,.772,black,.098,.28,.282);
      digit(x-.023,y,-.574,.631,.305,.178,i?casing:enamel,.055);
      digit(x+.185,y,-.536,.206,.298,.186,i?steel:amber,.056,.56,.27);
      digit(x-.152,y,-.468,.159,.186,.047,rubber,.013);
      digit(x-.152,y,-.442,.063,.133,.018,i?rim:amber,.004);
    }
    this.fingers=knuckles.finish();
    this.fingers.position.set(hinge.x,0,hinge.z);
    plate(2.103,-.684,-.912,.877,.513,.602,navy,.101,.31,0,-.379);
    plate(2.441,-.849,-1.148,.613,.372,.708,rubber,.111,.24,.307,-.049);
    plate(2.083,-.815,-.656,.563,.272,.216,enamel,.061,.4,0,-.38);
    // Recessed display, white shock corners and a raised amber perimeter.
    plate(0,0,-.413,2.528,1.524,.611,black,.151);
    plate(0,0,-.267,2.636,1.687,.371,flame,.098);
    plate(0,0,-.159,2.61,1.61,.296,enamel,.079,.55);
    plate(-.043,0,-.072,2.122,1.206,.163,navy,.059);
    plate(-.043,0,.001,2.019,1.135,.045,black,.021);
    for(const x of [-1.144,1.144])for(const y of [-.665,.665]){
      plate(x,y,-.196,.41,.36,.484,ceramic,.081);
      plate(x,y,.045,.243,.217,.024,rim,.008);
      for(const [r,z,c] of [[.088,.068,black],[.061,.081,steel],[.027,.091,rubber]]){
        b.put(new T.CylinderGeometry(r,r,.017,6).rotateX(PI/2).translate(x,y,z),c);
      }
    }
    for(const y of [-.676,.676]){
      plate(-.038,y,-.029,1.795,.137,.072,enamel,.023,.34);
      plate(-.484,y,.01,.801,.122,.042,navy,.016);
      if(y>0){
        for(let i=0;i<5;i++)plate(-.78+.146*i,y,.034,.099,.063,.023,mint,.007,-10-i*1.2);
      }else{
        for(let i=0;i<7;i++)plate(-.791+.103*i,y,.037,.052,.11,.015,amber,.005,.35,0,-.38);
      }
    }
    for(let i=0;i<5;i++)plate(.315+.101*i,.675,.01,.045,.111,.024,rubber,.006,.2,0,-.27);
    plate(.573,-.676,.019,.459,.084,.031,black,.006);
    plate(.573,-.676,.041,.354,.047,.021,this.hot,.008,-1.1);
    plate(-1.322,0,-.171,.082,.871,.282,amber,.039);
    for(let i=0;i<6;i++)plate(-1.364,-.306+i*.122,-.153,.032,.072,.149,navy,.006);
    // Rubberised side keys, knurled dial and communication mast.
    for(let i=0;i<3;i++){
      const y=.306-i*.309;
      plate(-1.197,y,-.019,.18,.254,.14,navy,.032);
      plate(-1.197,y,.052,.108,.181,.036,i===0?red:steel,.011);
      plate(-1.197,y,.074,.042,.113,.016,i===0?amber:rim,.005,i===0?-10:.57);
    }
    plate(1.13,0,-.042,.277,.998,.191,navy,.052);
    for(const [r,z,c] of [[.167,.092,black],[.126,.138,amber],[.081,.17,casing],[.039,.191,this.hot]]){
      b.put(new T.CylinderGeometry(r,r,.064,12).rotateX(PI/2).translate(1.137,-.231,z),c,c===this.hot?-1.31:.52);
    }
    for(let i=0;i<3;i++)plate(1.127,.106+.111*i,.066,.148,.056,.029,i<2?mint:amber,.005,-10-i*2.7);
    plate(-.872,.814,-.302,.344,.291,.309,navy,.035);
    plate(-.871,.975,-.302,.217,.199,.228,steel,.029);
    plate(-.871,1.192,-.302,.139,.391,.142,rubber,.019);
    plate(-.871,1.364,-.302,.157,.109,.162,flame,.022);
    plate(-.871,1.424,-.302,.124,.084,.136,amber,.016,-11);
    plate(.584,.817,-.291,.621,.124,.201,black,.016);
    for(let i=0;i<4;i++)plate(.373+i*.14,.879,-.291,.103,.071,.177,steel,.014);
    this.group.add(orbitalDisplay(this.mat.uniforms));
    // The floating ring casts a faint cyan haze onto the chart below it.
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      s.put(new T.TorusGeometry(.343,.014,5,12,1.082).rotateZ(a+.244),this.hot,-1.08);
      s.panel(a,.341,0,.049,.097,.027,i%2?mint:amber,.008,0,0,-1.17);
    }
    s.put(new T.TorusGeometry(.171,.009,5,40),mint,-1.17);
    s.panel(.481,.347,.015,.057,.057,.049,ceramic,.008,0,0,-1.2);
    this.halo(0,0,.126,.953,.117).position.x=-.306;
    this.halo(0,0,.134,.386,.333).position.set(-.402,.681,.083);
  }
  bazooka(){
    const b=this.body, s=this.rotor;
    // A brass launch tube in hazard bands with a flared muzzle and blast cone.
    b.band(-.02,.3,.82,black,.06,.6);
    b.band(.05,.24,.85,amber,.03,.64,-1.05);
    b.band(.28,4.7,.62,amber,.05);
    for(const z of [.62,.86,1.1,4.05,4.29]) b.band(z,z+.12,.635,black,.02);
    for(const z of [1.9,3.55]) b.band(z,z+.16,.66,red,.02);
    iter(8,a=>b.panel(a+.2,.63,2.8,.15,.05,1.3,gold,.02));
    b.band(4.66,5.15,.7,black,.05,.48);
    b.band(5.1,5.5,.79,gold,.05,.55);
    // Sight, fore grip and pistol grip.
    b.panel(0,.78,1.5,.14,.24,.5,black,.04);
    b.panel(0,.9,1.5,.08,.06,.36,this.hot,.01,0,0,-1);
    b.panel(PI,.92,1.7,.26,.62,.34,rubber,.07);
    b.panel(PI,.98,3.3,.3,.78,.38,black,.08,0,.25);
    b.panel(PI,.7,3.3,.22,.2,.6,casing,.04);
    // A fat warhead wider than the tube sits in the muzzle until it is fired.
    s.band(-.1,.3,.5,black,.02);
    s.band(-.95,-.08,.98,red,.09);
    s.band(-.62,-.44,1.0,amber,.02);
    s.band(-.3,-.16,.995,black,.02);
    s.put(new T.ConeGeometry(.98,1.45,28,1,true).rotateX(-PI/2).translate(0,0,-1.67),red);
    s.put(new T.CylinderGeometry(.14,.2,.3,12).rotateX(-PI/2).translate(0,0,-2.5),black);
    // A side shield turned toward the player carries the namesake's portrait.
    const yaw=-.42,tilt=-.22,k=.86,center=new T.Vector3(-.96,.3,3.05);
    const plate=(w,h,d,c,bevel)=>b.put(bevelPanel(w*k,h*k,d,bevel).rotateX(tilt).rotateY(yaw)
      .translate(center.x,center.y,center.z),c);
    plate(1.0,1.14,.08,black,.04);
    plate(.92,1.06,.1,gold,.03);
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=600;
    const ctx=canvas.getContext('2d');
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    const photo=new Image();
    const paint=()=>{
      ctx.fillStyle=ink;ctx.fillRect(0,0,512,600);
      // Frame the head and shoulders rather than the whole photo.
      if(photo.complete&&photo.naturalWidth){
        const side=photo.naturalWidth*.8125;
        ctx.drawImage(photo,photo.naturalWidth*.094,0,side,side,10,10,492,492);
      }
      ctx.fillStyle=cherry;ctx.fillRect(0,506,512,94);
      ctx.fillStyle=butter;ctx.fillRect(0,506,512,8);
      ctx.font='72px "Lilita One", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.lineWidth=10;ctx.strokeStyle=ink;ctx.strokeText('BIJAN',256,558);
      ctx.fillStyle=bone;ctx.fillText('BIJAN',256,558);
      texture.needsUpdate=true;
    };
    photo.onload=paint;
    photo.src='/bijan.jpg';
    paint();
    document.fonts?.ready.then(paint);
    const portrait=new T.Mesh(new T.PlaneGeometry(.8*k,.94*k),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
    portrait.rotation.set(tilt,yaw,0,'YXZ');
    const normal=new T.Vector3(0,0,1).applyEuler(portrait.rotation);
    portrait.position.copy(center).addScaledVector(normal,.056);
    this.group.add(portrait);
    this.halo(0,0,-2.7,.9,.25);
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
    } else if(this.index===2) {
      this.spin.rotation.z += dt*(.92+this.speed*3);
      this.spin.position.z = .038*sin(t*4);
      this.orbits.forEach((hoop,i)=>{
        const dir=i?1:-1;
        hoop.rotation.z += dt*dir*(2.2+this.speed*5);
        hoop.rotation.x = .55*dir+.31*sin(t*2+i);
        hoop.rotation.y = .39*cos(t*1.72+i);
      });
    } else if(this.index===3) {
      this.spin.rotation.x=-PI/2+.24;
      this.spin.rotation.z -= dt*(1.97+this.speed*12.7);
      this.spin.position.set(0,.222,.88+.423*kick);
      const size=1-.61*kick;
      this.spin.scale.setScalar(size);
      this.rimGlow.position.set(-.772*size,.222+.058*size,this.spin.position.z+.123*size);
      this.coreGlow.position.set(-.11*size,.222+.151*size,this.spin.position.z-.124*size);
    } else if(this.index===4) {
      this.spin.rotation.y += dt*(1.19+this.speed*3.47);
      this.spin.rotation.z = .149*sin(t*2.1)+.23;
      this.spin.position.set(0,.152+.085*sin(t*3)+.33*kick,.789);
      const size=1+.077*this.speed-.47*kick;
      this.spin.scale.setScalar(size);
      this.rimGlow.position.set(-.433*size,this.spin.position.y,.877);
      this.coreGlow.position.set(-.12*size,this.spin.position.y+.118*size,.789+.385*size);
    } else if(this.index===5) {
      this.spin.rotation.x += dt*(1.1+this.speed*3.7);
      this.spin.rotation.y += dt*1.72;
      this.spin.position.z=.49;
      this.spin.scale.setScalar(1+.53*this.speed);
      for(const {joint,a} of this.claws) {
        const curl=.028*sin(t*2.3+a)-this.speed*.188+kick*.139;
        joint.rotation.set(curl,0,a,'ZXY');
      }
    } else if(this.index===6) {
      this.spin.rotation.z+=dt*(1.14+fire*17+kick*22);
      this.mat.uniforms.boost.value=fire;
      const drive=T.MathUtils.smoothstep(kick,.21,.76);
      this.sparks.visible=fire>.22||drive>0;
      this.sparks.material.uniforms.drive.value=drive;
    } else if(this.index===7) {
      // The loaded warhead hums in the muzzle and rides back with the recoil.
      this.spin.rotation.z += dt*(.5+this.speed*2.4);
      this.spin.position.z = .55*kick+.018*sin(t*9)*this.speed;
    } else if(this.index===WRIST) {
      this.fingers.rotation.y=.12+.103*sin(t*2.83)+.39*this.speed;
      this.spin.rotation.z += dt*(.57+this.speed*3.86);
      this.spin.position.set(-.306,0,.176+.038*sin(t*3.19)+.13*this.speed);
      this.spin.scale.setScalar(1-.24*this.speed);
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
    this.tools = colors.map((_,i)=>new Tool(i,glow));
    this.carriage = new T.Group();
    this.tools.forEach(t=>this.carriage.add(t.group));
    this.scene.add(this.carriage);
    this.last = 0;
    this.drop = 0;
    this.stride = 0;
    this.update(0,16/9,0,0,0,0,0);
  }
  update(dt,aspect,index,fire,kick,move,time,aim=0,mega=false) {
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
    if(index===2)selected.supermassive(mega);
    selected.animate(dt,time,fire,kick);
    this.stride += dt*(7+move*3);
    const ratio = aspect/(16/9);
    const narrow = 1-T.MathUtils.smoothstep(aspect,.44,1.33);
    const sway = move*.052*sin(this.stride);
    const lift = .011*sin(time*1.85)+move*.049*sin(2*this.stride+.6);
    if(index===6){
      const g=this.carriage;
      const charge=T.MathUtils.clamp(fire,0,1);
      // Translate the release impulse into a snap, brief extension, and
      // recoil. A stronger initial turn of the wrist lands the knuckles.
      const drive=T.MathUtils.smoothstep(kick,.063,.527);
      const rebound=kick>.21?0:sin(PI*kick/.21);
      const punch=drive*(1-.65*charge), tremor=.019*charge*charge;
      const z=4.34+2.9*narrow+1.75*punch-.54*charge-.16*rebound+.35*this.drop;
      g.position.set(
        (1.98*Math.pow(ratio,.59)+.22*narrow)*(1-.55*punch-.12*aim)+sway+tremor*sin(time*117),
        -1.087-.537*narrow+lift+.486*punch+.158*charge-.18*rebound-.13*aim-3.1*this.drop+tremor*cos(time*93),
        -z
      );
      g.rotation.set(.396+.046*narrow-.128*punch+.193*charge-.3*this.drop,
        .15+.089*punch+.153*charge, .364-.48*charge+.413*punch+.126*kick-.14*rebound-.32*sway+.12*sin(time*1.14)+.51*this.drop,'YXZ');
      g.updateMatrixWorld(true);
      return;
    }
    if(index===WRIST){
      const g=this.carriage;
      const z=4.82+Math.max(0,3.737/aspect-2.37)+.37*this.drop-.058*aim;
      const y=.789-.068*narrow;
      g.position.set(
        (.236+.262*narrow-.5)*1.4*aspect*z+sway-.29*this.drop,
        (.5-y)*1.4*z+lift-.13*kick-3.1*this.drop,-z
      );
      g.rotation.set(-.374+.033*sin(time*1.63)-.131*kick-.4*this.drop,
        .399+.061*sin(time*1.187)+.031*aim, .22+.063*narrow-.31*this.drop-.41*sway,'YXZ');
      g.updateMatrixWorld(true);
      return;
    }
    const force = kick * [ .19,1,.69,.52,.78,.39,0,1.45 ][index];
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
  // Show or hide the warhead waiting in the bazooka's muzzle.
  arm(loaded) {
    this.tools[7].spin.visible = loaded;
  }
}
