import {hash} from './seeds.js'

export const skies={golden:'Golden Hour',day:'Daylight',neon:'Neon City',night:'Night'}
export const skiesById=Object.keys(skies)
export const weatherNames={clear:'Clear',rain:'Rain',storm:'Thunderstorm',fog:'Sea fog',snow:'Snow'}

// Each cardinal crossing changes light. The seed rotates the pattern, and
// the weather is sampled separately, so a shared address always agrees.
export function forecast(place,prefs={}){
  const shift=place.seed==='MAYHEM'?0:hash(place.seed)
  const i=(shift+place.x+2*place.z)&3
  const sky=Object.hasOwn(skies,prefs.sky)?prefs.sky:skiesById[i]
  const local=place.code?['clear','rain','clear','snow','clear','fog','rain','clear'][place.code>>>20&7]:'clear'
  const weather=Object.hasOwn(weatherNames,prefs.weather)?prefs.weather:local
  return {sky,weather}
}
