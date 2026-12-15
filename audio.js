// Sound sprite cues in seconds: first start, duration, number of variations.
// Each take has 120 ms of separation for MP3 padding. Credits in CREDITS.md.
const cues = {
  beam: [0.1, 4.04], engage: [4.26, 1.13], release: [5.51, 1.25],
  sizzle: [6.88, 2.83], gravity: [9.83, 2.82], boost: [12.77, 1.3],
  blast: [14.19, 3.43, 3], launch: [24.84, 1.43, 2],
  collapse: [27.94, 5.09, 2], crumble: [38.36, 1.87, 4],
  glass: [46.32, 1.85, 3], hit: [52.23, .81, 5], step: [56.88, .61, 6],
  land: [61.26, .93], jump: [62.31, .70], switch: [63.13, .71, 2], air: [64.79, 17.1],
  quack: [82.01, .73, 3]
}
const gear = {
  jet: [.1, 5.87], ignite: [6.09, 1.05], vent: [7.26, .88],
  saw: [8.26, 1.51, 2], slice: [11.52, 1.19, 3], meteor: [15.45, 2.15, 2],
  grab: [19.99, 1.47, 2], throw: [23.17, 1.48, 2], bounce: [26.37, 1.13, 2],
  buy: [28.87, 1.56], slide: [30.55, 2.03, 3], gull: [37, 1.17, 5],
  flap: [43.45, .95, 3], peck: [46.66, .36, 3]
}
const weather = {
  rain: [.1, 10.75], wind: [10.97, 8.4], thunder: [19.49, 5.33, 3],
  saucer: [35.84, 4.21], shield: [40.17, .86, 3], down: [43.11, 4.03],
  reward: [47.26, 1.95], wrist: [49.33, .93], siren: [50.38, 5.04],
  reentry: [55.54, 2.64], kinetic: [58.3, 7.31]
}
// Leave 2 ms of preroll on the sharpest hits so MP3 decoder alignment
// never cuts into their attack.
const rumble = {
  windup: [.098, .775], punch: [.993, 2.38, 2], slam: [5.993, 2.18, 3],
  void: [12.893, 4.20], implosion: [17.213, 3.43]
}
// These tracks follow the orbital sequence's real-time clock.
const locked = name => name === 'siren' || name === 'reentry' || name === 'kinetic'

