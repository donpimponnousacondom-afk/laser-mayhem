import {skies,weatherNames,forecast} from './climate.js'
import './climate.css'

const $=id=>document.getElementById(id)
const conditions={
 clear:'<circle cx="12" cy="12" r="5"/><path d="M12 1V4M12 20V23M1 12H4M20 12H23M4 4L6 6M18 18L20 20M4 20L6 18M18 6L20 4"/>',
 rain:'<path d="M5 15A4 4 0 0 1 4 7A7 7 0 0 1 17 7A4 4 0 0 1 19 15M10 13L7 19M15 13L11 22M19 18L17 22"/>',
 storm:'<path d="M5 15A4 4 0 0 1 4 7A7 7 0 0 1 17 7A4 4 0 0 1 19 15M13 8L7 15H12L10 22L17 13H12Z"/>',
 fog:'<path d="M3 9H16C21 9 21 4 18 4Q16 4 16 6M1 13H20M8 17H23M2 17H4M5 21H14"/>',
 snow:'<path d="M12 1V23M2 6L22 18M2 18L22 6M9 3L12 6L15 3M9 21L12 18L15 21M2 10L6 8V4M18 4V8L22 10M2 14L6 16V20M18 20V16L22 14"/>'
}
// Miniature printed postcards double as lighting swatches.
function postcard(id){
  const sun=id==='night'?'<path d="M59 3A12 12 0 1 0 72 18Q55 21 59 3Z" fill="#ffefb5"/>':
    '<circle cx="55" cy="19" r="15" fill="var(--disc)"/>'
  const detail=id==='neon'?'<path d="M40 17H70M40 21H70M42 25H68" stroke="#fd5182" stroke-width="2"/>':
    id==='night'?'<path d="M32 6v4m-2 -2h4M84 9v5m-2 -3h4M42 12h1m33 -8h1" stroke="#fff"/>':
    '<path d="M15 12H39L27 10L23 7L19 10ZM68 15H92L79 10Z" fill="#fff3d4"/>'
  return `<svg viewBox="0 0 100 38" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${sun}${detail}
    <path d="M0 39V14H12V23H19V12H22V8H29V12H32V30H39V23H45V34H66V21H76V27H81V14H94V9H100V39Z" fill="var(--silhouette)"/>
    <path d="M23 15V27M27 15V27M69 24H73M69 27H73M85 17V26M89 17V26M4 17V26" stroke="var(--glass)" stroke-width="1.7" stroke-dasharray="1.9 1.3"/>
  </svg>`
}
export function climatePanel(place,prefs,change){
  const panel=$('climateMenu')
  const local=forecast(place)
  panel.innerHTML=`
    <div class="season"><strong>Lighting</strong><button data-sky="island">Island · ${skies[local.sky]}</button></div>
    <div class="skies">${Object.entries(skies).map(([id,label])=>
      `<button data-sky="${id}">${postcard(id)}${label}</button>`).join('')}</div>
    <div class="season"><strong>Weather</strong><button data-weather="island">Island · ${weatherNames[local.weather]}</button></div>
    <div class="conditions">${Object.entries(conditions).map(([id,path])=>
      `<button data-weather="${id}" title="${weatherNames[id]}"><svg viewBox="0 0 24 24">${path}</svg>${id==='storm'?'Storm':id==='fog'?'Fog':weatherNames[id]}</button>`).join('')}</div>
    <p>Select Island for a local forecast on each shore. UFOs bring their own storm.</p>
    <button id="weatherDone" class="primary">Done</button>`
  const options=panel.querySelectorAll('[data-sky],[data-weather]')
  function sync(){
    for(const b of options){
      const key=b.dataset.sky?'sky':'weather'
      b.setAttribute('aria-pressed',String(b.dataset[key]===prefs[key]))
    }
  }
  for(const button of options)button.onclick=()=>{
    Object.assign(prefs,button.dataset)
    sync()
    change()
  }
  $('weatherDone').onclick=()=>$('close').click()
  sync()
}
