import {districtAt,districts} from './layout.js'

// Count actual buildings down, using exactly the criterion displayed by the
// city map. Never accumulate percentages across rebuilds or island changes.
export class DistrictClears {
  constructor(game){
    this.g=game
    this.zones=districts.map(({name},id)=>({name,id,lots:[],down:0,percent:0}))
    this.last=-1
    this.notice=[]
    game.city.towers.forEach((b,i)=>this.zones[districtAt(...b.lot)].lots.push(i))
    this.update()
  }
  update(){
    const {city,career}=this.g
    if(this.last===city.down)return
    this.last=city.down
    for(const zone of this.zones){
      const {lots,id}=zone
      zone.down=lots.reduce((n,i)=>n+Number(city.towers[i].down),0)
      zone.percent=lots.length?Math.floor(100*zone.down/lots.length):0
      // A nuked city earns no district keys until it is rebuilt.
      if(zone.percent===100&&!this.g.nuked&&career.clearDistrict(id))this.notice.push(zone.name)
    }
  }
  here(){
    return this.zones[districtAt(this.g.pos.x,this.g.pos.z)]
  }
  // With a few towers left, guide the player to the nearest surviving one.
  guide(zone){
    const {city,pos}=this.g
    if(zone.percent<75||zone.percent===100)return null
    let closest=null,best=Infinity
    for(const i of zone.lots){
      const b=city.towers[i]
      if(b.down)continue
      const d=(b.lot[0]-pos.x)**2+(b.lot[1]-pos.z)**2
      if(d<best){closest=b;best=d}
    }
    if(!closest)return null
    const point=closest.mesh.position.clone()
    point.y=Math.max(2,closest.bounds.max.y+2)
    return point
  }
}
