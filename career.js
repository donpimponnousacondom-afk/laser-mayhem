import {districts} from './layout.js'
const validZone=id=>Number.isInteger(id)&&id>=0&&id<districts.length
export const upgrades=[
  {id:'saw',name:'Buzzsaw',icon:'saw',color:'#bbd569',cost:[650],tip:'Send a spinning disc straight through a floor.',tool:3},
  {id:'meteor',name:'Meteor',icon:'meteor',color:'#ff8561',cost:[3800],tip:'Call down a space rock on your crosshair.',tool:4},
  {id:'glove',name:'Grav glove',icon:'glove',color:'#6fdbbc',cost:[6500],tip:'Hold to grab. Swing to smash. Release to throw.',tool:5},
  {id:'speed',name:'Overdrive',icon:'speed',color:'#74cbd2',cost:[400,2400,8400],tip:'Run 25% faster and boost flight speed per level.'},
  {id:'boots',name:'Anti-grav boots',icon:'boots',color:'#e9a1ca',cost:[1700],tip:'Jump higher and bounce off hard landings.',toggle:true},
  {id:'jet',name:'Jetpack',icon:'jet',color:'#ffbe59',cost:[4200],tip:'Hold jump to rocket up. Fly at turbo speed.',toggle:true},
  {id:'cooling',name:'Rapid fire',icon:'rapid',color:'#ff8164',cost:[1200,5200,14500],tip:'Cut weapon cooldowns by 15% per level.'},
  {id:'profit',name:'Scrap bonus',icon:'cash',color:'#91ce73',cost:[2200,11500,34500],tip:'Earn 50% more per block with each level.'}
]
// The two final upgrades share one currency, awarded only by a full clear.
export const prizes=[
  {id:'punch',name:'Haymaker',icon:'fist',tip:'Hold to charge, release to punch. Aim down to rip up the street.',tool:6},
  {id:'mega',name:'Supermassive',icon:'well',tip:'Enlarge black holes to swallow whole buildings. Longer cooldown.',toggle:true}
]
export const cash=n=>'$'+n.toLocaleString('en-US')
const saveKey='mayhem.career.v2'
const clean=n=>Number.isSafeInteger(n)&&n>=0?n:0
export class Career {
  constructor(storage){
    let data={}
    try{
      this.storage=storage||localStorage
      data=JSON.parse(this.storage.getItem(saveKey))||{}
    }catch{}
    this.wallet=clean(data.wallet)
    this.strikes=data.strikes===1?1:0
    this.level={}
    this.off={}
    for(const entry of upgrades){
      this.level[entry.id]=Math.min(entry.cost.length,clean(data.level?.[entry.id]))
      if(entry.toggle)this.off[entry.id]=!!data.off?.[entry.id]
    }
    this.clears=Array.isArray(data.clears)?[...new Set(data.clears.filter(validZone))].slice(0,prizes.length):[]
    let earned=this.clears.length
    for(const entry of prizes){
      const owned=earned>0&&data.level?.[entry.id]===1
      this.level[entry.id]=owned?1:0
      if(owned)earned--
      if(entry.toggle)this.off[entry.id]=owned&&!!data.off?.[entry.id]
    }
    this.fraction=0;this.pending=false
  }
  save(){
    if(!this.pending)return
    const {wallet,level,off,strikes,clears}=this
    try{this.storage.setItem(saveKey,JSON.stringify({wallet,level,off,strikes,clears}));this.pending=false}catch{}
  }
  giveStrike(){this.strikes=1;this.pending=true;this.save()}
  useStrike(){
    if(!this.strikes)return false
    this.strikes=0;this.pending=true;this.save()
    return true
  }
  earn(blocks,bonus=0){
    this.fraction+=blocks*(1+this.level.profit*.5)+bonus
    const whole=Math.floor(this.fraction)
    this.fraction-=whole
    this.wallet+=whole
    this.pending=true
    return whole
  }
  get cooldown(){return 1-.15*this.level.cooling}
  active(id){return !!this.level[id]&&!this.off[id]}
  get keys(){return this.clears.length-this.level.punch-this.level.mega}
  clearDistrict(key){
    if(!validZone(key)||this.clears.length>=prizes.length||this.clears.includes(key))return false
    this.clears.push(key)
    this.pending=true;this.save()
    return true
  }
  hasTool(i){
    if(i===6)return this.active('punch')
    return i>=0&&i<3 || this.active(upgrades.find(entry=>entry.tool===i)?.id)
  }
  buy(id){
    const special=prizes.find(a=>a.id===id)
    if(special){
      if(this.level[id]&&special.toggle)this.off[id]=!this.off[id]
      else if(this.level[id]||this.keys<1)return false
      else this.level[id]=1
      this.pending=true;this.save()
      return true
    }
    const item=upgrades.find(a=>a.id===id)
    if(!item)return false
    const n=this.level[id]
    if(item.toggle&&n)this.off[id]=!this.off[id]
    else{
      const cost=item.cost[n]
      if(cost===undefined||this.wallet<cost)return false
      this.level[id]++
      this.wallet-=cost
      this.off[id]=false
    }
    this.pending=true;this.save()
    return true
  }
}