// Mix, minimum time between events, pitch variation, reference distance, max copies.
// A positive distance means a world source that follows changes of listener position.
const profile = {
  blast:    [1.32, .065, .095, 51, 5],
  collapse: [1.08, .55,  .10,  61, 3],
  crumble:  [ .58, .195, .16,  34, 4],
  glass:    [ .33, .215, .19,  31, 4],
  hit:      [ .43, .082, .22,  30, 5],
  launch:   [ .82, .085, .07,   0, 3],
  gravity:  [ .94, .23,  .06,  50, 3],
  quack:    [ .64, .18,  .23,  63, 3],
  boost:    [ .48, .24,  .05,   0, 2],
  switch:   [ .31, .14,  .045,  0, 2],
  step:     [ .18, .116, .06,   0, 3],
  jump:     [ .20, .17,  .05,   0, 2],
  land:     [ .42, .12,  .08,   0, 2],
  engage:   [ .54, .105, .055,  0, 2],
  release:  [ .25, .16,  .04,   0, 2],
  ignite:   [ .32, .22,  .07,   0, 2],
  vent:     [ .17, .22,  .10,   0, 2],
  saw:      [ .67, .10,  .09,  38, 3],
  slice:    [ .64, .13,  .13,  41, 4],
  meteor:   [ .98, .21,  .05,  91, 3],
  grab:     [ .59, .11,  .075, 49, 2],
  throw:    [ .78, .11,  .08,  47, 3],
  bounce:   [ .46, .18,  .105, 23, 3],
  buy:      [ .57, .08,  .035,  0, 2],
  slide:    [ .53, .24,  .125, 35, 4],
  gull:     [ .29, .41,  .12,  28, 2],
  flap:     [ .32, .21,  .12,   7, 3],
  peck:     [ .39, .13,  .125,  3, 2],
  thunder:  [1.01, .81,  .064,138, 3],
  saucer:   [ .88, .75,  .035,160, 2],
  shield:   [ .56, .10,  .145, 84, 4],
  down:     [1.03, .15,  .079, 95, 3],
  reward:   [ .62, .43,  .022,  0, 1],
  wrist:    [ .52, .12,  .042,  0, 2],
  siren:    [ .56, .60,   0,    0, 1],
  reentry:  [1.11, .38,   0,  340, 1],
  kinetic:  [1.69, .35,   0,  260, 2],
  windup:   [ .55, .28,  .04,   0, 1],
  punch:    [1.47, .24,  .06,   0, 2],
  slam:     [1.06, .16,  .09,  45, 3],
  void:     [ .96, .29,    0, 108, 1],
  implosion:[1.44, .42, .036, 120, 1]
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const point = p => p && ({x:p.x, y:p.y, z:p.z})
const random = amount => (Math.random() * 2 - 1) * amount
const sprite = new URL('./sounds/mix.mp3', import.meta.url)
const gearSprite = new URL('./sounds/gear.mp3', import.meta.url)
const stormSprite = new URL('./sounds/storm.mp3', import.meta.url)
const rumbleSprite = new URL('./sounds/rumble.mp3', import.meta.url)
const loadBank = url => fetch(url).then(response => {
  if (!response.ok) throw Error('Could not load sound effects')
  return response.arrayBuffer()
}).catch(() => null)

function unpack(ctx, data, timings) {
  const rate = data.sampleRate
  // Some browser decoders keep the MP3 encoder delay. Align to the initial
  // sustained sound if they omitted gapless trimming.
  const wave = data.getChannelData(0)
  const onset = wave.findIndex(x => Math.abs(x) > .012)
  const offset = clamp(onset - Math.round(rate * .10), 0, Math.round(.066 * rate))
  const bank = {}
  for (const [name, [start, length, count=1]] of Object.entries(timings)) {
    bank[name] = Array.from({length:count}, (_, index) => {
      const first = Math.round((start + index * (length + .12)) * rate) + offset
      const size = Math.round(length * rate)
      const buffer = ctx.createBuffer(1, size, rate)
      buffer.copyToChannel(wave.subarray(first, first+size), 0)
      return buffer
    })
  }
  return bank
}

export class Sound {
  constructor() {
    this.banks = [
      {url:sprite, timings:cues, pending:loadBank(sprite)},
      {url:gearSprite, timings:gear, pending:loadBank(gearSprite)},
      {url:stormSprite, timings:weather, pending:loadBank(stormSprite)},
      {url:rumbleSprite, timings:rumble, pending:loadBank(rumbleSprite)}
    ]
    this.volume = .85
    this.voices = new Set()
    this.previous = {}
    this.last = {}
    this.pos = {x:0, y:0, z:0}
    this.forward = {x:0, z:-1}
    this.speed = 1
    this.intro = []
    this.foot = 0
    this.panTime = 0
    this.stormAmount = 0
  }

  unlock() {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    if (!this.ctx) {
      this.ctx = new Context({latencyHint:'interactive'})
      this.setup()
    }
    const ctx = this.ctx
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    // Let each bank begin playing as soon as its own decode finishes.
    for (const b of this.banks) {
      if (!b.ready) b.ready = this.prepare(b).catch(e => {
        console.warn('Sound bank unavailable', b.url, e)
        b.pending = loadBank(b.url)
        b.ready = null
      })
    }
    this.ready = Promise.all(this.banks.map(b => b.ready))
    return this.ready
  }

  async prepare(b) {
    const ctx = this.ctx
    const bytes = (await b.pending) || await loadBank(b.url)
    if (!bytes) throw Error('No audio data')
    const sounds = unpack(ctx, await ctx.decodeAudioData(bytes), b.timings)
    this.bank = Object.assign(this.bank || {}, sounds)
    b.pending = null
    if (sounds.air) {
      this.air = this.play('air', 0, true, .052, .99, null, 0)
      this.air.gain.gain.setTargetAtTime(.052, ctx.currentTime, .35)
      if (this.firing) this.laser(true, this.contact)
    }
    if (sounds.jet && this.thrusting) this.jet(true)
    if (sounds.rain && this.stormAmount) this.storm(this.stormAmount)
    this.intro = this.intro.filter(q => {
      if (!sounds[q.name]) return true
      if (ctx.currentTime - q.time < .42 || q.name === 'buy') this.event(q.name, q.pos, q.intensity)
      return false
    })
  }

  setup() {
    const c = this.ctx
    this.bus = c.createGain()
    this.master = c.createGain()
    this.master.gain.value = this.paused ? 0 : this.volume
    // Purchases can happen while the world is paused.
    this.ui = c.createGain()
    this.ui.gain.value = this.volume
    this.ui.connect(c.destination)
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -9
    limiter.knee.value = 8
    limiter.ratio.value = 6
    limiter.attack.value = .003
    limiter.release.value = .21
    this.bus.connect(limiter).connect(this.master).connect(c.destination)
    // Reflections from the two sides of the street, darker than the direct path.
    this.send = c.createBiquadFilter()
    this.send.type = 'lowpass'
    this.send.frequency.value = 3400
    this.send.Q.value = -.5
    for (const [time, pan, level] of [[.078, -.75, .145], [.137, .83, .112], [.231, -.22, .069]]) {
      const delay = c.createDelay(.3), lr = c.createStereoPanner(), gain = c.createGain()
      delay.delayTime.value = time
      lr.pan.value = pan
      gain.gain.value = level
      this.send.connect(delay).connect(lr).connect(gain).connect(this.bus)
    }
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1)
    if (this.ui) this.ui.gain.setTargetAtTime(this.volume, this.ctx.currentTime, .013)
    if (this.master && !this.paused)
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, .013)
  }

  pause(paused) {
    this.paused = paused
    if (paused) {
      this.firing = false
      this.stopBeam(false)
      this.jet(false)
      this.intro.length = 0
    }
    if (!this.ctx) return
    const c = this.ctx
    // Preserve the warning and approach playheads even during a long pause.
    // The shop can still play sounds over the muted game bus.
    for (const v of this.voices) if ((weather[v.name] || v.name === 'void') && !v.stopping) {
      const rate = this.rate(v.name, v.pitch)
      v.src.playbackRate.cancelScheduledValues(c.currentTime)
      v.src.playbackRate.setValueAtTime(paused ? 0 : rate, c.currentTime)
    }
    this.master.gain.setTargetAtTime(paused ? 0 : this.volume, c.currentTime, .019)
    if (!paused && c.state !== 'running') c.resume().catch(() => {})
  }

  rate(name, pitch) {
    // The intake builds over 4.2 seconds, then cuts out a beat before
    // release. Keep it on the simulation clock even as time slows down.
    if (name === 'void') return this.speed < 1 ? .24 : 1
    return pitch * (name === 'buy' || locked(name) ? 1 : this.speed)
  }

  play(name, index, looping, level, pitch, pos, ref, pan=0) {
    const c = this.ctx, now = c.currentTime
    const src = c.createBufferSource(), gain = c.createGain(), lr = c.createStereoPanner()
    const v = {name, src, gain, lr, pos, ref, pitch, level, start:now}
    src.buffer = this.bank[name][index]
    src.loop = looping
    src.playbackRate.value = this.rate(name, pitch)
    lr.pan.value = pan
    gain.gain.value = looping ? 0 : level
    if (pos && ref) {
      v.filter = c.createBiquadFilter()
      v.filter.type = 'lowpass'
      v.filter.Q.value = -2
      src.connect(v.filter).connect(gain)
      this.spatial(v, true)
    } else src.connect(gain)
    gain.connect(lr).connect(name === 'buy' ? this.ui : this.bus)
    if (name !== 'air' && name !== 'step' && name !== 'switch' && name !== 'buy' &&
        name !== 'rain' && name !== 'wind') gain.connect(this.send)
    this.voices.add(v)
    src.onended = () => {
      this.voices.delete(v)
      src.disconnect()
      if (v.filter) v.filter.disconnect()
      gain.disconnect()
      lr.disconnect()
    }
    const delay = looping || locked(name) || name === 'void' ? 0 : Math.min(.13, (v.range || 0) / 860)
    src.start(now + delay, looping ? Math.random() * src.buffer.duration : 0)
    return v
  }

  spatial(v, initial=false) {
    const dx = v.pos.x - this.pos.x, dy = v.pos.y - this.pos.y, dz = v.pos.z - this.pos.z
    const dist = Math.hypot(dx, dy, dz)
    v.range = dist
    const fx = this.forward.x, fz = this.forward.z
    const norm = Math.max(.001, Math.hypot(fx, fz)) * Math.max(2, dist)
    const pan = clamp(.83 * (fx*dz - fz*dx)/norm, -.85, .85)
    const behind = Math.max(0, -(fx*dx + fz*dz)/norm)
    const attenuation = 1 / Math.sqrt(1 + (dist / v.ref) ** 2)
    const level = v.level * attenuation * (1 - .16 * behind)
    const cutoff = Math.min(17900, 17500 / (1 + dist*.017 + 1.4*behind), this.ctx.sampleRate*.45)
    if (initial) {
      v.gain.gain.value = v.src.loop ? 0 : level
      v.lr.pan.value = pan
      v.filter.frequency.value = cutoff
    } else {
      const now = this.ctx.currentTime
      v.gain.gain.setTargetAtTime(level, now, .033)
      v.lr.pan.setTargetAtTime(pan, now, .028)
      v.filter.frequency.setTargetAtTime(cutoff, now, .045)
    }
  }

  stop(v) {
    if (!v || v.stopping) return
    const t = this.ctx.currentTime
    v.stopping = true
    v.gain.gain.setTargetAtTime(0, t, .018)
    v.src.stop(t+.104)
  }

  event(name, pos=null, intensity=1) {
    if ((this.paused && name !== 'buy') || !profile[name] || intensity <= 0) return
    if (name === 'buy' && this.ctx?.state !== 'running') this.unlock()
    // A quick tap can release while the glove is still winding back.
    // Fade the lead-in so the first impact has a clear attack.
    if (name === 'punch' || name === 'implosion') {
      const lead = name === 'punch' ? 'windup' : 'void'
      for (const v of this.voices) if (v.name === lead) this.stop(v)
    }
    if (!this.bank?.[name]) {
      if (this.ctx && this.intro.length < 16)
        this.intro.push({name, pos:point(pos), intensity, time:this.ctx.currentTime})
      return
    }
    const [mix, gap, spread, ref, limit] = profile[name]
    const now = this.ctx.currentTime
    if (now - (this.last[name] ?? -99) < gap / this.speed) return
    this.last[name] = now
    let copies = 0, oldest
    for (const v of this.voices) {
      if (v.name === name && !v.stopping) {
        if (!oldest) oldest = v
        copies++
      }
    }
    if (copies >= limit) this.stop(oldest)
    const takes = this.bank[name].length
    let i = Math.floor(Math.random()*takes)
    if (takes > 1 && i === this.previous[name]) i = (i+1) % takes
    if (name === 'step') {
      i = (this.foot++ % 2) + 2*Math.floor(Math.random()*3)
    }
    this.previous[name] = i
    const power = clamp(Math.sqrt(intensity), .16, 1.34)
    const thinned = 1 / Math.sqrt(1 + copies * (name==='blast' ? .19 : .38))
    const level = mix * power * thinned * (1 + random(.045))
    const pitch = locked(name) ? 1 : (1 + random(spread)) / (1 + .13 * (power - 1))
    const pan = name === 'step' ? (i%2 ? .12 : -.12) : 0
    this.play(name, i, false, level, pitch, ref ? point(pos) : null, ref, pan)
  }

  laser(active, hit=null) {
    this.firing = !!active && !this.paused
    this.contact = hit
    if (!this.bank?.beam) return
    if (!this.firing) return this.stopBeam(true)
    if (!this.beam) {
      this.event('engage')
      this.beam = this.play('beam', 0, true, .34, .94 + random(.044), null, 0)
      this.sizzle = this.play('sizzle', 0, true, 0, .97 + random(.065), point(hit || this.pos), 39)
      this.beam.gain.gain.setTargetAtTime(.34, this.ctx.currentTime, .065)
    }
    if (hit) Object.assign(this.sizzle.pos, hit)
    this.sizzle.level = hit ? .205 : 0
  }

  stopBeam(tail) {
    if (!this.beam) return
    this.stop(this.beam)
    this.stop(this.sizzle)
    if (tail) this.event('release', null, clamp((this.ctx.currentTime - this.beam.start)*1.8, .26, 1))
    this.beam = this.sizzle = null
  }

  jet(active) {
    this.thrusting = !!active && !this.paused
    if (!this.bank?.jet || !!this.nozzles === this.thrusting) return
    const t = this.ctx.currentTime
    if (this.thrusting) {
      this.event('ignite')
      // Independent playheads behind the left and right shoulders.
      this.nozzles = [-1, 1].map(side => {
        const v = this.play('jet', 0, true, .17, .96 + side*.024, null, 0, side*.63)
        v.src.playbackRate.value = .78 * this.speed
        v.gain.gain.setTargetAtTime(v.level, t, .092)
        return v
      })
    } else {
      if (!this.paused) this.event('vent', null, clamp((t-this.nozzles[0].start)*2, .14, 1))
      for (const v of this.nozzles) this.stop(v)
      this.nozzles = null
    }
  }

  storm(amount) {
    amount = clamp(amount || 0, 0, 1)
    if (this.weatherVoices && Math.abs(amount - this.stormAmount) < .003 && amount > 0) return
    this.stormAmount = amount
    if (!this.bank?.rain) return
    if (!amount) {
      if (this.weatherVoices) for (const v of this.weatherVoices) this.stop(v)
      this.weatherVoices = null
      return
    }
    if (!this.weatherVoices) {
      // Independent rain heads on the sides, a slower gust track in the middle.
      this.weatherVoices = [
        this.play('rain', 0, true, .134, .98, null, 0, -.81),
        this.play('rain', 0, true, .134, 1.035, null, 0, .81),
        this.play('wind', 0, true, .20, .97, null, 0)
      ]
    }
    const now = this.ctx.currentTime
    for (const v of this.weatherVoices) {
      const gain = v.level * (v.name === 'wind' ? Math.sqrt(amount) : amount)
      v.gain.gain.setTargetAtTime(gain, now, .11)
    }
  }

  resetStorm() {
    this.storm(0)
    for (const v of this.voices) if (weather[v.name] || rumble[v.name]) this.stop(v)
    for (const name in weather) delete this.last[name]
    this.intro = this.intro.filter(q => !weather[q.name] && !rumble[q.name])
  }

  update(dt, pos, forward, slow=false) {
    this.pos = pos
    this.forward = forward
    if (!this.ctx || this.paused) return
    const t = this.ctx.currentTime
    const speed = slow ? .62 : 1
    if (speed !== this.speed) {
      this.speed = speed
      for (const v of this.voices) if (v.name !== 'buy' && !locked(v.name)) {
        v.src.playbackRate.setTargetAtTime(this.rate(v.name, v.pitch), t, .063)
      }
    }
    if (t < this.panTime) return
    this.panTime = t+.027
    for (const v of this.voices) if (v.filter && !v.stopping) this.spatial(v)
    if (this.nozzles) for (const v of this.nozzles) {
      const pitch = v.pitch + Math.min(.09, (t-v.start)*.04) + random(.017)
      v.src.playbackRate.setTargetAtTime(pitch*speed, t, .12)
    }
    if (this.beam) {
      const age = t - this.beam.start
      const heat = Math.min(.14, age*.047)
      const pitch = this.beam.pitch + heat + (this.contact ? .045 : 0) + random(.016)
      this.beam.src.playbackRate.setTargetAtTime(pitch*speed, t, .066)
      this.sizzle.src.playbackRate.setTargetAtTime((this.sizzle.pitch + random(.095))*speed, t, .092)
    }
  }
}
