import {lots,districtAt,districts as destinations} from './layout.js';
// Each plan is a stack of wings. The footprint half-extents exclude the
// outermost course of fins, balconies and sun shades. One cell = one metre.
const plans = [
  // Name, facade, joinery, glazing, wings [rx, rz, storeys, chamfer, offset X, offset Z]
  ['Crown Plaza', 'crown', 0xf6b846, 0x1266ac, [[9,9,2,2],[7,7,7,1],[6,6,3,1],[4,4,2,1]]],
  ['Flamingo', 'hotel', 0xff7689, 0x1762a1, [[9,7,5,2],[7,5,2,1,-2]]],
  ['Limon', 'resort', 0xffbf36, 0x086c8b, [[9,8,2,1],[8,7,2,1]]],
  ['Seafoam', 'grid', 0x66dfc1, 0x106499, [[7,8,7,0]]],
  ['Marina', 'deck', 0x16b4ce, 0x126bac, [[9,9,2,2],[8,7,2,3],[7,5,2,2],[6,3,1,1]]],
  ['Mirage', 'cascade', 0xffac69, 0x0b849e, [[8,7,6,2],[7,6,5,1,1,1]]],
  ['Calypso', 'terraces', 0xff8a54, 0x15699c, [[9,8,3,2],[7,7,2,2,0,-1],[5,6,1,1,0,-2]]],
  ['Mint Exchange', 'deck', 0x4abda1, 0x1e67a1, [[8,8,9,4],[6,6,1,2]]],
  ['Solstice', 'onyx', 0xffb636, 0x174472, [[9,8,1,1],[7,7,11,2]]],
  ['The Needle', 'needle', 0x5ecfe5, 0x1b72bc, [[7,7,3,3],[6,6,6,3],[5,5,3,2],[4,4,2,2],[3,3,2,1]]],
  ['Bluefin', 'grid', 0x41bde1, 0x144977, [[8,9,4,1],[6,6,2,1,2,-2]]],
  ['The Beacon', 'crown', 0xc36a4c, 0x255375, [[9,9,2,1],[7,7,1,1],[4,4,5,1]]],
  ['Pink Sands', 'resort', 0xf982a7, 0x2087b5, [[8,8,5,2]]],
  ['Atlas', 'cascade', 0x8dd3ea, 0x1a64a1, [[8,8,12,2]]],
  ['Sunset', 'hotel', 0xf37357, 0x087d9a, [[8,8,5,1],[5,7,3,1,3,0]]]
];

const pearl=0xfff8ec, ivory=0xffe6c6, bone=0xe6d7c4, concrete=0xb3b4be, iron=0x304057;
const honey=0xf5ab33, red=0xff4539, porcelain=0xf8fbff, cyan=0x65eaff;
const offsetColor=(c,n)=>c + n*0x010101;

