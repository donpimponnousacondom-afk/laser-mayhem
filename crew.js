import {trophies,progress} from './trophies.js'
import {TIERS} from './chain.js'
import {cash} from './career.js'
import './crew.css'

// HUD and menus for the Wrecking Crew update: chain meter, floating cash,
// callouts, contracts, the Blitz clock, trophies and the Blitz scorecard.
const $=id=>document.getElementById(id)
const text=(el,v)=>{v=String(v);if(el.textContent!==v)el.textContent=v}
const fmt=n=>Math.round(n).toLocaleString('en-US')
const POP_LIFE=1.05
const pops=[]
let banners=[],bannerTime=0,rows=[]

function clock(s){
  s=Math.ceil(s)
  return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}

export const crewHUD={
  callout(msg,color='#ffcf47',size=1,duration=1500){
    const layer=$('callouts')
    const el=document.createElement('div')
    el.className='callout';el.textContent=msg
    el.style.color=color;el.style.setProperty('--s',size)
    layer.prepend(el)
    while(layer.children.length>3)layer.lastElementChild.remove()
    const motion=matchMedia('(prefers-reduced-motion:reduce)').matches
    el.animate(motion?[{opacity:1},{opacity:1,offset:.8},{opacity:0}]:[
      {opacity:0,transform:'scale(1.9) rotate(-4deg)'},
      {opacity:1,transform:'scale(.94) rotate(-2deg)',offset:.12},
      {opacity:1,transform:'scale(1) rotate(-2deg)',offset:.22},
      {opacity:1,transform:'scale(1) rotate(-2deg) translateY(-.2em)',offset:.8},
      {opacity:0,transform:'scale(.92) rotate(-2deg) translateY(-.9em)'}
    ],{duration,easing:'ease-out'}).onfinish=()=>el.remove()
  },
  // Cash floats up from the impact. Nearby hits within a moment share one label.
  popup(at,value){
    if(!(value>=1))return
    // Merge into a label that is still near its start so it rolls up instead of stacking.
    for(const q of pops){
      if(q.age<.7&&q.p.distanceToSquared(at)<144){q.value+=value;q.age=Math.min(q.age,.32);return}
    }
    let q=pops.find(q=>q.age>=POP_LIFE)
    if(!q&&pops.length<14){
      q={el:document.createElement('div'),p:at.clone(),v:at.clone(),age:POP_LIFE}
      q.el.className='pop'
      $('popups').append(q.el)
      pops.push(q)
    }
    if(!q)q=pops.reduce((a,b)=>b.age>a.age?b:a)
    q.p.copy(at);q.value=value;q.age=0
  },
  trophy(t){
    banners.push(t)
  },
  tick(g,dt,prefs){
    const step=Math.min(.08,dt)
    const filming=!!g.orbital.shot
    // Floating cash.
    for(const q of pops){
      if(q.age>=POP_LIFE){q.el.hidden=true;continue}
      q.age+=step
      const u=q.age/POP_LIFE
      q.v.copy(q.p);q.v.y+=1+u*4.5
      q.v.project(g.camera)
      if(filming||q.v.z>1||Math.abs(q.v.x)>1.1||Math.abs(q.v.y)>1.1){q.el.hidden=true;continue}
      q.el.hidden=false
      text(q.el,'+$'+fmt(q.value))
      const big=Math.min(1.25,Math.log10(1+q.value)/2.6)
      const pop=u<.12?1.35-2.9*u:1
      q.el.style.transform='translate('+(50+50*q.v.x)+'vw,'+(50-50*q.v.y)+'vh) translate(-50%,-50%) scale('+((.7+big)*pop).toFixed(3)+')'
      q.el.style.opacity=u<.7?1:(1-u)/.3
    }
    // Chain meter.
    const c=g.chain,box=$('chain')
    box.hidden=!c.tier||filming
    if(c.tier){
      text(box.firstElementChild,'×'+c.mult)
      text(box.children[1],c.name)
      box.style.setProperty('--left',(100*c.left).toFixed(1)+'%')
      box.style.setProperty('--tier',c.color)
    }
    // Contracts.
    const jobs=$('jobs')
    jobs.hidden=!prefs.jobsOn||filming||g.orbital.aiming||!g.jobs
    if(!jobs.hidden)renderJobs(g.jobs,jobs.querySelector('ol'))
    // Blitz clock.
    const b=g.blitz,hud=$('blitzHud')
    hud.hidden=!b||b.over||filming
    if(!hud.hidden){
      text(hud.querySelector('strong'),b.count>0?'Ready':clock(b.time))
      text(hud.querySelector('b'),fmt(b.score))
      hud.classList.toggle('hurry',!b.count&&b.time<=10)
    }
    // Trophy banners, one at a time.
    const banner=$('banner')
    if(bannerTime>0)bannerTime-=step
    else if(banners.length&&!filming){
      const t=banners.shift()
      text(banner.querySelector('strong'),t.name)
      text(banner.lastElementChild,'+'+cash(t.reward))
      banner.hidden=false;bannerTime=3.4
      banner.animate([{translate:'-50% 140%',opacity:0},{translate:'-50% 0',opacity:1}],{duration:320,easing:'cubic-bezier(.3,1.4,.5,1)'})
      g.sound.event('reward',null,.7)
    }else if(!banner.hidden){
      banner.hidden=true
    }
  }
}

