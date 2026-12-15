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
  release:  [ .25, .16,  .04,   0, 2]
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const point = p => p && ({x:p.x, y:p.y, z:p.z})
const random = amount => (Math.random() * 2 - 1) * amount
const sprite = new URL('./sounds/mix.mp3', import.meta.url)
const loadBank = () => fetch(sprite).then(response => {
  if (!response.ok) throw Error('Could not load sound effects')
  return response.arrayBuffer()
}).catch(() => null)

function unpack(ctx, data) {
  const rate = data.sampleRate
  // Some browser decoders keep the MP3 encoder delay. Align to the initial
  // sustained sound if they omitted gapless trimming.
  const wave = data.getChannelData(0)
  const onset = wave.findIndex(x => Math.abs(x) > .012)
  const offset = clamp(onset - Math.round(rate * .10), 0, Math.round(.066 * rate))
  const bank = {}
  for (const [name, [start, length, count=1]] of Object.entries(cues)) {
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
    this.pending = loadBank()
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
    if (!this.ready) {
      this.ready = this.pending.then(async bytes => {
        if (!bytes) bytes = await loadBank()
        if (!bytes) throw Error('No audio data')
        this.bank = unpack(ctx, await ctx.decodeAudioData(bytes))
        this.pending = null
        this.air = this.play('air', 0, true, .64, .99, null, 0)
        this.air.gain.gain.setTargetAtTime(.052, ctx.currentTime, .35)
        for (const q of this.intro) {
          if (ctx.currentTime - q.time < .42) this.event(q.name, q.pos, q.intensity)
        }
        this.intro.length = 0
        if (this.firing) this.laser(true, this.contact)
      }).catch(e => {
        console.warn('Sound bank unavailable', e)
        this.pending = loadBank()
        this.ready = null
      })
    }
    return this.ready
  }

  setup() {
    const c = this.ctx
    this.bus = c.createGain()
    this.master = c.createGain()
    this.master.gain.value = this.paused ? 0 : this.volume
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
    if (this.master && !this.paused)
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, .013)
  }

  pause(paused) {
    this.paused = paused
    if (paused) {
      this.firing = false
      this.stopBeam(false)
      this.intro.length = 0
    }
    if (!this.ctx) return
    const c = this.ctx
    this.master.gain.setTargetAtTime(paused ? 0 : this.volume, c.currentTime, .019)
    if (!paused && c.state !== 'running') c.resume().catch(() => {})
  }

  play(name, index, looping, level, pitch, pos, ref, pan=0) {
    const c = this.ctx, now = c.currentTime
    const src = c.createBufferSource(), gain = c.createGain(), lr = c.createStereoPanner()
    const v = {name, src, gain, lr, pos, ref, pitch, level, start:now}
    src.buffer = this.bank[name][index]
    src.loop = looping
    src.playbackRate.value = pitch * this.speed
    lr.pan.value = pan
    gain.gain.value = looping ? 0 : level
    if (pos && ref) {
      v.filter = c.createBiquadFilter()
      v.filter.type = 'lowpass'
      v.filter.Q.value = -2
      src.connect(v.filter).connect(gain)
      this.spatial(v, true)
    } else src.connect(gain)
    gain.connect(lr).connect(this.bus)
    if (name !== 'air' && name !== 'step' && name !== 'switch') gain.connect(this.send)
    this.voices.add(v)
    src.onended = () => {
      this.voices.delete(v)
      src.disconnect()
      if (v.filter) v.filter.disconnect()
      gain.disconnect()
      lr.disconnect()
    }
    const delay = looping ? 0 : Math.min(.13, (v.range || 0) / 860)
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
    if (this.paused || !profile[name] || intensity <= 0) return
    if (!this.bank) {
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
    const pitch = (1 + random(spread)) / (1 + .13 * (power - 1))
    const pan = name === 'step' ? (i%2 ? .12 : -.12) : 0
    this.play(name, i, false, level, pitch, ref ? point(pos) : null, ref, pan)
  }

  laser(active, hit=null) {
    this.firing = !!active && !this.paused
    this.contact = hit
    if (!this.bank) return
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

  update(dt, pos, forward, slow=false) {
    this.pos = pos
    this.forward = forward
    if (!this.ctx || this.paused) return
    const t = this.ctx.currentTime
    const speed = slow ? .62 : 1
    if (speed !== this.speed) {
      this.speed = speed
      for (const v of this.voices) v.src.playbackRate.setTargetAtTime(speed*v.pitch, t, .063)
    }
    if (t < this.panTime) return
    this.panTime = t+.027
    for (const v of this.voices) if (v.filter && !v.stopping) this.spatial(v)
    if (this.beam) {
      const age = t - this.beam.start
      const heat = Math.min(.14, age*.047)
      const pitch = this.beam.pitch + heat + (this.contact ? .045 : 0) + random(.016)
      this.beam.src.playbackRate.setTargetAtTime(pitch*speed, t, .066)
      this.sizzle.src.playbackRate.setTargetAtTime((this.sizzle.pitch + random(.095))*speed, t, .092)
    }
  }
}
