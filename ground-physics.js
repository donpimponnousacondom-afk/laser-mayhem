import R from '@dimforge/rapier3d-compat'
import {HALF} from './layout.js'

// Terrain uses 32² tiles of 18² one-metre columns. Keep one flat collider
// per intact tile. Only deformed tiles need the merged boxes below. A slab
// closes the bottom of every crater, with a solid lip at the seawall.
const N=32,W=18,half=N*W/2,bottom=-16
export class GroundPhysics {
  constructor(world,terrain){
    this.world=world
    this.terrain=terrain
    this.tiles=[]
    this.depths=new Int8Array(W*W)
    this.box(-HALF,-HALF,HALF*2,HALF*2,bottom-.5,bottom)
    for(const z of [-HALF,half])this.box(-HALF,z,HALF*2,HALF-half)
    for(const x of [-HALF,half])this.box(x,-half,HALF-half,2*half)
    for(let id=0;id<N*N;id++){
      const x=(id%N)*W-half,z=(id>>5)*W-half
      this.tiles[id]=[this.box(x,z,W,W)]
    }
    this.sync()
  }
  box(x,z,w,d,y=bottom,top=0){
    const desc=R.ColliderDesc.cuboid(w/2,(top-y)/2,d/2)
      .setTranslation(x+w/2,(top+y)/2,z+d/2).setFriction(.87)
    return this.world.createCollider(desc)
  }
  sync(){
    const a=this.depths
    const dirty=this.terrain.consumeChanges()
    for(const id of dirty){
      const boxes=this.tiles[id],x0=(id%N)*W-half,z0=(id>>5)*W-half
      // Wake sleeping pieces when the road falls out from under them.
      for(const col of boxes)this.world.removeCollider(col,true)
      boxes.length=0
      for(let z=0;z<W;z++)for(let x=0;x<W;x++)
        a[z*W+x]=this.terrain.heightAt(x0+x+.5,z0+z+.5)
      for(let k=0;k<a.length;k++){
        const top=a[k]
        if(top===bottom)continue
        const x=k%W,z=Math.floor(k/W)
        let w=1,d=1
        while(x+w<W&&a[k+w]===top)w++
        extend:while(z+d<W){
          for(let i=0;i<w;i++)if(a[k+d*W+i]!==top)break extend
          d++
        }
        boxes.push(this.box(x0+x,z0+z,w,d,bottom,top))
        for(let i=k;i<k+d*W;i+=W)a.fill(bottom,i,i+w)
      }
    }
    return dirty
  }
}