export function construct(id,put) {
  if(id>=15)return districtBuilding(id,put);
  const [name,style,accent,glass,wings]=plans[id];
  const frame=style==='onyx'?iron:style==='crown'?ivory:pearl;
  let y=0, floor=0;
  const block=(x,y,z,rx,h,rz,color,isGlass=false)=>{
    for(let b=y;b<y+h;b++) for(let a=x-rx;a<=x+rx;a++)
      for(let c=z-rz;c<=z+rz;c++) put(a,b,c,color,isGlass);
  };
  const mast=(x,b,z,h)=>{
    block(x,b,z,0,h,0,concrete);
    for(let i=1;i<h;i+=3) put(x,b+i,z,red);
    put(x,b+h,z,red);
  };
  const planter=(x,b,z,side=false)=>{
    put(x,b,z,0xc17a51);
    put(x,b+1,z,0x2d9455);
    put(x,b+2,z,0x86cc47);
    if(side) {
      put(x-1,b+1,z,0x499f46);
      put(x+1,b+1,z,0x66b843);
    }
  };
  const crown=style==='crown';
  for(const [rx,rz,count,cut,cx=0,cz=0] of wings) {
    for(let s=0;s<count;s++,floor++) {
      const lobby=floor===0;
      const pitch=lobby?5:4;
      const cap=y+pitch-1;
      // Staggering the spandrels between floors keeps the oblique views varied.
      const strip=floor%2===0;
      const panes=offsetColor(glass,(floor%3)*3);
      for(let a=-rx;a<=rx;a++) for(let b=-rz;b<=rz;b++) {
        const x=cx+a, z=cz+b, dx=rx-Math.abs(a), dz=rz-Math.abs(b);
        if(dx+dz<cut) continue;
        const wall=dx===0 || dz===0 || dx+dz===cut;
        if(!wall) {
          // Four posts around the central lift, with clear paths to all entrances.
          if(Math.abs(a)===Math.min(rx-2,3) && Math.abs(b)===Math.min(rz-2,3))
            block(x,y,z,0,pitch-1,0,concrete);
          if(Math.abs(a)<=1 && Math.abs(b)<=1 && (b===-1 || a!==0))
            block(x,y,z,0,pitch-1,0,a===0?accent:iron);
          if(dz===1 && dx>=2 && ((a>=2 && a<=4) || (a<=-2 && a>=-4))) {
            // Low counters and benches revealed as the glass gives way.
            put(x,y,z,strip?0xbd835e:iron);
            if((lobby || strip) && Math.abs(a)===4) put(x,y+1,z,lobby?0x54af57:accent);
          }
          const light=Math.abs(a)===2 && Math.abs(b)===2;
          put(x,cap,z,light?0xffea9e:strip?0xc1bdba:0xccbfac);
          continue;
        }
        const u=dz===0?a:b;
        const limit=dz===0?rx:rz;
        const corner=dx+dz===cut;
        const pier=corner || (crown && (Math.abs(u)===2 || (Math.abs(u)===5 && limit>=7)));
        const nx=dx===0?Math.sign(a):0, nz=dz===0?Math.sign(b):0;
        const relief=(h,color,g=false)=>{
          if(nx) put(x+nx,y+h,z,color,g);
          if(nz) put(x,y+h,z+nz,color,g);
        };
        // Open lobbies and a projecting canopy on each street.
        if(lobby) {
          const entry=Math.abs(u)<=1;
          const post=corner || Math.abs(u)===2 || Math.abs(u)===6;
          if(!entry) block(x,y,z,0,3,0,post?frame:panes,!post);
          if(post) {
            relief(0,frame); relief(1,frame); relief(2,frame);
          }
          put(x,3,z,post?frame:iron);
          if(Math.abs(u)<=2) relief(3,Math.abs(u)===2?frame:accent);
          put(x,4,z,frame);
          relief(4,crown?ivory:pearl);
          continue;
        }
        for(let h=0;h<4;h++) {
          const slab=h===3;
          let col=slab?frame:panes;
          let pane=!slab;
          let lip=null;
          switch(style) {
            case 'crown':
              if(pier) {
                col=bone; pane=false;
                lip=(s===count-1 && h===2) || (s===0 && h===0)?accent:pearl;
                if(corner && !nx && !nz && id===0) col=0xd6ac75;
              } else if(slab) {
                col=0x204877;
                if(s===count-1 || floor===1) {col=ivory;lip=pearl;}
              } else if(h===0) col=offsetColor(panes,-6);
              break;
            case 'needle':
              if(corner || u===0) {
                col=frame; pane=false; lip=porcelain;
              } else if(slab) col=(s===count-1)?accent:0x225982;
              else if(h===0) col=offsetColor(panes,-7);
              if(floor===2 || floor===8) {if(slab) lip=pearl;}
              break;
            case 'hotel':
              if(corner || Math.abs(u)===2) {
                col=accent; pane=false;
                if(!corner) lip=accent;
              } else if(h===0 || slab) {
                col=accent; pane=false;
                if(slab || u>2) lip=pearl;
              }
              break;
            case 'terraces':
              if(corner || u===0) { col=accent; pane=false; }
              if(slab) { col=pearl; lip=frame; }
              if(h===0) { col=accent; pane=false; lip=accent; }
              if(u===0) lip=pearl;
              break;
            case 'resort':
              if(corner || u%4===0) { col=accent; pane=false; }
              if(slab) lip=frame;
              else if(h===0 && !corner) lip=accent;
              break;
            case 'onyx':
              if(corner || Math.abs(u)===3) {
                col=iron; pane=false; lip=corner?0x324968:accent;
              } else if(slab) col=0x0d2843;
              if(floor%4===3 && slab) {lip=accent;col=accent;}
              break;
            case 'grid':
              if(corner || (u+limit)%4===0) {
                col=accent; pane=false; lip=pearl;
              }
              if(slab) {col=accent; lip=pearl;}
              break;
            case 'deck':
              if(slab) {col=pearl; lip=porcelain;}
              if(!slab && Math.abs(u)<=1) {col=accent; pane=false;}
              if(h===0 && u!==0 && !corner) {lip=0x4fb5d0;}
              break;
            case 'cascade':
              if((u===-3 && strip) || (u===3 && !strip) || corner) {
                col=accent; pane=false; lip=pearl;
              }
              if(slab) {
                col=panes; pane=true;
                if(strip?u<4:u>-4) lip=frame;
              }
              if(h===0 && !corner && (strip?u>3:u<-3)) lip=accent;
              break;
          }
          put(x,y+h,z,col,pane);
          if(lip!==null) relief(h,lip);
        }
      }
      y+=pitch;
    }
  }

  const [w,d,,,x=0,z=0]=wings[wings.length-1];
  // Rooftops are part of the same volume, including the antenna tips and pools.
  const pyramid=(r,material)=>{
    for(let i=r;i>=0;i--) {
      block(x,y,z,i,1,i,material);
      y++;
    }
  };
  const plantRoom=(a,c)=>{
    block(a,y,c,2,2,1,concrete);
    block(a,y+2,c,2,1,1,pearl);
    for(let i=-1;i<=1;i++) put(a+i,y+1,c+1,iron);
    block(a+1,y+3,c,0,1,0,iron);
  };
  switch(id) {
    case 0:
      for(const p of [-1,1]) for(const q of [-1,1]) {
        for(const t of [3,4,5,6]) {
          put(9*p,9,t*q,bone);
          put(t*q,9,9*p,bone);
          put(9*p,10,t*q,t%2?0x2d9455:0x79c541);
          put(t*q,10,9*p,t%2?0x2d9455:0x79c541);
        }
        block(3*p,y,3*q,0,3,0,ivory);
        put(3*p,y+3,3*q,honey);
      }
      block(0,y,0,2,3,2,ivory);
      for(const j of [-2,2]) {
        block(j,y,0,0,3,1,glass,true);
        block(0,y,j,1,3,0,glass,true);
      }
      y+=3;
      pyramid(2,honey);
      block(0,y,0,0,6,0,pearl);
      put(0,y+6,0,red);
      break;
    case 1:
    case 6:
    case 14: {
      // Asymmetric illuminated elevator penthouse and stepped sun blades.
      const p=x+(id===1?-2:2);
      block(p,y,z,2,3,2,accent);
      for(let k=0;k<3;k++) {
        block(p+k-1,y,z+3,0,5-k,0,pearl);
        block(p+k-1,y,z-3,0,5-k,0,pearl);
      }
      mast(p,y+3,z,4);
      for(const dir of [-1,1]) planter(x-dir*(w-2),y,z+d-1,true);
      break;
    }
    case 2:
    case 12:
      block(x,y,z,6,1,4,pearl);
      block(x,y,z,5,1,3,0x24d4e4,true);
      for(const j of [-5,5]) for(const k of [-3,3]) put(x+j,y,z+k,cyan,true);
      for(const i of [-5,0,5]) {
        block(x+i,y,z-6,1,1,0,accent);
        put(x+i-1,y+1,z-6,pearl);
      }
      for(const i of [-7,7]) planter(x+i,y,z+3);
      break;
    case 3:
      for(const i of [-1,1]) for(const j of [-1,1]) block(-2+i,y,j,0,3,0,iron);
      block(-2,y+3,0,2,4,2,0xbe663b);
      for(const k of [3,6]) block(-2,y+k,0,2,1,2,iron);
      block(-2,y+7,0,1,1,1,0xbd5043);
      put(-2,y+8,0,red);
      plantRoom(4,-2);
      break;
    case 4:
      plantRoom(-1,0);
      mast(0,y+3,0,5);
      break;
    case 5:
      plantRoom(x-2,z-1);
      mast(x-3,y+3,z,6);
      mast(x-1,y+3,z,4);
      for(const i of [-4,-2,0,2,4]) planter(x+i,y,z+4);
      break;
    case 7:
      block(x,y,z,3,1,3,pearl);
      block(x,y+1,z,2,2,2,0x167291,true);
      block(x,y+3,z,3,1,3,accent);
      break;
    case 8:
      pyramid(6,iron);
      mast(0,y,0,6);
      break;
    case 9:
      block(0,y,0,2,2,2,glass,true);
      block(0,y+2,0,3,1,3,pearl);
      block(0,y+3,0,2,1,2,accent);
      block(0,y+4,0,1,3,1,pearl);
      mast(0,y+7,0,9);
      break;
    case 10:
      for(let i=-5;i<=5;i++)
        block(x+i,y,z,0,2+Math.floor((i+5)/2),4,Math.abs(i)%2?accent:pearl);
      break;
    case 11:
      block(0,y,0,3,3,3,0x824233);
      for(const r of [-2,2]) for(const t of [-2,2]) block(r,y+3,t,0,4,0,pearl);
      block(0,y+5,0,1,2,1,honey);
      y+=7;
      pyramid(3,accent);
      put(0,y,0,honey);
      break;
    case 13:
      for(let a=-7;a<=7;a++) for(let b=-7;b<=7;b++) {
        const rr=Math.hypot(a,b);
        if(rr>7.5) continue;
        const mark=(Math.abs(a)===2 && Math.abs(b)<=3) || (!b && Math.abs(a)<2);
        put(a,y,b,mark?pearl:rr>6.5?honey:iron);
      }
      for(const k of [-1,1]) for(const p of [-1,1]) put(k*5,y+1,p*5,red);
      break;
  }
  return name;
}

