import * as T from 'three'
import {districtAt,lots} from './layout.js'

// Material keys come from the original blueprints. Keep their geometry and
// their glass flags intact. Every falling wall carries its painted cells.
const cream=0xfff6d3, butter=0xffda89, paprika=0xec533f, cherry=0xb72d4b
const jade=0x16877c, petrol=0x19485d, lagoon=0x329899, pool=0x72ddc1
const honey=0xffb028, hibiscus=0xf15f81, plum=0x403051, cocoa=0x75404a
const ink=0x27223f, terra=0xce6046, peach=0xf99764, wine=0x77304b
const districts=[
  // Enamel, limewash, window, dark trim, stucco, incandescent window
  [[honey,cream,petrol,0x26374a,0xe89a47,0xffbb60],
   [hibiscus,cream,0x69364c,wine,0xff916d,0xffbe7d],
   [jade,0xffedb5,0x20556a,0x234859,pool,0xffb564],
   [paprika,butter,0x394161,wine,0xffad6a,0xffcf7f],
   [peach,0xffe6c6,0x14616e,0x2d3051,0xe3694d,0xffbc75],
   [pool,0xffecb9,0x214657,0x233349,lagoon,0xffb574]],
  [[0xb53f37,cream,0x255c58,0x493343,0xf3b068,0xffba57],
   [0xea8b38,0xe1eccc,0x196658,0x273b4c,0x6cb596,0xffdb81],
   [0x15836a,0xf4f3d9,0x26546a,0x372b47,0xc96a43,0xffb049]],
  [[paprika,0xffe4b7,0x29626d,0x36324a,0x949091,0xff8c32],
   [honey,0xfacb85,0x4c3a54,0x25233d,0xbb6e53,0xffbd38],
   [0x1eada4,0xffdfac,0x253e59,0x39314f,0xd18c62,0xff8536]],
  [[hibiscus,cream,0x176878,0x244962,0xff9974,0xffc475],
   [0x23b7a3,0xfff0ce,0x156988,0x18565e,0x7aeacb,0xffc37b],
   [0xffae2f,cream,0x238888,0x364467,0xf16352,0xffdf8a],
   [0xeb765b,0xffdfac,0x474075,wine,0xf7a4aa,0xffcf83]],
  [[0xa33144,0xffe6b2,0x2b5266,0x613144,0xf29d72,0xffc273],
   [0x207c71,0xffefbd,0x244058,0x53304a,0xc55842,0xffa744],
   [0xba452c,0xf8d79a,0x3e4563,0x653641,0xffbf75,0xffd260]],
  [[0xf14946,cream,0x58587b,0x322d54,0x86799c,0x91efd4],
   [0x41e1bb,0xe3e4ed,0x3e4666,0x292848,0x8389b6,0xffb169],
   [0xfe9758,0xffe4cb,0x4d3868,0x382746,0x9689a7,0xe6a6d9]]
]
// Each island gets an extra collection of trim, stone, panes, ironwork,
// stucco and interior bulbs. Mix with local district stock so a coastal
// block and a foundry still feel related on the same island.
const stock=[
  [0xfe6852,0xffdbc2,0x263e65,0x642e47,0xff974b,0xffcd6d],
  [0x00b499,0xe0fff0,0x165062,0x26314f,0x56caac,0xffce81],
  [0x545acf,0xf5ebff,0x373d7a,0x351e55,0xad83dd,0xffb5c7],
  [0xfb3870,0xffe6db,0x403452,0x5e2044,0xf68193,0xffca69],
  [0xdbae2b,0xfdf7c2,0x253f65,0x31334a,0xdd9759,0xffb860],
  [0x1767b3,0xeaf9ff,0x194462,0x102e45,0x73c0dc,0xffc882],
  [0x78a633,0xfaf0bc,0x24414a,0x263851,0xa6c982,0xffb28a],
  [0xbf432c,0xffedc4,0x374555,0x43344f,0xce7355,0xffcd93]
]
function blend(a,b,t){
  const c=n=>Math.round((a>>>n&255)*(1-t)+(b>>>n&255)*t)
  return c(16)<<16|c(8)<<8|c(0)
}
function islandStock(local,area,key,seed){
  if(!seed)return local
  const roll=(seed^(seed>>>11)^Math.imul(seed,0x5878319))>>>0
  const family=(roll>>>14)%8,variant=(key>>>24)%5
  const batch=stock[(family+(variant>=3?1+area:0))%8]
  const panel=stock[(family+3+area*3)%8]
  return local.map((color,i)=>blend(color,variant===2&&i===0?panel[0]:batch[i],
    variant===0?.12:i===0||i===4?.8:.66))
}
const accents=new Set([
  0x00b2c7,0xf5ab33,0xff7965,0x5577db,0x80e4ce,0xbd82e2,
  0x378c78,0xb03c36,0x40668d,0xc57739,0x4a6179,0xac5f47,
  0xd85327,0xf79622,0x2d99a2,0xf6bf2a,0xd94742,0x4382bf,
  0xfd8085,0xffc849,0x62d3be,0x64b5f6,0xff9465,0xea8fce,
  0xb44e3d,0x008479,0x885749,0x386279,0xb46938,0x975434,
  0x2beaff,0x85e9ff,0xff8041,0x9878ff,0x26ebc6,0x5ca7f5,
  0xf6b846,0xff7689,0xffbf36,0x66dfc1,0x16b4ce,0xffac69,
  0xff8a54,0x4abda1,0xffb636,0x5ecfe5,0x41bde1,0xc36a4c,
  0xf982a7,0x8dd3ea,0xf37357,0x4fb5d0
])
const plaster=new Set([0xfff8ec,0xfdf6e3,0xffd9b8,0xc0e7f2,0xf5cdef,0xcad3eb,0xe3fbe1])
const roomGlass=new Set([0x27daee,0x24d4e4,0x12d991,0x9dff81,0x18b4cb,0x65eaff,0xffd553])
const homes=new Set(['Lodge','Chalet','Sawmill','Inn','Guild'])
const classics=[0,1,0,2,5,4,3,2,0,5,3,0,1,2,4]
const gray=0x010101
function dye(c,p,area,house){
  const [trim,paint,window,dark,wall]=p
  if(plaster.has(c))return paint
  if(accents.has(c))return trim
  switch(c){
    case 0xffe6c6:return house?wall:paint
    case 0xd78851: case 0xd2a46f: case 0xf9dfaa: case 0xe29d70:return wall
    case 0xf8fbff:return area===5?0xffefe0:cream
    case 0xf5fcff:return 0xfff8f2
    case 0x304057: case 0x324968: case 0x30425a: case 0x663b2b:return dark
    case 0x192a42: case 0x0d2843:return ink
    case 0x225982: case 0x204877:return window
    case 0x718398:return area===2||area===5?wall:0x878095
    case 0xb3b4be:return area===4?0xd89d7a:area===2?0xd3a582:0xc9a693
    case 0xe6d7c4:return area===4?0xf9c48b:0xe8c094
    case 0xc1bdba:case 0xccbfac:case 0xb9b8b9:return 0xb89281
    case 0xbf6740:return area===2?0xd95234:terra
    case 0x2d9455:case 0x357744:case 0x4b9f4b:return 0x166a56
    case 0x79c541:case 0x54af57:case 0x89bd3f:case 0x86cc47:return 0x6ab869
    case 0x65eaff:return 0x78ffda
    case 0xff4539:return 0xff392a
    default:return c
  }
}

