// Lifetime goals. Each pays once, the moment its counter crosses the line.
// Goals read only career.stats, so progress counts from every mode and island.
export const trophies=[
  {id:'timber',name:'Timber!',tip:'Bring down your first building.',stat:'towers',goal:1,reward:250},
  {id:'tipper',name:'Tower tipper',tip:'Bring down 50 buildings.',stat:'towers',goal:50,reward:2500},
  {id:'skyline',name:'Skyline erased',tip:'Bring down 203 buildings, one whole Mayhem Island.',stat:'towers',goal:203,reward:9000},
  {id:'crew',name:'Wrecking crew',tip:'Destroy 100,000 blocks.',stat:'blocks',goal:1e5,reward:2000},
  {id:'million',name:'Seven figures',tip:'Destroy 1,000,000 blocks.',stat:'blocks',goal:1e6,reward:15000},
  {id:'rampage',name:'Rampage',tip:'Keep a chain going until it reaches ×2.',stat:'bestChain',goal:2,reward:800},
  {id:'apocalypse',name:'Apocalypse now',tip:'Reach the ×3 Apocalypse chain.',stat:'bestChain',goal:4,reward:6000},
  {id:'sweeper',name:'Street sweeper',tip:'Smash 5,000 pieces of street furniture.',stat:'props',goal:5000,reward:2500},
  {id:'quack',name:'Duck and cover',tip:'Unleash Mayhem for the first time.',stat:'mayhem',goal:1,reward:300},
  {id:'encounter',name:'Close encounter',tip:'Shoot down a UFO.',stat:'ufos',goal:1,reward:750},
  {id:'admiral',name:'Fleet admiral',tip:'Shoot down 20 UFOs.',stat:'ufos',goal:20,reward:5000},
  {id:'rod',name:'Rod from god',tip:'Call down an orbital strike.',stat:'strikes',goal:1,reward:1500},
  {id:'driver',name:'Pile driver',tip:'Slam a section into the street 10 times.',stat:'slams',goal:10,reward:1200},
  {id:'licensed',name:'Licensed contractor',tip:'Complete 5 contracts.',stat:'contracts',goal:5,reward:1500},
  {id:'tycoon',name:'Demolition tycoon',tip:'Complete 30 contracts.',stat:'contracts',goal:30,reward:9000},
  {id:'hopper',name:'Island hopper',tip:'Visit 5 different islands.',stat:'islands',goal:5,reward:1500},
  {id:'blitzed',name:'Blitzed',tip:'Score 25,000 in a Blitz.',stat:'blitzBest',goal:25000,reward:2000},
  {id:'blitzkrieg',name:'Blitzkrieg',tip:'Score 100,000 in a Blitz.',stat:'blitzBest',goal:1e5,reward:8000}
]

// Award every newly met trophy. Returns the fresh ones so the HUD can celebrate.
export function checkTrophies(career){
  const fresh=[]
  for(const t of trophies){
    if(career.trophies.includes(t.id)||career.stats[t.stat]<t.goal)continue
    career.trophies.push(t.id)
    career.earn(0,t.reward)
    fresh.push(t)
  }
  if(fresh.length)career.pending=true
  return fresh
}

export function progress(career,t){
  return Math.min(1,career.stats[t.stat]/t.goal)
}