// Outlying districts. Pick the same variant on each rebuild, independent of
// the order in which the streaming renderer first approaches the lot.
const districts = [
  ['arc', 'ribbon', 'twin', 'atrium', 'pagoda', 'ribbon', 'station', 'atrium'],
  ['chalet', 'mill', 'inn', 'lookout', 'chalet', 'lodge', 'mill', 'chalet', 'inn', 'lodge', 'dome'],
  ['refinery', 'works', 'gantry', 'silos', 'depot', 'works', 'tank', 'refinery', 'silos', 'station'],
  ['hotel', 'cabana', 'scoop', 'marina', 'villa', 'hotel', 'cabana', 'villa', 'lighthouse', 'marina', 'cabana'],
  ['guild', 'keep', 'inn', 'mill', 'gallery', 'guild', 'clock', 'inn', 'guild', 'gallery'],
  ['hangar', 'rocket', 'dome', 'uplink', 'control', 'prism', 'hangar', 'lab', 'control', 'dome']
];
const districtColors = [
  [0x00b2c7,0xf5ab33,0xff7965,0x5577db,0x80e4ce,0xbd82e2],
  [0x378c78,0xb03c36,0x40668d,0xc57739,0x4a6179,0xac5f47],
  [0xd85327,0xf79622,0x2d99a2,0xf6bf2a,0xd94742,0x4382bf],
  [0xfd8085,0xffc849,0x62d3be,0x64b5f6,0xff9465,0xea8fce],
  [0xb44e3d,0x008479,0x885749,0x386279,0xb46938,0x975434],
  [0x2beaff,0x85e9ff,0xff8041,0x9878ff,0x26ebc6,0x5ca7f5]
];
const neighbors = districts.map(()=>[]);
for(let id=15;id<lots.length;id++) neighbors[districtAt(...lots[id])].push(id);
// Use a stable shuffle so the rarest landmarks aren't all on an outside edge.
const hash=i=>Math.imul(i^(i>>>16),0x6a09e667)>>>0;
const blockNames=['Pearl','Cedar','Vale','Aurora','Sky','Port','Grand','Royal',
  'Echo','Blue','Opal','Atlas','Starlight','Nova','Pine','Summit'];
const assignments=new Array(lots.length);
const counts=new Map();
neighbors.forEach((ids,district)=>{
  const choices=districts[district];
  const stop=destinations[district];
  ids.sort((a,b)=>hash(a)-hash(b)).forEach((id,i)=>{
    const landmark=lots[id][0]===stop.x+18 && lots[id][1]===stop.z-18;
    const kind=landmark ? ['arc','lodge','works','lighthouse','clock','rocket'][district]
      : choices[i%choices.length];
    const label=counts.get(kind)??(hash(kind.charCodeAt(0)+kind.length)%blockNames.length);
    counts.set(kind,label+1);
    assignments[id]={kind,district,prefix:blockNames[label%blockNames.length]};
  });
});

const timber=0x663b2b, copper=0xbf6740, slate=0x30425a, steel=0x718398;
const navy=0x192a42, teal=0x159788, snow=0xf5fcff;
const sides=[-1,1];
const abs=Math.abs;

