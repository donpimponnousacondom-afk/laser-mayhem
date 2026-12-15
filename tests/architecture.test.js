import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {endianness} from 'node:os'
import {configureLayout,lots} from '../layout.js'
import {construct} from '../architecture.js'

const W=23, P=W*W, cells=new Uint32Array(P*86), queue=new Uint32Array(cells.length)
const steps=[1,-1,W,-W,P,-P]

// Enclose every building in an empty one-cell guard band, just as the renderer does.
function build(id,seed){
  cells.fill(0)
  return construct(id,(x,y,z,c,glass)=>{
    if(!Number.isInteger(x)||!Number.isInteger(y)||!Number.isInteger(z)||
       Math.abs(x)>10||Math.abs(z)>10||y<0||y>=86||!Number.isInteger(c)||c<=0||c>0xffffff)
      assert.fail(`Invalid voxel at lot ${id} on seed ${seed}`)
    cells[x+11+(z+11)*W+y*P]=c|(glass?0x1000000:0)
  },seed)
}

function digest(seed,ids){
  const hash=createHash('sha256')
  for(const id of ids){
    hash.update(build(id,seed))
    const bytes=Buffer.from(cells.buffer)
    hash.update(endianness()==='BE'?bytes.swap32():bytes)
  }
  return hash.digest('hex')
}

test('Classic island retains every original building name, voxel, color and glass flag',()=>{
  configureLayout(0)
  const classic='e3beece82f4d6912431746fada4bed39ded5129d2222aee2e8d5e3f6a5d60c45'
  assert.equal(digest(0,lots.keys()),classic)
  assert.equal(digest(undefined,lots.keys()),classic)
})

test('Seeded islands are reproducible through layout changes and reordered tower loads',()=>{
  const ids=[0,159,5,41,12,100]
  configureLayout(1)
  const first=digest(1,ids)
  configureLayout(0xffffffff)
  assert.notEqual(digest(0xffffffff,ids),first)
  assert.equal(digest(-1,ids),digest(0xffffffff,ids))
  configureLayout(1)
  digest(1,[...ids].reverse())
  assert.equal(digest(1,ids),first)
  configureLayout(0)
})

test('Seeded landmarks and ordinary buildings are single grounded components',()=>{
  const fronts=new Set()
  for(const seed of [1,2,8,10,21,0x80000000,0x65ef2217,0xffffffff]){
    configureLayout(seed)
    const names=new Set()
    for(let id=0;id<lots.length;id++){
      const name=build(id,seed)
      assert(name && !names.has(name),`Missing or duplicate name at lot ${id} on seed ${seed}`)
      names.add(name)
      if(!id)fronts.add(name.split(' ').pop())
      let root=0
      while(root<P && !cells[root])root++
      assert(root<P,`${name} needs a foundation`)
      queue[0]=root
      cells[root]=0
      let n=1
      for(let j=0;j<n;j++){
        for(const offset of steps){
          const k=queue[j]+offset
          if(cells[k]){queue[n++]=k;cells[k]=0}
        }
      }
      assert.equal(cells.findIndex(Boolean),-1,`Unconnected voxel in ${name} on seed ${seed}`)
    }
    const types=new Set([...names].map(s=>s.split(' ').pop()))
    for(const landmark of ['Titan','Saucer','Quack','Burger','Gateway'])assert(types.has(landmark))
  }
  assert(fronts.size>=5)
  configureLayout(0)
})