// A paint pass on the final set of occupied cells, after all overlapping
// construction passes are done. No global RNG is consumed by the details.
export function paintFacade(id,seed,name,a,cells){
  const [x0,z0]=lots[id],area=districtAt(x0,z0)
  const kind=name.split(' ').pop(),house=homes.has(kind)
  const swatches=districts[area]
  const key=(Math.imul(id+17,0x4fd461d3)^seed^Math.imul(seed>>>3,0x8fa6dc21))>>>0
  let pick=!seed&&id<15?classics[id]:(key>>>12)%swatches.length
  if(kind==='Titan')pick=0
  const p=islandStock(swatches[pick],area,key,seed), [,,window,,,lit]=p
  const crown=name==='Crown Plaza',flamingo=name==='Flamingo'
  const cache=new Map()
  const themeLight=kind==='Lighthouse'||kind==='Hangar'||kind==='Saucer'||kind==='Control'
  const entranceBand=!seed&&id<15
  const pitch=house||kind==='Clocktower'||kind==='Burger'||kind==='Quack'||kind==='Guild'?5:kind==='Terminal'||kind==='Foundry'||kind==='Depot'?6:4
  for(const i of cells){
    const c=a[i]&0xffffff,g=a[i]&0x1000000
    const x=i%23-11,z=Math.floor(i/23)%23-11,y=Math.floor(i/529)
    let color
    if(g&&!roomGlass.has(c)){
      const flat=Math.abs(z)>=Math.abs(x), u=flat?x:z
      const floor=Math.floor(Math.max(0,y-(entranceBand?1:0))/pitch)
      const room=Math.floor((u+10)/3)
      const k=(key+floor*307+room*77+(flat?0:2347))|0
      const h=(Math.imul(k^(k>>>12),0x6f2ba1cf)>>>16)
      const warm=!themeLight && h%19 < (house?10:crown?3:area===0?4:5)
      color=warm?lit-gray*(h%4)*3:window+gray*((h%4)*4-8)
      if(y===0||y===5&&entranceBand)color=window
      if(crown){
        color=warm?0xffbd5e:(floor%3===0?0x204d59:0x23576a)
      }
    }else{
      color=cache.get(c)
      if(!color){color=dye(c,p,area,house);cache.set(c,color)}
      if(crown){
        // Stepped ivory ribs climb through a series of gilded fan crowns.
        const u=Math.min(Math.abs(x),Math.abs(z))
        if(c===0xfff8ec&&y>8&&u===2)color=0xffcf68
        if(c===0x204877)color=petrol
        if(c===0xf6b846||y>59&&c===0xfff8ec)color=0xf89228
        if(y===36||y===48||y===56)color=0xffbc3d
        if(y===3&&u<=2)color=0x254751
      }
      if(flamingo){
        if(c===0xff7689)color=y%4===0?cherry:0xff6176
        if(c===0xfff8ec&&y>5&&y%4===0)color=0xffbfaa
      }
      if(area===2&&y===0&&c===0x718398)color=0x615263
      if((area===0||area===3)&&y===3&&c===0x304057)color=jade
    }
    a[i]=color|g
  }
  const marks=signwork(id,seed,kind,a,area,key)
  // Room occupancy and the building's tube colour belong to the original
  // blueprint so they stay fixed on a wall when it breaks away and spins.
  const hue=!seed&&id<10?[1,0,2,6,5,4,2,3,7,5][id]:Math.imul(key^(key>>>16),0x6ab8e611)>>>29
  marks.lights={key,hue,pitch,top:Math.floor(cells[cells.length-1]/529),crown,entranceBand}
  return marks
}