function districtBuilding(id,write) {
  const {kind,district,prefix}=assignments[id];
  let seed=hash(id+507);
  const pick=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
  const accent=districtColors[district][pick(6)];
  const pane=[0x125084,0x1783a8,0x136b97,0x145978,0x0d709c][pick(5)];
  const tower=district===0, snowy=district===1, old=district===4;
  const rotate=pick(4);
  const put=rotate===0 ? write : rotate===1 ? (x,y,z,c,g)=>write(-z,y,x,c,g)
    : rotate===2 ? (x,y,z,c,g)=>write(-x,y,-z,c,g) : (x,y,z,c,g)=>write(z,y,-x,c,g);
  const name=title=>prefix+' '+title;
  function box(x0,y0,z0,x1,y1,z1,c,g=false) {
    for(let y=y0;y<=y1;y++) for(let z=z0;z<=z1;z++)
      for(let x=x0;x<=x1;x++) put(x,y,z,c,g);
  }
  function slab(x,y,z,w,d,c,g=false) { box(x-w,y,z-d,x+w,y,z+d,c,g); }
  function post(x,y,z,h,c) { box(x,y,z,x,y+h-1,z,c); }
  function flag(x,y,z,h,c) {
    post(x,y,z,h,slate);
    box(x+1,y+h-3,z,x+3,y+h-1,z,c);
    box(x+4,y+h-2,z,x+4,y+h-1,z,c);
  }
  // Faceted round sections use a closed top or an occasional internal floor
  // to tie the flat panels and chamfered corners together.
  function disk(x,y,z,r,c,hollow=false,g=false) {
    const bevel=Math.floor(.56*r);
    for(let a=-r;a<=r;a++) {
      const bound=Math.min(r,2*r-bevel-abs(a));
      for(let b=-bound;b<=bound;b++)
        if(!hollow || abs(a)>=r-1 || abs(b)>=bound-1) put(x+a,y,z+b,c,g);
    }
  }
  function needle(x,y,z,h) {
    post(x,y,z,h,steel);
    for(let i=1;i<h;i+=4) put(x,y+i,z,red);
    put(x,y+h,z,red);
  }
  function cap(x,y,z,r,c) {
    for(let j=0;j<=r;j++) disk(x,y+j,z,r-j,c,j>0 && j<r-1);
  }
  function copse(x,y,z) {
    put(x,y,z,copper);
    slab(x,y+1,z,1,1,0x357744);
    post(x,y+2,z,1,0x89bd3f);
  }
  // Rectangular open lobbies with usable floors and an optional wraparound cornice.
  function rooms(x,y,z,w,d,n,wall,trim,{pitch=4,window=pane,ledge=false,bay=4,wide=false}={}) {
    for(let level=0;level<n;level++){
      const base=y+level*pitch;
      for(let side of sides) for(let axis=0;axis<2;axis++) {
        const extent=axis?d:w;
        for(let i=-extent;i<=extent;i++) {
          const a=x+(axis?side*w:i), b=z+(axis?i:side*d);
          const edge=abs(i)===extent;
          for(let j=0;j<pitch-1;j++){
            if(!base && abs(i)<=(wide?2:1) && j<3) continue;
            const glass=!edge && i%bay!==0 && j>=1 && (j<3 || wide);
            put(a,base+j,b,glass?window:edge?trim:wall,glass);
          }
        }
      }
      const top=base+pitch-1;
      if(w>5 && d>5)for(let s of sides)for(let t of sides)
        post(x+s*(w-3),base,z+t*(d-3),pitch-1,trim);
      const e=ledge?1:0;
      slab(x,top,z,w+e,d+e,trim);
      slab(x,top,z,w-1,d-1,0xb9b8b9);
    }
    return y+pitch*n;
  }
  function gable(x,y,z,w,d,wall,roof) {
    // The overlap between roof courses stays one cell thick, even at the ridge.
    for(let j=0;j<=w;j++) {
      const r=w-j;
      for(let s of sides){
        box(x-r,y+j,z+s*d,x+r,y+j,z+s*d,wall);
        put(x,y+j,z+s*d,timber);
        if(r>=3) for(let t of sides) put(x+2*t,y+j,z+s*d,pane,true);
        const a=x+s*r;
        box(a,y+j,z-d-1,a,y+j,z+d+1,roof);
        box(a+s,y+j,z-d-1,a+s,y+j,z+d+1,snowy?snow:roof);
      }
    }
    if(snowy) box(x,y+w+1,z-d-1,x,y+w+1,z+d+1,snow);
  }
  function stack(x,y,z,h,col) {
    for(let j=0;j<h;j++) slab(x,y+j,z,1,1,j===h-1?slate:j>=h-6 && (j&2)?pearl:col);
    put(x,y+h-1,z,navy);
  }
  function shade(x,y,z,w,c) {
    for(let i=-w;i<=w;i++) {
      const col=i&1?pearl:c;
      put(x+i,y,z,col); put(x+i,y,z+1,col); put(x+i,y-1,z+1,col);
    }
  }
  function pump(x,y,z,w=2) {
    box(x-w,y,z-1,x+w,y+1,z+1,steel);
    slab(x,y+2,z,w,1,pearl);
    for(let i=1-w;i<w;i++) put(x+i,y+1,z+1,iron);
  }
  function pool(x,y,z,w,d) {
    slab(x,y,z,w,d,pearl);
    slab(x,y,z,w-1,d-1,0x27daee,true);
    for(let t of sides) for(let s of sides) put(x+t*(w-1),y,z+s*(d-1),cyan,true);
  }
  function girders(x,y,z,h,width,depth,metal) {
    for(let s of sides)for(let t of sides)post(x+s*width,y,z+t*depth,h,metal);
    const span=2*width;
    for(let j=0;j<h;j++)for(let s of sides) {
      const offset=abs(j%(span*2)-span)-width;
      put(x+offset,y+j,z+s*depth,metal);
      if(j%span===0) slab(x,y+j,z,width,depth,metal);
      else put(x+offset,y+j-1,z+s*depth,metal);
    }
  }
  switch(kind) {
    case 'arc': {
      const h=7+pick(4);
      rooms(0,0,0,8,7,2,ivory,pearl,{ledge:true});
      const top=rooms(0,8,0,6,5,h,navy,steel,{window:pane,wide:true});
      for(let s of sides)for(let t of sides) {
        post(6*s,8,t*6,top-5,pearl);
        post(5*s,8,t*6,top-5,accent);
        post(7*s,8,t*5,top-5,pearl);
        for(let j=0;j<top-8;j++) {
          const a=abs(j%16-8)-4;
          put(a,8+j,t*6,accent);
          put(a,9+j,t*6,accent);
        }
      }
      pump(0,top,0);
      needle(1,top+3,0,6);
      return name('Exchange');
    }
    case 'twin': {
      const left=8+pick(4),right=left-2;
      const top=rooms(0,0,0,9,7,2,accent,pearl,{ledge:true});
      for(let s of sides){
        const y=rooms(s*6,top,0,3,5,s<0?left:right,navy,pearl,{bay:5,wide:true});
        for(let t of sides) post(s*6,top,t*6,y-top+2,accent);
        pump(s*6,y,0);
        needle(s*6,y+3,0,6);
      }
      for(let y of [15,top+right*4-5]) {
        slab(0,y,0,2,2,accent);
        for(let s of sides) box(-2,y+1,s*2,2,y+3,s*2,pane,true);
        slab(0,y+4,0,2,2,pearl);
      }
      return name('Skybridge');
    }
    case 'ribbon':
    case 'prism': {
      const h=6+pick(5), frame=tower?pearl:navy;
      const top=rooms(0,0,0,6,6,h,frame,frame,{bay:6,wide:true});
      for(let y=1;y<top;y++)for(let i=-6;i<=6;i++)
        for(const s of sides) {
          if((y+s*i+20)%9<2) put(i,y,s*7,accent);
          if((y-s*i+7)%9<2) put(s*7,y,i,accent);
        }
      slab(0,top,0,7,7,frame);
      rooms(0,top+1,0,4,4,1,steel,frame);
      needle(2,top+5,-2,7);
      return name(tower?'Plaza':'Photonics');
    }
    case 'atrium': {
      const n=4+pick(4), y=rooms(0,0,0,8,6,n,accent,pearl,{ledge:true,bay:4});
      for(let i=-8;i<=8;i+=4) for(let s of sides)post(i,3,7*s,y-1,pearl);
      for(let i=-4;i<=4;i++) {
        const h=3-Math.floor(abs(i)/2);
        for(let b=0;b<h;b++) for(let s of sides) put(i,y+b,s*3,pane,true);
        box(i,y+h-1,-3,i,y+h-1,3,pane,true);
      }
      for(let s of sides) for(let t of sides)copse(s*6,y,t*4);
      return name('Atrium');
    }
    case 'pagoda': {
      let y=0;
      for(let r=8;r>=4;r--){
        y=rooms(0,y,0,r,r,2,accent,slate,{ledge:true});
        for(let s of sides)for(let t of sides)put((r+1)*s,y,(r+1)*t,honey);
      }
      cap(0,y,0,4,slate);
      needle(0,y+5,0,5);
      return name('Pavilion');
    }
    case 'inn':
    case 'chalet':
    case 'lodge':
    case 'mill': {
      const mill=kind==='mill', lodge=kind==='lodge', w=lodge?8:6,d=6+pick(2);
      const stories=mill?2:lodge?4+pick(2):2+pick(2);
      const wall=old?[ivory,0xf9dfaa,0xe29d70][pick(3)]:[ivory,0xd78851,0xd2a46f][pick(3)];
      const y=rooms(0,0,0,w,d,stories,wall,timber,{pitch:5,bay:3});
      for(let s of sides){
        for(let i=-w;i<=w;i+=3)if(abs(i)>1)post(i,0,d*s,y,timber);
        for(let j=4;j<y;j+=5){
          slab(0,j,s*(d+1),w,0,snowy?snow:timber);
          for(let a of [-4,4]) {
            if(mill)continue;
            slab(a,j-1,s*(d+1),1,0,copper);
            slab(a,j,s*(d+1),1,0,0x4b9f4b);
            put(a,j+1,s*(d+1),accent);
          }
        }
      }
      gable(0,y,0,w,d,wall,accent);
      stack(3,y,-3,w+2,copper);
      if(lodge) {
        // A corner cupola rises above the winding roof ridge.
        const b=y+w+1;
        for(let i=0;i<3;i++) {
          slab(-4,b-4+i,3,2,2,i===1?pane:timber,i===1);
        }
        slab(-4,b-1,3,3,3,accent);
        cap(-4,b,3,3,snow);
        flag(-4,b+4,3,5,accent);
        for(let s of sides) {
          for(let t of sides)post(s*9,0,t*6,y,timber);
          for(let k=4;k<y;k+=5)slab(s*9,k,0,0,6,snow);
        }
      }
      if(kind==='inn'){
        for(let s of sides){
          for(let t of sides)post((w+1)*s,0,t*d,y,timber);
          for(let k=4;k<y;k+=5){
            slab((w+1)*s,k,0,0,d,timber);
            for(let t of sides)for(let j=0;j<4;j++)put((w+1)*s,k-j-1,t*(d-j),timber);
          }
          // Painted hanging inn signs.
          slab(s*4,4,d+2,0,1,timber);
          post(s*4,2,d+3,2,honey);
        }
      }
      if(mill){
        // Water wheel, with two rims and open spokes.
        for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++) {
          const r=a*a+b*b;
          if(r>31)continue;
          if(!a || !b || r>=17) box(w+1,5+a,b,w+3,5+a,b,r>=17?timber:copper);
          if(r>20 && (a+b)%2===0)put(w+4,5+a,b,0xc28944);
        }
        put(w+4,5,0,honey);
      } else {
        for(let s of sides) post(w*s,0,d+2,4,timber);
        slab(0,4,d+2,w,0,snowy?snow:accent);
      }
      return name(mill?'Sawmill':lodge?'Lodge':kind==='inn'?'Inn':'Chalet');
    }
    case 'lookout': {
      const h=20+pick(9);
      rooms(0,0,0,6,6,1,timber,accent,{pitch:5});
      girders(0,5,0,h,3,3,timber);
      slab(0,5+h,0,7,7,accent);
      rooms(0,6+h,0,5,5,1,accent,timber,{pitch:5,bay:5});
      cap(0,11+h,0,6,snow);
      flag(0,18+h,0,6,accent);
      return name('Lookout');
    }
    case 'station':
    case 'works':
    case 'depot': {
      const depot=kind==='depot',y=rooms(0,0,0,9,7,depot?1:2,steel,accent,{wide:true,pitch:6});
      for(let x=-8;x<=8;x+=4)for(let s of sides)post(x,0,s*8,y,slate);
      // North-light sawtooth roof.
      for(let i=0;i<20;i++) {
        const j=i%5,x=i-10;
        box(x,y+j,-8,x,y+j,8,slate);
        if(j) {
          box(x,y,-7,x,y+j-1,-7,concrete);
          box(x,y,7,x,y+j-1,7,concrete);
          box(x,y+j-1,-8,x,y+j-1,8,slate);
          if(j===4) box(x,y,-6,x,y+2,6,pane,true);
        }
      }
      if(kind==='works'){
        stack(-6,y,-4,18+pick(10),copper);
        stack(5,y,-4,15+pick(8),copper);
      }else if(!depot){
        needle(4,y+4,0,17);
        needle(-6,y+4,0,8);
      }
      return name(depot?'Depot':kind==='station'?'Terminal':'Foundry');
    }
    case 'silos':
    case 'refinery': {
      const tall=kind==='silos', h=tall?22+pick(8):10+pick(4);
      slab(0,0,0,9,9,slate);
      for(let s of sides)for(let t of sides){
        const x=5*s,z=5*t,b=h+(tall?0:pick(5));
        for(let y=1;y<b;y++) {
          const belt=y===b-2||y===3||y%9===0;
          disk(x,y,z,4,belt?accent:tall?concrete:steel,y%6!==0);
        }
        disk(x,b,z,4,iron);
        cap(x,b+1,z,3,tall?bone:slate);
        post(x,b+5,z,2,accent);
        box(x-1,b+6,z,x+1,b+6,z,honey);
      }
      if(tall){
        for(let s of sides) box(-5,h+5,s*5,5,h+5,s*5,honey);
        slab(0,h+5,0,1,6,steel);
        box(-2,h+6,-2,2,h+8,2,pearl);
        slab(0,h+9,0,3,3,accent);
      }else{
        stack(0,1,0,h+17,copper);
        for(let s of sides) {
          box(-5,8,0,5,8,0,honey);
          post(s*5,1,0,8,honey);
          box(0,6,-5,0,6,5,accent);
          post(0,1,s*5,6,accent);
        }
      }
      return name(tall?'Elevator':'Refinery');
    }
    case 'tank': {
      const h=12+pick(7);
      rooms(0,0,0,7,7,1,steel,iron,{pitch:5});
      girders(0,5,0,h,4,4,accent);
      const b=h+5;
      disk(0,b,0,7,iron);
      for(let i=1;i<=9;i++)disk(0,b+i,0,7,i%4===0?navy:accent,true);
      disk(0,b+10,0,7,iron);
      cap(0,b+11,0,7,concrete);
      post(0,b+19,0,2,red);
      return name('Water Co.');
    }
    case 'gantry': {
      const h=19+pick(9);
      slab(0,0,0,10,8,steel);
      for(let s of sides) {
        girders(s*8,1,0,h,1,4,accent);
        slab(s*8,h+1,0,2,6,slate);
        box(-9,h+2,s*4,9,h+4,s*4,accent);
        box(-9,h+3,s*4,9,h+3,s*4,honey);
      }
      slab(0,h+5,0,10,5,accent);
      box(4,h+6,-2,8,h+8,2,pane,true);
      slab(6,h+9,0,3,3,iron);
      for(let i=0;i<4;i++) {
        const b=i<3?1:5,z=i<3?5-i*5:0;
        box(-6,b,z-1,4,b+3,z+1,[0x2969a8,accent,0xc34037,teal][i]);
        for(let x=-5;x<=3;x+=2)for(let s of sides)post(x,b,z+s*2,4,iron);
      }
      for(let s of sides)post(s*3,11,0,h-6,slate);
      box(-5,9,-2,5,11,2,honey);
      return name('Freight');
    }
    case 'hotel':
    case 'marina':
    case 'cabana':
    case 'villa': {
      const resort=kind==='hotel', cabana=kind==='cabana', marina=kind==='marina';
      const n=(resort?5:cabana?2:3)+pick(2),w=resort?8:7,d=cabana?5:6;
      const y=rooms(0,0,0,w,d,n,accent,pearl,{ledge:true});
      for(let s of sides){
        if(!marina)for(let t of sides)post(t*(w+1),0,s*(d-1),y+1,accent);
        for(let k=4;k<y;k+=4)for(let x=-w;x<=w;x++){
          if(!marina && abs(x)%4===2)post(x,k,s*(d+1),3,accent);
          else if(resort||marina)put(x,k,s*(d+1),marina?0x46c6d9:accent,marina);
        }
      }
      shade(0,4,d+1,4,accent);
      if(resort) {
        rooms(2,y,-1,4,4,1,accent,pearl,{ledge:true});
        pump(2,y+4,-1);
        for(let i=-1;i<=1;i++)post(-5+i,y,0,6+2*i,accent);
      } else if(marina) {
        pool(0,y,-1,5,4);
        for(let s of sides)copse(s*5,y,5);
      } else if(cabana){
        gable(0,y,0,7,5,pearl,accent);
        for(let s of sides)post(s*7,0,7,4,timber);
        slab(0,4,7,7,0,pearl);
      }else{
        cap(0,y,0,7,accent);
        for(let s of sides)for(let t of sides)post(7*s,y,6*t,2,pearl);
      }
      return name(resort?'Palms':marina?'Marina':cabana?'Cabana':'Villa');
    }
    case 'lighthouse': {
      const h=6+pick(3);
      let y=rooms(0,0,0,7,7,1,pearl,red,{pitch:5,ledge:true});
      for(let i=0;i<h;i++){
        const w=i<2?5:i<5?4:3;
        for(let j=0;j<4;j++){
          disk(0,y,0,w,i%2?red:pearl,j!==3);
          if(j===1)for(let s of sides)put(0,y,w*s,pane,true);
          y++;
        }
      }
      disk(0,y,0,6,slate);
      for(let i=1;i<5;i++){
        disk(0,y+i,0,3,0xffd553,false,true);
        for(let s of sides)for(let t of sides)put(2*s,y+i,2*t,slate);
      }
      cap(0,y+5,0,5,red);
      needle(0,y+11,0,4);
      return name('Lighthouse');
    }
    case 'scoop': {
      const y=rooms(0,0,0,8,7,2,accent,pearl,{pitch:5,bay:5,ledge:true});
      shade(0,4,8,7,accent);
      for(let i=0;i<10;i++) disk(0,y+i,0,1+Math.floor(i*.5),i%2?0xf9bb65:0xc9773e,true);
      for(let i=0;i<10;i++) disk(0,y+10+i,0,[5,6,6,6,6,6,5,4,3,2][i],0xff94be,i>0&&i<9);
      for(let s of sides)for(let t of sides) {
        put(3*s,y+13,6*t,red);
        put(6*s,y+15,2*t,honey);
        put(2*s,y+17,t*4,porcelain);
      }
      box(-1,y+20,-1,1,y+22,1,red);
      post(0,y+23,0,2,timber);
      return name('Gelato');
    }
    case 'guild': {
      // Two adjoining merchants' houses, each with a stepped Dutch gable.
      for(let s of sides) {
        const x=4*s, wall=s===1?accent:copper;
        const y=rooms(x,0,0,4,7,(s===1?4:3)+pick(2),wall,ivory,{pitch:5,bay:3});
        for(let i=0;i<5;i++) {
          const w=4-i;
          for(let t of sides) {
            slab(x,y+2*i,7*t,w,0,wall);
            slab(x,y+2*i+1,7*t,w,0,ivory);
            if(i<3)put(x,y+2*i,t*7,pane,true);
          }
          if(w) box(x-w,y+2*i,-6,x-w+1,y+2*i+1,6,slate);
          box(x+w-(w?1:0),y+2*i,-6,x+w,y+2*i+1,6,slate);
        }
        shade(x,4,8,3,wall);
      }
      return name('Guild');
    }
    case 'keep': {
      const h=11+pick(4);
      rooms(0,0,0,8,8,2,concrete,slate,{pitch:5});
      for(let s of sides)for(let i=-6;i<=6;i+=2){
        post(8*s,10,i,2,concrete);post(i,10,s*8,2,concrete);
      }
      for(let s of sides)for(let t of sides){
        const x=s*7,z=t*7,b=s===t?h+3:h;
        for(let j=0;j<b;j++){
          disk(x,j,z,2,j%5===0?steel:concrete,j%5!==4);
          if(j%5===2)put(x,j,z+t*2,pane,true);
        }
        disk(x,b,z,3,bone);
        for(let u of sides) for(let j of [-2,0,2]){
          post(x+u*3,b+1,z+j,2,steel);post(x+j,b+1,z+u*3,2,steel);
        }
      }
      const y=rooms(0,10,0,4,4,3,bone,steel);
      cap(0,y,0,5,accent);
      flag(0,y+6,0,7,red);
      return name('Keep');
    }
    case 'clock': {
      const y=rooms(0,0,0,6,6,6+pick(3),accent,ivory,{pitch:5,bay:3});
      rooms(0,y,0,5,5,2,copper,ivory,{pitch:5,ledge:true});
      for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
        const r=a*a+b*b;
        if(r>19)continue;
        const hand=(a===0&&b>=0&&b<=2)||(b===0&&a>=0&&a<=2);
        const color=r>=13?honey:hand?navy:pearl;
        for(let s of sides){ put(a,y+4+b,s*6,color);put(s*6,y+4+b,a,color); }
      }
      cap(0,y+10,0,6,slate);
      post(0,y+17,0,4,honey);
      return name('Clocktower');
    }
    case 'gallery': {
      const y=rooms(0,0,0,8,7,3,ivory,pearl,{pitch:5,ledge:true});
      for(let i of [-8,-5,-2,2,5,8])for(let s of sides)post(i,0,s*8,y,pearl);
      disk(0,y,0,7,ivory);
      for(let i=0;i<7;i++)disk(0,y+1+i,0,[7,7,6,6,5,4,2][i],accent,true);
      disk(0,y+7,0,3,accent);
      disk(0,y+8,0,2,honey);
      post(0,y+9,0,5,honey);
      return name('Gallery');
    }
    case 'rocket': {
      // The booster, umbilical arms, launch gantry and pad share one volume.
      const h=37+pick(10);
      slab(0,0,0,10,9,slate);
      slab(0,1,0,9,8,steel);
      girders(-7,2,0,h,2,2,honey);
      for(let y=6;y<=h;y+=8) {
        slab(-7,y,0,3,3,navy);
        box(-5,y,0,-1,y+1,0,copper);
      }
      slab(-7,h+2,0,3,3,slate);
      needle(-7,h+3,0,9);
      const x=2;
      for(let y=2;y<h;y++) {
        const color=y<6||y>h-3||y===17||y===18?navy:y>h-6||y===9||y===10?accent:porcelain;
        disk(x,y,0,4,color,y%6!==0);
        if(y===h-7||y===h-8) for(let a=-2;a<=2;a++)put(x+a,y,4,0x126b99,true);
      }
      for(let i=0;i<11;i++)disk(x,h+i,0,4-Math.floor(i/3),i<3?navy:i>=8?accent:pearl);
      needle(x,h+11,0,3);
      for(let s of sides) {
        for(let i=2;i<h-13;i++) disk(x,i,s*6,2,i<5||i===8?navy:i<14?accent:pearl,i%5!==0);
        cap(x,h-13,s*6,2,accent);
        for(let j=0;j<7;j++)box(x+4,4+j,s,x+7-Math.floor(j/2),4+j,s,navy);
        box(x+3,19,s, x+4,28,s,accent);
      }
      return name('Orbiter');
    }
    case 'dome': {
      const base=snowy?steel:navy;
      const y=rooms(0,0,0,7,7,2+pick(2),base,accent,{pitch:5,bay:5});
      disk(0,y,0,9,slate);
      for(let i=0;i<10;i++) {
        const r=[9,9,9,8,8,7,6,5,4,2][i];
        disk(0,y+1+i,0,r,i===1?accent:snow,true);
        slab(0,y+1+i,r,1,0,navy);
      }
      disk(0,y+10,0,3,snow);
      disk(0,y+11,0,2,navy);
      for(let j=0;j<6;j++) {
        const z=5+j, b=y+4+j;
        box(-1,b,z,1,b+3,z,j===5?navy:accent);
      }
      put(0,y+11,10,cyan,true);
      return name('Observatory');
    }
    case 'hangar': {
      const h=9+pick(5);
      for(let s of sides) {
        box(s*9,0,-9,s*9,h,9,steel);
        for(let j=-9;j<=9;j+=3)post(s*10,0,j,h+1,navy);
        for(let j=-9;j<=9;j++) {
          const wall=abs(j)>=6;
          post(j,wall?0:h-3,9*s,wall?h+1:4,wall?slate:accent);
          if(wall)box(j,4,9*s,j,5,9*s,pane,true);
        }
      }
      for(let x=-9;x<=9;x++) {
        const rise=4-Math.floor(abs(x)/2);
        for(let s of sides)post(x,h+1,s*9,rise,steel);
        box(x,h+rise,-9,x,h+rise+1,9,porcelain);
        for(let j=-9;j<=9;j+=3)put(x,h+rise+1,j,navy);
      }
      // A low swept-wing shuttle on a maintenance cradle.
      slab(0,0,0,1,6,slate);
      slab(0,0,0,9,1,steel);
      for(let j=-6;j<=7;j++){
        const w=Math.min(6,7-j);
        slab(0,1,j,w,0,pearl);
        slab(0,2,j,j>5?0:1,0,j>1&&j<5?cyan:accent);
        if(j<-2) for(let s of sides)post(s*4,2,j,-j-2,navy);
      }
      return name('Hangar');
    }
    case 'control':
    case 'lab': {
      const h=kind==='lab'?3:7+pick(4);
      let y=rooms(0,0,0,7,7,1,navy,accent,{pitch:5});
      y=rooms(0,y,0,4,4,h,steel,slate,{bay:6});
      for(let t of sides)for(let s of sides)post(5*s,5,4*t,y-5,accent);
      for(let i=0;i<3;i++)disk(0,y+i,0,5+i,navy);
      disk(0,y+3,0,9,accent);
      for(let j=4;j<=7;j++)disk(0,y+j,0,8,pane,true,true);
      disk(0,y+8,0,9,snow);
      disk(0,y+9,0,7,slate);
      pump(0,y+10,0);
      for(let s of sides)needle(4*s,y+10,0,6+pick(4));
      if(kind==='lab'){
        for(let s of sides)for(let t of sides){
          post(6*s,5,5*t,y-1,navy);
          post(6*s,6,6*t,y-7,accent);
        }
        disk(0,10,0,8,navy,true);
        disk(0,11,0,8,accent,true);
        disk(0,12,0,8,navy,true);
      }
      return name(kind==='lab'?'Laboratory':'Control');
    }
    case 'uplink': {
      const h=17+pick(8);
      rooms(0,0,0,7,7,1,navy,accent,{pitch:5});
      girders(0,5,0,h,3,3,steel);
      slab(0,h+5,0,4,4,navy);
      // A parabolic dish with a central receiver and two feed supports.
      for(let a=-10;a<=10;a++)for(let b=-10;b<=10;b++) {
        const rr=a*a+b*b;
        if(rr>104)continue;
        const y=h+6+Math.floor(rr/16);
        post(a,y,b,2,rr>85?accent:pearl);
      }
      post(0,h+8,0,8,navy);
      disk(0,h+16,0,2,accent);
      for(let s of sides)for(let j=0;j<=7;j++)post(s*j,h+15-j,0,2,slate);
      return name('Uplink');
    }
  }
}
