import { forest, biome, clamp, snowline, rng } from '../game/land'
import { type Run, worldD } from '../game/run'

type Layer = 'first-light' | 'thin-air' | 'canopy' | 'gale'
export class Soundscape {
  private context?: AudioContext
  private mix?: GainNode
  private layers = new Map<Layer, GainNode>()
  private hiss?: AudioBuffer
  private step = 0
  private lastChange = 0
  private random = rng(175338)
  muted = false
  music = 0.56
  fx = 0.7
  private async load(layer: Layer) {
    const ac = this.context,
      master = this.mix
    if (!ac || !master) return
    try {
      const response = await fetch('./sound/' + layer + '.mp3')
      if (!response.ok) return
      const buffer = await ac.decodeAudioData(await response.arrayBuffer())
      const node = ac.createBufferSource(),
        gain = ac.createGain()
      node.buffer = buffer
      node.loop = true
      gain.gain.value = 0
      node.connect(gain).connect(master)
      this.layers.set(layer, gain)
      node.start()
    } catch {
      /* Audio is optional on embedded browsers without a decoder. */
    }
  }
  unlock() {
    if (this.muted || typeof AudioContext === 'undefined') return
    if (!this.context) {
      try {
        const ac = (this.context = new AudioContext())
        this.mix = ac.createGain()
        this.mix.gain.value = 0.81
        this.mix.connect(ac.destination)
        this.hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
        const samples = this.hiss.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = this.random() * 2 - 1
        for (const key of ['first-light', 'canopy', 'gale', 'thin-air'] as Layer[]) void this.load(key)
      } catch {
        return
      }
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
  }
  visibility(hidden: boolean) {
    if (!this.context) return
    if (hidden) void this.context.suspend().catch(() => {})
    else if (!this.muted) void this.context.resume().catch(() => {})
  }
  private impact(hz: number, duration: number, vol: number, delay = 0, kind: BiquadFilterType = 'lowpass') {
    const ac = this.context
    if (!ac || !this.hiss || !this.mix || this.muted || !this.fx) return
    const t = ac.currentTime + delay
    const s = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      gain = ac.createGain()
    s.buffer = this.hiss
    s.playbackRate.value = 0.91 + 0.18 * this.random()
    filter.type = kind
    filter.frequency.value = hz
    filter.Q.value = 0.79
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.linearRampToValueAtTime(vol * this.fx, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    s.connect(filter).connect(gain).connect(this.mix)
    s.start(t, this.random() * 0.33, duration)
  }
  click() {
    this.impact(1190, 0.057, 0.18)
    this.impact(340, 0.057, 0.36, 0.008)
  }
  update(r: Run | undefined, paused: boolean, t: number) {
    const ac = this.context
    if (!ac || !this.mix) return
    const d = r ? worldD(r) : 1380
    if (t - this.lastChange > 140) {
      this.lastChange = t
      const risk = r ? clamp(Math.max((55 - r.hp) * 0.032, (35.42 - r.temp) * 0.8, r.stress - 0.23)) : 0
      const main = paused ? 0.3 : 1
      const f = forest(d)
      const values = {
        'first-light': this.music * (1 - risk) * 0.58,
        'thin-air': this.music * risk * 0.41,
        canopy: f * 0.53 * this.fx,
        gale: (1 - f * 0.78) * (r?.weather === 5 ? 0.58 : 0.245) * this.fx,
      }
      this.mix.gain.setTargetAtTime(this.muted ? 0 : 0.81, ac.currentTime, 0.04)
      this.layers.forEach((g, name) => g.gain.setTargetAtTime(values[name] * main, ac.currentTime, 0.61))
    }
    if (!r || r.steps === this.step || paused || !r.moving) return
    this.step = r.steps
    const ground = biome(d, r.mode)
    this.impact(130, 0.23, 0.76)
    this.impact(snowline(d) > 0.6 ? 1900 : 1100, 0.25, 0.21, 0.018, 'bandpass')
    this.impact(3500, 0.128, 0.058, 0.048, 'bandpass')
    if (ground === 'crag' || r.held) this.impact(5300, 0.099, 0.11, 0.09, 'bandpass')
  }
}