// A six-bit material + accent index. Near meshes carry it in a fourth
// panel byte. Distant buildings use the spare alpha above their cutout.
export function lightCode(c,x,y,z,marks,a,i){
  const lot=marks?.lights
  if(!lot)return 0
  const {hue,key,pitch,top,crown,entranceBand}=lot
  const u=Math.min(Math.abs(x),Math.abs(z))
  if(c&0x1000000){
    const floor=Math.floor(Math.max(0,y-(entranceBand?1:0))/pitch)
    const room=Math.floor(((Math.abs(z)>=Math.abs(x)?x:z)+10)/3)
    const roll=Math.imul(key^(floor*107+room*5281+(Math.abs(z)<Math.abs(x)?1229:0)),0x4abdebbd)>>>24
    if(y<3)return 32+hue
    if((c>>16&255)>200||roll<41)return 8+hue
    if(roll<79)return 16+((hue+3)&7)
    return 24+hue
  }
  if(crown){
    if(y===36||y===48||y===56||y>59)return 40+2
    if(y>7&&(u===2||u===6))return 48+hue
  }
  const edge=Math.max(Math.abs(x),Math.abs(z))
  if(edge>2&&(y===top||y===top-2||y===3||y>6&&(y% (pitch*3))===0))
    return 40+((hue+(y===3||y===top-2?3:0))&7)
  if(edge>=5&&u===edge-1&&y>=3)return 48+hue
  // Spill the colour of the nearest actual pane onto its lintel and
  // sill. Once cut from a room a shard no longer casts a phantom glow.
  const side=a[i+529]&0x1000000?1:a[i-529]&0x1000000?-1:0
  if(side){
    const bulb=lightCode(a[i+529*side],x,y+side,z,marks)
    return 64+((bulb>>3)-1)*16+(side<0?8:0)+(bulb&7)
  }
  return hue
}