function renderJobs(jobs,list){
  while(rows.length<jobs.list.length){
    const li=document.createElement('li')
    li.innerHTML='<span></span><b></b><i></i><small></small>'
    list.append(li)
    rows.push({li,job:null})
  }
  jobs.list.forEach((job,i)=>{
    const row=rows[i],{li}=row
    if(row.job!==job){
      const fresh=row.job!==null
      row.job=job
      li.classList.remove('done')
      text(li.firstElementChild,jobs.label(job))
      if(fresh)li.animate([{opacity:0,translate:'1.2em 0'},{opacity:1,translate:'0 0'}],{duration:340,easing:'ease-out'})
    }
    if(job.done&&!li.classList.contains('done')){
      li.classList.add('done')
      li.animate([{scale:1.08},{scale:1}],{duration:300})
    }
    text(li.children[1],job.done?'Paid':cash(job.reward))
    li.style.setProperty('--progress',(100*job.progress/job.target).toFixed(1)+'%')
    const shown=job.kind==='chain'?(job.done?'×'+TIERS[job.target].mult:'×'+TIERS[job.progress].mult+' / ×'+TIERS[job.target].mult):fmt(job.progress)+' / '+fmt(job.target)
    text(li.lastElementChild,job.done?'+'+cash(job.reward):shown)
  })
}

export function showTrophies(career){
  const s=career.stats
  const facts=[
    ['Trophies',career.trophies.length+' / '+trophies.length],['Blocks',fmt(s.blocks)],['Buildings',fmt(s.towers)],
    ['UFOs',fmt(s.ufos)],['Contracts',fmt(s.contracts)],['Islands',fmt(s.islands)],
    ['Best chain',s.bestChain?'×'+TIERS[s.bestChain].mult:'—'],['Blitz best',s.blitzBest?fmt(s.blitzBest):'—'],['Blitz runs',fmt(s.blitzRuns)]
  ]
  $('lifetime').innerHTML=facts.map(([k])=>'<div><dt>'+k+'</dt><dd></dd></div>').join('')
  facts.forEach(([,v],i)=>$('lifetime').children[i].lastElementChild.textContent=v)
  const list=$('trophyList')
  list.replaceChildren()
  const earned=new Set(career.trophies)
  const sorted=[...trophies].sort((a,b)=>Number(earned.has(b.id))-Number(earned.has(a.id)))
  for(const t of sorted){
    const got=earned.has(t.id)
    const el=document.createElement('div')
    el.className='trophy'+(got?' got':'')
    el.style.setProperty('--progress',(100*progress(career,t)).toFixed(1)+'%')
    el.innerHTML='<svg><use href="#trophy"/></svg><span><strong></strong><small></small></span><b></b><i></i>'
    el.querySelector('strong').textContent=t.name
    el.querySelector('small').textContent=t.tip
    el.querySelector('b').textContent=got?'Earned':cash(t.reward)
    list.append(el)
  }
}

export function showBlitz(b,career){
  if(!b)return
  text($('blitzResult').querySelector('strong'),fmt(b.score))
  $('blitzResult').querySelector('em').hidden=!b.best
  const facts=[
    ['Blocks',fmt(b.blocks)],['Buildings',fmt(b.towers)],
    ['Top chain',b.peak?'×'+TIERS[b.peak].mult+' '+TIERS[b.peak].name:'—'],
    ['Cash earned',cash(Math.max(0,b.earned))],['Personal best',fmt(career.stats.blitzBest)]
  ]
  $('blitzStats').innerHTML=facts.map(()=>'<div><dt></dt><dd></dd></div>').join('')
  facts.forEach(([k,v],i)=>{
    const row=$('blitzStats').children[i]
    row.firstElementChild.textContent=k
    row.lastElementChild.textContent=v
  })
  if(b.best)$('blitzResult').animate([{scale:.6,opacity:0},{scale:1.08,opacity:1,offset:.7},{scale:1}],{duration:520,easing:'ease-out'})
}

export function homeBadges(career){
  const best=career.stats.blitzBest
  text($('homeBest'),best?fmt(best):'90 s')
  text($('homeTrophyCount'),career.trophies.length+'/'+trophies.length)
}
