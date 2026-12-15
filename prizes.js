import {prizes} from './career.js'
import './prizes.css'

const $=id=>document.getElementById(id)
function text(el,value){
  if(el.textContent!==value)el.textContent=value
}

export function prizeShop(career,game,sound,refresh,resume){
  const n=career.keys
  text($('prizeTitle'),n?'Choose your power':'District rewards')
  text($('prizeCount'),n+' '+(n===1?'key':'keys'))
  const owned=career.level.mega+career.level.punch
  text($('prizeHelp'),owned===2?'Both powers unlocked. You can switch Supermassive on or off.':
    n===2?'Both keys earned. Unlock each power with one key.':
    n?'One key unlocks one power. Clear a different district to earn the other.':
    owned?'Bring down every building in a different district for your second key.':
    'Bring down every building in one district for a key. Spend it on either power.')
  $('prizes').replaceChildren()
  for(const entry of prizes){
    const {id,tool,tip,name,icon,toggle}=entry
    const have=!!career.level[id],locked=!have&&!n
    const b=document.createElement('button')
    b.dataset.id=id
    b.disabled=locked||have&&!toggle&&!game
    b.className=locked?'locked':have?'owned':'claim'
    const action=locked?'Locked':!have?'1 key':toggle?career.active(id)?'On':'Off':game?'Equip':'Owned'
    b.innerHTML='<svg><use href="#'+icon+'"/></svg><span><strong>'+name+'</strong><small>'+tip+'</small></span><b>'+
      (have?'':'<svg><use href="#'+(locked?'padlock':'prizeKey')+'"/></svg>')+action+'</b>'
    b.onclick=()=>{
      if(have&&game&&tool!==undefined){
        game.select(tool)
        resume()
        return
      }
      if(!career.buy(id))return
      sound.unlock()
      sound.event('buy')
      if(game&&!have)game.select(tool??2)
      refresh()
      $('prizes').querySelector('[data-id='+id+']').focus({preventScroll:true})
    }
    $('prizes').append(b)
  }
}

export function prizeIcons(career,arsenal){
  const n=career.keys
  $('keyCount').hidden=!n
  text($('keyCount'),n===1?'1 key':n+' keys')
  text(arsenal[2].querySelector('span'),career.active('mega')?'Supermassive':'Black hole')
  arsenal[2].classList.toggle('mega',career.active('mega'))
  for(const b of arsenal)b.setAttribute('aria-label',b.querySelector('span').textContent)
}

export function districtHUD(g){
  const {clears,career,orbital}=g
  const zone=clears.here()
  const goal=$('goal')
  goal.hidden=!!orbital.shot||orbital.aiming
  const done=career.clears.includes(zone.id)
  text(goal.firstElementChild,zone.name)
  text(goal.children[1],zone.down+'/'+zone.lots.length+'  ·  '+zone.percent+'%'+(done?' ✓':''))
  goal.style.setProperty('--progress',zone.percent+'%')
  const marker=$('remnant')
  const pt=!goal.hidden&&!orbital.active&&clears.guide(zone)
  marker.hidden=!pt
  if(pt){
    const distance=Math.round(pt.distanceTo(g.pos))
    pt.applyMatrix4(g.camera.matrixWorldInverse)
    const behind=pt.z>=0
    if(behind){pt.x=Math.sign(pt.x||1)*999;pt.z=-1}
    pt.applyMatrix4(g.camera.projectionMatrix)
    const scale=1/Math.max(1,Math.abs(pt.x)/.78,Math.abs(pt.y)/.59)
    marker.classList.toggle('edge',behind||scale<1)
    marker.style.setProperty('--angle',Math.atan2(-pt.y,pt.x)+'rad')
    marker.style.left=50+50*pt.x*scale+'%'
    marker.style.top=50-50*pt.y*scale+'%'
    text(marker.firstElementChild,distance+' m')
  }
  const meter=$('powerMeter')
  let label=''
  if(!orbital.aiming&&!orbital.shot&&(g.tool===6||g.tool===2&&career.active('mega'))){
    const wait=g.cool[g.tool]*career.cooldown
    if(wait>0)label=wait.toFixed(1)+' s'
    else if(g.tool===6)label=g.windup>=1?'Release!':g.windup?'Wind up  '+Math.floor(100*g.windup)+'%':'Hold to charge'
  }
  meter.hidden=!label
  if(label){
    text(meter,label)
    meter.classList.toggle('ready',g.windup>=1)
    meter.style.setProperty('--wind',Math.round(g.windup*100)+'%')
  }
}