export const cityLight={value:new T.Vector2()}
// Night windows and neon tubes on the same inked surface, repeated on the
// low-resolution atlas so the city stays lit all the way to the horizon.
export const lamps=`
uniform vec2 cityLight;
vec3 tubeTint(float n){
  if(n<.5)return vec3(1.,.017,.29);
  if(n<1.5)return vec3(.01,.84,1.);
  if(n<2.5)return vec3(1.,.24,.018);
  if(n<3.5)return vec3(.16,.27,1.);
  if(n<4.5)return vec3(1.,.062,.103);
  if(n<5.5)return vec3(.026,1.,.59);
  if(n<6.5)return vec3(.66,.043,1.);
  return vec3(1.,.55,.055);
}
vec3 afterDark(vec3 lit,vec3 paint,vec2 cell,float code,bool farView){
  float kind=floor(code*.125);
  vec3 tube=tubeTint(mod(code,8.));
  bool neon=cityLight.x>2.5;
  float wet=cityLight.y;
  vec2 edge=min(cell,1.-cell);
  float inset=min(edge.x,edge.y);
  float blur=clamp(fwidth(cell.y)*.5,.008,.28);
  if(kind==7.){
    if(farView)return paint*.4+(neon?tube:vec3(1.,.51,.19))*.56;
    float glyph=smoothstep(.15,.55,dot(lit,vec3(.31,.57,.12)));
    vec3 paper=neon?mix(lit*.28+tube*.08,lit*.65+tube*.91,glyph):lit*(.7+1.4*glyph);
    return paper;
  }
  vec3 blue=vec3(.004,.009,.038);
  vec3 wall=lit*(neon?vec3(.41,.44,.53):vec3(.62,.72,.91))+blue;
  if(kind>=8.){
    float source=floor((kind-8.)*.5);
    float d=mod(kind,2.)<.5?1.-cell.y:cell.y;
    float spill=farView?.15:(1.-d)*(1.-d)*(1.-d);
    vec3 fill=source==1.?vec3(.067,.157,.285):vec3(.315,.12,.021);
    float gain=source==2.?(neon?.24:0.):1.;
    return wall+spill*gain*(neon?tube*.39:fill)*(1.+wet*.22);
  }
  if(kind>0.&&kind<5.){
    float gleam=smoothstep(.15,1.,cell.y);
    float frame=smoothstep(.044-blur,.044+blur,inset);
    vec3 pane=vec3(.008,.025,.085)+lit*.16;
    if(neon){
      float glow=kind==1.?.43:kind==2.?.51:kind==4.?.86:.044;
      pane+=tube*glow*(.59+.66*gleam);
      float strip=1.-smoothstep(.056-blur,.056+blur,abs(cell.y-.86));
      pane+=tube*(.13*gleam+.51*strip)+strip*vec3(.09,.07,.08);
    }else{
      if(kind==1.)pane=vec3(1.05,.44,.103);
      if(kind==2.)pane=vec3(.256,.605,.83);
      if(kind==4.)pane=vec3(1.14,.596,.184);
      pane*=.65+.54*gleam;
      pane+=vec3(.094,.067,.042)*step(.77,cell.y);
      // A transom and the shadow from the lower sash.
      if(!farView){
        pane*=1.-.26*(1.-smoothstep(.007,.03+blur,abs(cell.y-.78)));
        pane*=mix(.67,1.,smoothstep(.08,.27,cell.y));
      }
    }
    return pane*(farView?.81:mix(.22,1.,frame))*(1.+wet*.14);
  }
  if(kind==5.||kind==6.){
    float d=abs((kind==5.?cell.y:cell.x)-.5);
    float halo=1.-smoothstep(.025,.52,d);
    float line=1.-smoothstep(.104-blur,.104+blur,d);
    if(farView){line=.22;halo=.47;}
    if(neon){
      wall+=tube*(.044+.285*halo+line*(.97+.19*wet));
      wall+=vec3(.31,.28,.36)*line;
    }else if(kind==5.){
      wall+=vec3(.255,.108,.023)*(.116+.32*halo+.64*line);
    }
  }
  return wall;
}
`


