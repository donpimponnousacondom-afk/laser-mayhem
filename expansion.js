import {address,directions,neighbor,randomSeed,shareURL} from './seeds.js'
import './expansion.css'
const $=id=>document.getElementById(id)
const text=(el,v)=>{if(el.textContent!==v)el.textContent=v}
const notes=[
  ['2.5.0','Bijan Bazooka',[
    'The Bijan Bazooka sits in slot 8 with one free super nuke. A single shell flattens nearly the whole island. A mushroom cloud follows the shockwave, which also clears out the gulls.',
    'Wreckage from the nuke pays no cash and counts toward no contracts, trophies or district keys. Buy another shell in the shop for $15,000. The bazooka is banned from Blitz.'
  ]],
  ['2.4.0','Wrecking Crew',[
    'Keep the destruction going to build a chain. Spree, Rampage, Cataclysm and Apocalypse raise your cash multiplier up to ×3. Bring buildings down close together for a double or triple topple bonus.',
    'Three paid contracts wait in the corner. Finish one and a new job takes its place. Bounties grow as you complete more.',
    'Blitz gives you 90 seconds on a fresh city. Chase a high score from the title or pause screen, and press R to go again.',
    'Eighteen trophies track your lifetime wrecking and each pays a cash bonus. Open the cabinet from the title or pause screen.',
    'New weapon mods in the shop: cluster warheads for the RPG, a triple buzzsaw and a meteor shower.',
    'Swap the duck drop for a Carpet bomb or a Twister. The Mayhem meter waits until the current payload has finished before it refills.',
    'Timber cam slows time for a moment as a building starts to fall. Cash pops up where you earn it. Both cam and contracts can be switched off in Settings.'
  ]],
  ['2.3.0','Groundbreakers',[
    'Press K or tap the weather icon to change the light and weather. Try Neon City in the rain, or let each island choose its own forecast.',
    'Click the game to recover mouse look when the browser drops a lock request.',
    'Smash a wall into the road with the grav glove. Fast slams split the wall and gouge a crater. Lift the surviving piece and do it again.',
    'Dig through asphalt and rock. Walk into a crater, drop a building into it or hold jump to climb out.',
    'Bring down every building in a district for one shop key. Pick Haymaker or Supermassive. Clear a different district to earn the second key.',
    'Hold and release Haymaker to punch through a row of buildings. Punch down at full charge to rip up the street. Toggle Supermassive in the shop to change the size of your black holes.'
  ]],
  ['2.2.0','Wish You Were Here',[
    'The island got a sunset, the hotels got new signs and a gull got the worst seat in town.',
    'Each district has its own colors. Look for hand-painted details on your gear and try taking a souvenir off a building with the grav glove.',
    'Comic ink adds outlines and print texture. Switch it off in Settings for a cleaner view.'
  ]],
  ['2.1.1','Wrecking ball',[
    'The grav glove keeps chunks solid while you hold them. Swing one into a building, drag it through street furniture or use it to crush another chunk.',
    'Bigger pieces and faster swings hit harder. Keep holding to take another swing, then release to throw.'
  ]],
  ['2.1.0','Orbital Strike',[
    'UFOs descend during thunderstorms. Chain 1,200 blocks to bring them in early. Shoot down the entire fleet for one orbital strike.',
    'Raise the wrist terminal with Q or tap Orbital. Aim at a district and fire to follow a tungsten bolt from space. Press Q again to cancel targeting.',
    'Walk past any shore for a new island. Worlds lets you enter a seed, jump between islands and share a link. Try MEGA-DUCK.',
    'Find the changelog here after each update. Shared links now include a preview card.'
  ]],
  ['2.0.0','The city gets bigger',[
    'Six districts, 203 buildings on Mayhem Island and fast travel. Fallen buildings stay in chunks you can cut, lift and throw.',
    'Earn cash to unlock the buzzsaw, meteor, grav glove, jetpack, anti-gravity boots and upgrades. Watch the rooftops for gull nests.'
  ]],
  ['1.0.0','First light',[
    'The original 15-tower island with laser cutting, rockets, black holes, free flight, slow motion and a rather large delivery of rubber ducks.'
  ]]
]
$('logMenu').innerHTML=notes.map(([v,title,items],i)=>'<article><h3><span>v'+v+'</span>'+title+'</h3><ul>'+items.map(line=>'<li>'+line+'</li>').join('')+'</ul></article>').join('')
export function showWorlds(place,go){
  const seed=$('seed'),copy=$('copyWorld'),share=$('shareText')
  let selected=place
  function preview(dest){
    selected=dest
    text($('islandName'),dest.name)
    text($('coord'),'X '+dest.x+'   /   Z '+dest.z)
    share.hidden=true
    text(copy.lastElementChild,'Copy link')
    $('exits').replaceChildren()
    for(const [label,x,z] of directions){
      const next=neighbor(dest,x,z),button=document.createElement('button')
      button.innerHTML='<span>'+label+'</span><strong>'+next.name+'</strong>'
      button.onclick=()=>go(next)
      $('exits').append(button)
    }
  }
  seed.value=place.seed
  preview(place)
  copy.onclick=async()=>{
    const dest=selected,url=shareURL(dest)
    try{
      await navigator.clipboard.writeText(url)
      if(selected===dest)text(copy.lastElementChild,'Copied!')
    }catch{
      if(selected!==dest)return
      share.hidden=false;share.value=url;share.select()
      text(copy.lastElementChild,'Select link')
    }
  }
  const choose=value=>{
    seed.value=value
    preview(address(value))
  }
  const submit=()=>{
    if(address(seed.value).seed!==selected.seed)preview(address(seed.value))
    go(selected)
  }
  $('explore').onclick=submit
  seed.oninput=()=>preview(address(seed.value))
  seed.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submit()}}
  $('random').onclick=()=>choose(randomSeed())
  for(const b of $('samples').children)b.onclick=()=>choose(b.textContent)
}
export function eventHUD(g){
  const a=g.orbital,shot=a.shot,inv=a.invasion
  const touch=g.ui.touch
  $('orbital').hidden=!g.career.strikes||!!shot
  $('orbital').classList.toggle('aiming',a.aiming)
  text($('orbital').lastElementChild,a.aiming?'Cancel':'Orbital')
  $('strikeHint').hidden=!a.aiming
  if(a.aiming)text($('strikeHint'),a.valid?(touch?'Tap fire to strike':'Fire to strike  /  Q to cancel'):'Aim over the island')
  const visible=a.active||a.incoming>0
  $('tracker').hidden=!visible
  $('pips').hidden=!a.active
  if(visible)text($('tracker'),a.active?'UFOs  '+(inv.ships.length-inv.remaining)+' / '+inv.ships.length:'Incoming  •  '+a.waveSize+' UFOs')
  if(a.active){
    const pips=$('pips').children
    for(let i=0;i<pips.length;i++){
      const s=inv.ships[i],marker=pips[i]
      marker.hidden=!s?.hp
      if(!s?.hp)continue
      const p=s.p.clone();p.y+=4.9
      p.applyMatrix4(g.camera.matrixWorldInverse)
      const behind=p.z>=0
      if(behind){p.x=Math.sign(p.x||1)*1000;p.z=-1}
      p.applyMatrix4(g.camera.projectionMatrix)
      const outside=behind||Math.abs(p.x)>.86||Math.abs(p.y)>.71
      marker.classList.toggle('edge',outside)
      const f=1/Math.max(1,Math.abs(p.x)/.86,Math.abs(p.y)/.71)
      marker.style.left=50+50*p.x*f+'%'
      marker.style.top=50-50*p.y*f+'%'
      if(outside)marker.style.setProperty('--bearing',Math.atan2(-p.y,p.x)+'rad')
      marker.firstElementChild.style.width=(100*s.hp/s.maxHp)+'%'
    }
  }
  const show=g.prefs.invasions&&!a.busy&&!g.career.strikes&&a.rest===0&&a.combo>0
  text($('signal'),show?'UFO signal  '+Math.min(100,Math.floor(a.combo/12))+'%':'')
  $('film').hidden=!shot
  $('hud').classList.toggle('filming',!!shot)
  if(shot){
    const {t,loss}=shot
    text($('film').firstElementChild,t<2.4?'Orbital strike':t<5?'Tungsten  /  Reentry':'Kinetic impact')
    text($('film').lastElementChild,t<5?'T − '+(5-t).toFixed(2):'+'+loss.toLocaleString('en-US')+' blocks')
  }
}
