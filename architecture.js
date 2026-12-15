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