// A single shared sign sheet. Rects are expressed in quarter-resolution
// texels to fit the same three bytes per vertex as the plain windows.
const bars=[
  ['THE CROWN',petrol,honey],['FLAMINGO',cherry,butter],
  ['JUICE BAR',0xf67521,cream],['MOON RECORDS',plum,hibiscus],
  ['TIKI DINER',jade,cream],['SORBET',hibiscus,cream],
  ['SUNSET BOWL',cherry,butter],['DEEP DIVE',petrol,pool],
  ['STARLIGHT',ink,honey],['RADIO 84',paprika,cream],
  ['HOT VINYL',plum,peach],['BEACON',jade,cream],
  ['PINK SANDS',wine,0xffacb9],['SKY CLUB',petrol,cream],
  ['PARADISO',paprika,butter],['CINEMA',0xc73838,cream],
  ['LONE PINE',0x1b5748,butter],['WAFFLES',0xb23b39,cream],
  ['TIMBER',cocoa,honey],['HOT COCOA',wine,cream],
  ['DOCK 07',ink,honey],['IRONWORKS',paprika,cream],
  ['TUG CO.',0x15475b,butter],['FOUNDRY',ink,peach],
  ['GELATO',hibiscus,cream],['SURF SHACK',jade,butter],
  ['SHAKES',paprika,cream],['DUCK CLUB',petrol,honey],
  ['PIZZA',cherry,cream],['BAKERY',terra,cream],
  ['ARCADE',plum,peach],['CAFE',0x16645a,cream],
  ['ORBIT',ink,pool],['LUNA LAB',0x453262,cream],
  ['TERMINAL',petrol,honey],['NOVA',wine,cream]
]
const blade=n=>[n*32,0,32,128,[petrol,cherry,plum][n]]
const mural=n=>[96,32*n,32,32,[peach,honey,plum,jade][n]]
const strip=n=>n<16?[128,16*n,126,16,bars[n][1]]:[63*(n%2),128+12*Math.floor((n-16)/2),63,12,bars[n][1]]
function signwork(id,seed,kind,a,area,key){
  const marks=new Map()
  // Project only onto a continuous front with no more than one metre of
  // relief. Binding face UVs to original cell IDs keeps the ink on debris.
  function print(s,x0,y0,w,h,rect,depth=1){
    const [sx,sy,sw,sh,enamel=cherry]=rect
    const keys=[]
    let far=0,near=11
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const u=x0+i,v=y0+h-j-1
      let k
      for(let d=10;d>=3;d--){
        const x=s===4?u:s===5?-u:s===0?d:-d
        const z=s===4?d:s===5?-d:s===0?-u:u
        k=11+x+(11+z)*23+v*529
        if(a[k]){
          near=Math.min(near,d);far=Math.max(far,d)
          if(far-near>depth)return
          break
        }
      }
      if(!a[k])return
      keys.push(k*8+s)
    }
    const X=i=>sx+1+Math.round((sw-2)*i/w)
    const Y=j=>sy+1+Math.round((sh-2)*j/h)
    for(let j=0;j<h;j++)for(let i=0;i<w;i++)
      marks.set(keys[j*w+i],[X(i),X(i+1),Y(j+1),Y(j),enamel])
  }
  if(id<15&&!seed){
    for(const s of [0,1,4,5]){
      print(s,-2,3,5,1,strip(id),0)
      if(!id)print(s,-1,12,3,24,blade(0))
    }
    // At the Flamingo the concrete balconies project out a whole voxel.
    // Hang one letter in each recessed bay so every glyph stays intact.
    if(id===1)for(const s of [0,1,4,5]){
      print(s,-1,17,3,3,[32,0,32,24],0)
      for(let j=0;j<3;j++)print(s,-1,13-4*j,3,3,[32,24+31*j,32,32],0)
    }
    if(id===13){
      print(4,-1,29,3,3,[64,0,32,24,plum],0)
      for(let j=0;j<5;j++)print(4,-1,25-4*j,3,3,[64,24+18*j,32,20,plum],0)
    }
    for(const s of [0,1,4,5]){
      if(id===6)print(s,1,6,2,2,mural(3),0)
      if(id===3)print(s,-2,5,3,3,mural(2),0)
      if(id===10)print(s,1,5,3,3,mural(0),0)
      if(id===9)print(s,-3,5,3,3,mural(1),0)
    }
  }else{
    const special={Gelato:24,Quack:27,Clocktower:31,Inn:17,Freight:20,Foundry:23,Lodge:16,
      Sawmill:18,Terminal:34,Control:32,Alien:33,Palms:25,Titan:30,Burger:4}
    const n=special[kind]??(area?12+area*4+((key>>>23)%4):key%16)
    const h=kind==='Foundry'||kind==='Depot'||kind==='Terminal'?5:
      area===4||area===1||kind==='Quack'||kind==='Burger'||kind==='Titan'?4:3
    if(!['Lighthouse','Refinery','Uplink','Orbiter','Elevator','Freight','Laboratory','Observatory','Hangar','Co.'].includes(kind)){
      for(const s of [0,1,4,5]) print(s,-2,h,5,1,strip(n),0)
    }
    if(kind==='Quack'||kind==='Palms'||kind==='Burger'){
      const index=kind==='Quack'?1:kind==='Palms'?0:3
      for(const s of [0,1,4,5])print(s,-1,kind==='Palms'?8:10,3,3,mural(index),0)
    }
  }
  return marks
}

