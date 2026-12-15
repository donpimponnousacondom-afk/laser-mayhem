import {climatePanel} from './climate-ui.js'
import {prizeShop,prizeIcons,districtHUD} from './prizes.js'
import {showWorlds,eventHUD} from './expansion.js'
import {readAddress,shareURL} from './seeds.js'
import {Career,upgrades,payloads,bazooka,cash} from './career.js'
import {showMap} from './map.js'
import {lots} from './layout.js'
import {Sound} from './audio.js'
import {pointerLock} from './pointer.js'
import {crewHUD,showTrophies,showBlitz,homeBadges} from './crew.js'
import credits from './CREDITS.md?raw'
const $=id=>document.getElementById(id)
const world=$('world'),hud=$('hud'),dlg=$('dialog')
const career=new Career()
let selected=readAddress(location.href)
const sound=new Sound()
textHome()
function textHome(){$('homeName').textContent=selected.name}
sound.pause(true)
$('cityTotal').textContent='/ '+lots.length
setInterval(()=>career.save(),950)
window.addEventListener('pagehide',()=>career.save())
const prefs={sky:'island',weather:'island',level:83,sensitivity:100,quality:'auto',ink:true,shake:true,timber:true,jobsOn:true,invert:false,birds:true,invasions:true}
try{Object.assign(prefs,JSON.parse(localStorage.getItem('mayhem.settings')||'{}'))}catch{}
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<1100
document.body.classList.toggle('touch',touch)
let game,playing=false,started=false,loading=false,panel='',lastVolume=83,prev=0,frames=0,frameTimer=0
let tipTimer=0,toastTimer=0
let mouseX=0,mouseY=0,lastCharge=0,newLock=true
// Tools 0-6, the Bijan Bazooka, then the orbital wrist terminal.
const icons=['#80e7cf','#ffac54','#d4a3ed','#c1dc65','#ff8968','#66dbc9','#ff875c','#ffd23f','#ffce46']
const arsenal=[...document.querySelectorAll('[data-tool]')]
const text=(el,str)=>{if(el.textContent!==String(str))el.textContent=str}
const percent=n=>Math.floor(100*n)+'%'
function icon(id,target,title){
  const button=$(id)
  button.setAttribute('aria-label',title);button.title=title
  button.querySelector('use').setAttribute('href','#'+target)
}
function updatePrefs(){
  try{localStorage.setItem('mayhem.settings',JSON.stringify(prefs))}catch{}
  for(const name of Object.keys(prefs)){
    const el=$(name)
    if(!el)continue
    if(el.type==='checkbox')el.checked=prefs[name]
    else el.value=prefs[name]
    if(el.type==='range')el.nextElementSibling.value=prefs[name]+'%'
  }
  $('ink').disabled=prefs.quality==='low'
  $('ink').checked=prefs.ink&&prefs.quality!=='low'
  $('ink').previousElementSibling.querySelector('small').textContent=prefs.quality==='low'?'Off in Performance mode.':'Draw outlines and print texture on the city.'
  if(prefs.level>0)lastVolume=prefs.level
  sound.setVolume(prefs.level/100)
  icon('volume',prefs.level?'sound':'muted',prefs.level?'Mute':'Unmute')
}
for(const name of Object.keys(prefs)){
  const el=$(name)
  if(!el)continue
  el.oninput=()=>{
    prefs[name]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value
    if(name==='birds'&&game)game.birds.enable(prefs.birds)
    if((name==='quality'||name==='ink')&&game){game.pixelScale=1;game.resize()}
    updatePrefs()
  }
}
updatePrefs()
$('volume').onclick=()=>{prefs.level=prefs.level?0:lastVolume;updatePrefs()}
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
$('fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{$('fullscreen').hidden=true}
}
document.onfullscreenchange=()=>icon('fullscreen',document.fullscreenElement?'shrink':'full',document.fullscreenElement?'Exit fullscreen':'Fullscreen')
$('creditsMenu').textContent=credits.replace(/^# .*\n+/,'').replace(/\*\*|`/g,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/^## (.+)$/gm,(_,s)=>s.toUpperCase())
let direct=false,viaMap=false
function refreshArsenal(){
  prizeIcons(career,arsenal)
  arsenal.forEach((b,i)=>b.hidden=!career.hasTool(i))
  text($('wallet'),cash(career.wallet))
  $('arsenal').classList.toggle('expanded',arsenal.filter(el=>!el.hidden).length>=4)
  text($('special').querySelector('span'),payloads.find(p=>p.id===career.payload).short)
  homeBadges(career)
}
refreshArsenal()
function shop(){
  prizeShop(career,started?game:null,sound,()=>{refreshArsenal();shop()},resume)
  text($('balance').querySelector('strong'),cash(career.wallet))
  text($('balance').lastElementChild,'$'+(1+career.level.profit*.5)+' / block')
  const list=$('upgrades')
  list.replaceChildren()
  const group=(label,note)=>{
    const h=document.createElement('h3')
    h.className='group';h.textContent=label
    if(note){const s=document.createElement('small');s.textContent=note;h.append(s)}
    list.append(h)
  }
  const card=(entry,{badge='',action,cls,disabled,click})=>{
    const b=document.createElement('button')
    b.style.setProperty('--item',entry.color)
    b.disabled=disabled
    b.className=cls
    b.dataset.id=entry.id
    const art=entry.image?'<img src="'+entry.image+'" alt="">':'<svg><use href="#'+entry.icon+'"/></svg>'
    b.innerHTML=art+'<span><strong>'+entry.name+'<em>'+badge+'</em></strong><small>'+entry.tip+'</small></span><b>'+action+'</b>'
    b.onclick=click
    list.append(b)
  }
  const bought=(id,fresh,tool)=>{
    if(fresh){
      sound.unlock()
      sound.event('buy')
      if(started&&tool!==undefined)game.select(tool)
    }
    refreshArsenal()
    shop()
    list.querySelector('[data-id='+id+']')?.focus({preventScroll:true})
  }
  const upgrade=entry=>{
    const {id,tool,cost,toggle,needs}=entry
    const n=career.level[id],price=cost[n],owned=n===cost.length
    const canUse=owned&&(toggle||tool!==undefined&&started)
    const missing=needs&&!career.level[needs]
    const action=missing?'Needs '+upgrades.find(e=>e.id===needs).name:!owned?cash(price):toggle?(career.active(id)?'On':'Off'):canUse?(game.tool===tool?'Equipped':'Equip'):'Owned'
    card(entry,{
      badge:cost.length>1?' '+n+'/'+cost.length:'',action,
      disabled:missing||(owned?!canUse:price>career.wallet),
      cls:missing?'unfunded needs':owned?'owned':price>career.wallet?'unfunded':'buy',
      click(){
        if(owned&&tool!==undefined&&started){game.select(tool);resume();return}
        if(career.buy(id))bought(id,!owned,tool)
      }
    })
  }
  group('Tools and gear')
  for(const entry of upgrades)if(entry.mod===undefined)upgrade(entry)
  {
    const loaded=career.nukes>0,blitz=!!(started&&game.blitz)
    const afford=bazooka.cost<=career.wallet
    card(bazooka,{
      badge:loaded?' Loaded':'',
      action:blitz?'Not in Blitz':loaded?(started&&game.tool===7?'Equipped':started?'Equip':'Loaded'):cash(bazooka.cost),
      disabled:blitz||(loaded?!started:!afford),
      cls:loaded?'owned':afford?'buy':'unfunded',
      click(){
        if(loaded){game.select(7);resume();return}
        if(career.buy(bazooka.id))bought(bazooka.id,true,7)
      }
    })
  }
  group('Weapon mods','Switch any mod off for free')
  for(const entry of upgrades)if(entry.mod!==undefined)upgrade(entry)
  group('Mayhem payload','Fills every 2,500 blocks  ·  X to release')
  for(const entry of payloads){
    const owned=!!career.level[entry.id],equipped=career.payload===entry.id
    card(entry,{
      action:equipped?'Equipped':owned?'Equip':cash(entry.cost),
      disabled:equipped||!owned&&entry.cost>career.wallet,
      cls:equipped?'owned':owned||entry.cost<=career.wallet?'buy':'unfunded',
      click(){if(career.buy(entry.id))bought(entry.id,!owned)}
    })
  }
}
function overlay(name){
  if(!playing||game.orbital.shot||game.transition)return
  pause();direct=true;show(name)
}
$('shop').onclick=()=>overlay('shop')
$('map').onclick=()=>overlay('map')
$('climateButton').onclick=()=>overlay('climate')
$('openClimate').onclick=$('homeClimate').onclick=()=>show('climate')
$('homeShop').onclick=$('openShop').onclick=()=>show('shop')
$('openMap').onclick=()=>show('map')
$('version').onclick=$('pauseLog').onclick=()=>show('log')
$('homeWorld').onclick=$('pauseWorld').onclick=()=>show('worlds')
function go(place){
  if(started){
    game.jump(place)
    resume()
  }else{
    selected=place;textHome()
    dlg.close()
    start()
  }
}
const menus={climate:'Climate',log:'Changelog',worlds:'Worlds',shop:'Upgrade shop',map:'City map',pause:'Paused',controls:'Controls',settings:'Settings',credits:'Sound credits',blitz:'Time!',trophies:'Trophies'}
function show(next){
  for(const name in menus)$(name+'Menu').hidden=next!==name
  viaMap=panel==='map'&&next==='worlds'&&started&&dlg.open
  panel=next;dlg.dataset.panel=next
  dlg.classList.toggle('live',next==='climate'&&started)
  if(next==='climate'){
    const view=()=>{if(started)game.previewClimate()}
    climatePanel(selected,prefs,()=>{updatePrefs();view()})
    view()
  }
  if(next==='worlds')showWorlds(selected,go)
  if(next==='pause'){
    for(const id of ['time','pauseWorld','openMap','openShop','openClimate','pauseBlitz','rebuild'])$(id).disabled=!!game.orbital.shot||!!game.transition
    text($('rebuild').querySelector('b'),game.blitz?'Restart blitz':'Rebuild city')
    $('pauseBlitz').hidden=!!game.blitz
  }
  if(next==='trophies')showTrophies(career)
  if(next==='blitz')showBlitz(game.blitz,career)
  if(next==='shop')shop()
  if(next==='map'){
    showMap($('mapMenu'),game,id=>{game.travel(id);resume()})
    const link=document.createElement('button')
    link.id='chartWorld'
    link.innerHTML='<svg><use href="#planet"/></svg><span></span><b>Worlds ›</b>'
    link.querySelector('span').textContent=selected.name+'  /  '+selected.x+', '+selected.z
    link.onclick=()=>show('worlds')
    $('mapMenu').append(link)
  }
  text($('heading'),menus[next])
  text($('slowState'),game?.slow?'On':'Off')
  if(!dlg.open)dlg.showModal()
  dlg.scrollTop=0
  if(next==='pause')$('resume').focus()
  else if(next==='blitz')$('blitzAgain').focus()
  else $('close').focus()
}
function close(){
  if(panel==='blitz'&&started){keepWrecking();return}
  if(viaMap)show('map')
  else if(panel==='credits')show('settings')
  else if(panel==='pause'||direct&&started)resume()
  else if(started)show('pause')
  else dlg.close()
}
$('controls').onclick=$('openControls').onclick=()=>show('controls')
$('settings').onclick=$('openSettings').onclick=()=>show('settings')
$('homeTrophies').onclick=$('openTrophies').onclick=()=>show('trophies')
$('homeBlitz').onclick=()=>start(true)
$('pauseBlitz').onclick=()=>{game.startBlitz();resume()}
$('blitzAgain').onclick=()=>{game.startBlitz();resume()}
function keepWrecking(){
  game.blitz=null
  resume()
}
$('blitzKeep').onclick=keepWrecking
$('blitzQuit').onclick=()=>{game.blitz=null;$('quit').onclick()}
$('credits').onclick=()=>show('credits')
$('close').onclick=close
dlg.addEventListener('cancel',e=>{e.preventDefault();close()})
dlg.addEventListener('click',e=>{
  if(e.target!==dlg)return
  const r=dlg.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
})
const ui={
  touch,
  location(place){
    selected=place;textHome()
    text($('cityTotal'),'/ '+lots.length)
    const url=place.code||location.search?shareURL(place):'/'
    try{history.replaceState(null,'',url)}catch{}
  },
  transit(dest){
    $('transit').hidden=!dest
    if(dest)$('transit').querySelector('strong').textContent=dest.name
  },
  peck(){
    if(!game.pecked){
      game.pecked=true
      this.tip('Hitchcock was right!   •   Run or shoot',2.4)
    }
    if(prefs.shake)game.shake=Math.max(game.shake,.35)
    $('peck').animate([{opacity:0},{opacity:.6,offset:.12},{opacity:0}],{duration:380})
  },
  select(i){
    hud.style.setProperty('--tint',icons[i])
    arsenal.forEach((b,j)=>b.classList.toggle('active',i===j))
  },
  tip(msg,seconds=3){text($('tips'),msg);tipTimer=seconds},
  toast(msg,seconds=1.8){
    text($('toast'),msg);toastTimer=seconds
    if(msg)$('toast').animate([{scale:1.28,opacity:.2},{scale:1,opacity:1}],{duration:195})
  },
  callout:(msg,color,size,duration)=>crewHUD.callout(msg,color,size,duration),
  // A white-out that burns off through gold, for the super nuke.
  flash(){
    $('flash').animate([{opacity:1,background:'#fffdf2'},{opacity:.95,background:'#fff1b8',offset:.18},{opacity:0,background:'#ff9a3d'}],
      {duration:prefs.shake?1900:900,easing:'ease-out'})
  },
  armory:()=>refreshArsenal(),
  popup:(at,value)=>crewHUD.popup(at,value),
  contract(job){
    crewHUD.callout('Contract done   +'+cash(job.reward),'#9cf06a',.95)
  },
  trophy:t=>{crewHUD.trophy(t);homeBadges(career)},
  blitzOver(){
    // Freeze the run where it ended and show the scorecard.
    playing=false;direct=false;career.save()
    game.clearInputs();sound.pause(true)
    fingers.clear();$('stick').firstElementChild.style.transform=''
    pointer.leave()
    homeBadges(career)
    show('blitz')
  },
  tick(g,dt,cool){
    eventHUD(g)
    districtHUD(g)
    crewHUD.tick(g,dt,prefs)
    if(this.lastKeys!==career.keys){this.lastKeys=career.keys;prizeIcons(career,arsenal)}
    if((tipTimer-=Math.min(.08,dt))<=0)text($('tips'),'')
    if((toastTimer-=Math.min(.08,dt))<=0)text($('toast'),'')
    text($('wallet'),cash(career.wallet))
    if(!career.keys&&!g.orbital.busy&&!g.orbital.aiming&&g.career.wallet>=650&&!g.career.level.saw&&!this.suggested&&tipTimer<=0){
      this.tip(touch?'Tap your cash to unlock the buzzsaw':'Buzzsaw available    •    B opens the shop',3.4)
      this.suggested=true
    }
    text($('state'),g.orbital.incoming||g.orbital.active?'':[g.thrust?'Jetpack':g.flying?'Flight':'',g.slow?'Slow-mo':''].filter(Boolean).join('  /  '))
    text($('count'),g.city.down)
    text($('score'),g.scored.toLocaleString('en-US'))
    text($('mult').firstElementChild,g.combo>0?'+'+cash(g.combo):'')
    const ability=$('special')
    ability.disabled=g.charge<2500
    if(!career.keys&&g.charge>=2500&&lastCharge<2500&&!g.ended&&!g.orbital.busy&&!g.orbital.aiming){
      const name=$('special').querySelector('span').textContent
      this.tip(touch?'Tap '+name+' to unleash it':name+' ready    •    Press X',3.3)
    }
    lastCharge=g.charge
    const width=percent(g.charge/2500)
    ability.firstElementChild.style.width=width
    text(ability.lastElementChild,ability.disabled?width:'Ready')
    $('arsenal').style.setProperty('--cool',percent(cool))
    $('impact').style.opacity=g.prefs.shake?Math.min(.33,g.shake*.37):0
    $('reticle').style.scale=1+g.kick*.49+g.hit
    $('reticle').style.color=g.hit>0?'#ffdc23':'#fff'
    text($('fly'),g.flying?'Land':'Fly')
  }
}
const dragHint=world.requestPointerLock?'Click to capture mouse   •   Drag to look':'Drag to look   •   Hold to fire'
const pointer=pointerLock(world,{
  touch,pause,
  hint(){if(playing)ui.tip(dragHint,4)},
  acquired(){
    newLock=true
    if($('tips').textContent===dragHint)ui.tip('')
  }
})
function pause(){
  if(loading)pointer.leave()
  if(!playing)return
  playing=false;direct=false;career.save()
  game.clearInputs();sound.pause(true)
  fingers.clear();$('stick').firstElementChild.style.transform=''
  pointer.leave()
  show('pause')
}
function resume(){
  dlg.close();direct=false
  started=playing=true
  game.clearInputs();sound.unlock();sound.pause(false)
  world.focus();pointer.enter();prev=performance.now()
  frames=frameTimer=0
}
function start(blitz=false){
  if(loading||playing)return
  sound.unlock()
  pointer.enter()
  if(game){game.begin(selected);ui.transit(null);ui.toast('');if(blitz)game.startBlitz();launch();return}
  loading=true
  $('status').textContent='Building '+selected.name+'…'
  $('start').disabled=true
  import('./world.js').then(async ({Game,physicsReady})=>{
    await physicsReady
    game=new Game(world,sound,prefs,ui,career,selected)
    if(import.meta.env.DEV)window.mayhem=game
    loading=false
    if(blitz)game.startBlitz()
    launch()
    requestAnimationFrame(loop)
  }).catch(e=>{
    loading=false;playing=false;started=false
    $('status').textContent='Couldn’t load the city. Try again with WebGL 2 enabled.'
    $('start').disabled=false
    pointer.leave()
    console.error(e)
  })
}
function launch(){
  $('home').hidden=$('corner').hidden=true
  hud.hidden=false
  $('start').disabled=false;$('status').textContent=''
  dlg.close();playing=started=true
  if(!pointer.active||document.hidden)return pause()
  world.focus();sound.pause(false)
  pointer.ready()
  prev=performance.now()
  frames=frameTimer=0
}
function loop(t){
  if(playing){
    const dt=Math.max(.001,(t-prev)/1000);prev=t
    game.frame(dt)
    if(prefs.quality==='auto'){
      frameTimer+=Math.min(.15,dt);frames++
      if(frameTimer>=2.6){
        const fps=frames/frameTimer
        let ratio=game.pixelScale
        if(fps<38)ratio=Math.max(.60,ratio-.12)
        else if(fps>58)ratio=Math.min(1,ratio+.04)
        if(ratio!==game.pixelScale){game.pixelScale=ratio;game.resize()}
        frameTimer=frames=0
      }
    }
  }
  requestAnimationFrame(loop)
}
$('start').onclick=()=>start()
$('pauseGame').onclick=pause
$('resume').onclick=resume
$('quit').onclick=()=>{
  if(game)game.blitz=null
  started=false;direct=false;dlg.close()
  $('home').hidden=$('corner').hidden=false;hud.hidden=true
  homeBadges(career)
  $('start').focus()
}
function rebuild(){
  if(game.blitz)game.startBlitz()
  else game.reset()
}
$('rebuild').onclick=()=>{rebuild();resume()}
$('time').onclick=()=>{game.slow=!game.slow;text($('slowState'),game.slow?'On':'Off')}
$('fly').onclick=()=>game.toggleFly()
$('orbital').onclick=()=>game.orbital.toggle()
$('special').onclick=()=>game.mayhem()
arsenal.forEach((b,i)=>b.onclick=()=>game.select(i))
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('resize',()=>{
  if(game)game.resize()
  if(started&&dlg.open&&panel==='climate')game.previewClimate()
})
window.addEventListener('contextmenu',e=>{if(playing)e.preventDefault()})
window.addEventListener('keydown',e=>{
  if(loading&&(e.code==='Escape'||e.code==='KeyP')){e.preventDefault();pause();return}
  if(!playing){
    if(started&&dlg.open&&((panel==='climate'&&e.code==='KeyK')||(panel==='shop'&&e.code==='KeyB')||(panel==='map'&&e.code==='Tab'))){
      e.preventDefault();if(!e.repeat)close()
    }
    if(e.code==='Enter'&&!started&&!dlg.open&&e.target===document.body)start()
    return
  }
  if(e.metaKey||e.altKey||e.ctrlKey&&e.code!=='ControlLeft')return
  const code=e.code
  if(code==='Escape'||code==='KeyP'){e.preventDefault();pause();return}
  if(['Space','ArrowLeft','ArrowUp','ArrowDown','ArrowRight','Tab'].includes(code))e.preventDefault()
  if(e.repeat||game.orbital.shot||game.transition)return
  game.input.keys.add(code)
  if(/^Digit[1-8]$/.test(code)){
    const tool=Number(code.at(-1))-1
    if(career.hasTool(tool))game.select(tool)
    else overlay('shop')
  }
  if(code==='KeyK')overlay('climate')
  if(code==='KeyB')overlay('shop')
  if(code==='KeyQ')game.orbital.toggle()
  if(code==='KeyN')overlay('worlds')
  if(code==='Tab')overlay('map')
  if(code==='KeyF')game.toggleFly()
  if(code==='KeyT')game.slow=!game.slow
  if(code==='KeyR')rebuild()
  if(code==='KeyX')game.mayhem()
  if(code==='KeyM')$('volume').click()
})
window.addEventListener('keyup',e=>game?.input.keys.delete(e.code))
window.addEventListener('wheel',e=>{
  if(playing){
    e.preventDefault()
    // The one-shot bazooka is left out of the wheel so a scroll can't arm it by accident.
    const cycle=arsenal.length-1
    let tool=game.tool===7?0:game.tool
    do{tool=(tool+(e.deltaY>0?1:cycle-1))%cycle}while(!career.hasTool(tool))
    game.select(tool)
  }
},{passive:false})
document.addEventListener('mousemove',e=>{
  if(playing&&pointer.locked()){
    // Ignore cursor warps until the first relative move. Some browsers repeat them on clicks.
    const delta=Math.hypot(e.movementX,e.movementY)
    if(!delta)return
    const skip=(newLock&&delta>100)||delta>Math.max(300,Math.min(innerWidth,innerHeight)*.55)
    if(skip)return
    newLock=false
    game.aim(e.movementX,e.movementY)
  }
})
// Mouse events fire for each button even when the other is already down.
world.addEventListener('mousedown',e=>{
  if(!playing||game.orbital.shot||game.transition||e.sourceCapabilities?.firesTouchEvents)return
  if(e.button===0)game.input.tap=game.input.fire=true
  if(e.button===2)game.input.zoom=true
})
window.addEventListener('mouseup',e=>{
  if(!playing||game.orbital.shot||game.transition||e.sourceCapabilities?.firesTouchEvents)return
  if(e.button===0)game.input.fire=false
  if(e.button===2)game.input.zoom=false
})
const fingers=new Map()
function input(e){
  if(!playing||game.orbital.shot||game.transition)return
  const {clientX:x,clientY:y,pointerId:id}=e
  const target=e.currentTarget
  const mode=target.id
  if(e.pointerType==='mouse'&&target===world){
    if(!pointer.locked()){
      pointer.request()
      mouseX=x;mouseY=y
      try{world.setPointerCapture(id)}catch{}
    }
    return
  }
  target.setPointerCapture(id)
  fingers.set(id,{mode,x,y})
  if(mode==='fire')game.input.fire=game.input.tap=true
  if(mode==='jump')game.input.jump=true
  if(mode==='stick')drag(e)
  e.preventDefault()
}
function drag(e){
  if(!playing)return
  const {clientX:x,clientY:y,pointerId:id}=e
  if(e.pointerType==='mouse'&&!pointer.locked()&&e.buttons&&e.target===world){
    game.aim(x-mouseX,y-mouseY);mouseX=x;mouseY=y
  }
  const f=fingers.get(id)
  if(!f)return
  if(f.mode==='stick'){
    const el=$('stick'),r=el.getBoundingClientRect()
    const dx=x-r.left-r.width/2,dy=y-r.top-r.height/2
    const d=Math.max(Math.hypot(dx,dy),r.width*.34)
    game.input.x=dx/d;game.input.z=-dy/d
    el.firstElementChild.style.transform='translate('+dx/d*r.width*.29+'px,'+dy/d*r.height*.29+'px)'
  }else if(f.mode==='world'||f.mode==='fire')game.aim(x-f.x,y-f.y,true)
  f.x=x;f.y=y
}
function release(e){
  if(!playing)return
  const f=fingers.get(e.pointerId)
  if(f){
    if(f.mode==='stick'){game.input.x=game.input.z=0;$('stick').firstElementChild.style.transform=''}
    if(f.mode==='fire')game.input.fire=false
    if(f.mode==='jump')game.input.jump=false
    fingers.delete(e.pointerId)
  }else if(e.pointerType==='mouse'){
    if(e.button===0)game.input.fire=false
    if(e.button===2)game.input.zoom=false
  }
}
for(const el of [world,$('stick'),$('fire'),$('jump')])el.onpointerdown=input
window.addEventListener('pointermove',drag)
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)

