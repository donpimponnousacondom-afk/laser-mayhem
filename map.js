import './map.css'
import {lots, districts, districtAt, HALF} from './layout.js'

// Small silhouettes paired with the district names. All use a 24 × 24 view box.
const emblems=[
 'M2 21H22 M4 21V10H9 M9 21V5H16V21 M16 12H20V21 M12 5V2 M12.5 9V10 M12.5 14V15',
 'M2 20L11 3L21 20Z M7 11L11 13L15 10 M3 9L5 6L7 9',
 'M2 21V12L9 8V12L16 8V12H22V21Z M17 11L18 3H21L22 12 M6 16H7 M11 16H12 M16 16H17',
 'M2 18Q4 16 7 18T12 18T17 18T22 18 M2 22Q4 20 7 22T12 22T17 22T22 22 M6 14A6 6 0 0 1 18 14 M12 2V4 M3 6L5 8 M19 8L21 6',
 'M3 21V5H7V9H10V5H14V9H17V5H21V21H15V17A3 3 0 0 0 9 17V21Z',
 'M9 16L7 13C8 8 15 3 21 3C21 9 16 16 11 17Z M8 10H5L2 14H7 M14 16V19L10 22V17 M6 18L3 21 M15 9H15.2'
]
const icons=emblems.map(d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`)
const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12H20M13 5L20 12L13 19"/></svg>'

// Project the real street grid, north up. Lots and parks both contribute to
// district bounds so a row of parks never shifts a border or a label.
let regions
function chart(){
regions=districts.map(()=>({left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity,points:[]}))
const lotIndex=new Map(lots.map(([x,z],i)=>[x+z*1024,i]))
for(let z=-270;z<=270;z+=36)for(let x=-270;x<=270;x+=36){
  const area=regions[districtAt(x,z)]
  area.left=Math.min(area.left,x-18)
  area.top=Math.min(area.top,z-18)
  area.right=Math.max(area.right,x+18)
  area.bottom=Math.max(area.bottom,z+18)
  area.points.push([x,z,lotIndex.get(x+z*1024)])
}

}
function districtPlan(d,id,game){
  const {left,right,top,bottom,points}=regions[id]
  const width=right-left,height=bottom-top
  const zone=game.clears.zones[id]
  let down=0,all=0
  const cells=points.map(([x,z,i])=>{
    if(i===undefined)return `<path d="M${x-4} ${z+4}l4 -8 4 8z" fill="#367047" opacity=".52"/>`
    const t=game.city.towers[i]
    all++
    if(t.down){
      down++
      return `<path d="M${x-6} ${z-6}l12 12m0 -12l-12 12" stroke="#392238" stroke-width="4"/>`
    }
    if(zone.percent>=75){
      return `<g transform="translate(${x} ${z})"><circle r="14" fill="#ffca31" stroke="#35142c" stroke-width="3"/><path d="M0 -7V2M0 5V8" stroke="#35142c" stroke-width="4"/></g>`
    }
    const integrity=t.cells.length/t.total
    const damage=integrity<1?`<path d="M-9 9L9 -9" stroke="#ffead2" stroke-width="4"/>`:''
    return `<g transform="translate(${x} ${z})">
      <rect x="-10" y="-10" width="20" height="20" rx="3" fill="currentColor" opacity="${.28+.58*integrity}"/>${damage}</g>`
  }).join('')
  let labelZ=(top+bottom)/2
  const labelX=(left+right)/2
  if(Math.abs(labelZ-game.pos.z)<35&&Math.abs(labelX-game.pos.x)<96)
    labelZ+=game.pos.z<labelZ?40:-40
  const labelWidth=20+d.name.length*11
  const plan=`<g class="map-region" style="color:${d.color}" data-zone="${id}">
    <rect class="map-shade" x="${left+1}" y="${top+1}" width="${width-2}" height="${height-2}" rx="7" stroke="currentColor" stroke-width="2.5" fill="currentColor"/>
    ${cells}
    <rect x="${labelX-labelWidth/2}" y="${labelZ-17}" rx="6" width="${labelWidth}" height="34" fill="#30182f" stroke="currentColor" stroke-width="2"/>
    <text x="${labelX}" y="${labelZ+7.5}" text-anchor="middle" fill="#fff">${d.name.toUpperCase()}</text>
  </g>`
  const current=districtAt(game.pos.x,game.pos.z)===id
  const button=`<button data-zone="${id}" type="button" class="map-destination" style="--region:${d.color}" aria-label="Travel to ${d.name}. ${down} of ${all} buildings down.${current?' Current district.':''}">
    ${icons[id]}<span><b>${d.name}</b><small>${down} / ${all} down · ${zone.percent}%${game.career.clears.includes(id)?" ✓":""}</small></span>${arrow}
  </button>`
  return {plan,button,down}
}

export function showMap(el,game,travel) {
  chart()
  const regions=districts.map((d,i)=>districtPlan(d,i,game))
  const limit=HALF+16
  const current=districts[districtAt(game.pos.x,game.pos.z)]
  const down=regions.reduce((n,r)=>n+r.down,0)
  el.innerHTML=`
    <div class="map-pane">
      <svg class="map-plan" viewBox="${-limit} ${-limit} ${2*limit} ${2*limit}" role="img" aria-label="You are in ${current.name}. ${down} of ${lots.length} buildings down.">
        <defs>
          <pattern id="map-street" patternUnits="userSpaceOnUse" width="36" height="36">
            <rect x="4" y="4" width="28" height="28" rx="4" fill="#fff2cf"/>
            <path d="M0 0H36M0 0V36" stroke="#b77754" stroke-opacity=".27" stroke-width="2" stroke-dasharray="4 5"/>
          </pattern>
        </defs>
        <rect x="-304" y="-304" width="608" height="608" rx="14" fill="#f6d69d" stroke="#fff3c9" stroke-opacity=".7" stroke-width="2"/>
        <rect x="-288" y="-288" width="576" height="576" fill="url(#map-street)"/>
        ${regions.map(r=>r.plan).join('')}
        <g style="pointer-events:none" transform="translate(${game.pos.x} ${game.pos.z}) rotate(${-game.yaw*180/Math.PI})">
          <circle r="27" fill="#fff" fill-opacity=".32" class="map-pulse"/>
          <path d="M0 -23L16 16L0 8L-16 16Z" fill="#fff" stroke="#30182f" stroke-width="5"/>
        </g>
      </svg>
      <div class="map-key">
        <span><svg viewBox="0 0 24 24"><path d="M12 2L20 22L12 18L4 22Z" fill="#fff"/></svg>You</span>
        <span><i></i>Standing</span><span><i class="map-cut"></i>Hit</span>
        <span><svg viewBox="0 0 24 24"><path d="M4 4L20 20M20 4L4 20" stroke-width="4"/></svg>Down</span>
      </div>
    </div>
    <div class="map-travel">
      <div class="map-label"><strong>Fast travel</strong><span>${down} / ${lots.length} down</span></div>
      ${regions.map(r=>r.button).join('')}
    </div>`

  const targets=el.querySelectorAll('[data-zone]')
  const highlight=id=>{
    for(const node of targets)node.classList.toggle('map-highlight',node.dataset.zone===id)
  }
  for(const node of targets){
    node.onclick=()=>travel(Number(node.dataset.zone))
    node.onpointerenter=node.onfocus=()=>highlight(node.dataset.zone)
    node.onpointerleave=node.onblur=()=>highlight(null)
  }
}
