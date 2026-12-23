// A wrecking chain rewards sustained destruction. Any broken block keeps it
// alive for CHAIN_WINDOW seconds. Crossing a threshold raises the cash multiplier.
export const TIERS=[
  {at:0,mult:1,name:'',color:'#a2ffd8'},
  {at:300,mult:1.5,name:'Spree',color:'#9cf06a'},
  {at:1100,mult:2,name:'Rampage',color:'#ffcf47'},
  {at:2800,mult:2.5,name:'Cataclysm',color:'#ff8a4c'},
  {at:6500,mult:3,name:'Apocalypse',color:'#ff5bd0'}
]
export const CHAIN_WINDOW=2.6
export const TOPPLE_WINDOW=7
const multiNames=['','','Double topple','Triple topple','Quad topple']

export class Chain {
  constructor(){this.reset()}
  reset(){
    this.blocks=0;this.time=0;this.tier=0;this.peak=0
    this.toppled=[];this.clock=0
  }
  get mult(){return TIERS[this.tier].mult}
  get name(){return TIERS[this.tier].name}
  get color(){return TIERS[this.tier].color}
  // Fraction of the way from this tier to the next, for the HUD bar.
  get progress(){
    const next=TIERS[this.tier+1]
    if(!next)return 1
    const base=TIERS[this.tier].at
    return Math.min(1,(this.blocks-base)/(next.at-base))
  }
  get left(){return Math.max(0,this.time/CHAIN_WINDOW)}
  // Returns the new tier index when a threshold is crossed, otherwise 0.
  add(blocks){
    if(!(blocks>0))return 0
    this.blocks+=blocks
    this.time=CHAIN_WINDOW
    let t=this.tier
    while(t+1<TIERS.length&&this.blocks>=TIERS[t+1].at)t++
    const up=t>this.tier?t:0
    this.tier=t
    this.peak=Math.max(this.peak,t)
    return up
  }
  // Count buildings brought down close together. Returns the run length.
  topple(){
    this.toppled=this.toppled.filter(t=>this.clock-t<TOPPLE_WINDOW)
    this.toppled.push(this.clock)
    this.time=Math.max(this.time,CHAIN_WINDOW)
    return this.toppled.length
  }
  static multiName(n){return n>=5?'Mega topple':multiNames[n]||''}
  // Returns the number of blocks in a chain that just expired.
  update(dt){
    this.clock+=dt
    if(this.time<=0)return 0
    this.time-=dt
    if(this.time>0)return 0
    const ended=this.blocks
    this.blocks=0;this.tier=0;this.time=0
    return ended
  }
}