const css=c=>'#'+c.toString(16).padStart(6,'0')
let sheet
export function signage(){
  if(sheet)return sheet
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d')
  function frame([x,y,w,h],color,ratio){
    c.setTransform(w*4/100,0,0,h*4/ratio,x*4,y*4)
    c.fillStyle=css(color);c.fillRect(0,0,100,ratio)
  }
  function star(x,y,r,color){
    c.fillStyle=css(color)
    c.beginPath()
    for(let i=0;i<8;i++){
      const t=Math.PI*i/4,d=i%2?r*.32:r
      c.lineTo(x+d*Math.cos(t),y+1.22*d*Math.sin(t))
    }
    c.fill()
  }
  function text(word,x,y,w,h,color,italic=0){
    c.save()
    c.font='400 100px "Lilita One", Impact, sans-serif'
    const metrics=c.measureText(word)
    c.fillStyle=css(color)
    c.translate(x,y)
    c.transform(1,0,italic,1,0,0)
    c.scale(w/metrics.width,h/(metrics.actualBoundingBoxAscent||80))
    c.fillText(word,-metrics.width/2,0)
    c.restore()
  }
  for(const [i,[word,bg,fg]] of bars.entries()){
    frame(strip(i),bg,20)
    c.fillStyle=css(fg)
    c.fillRect(0,1,100,1);c.fillRect(0,18,100,1)
    text(word,50,16,71,12,fg,i%2?-.12:0)
    star(8,10,4,fg);star(92,10,4,fg)
  }
  for(const [i,word] of ['CROWN','SPA','RADIO'].entries()){
    const color=[honey,0xff9e98,pool,butter][i]
    frame(blade(i),[0x193e48,0xb42b52,plum,0x145059][i],550)
    c.fillStyle=css(color)
    c.fillRect(4,4,3,542);c.fillRect(93,4,3,542)
    c.fillRect(4,4,92,3);c.fillRect(4,543,92,3)
    const top=104,h=398/word.length
    for(let j=0;j<word.length;j++){
      text(word[j],53,top+h*(j+.9)+5,54,h*.82,i===1?wine:ink)
      text(word[j],50,top+h*(j+.9),54,h*.82,i?cream:butter)
    }
    star(50,521,12,color)
    if(i===0){
      c.fillStyle=css(color)
      c.beginPath()
      for(const [x,y] of [[17,36],[37,53],[50,22],[63,53],[83,36],[75,75],[25,75]])c.lineTo(x,y)
      c.fill();c.fillRect(25,79,50,5)
      star(50,62,7,0xbb5822)
    }else if(i===1){
      // A pink tube-light flamingo with the beak breaking the roundel.
      c.beginPath();c.arc(50,55,34,0,Math.PI*2);c.fillStyle=css(wine);c.fill()
      c.beginPath();c.moveTo(20,66);c.bezierCurveTo(29,53,43,52,55,67)
      c.bezierCurveTo(74,76,71,62,57,51);c.bezierCurveTo(34,30,68,18,70,37)
      c.strokeStyle=css(0xffaaae);c.lineCap='round';c.lineWidth=10;c.stroke()
      c.beginPath();c.moveTo(71,36);c.lineTo(79,45)
      c.strokeStyle=css(butter);c.lineWidth=6;c.stroke()
      c.fillStyle=css(cream);c.fillRect(40,70,4,18)
      star(27,31,9,butter)
    }else{
      star(50,55,31,color);star(75,30,7,cream);star(24,78,6,cream)
    }
  }
  // Four small enamel roundels in the unused fourth column of the atlas.
  function disc(x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=css(color);c.fill()
  }
  frame(mural(0),0xf57b5f,100)
  disc(50,53,35,butter)
  for(let i=0;i<5;i++){
    c.fillStyle=css(i===0?cream:i%2?jade:petrol)
    c.fillRect(0,59+i*8,100,10)
  }
  c.strokeStyle=css(plum);c.lineWidth=6;c.lineCap='round'
  c.beginPath();c.moveTo(24,28);c.quadraticCurveTo(41,28,51,43)
  c.quadraticCurveTo(55,24,76,21);c.stroke()
  frame(mural(1),petrol,100)
  disc(50,51,40,pool);disc(54,39,23,honey)
  disc(42,59,20,honey);disc(56,60,19,honey)
  disc(75,47,10,0xeb542a)
  c.fillStyle=css(ink);c.fillRect(31,30,51,5)
  disc(49,37,9,ink);disc(72,36,8,ink)
  star(45,34,4,cream);star(28,55,7,cream)
  frame(mural(2),hibiscus,100)
  disc(50,50,37,ink);disc(50,50,14,honey);disc(50,50,4,ink)
  star(29,24,11,cream);star(77,71,7,cream)
  frame(mural(3),jade,100)
  disc(51,48,38,cream);disc(51,48,34,paprika)
  disc(55,53,23,plum);disc(49,43,4,cream);disc(63,46,4,cream);disc(54,57,4,cream)
  star(30,28,13,butter)
  sheet=new T.CanvasTexture(canvas)
  sheet.flipY=false
  sheet.colorSpace=T.SRGBColorSpace
  sheet.anisotropy=2
  return sheet
}

