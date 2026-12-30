import { COATS, CALLS } from '../../shared/protocol'
import { at, biome, center, clamp, height, mix, MODES, type Mode } from '../game/land'
import { Gear } from '../game/equipment'
import { air, surge, wears, worldD, type Run } from '../game/run'
import type { Team } from '../platform/team'
import { Alpine, type Lens } from './scene'
import { Hiker, Hands, type Animation } from './hiker'
import { Places } from './landmarks'
import { Skyfall } from './weather'
import { Traces } from './traces'
import { Takin } from './takin'
import { detailed } from './stream'

export type SceneName = 'home' | 'kit' | 'atlas' | 'film' | 'play' | 'preview'
export interface Shot {
  name: SceneName
  coat: number
  weather: number
  area: number
  orbit: number
  follow: 0 | 1 | 2
  bob: boolean
  zoom: boolean
}
export interface Badge {
  id: string
  name: string
  x: number
  y: number
  distance: number
  call: string
}
const direction = (x: number, y: number, z: number) => Math.atan2(y, Math.hypot(x, z))

export class Stage {
  world: Alpine
  private flurry: Skyfall
  private landmarks: Places
  private prints = new Traces()
  private actor = new Hiker(COATS[0])
  private arms?: Hands
  private dye: number = COATS[0]
  private encounter?: Hiker
  private takin?: Takin
  private visitors = new Map<string, { actor: Hiker; d: number; x: number; gait: number; speed: number }>()
  private last = ''
  private clock = 0
  private entered = 0
  private prevRun?: Run
  private init = false
  private highDetail = false
  readonly tags: Badge[] = []
  constructor(canvas: HTMLCanvasElement) {
    this.world = new Alpine(canvas)
    this.flurry = new Skyfall(this.world.pal)
    this.flurry.flurry.layers.set(4)
    this.flurry.glass.layers.set(4)
    this.landmarks = new Places(this.world.pal)
    this.world.scene.add(
      this.flurry.flurry,
      this.flurry.glass,
      this.landmarks.group,
      this.actor.root,
      this.prints.mesh
    )
  }
  /** First-person arms are finely sculpted, so they wait until they are about to be seen. */
  prepareHands() {
    if (this.arms?.color === this.dye) return this.arms
    this.arms?.dispose()
    this.arms = new Hands(this.dye)
    this.world.camera.add(this.arms.group)
    return this.arms
  }
  get ready() {
    return (
      this.world.pal.u.rockAtlas.value.image &&
      this.world.pal.u.botany.value.image &&
      this.world.pal.u.clouds.value.image
    )
  }
  quality(n: number) {
    this.world.quality = n
    this.world.scale = 1
    this.world.resize()
  }
  private prepareColor(coat: number, run: Run | undefined) {
    const hue =
      !run || wears(run, Gear.Shell)
        ? COATS[coat]
        : wears(run, Gear.Down)
          ? 0x214d63
          : wears(run, Gear.Fleece)
            ? 0x8d6746
            : 0x525b65
    this.dye = hue
    if (this.actor.color === hue) return
    this.actor.dispose()
    this.actor = new Hiker(hue)
    this.world.scene.add(this.actor.root)
  }
  private walkCamera(r: Run, follow: number, bob: boolean) {
    const cam = this.world.camera,
      d = worldD(r)
    if (follow === 0) return this.world.firstPerson(r, bob ? 1 : 0)
    const behind = follow === 1
    const dist = (cam.aspect < 1 ? 3.23 : 2.94) * (behind ? 1 : -1)
    const shoulder = behind ? 0.72 : 0
    const z = d - dist * Math.cos(r.yaw) - shoulder * Math.sin(r.yaw)
    const mx = center(d) + r.x - Math.sin(r.yaw) * dist + Math.cos(r.yaw) * shoulder
    const x = mx - center(z)
    const eye = height(r.x, d) + (r.mode === 4 ? 1.19 : behind ? 1.78 : 1.34)
    const y = Math.max(eye, height(x, z) + 0.84)
    const focus = height(r.x, d) + (r.mode === 4 ? 0.5 : behind ? 1.14 : 0.97)
    const a = Math.atan2(center(d) + r.x - mx, d - z)
    return {
      d: z,
      x,
      eye: y - height(x, z),
      yaw: a + (behind ? 0.102 : 0),
      pitch: direction(mx - center(d) - r.x, focus - y, d - z) + r.pitch * 0.75,
      roll: 0,
      fov: cam.aspect < 1 ? 68 : 56,
    }
  }
  private others(r: Run | undefined, team: Team, dt: number) {
    const list = r?.online
      ? [...team.hikers.values()]
          .filter((h) => h.online && h.id !== team.id && Math.abs(h.d - r.d) < 45)
          .sort((a, b) => Math.abs(a.d - r.d) - Math.abs(b.d - r.d))
          .slice(0, 6)
      : []
    for (const [id, v] of this.visitors)
      if (!list.some((h) => h.id === id)) {
        v.actor.dispose()
        this.visitors.delete(id)
      }
    for (const h of list) {
      let v = this.visitors.get(h.id)
      if (!v) {
        v = { actor: new Hiker(COATS[h.coat]), d: h.d, x: h.x, gait: 0, speed: 0 }
        this.world.scene.add(v.actor.root)
        this.visitors.set(h.id, v)
      }
      const a = 1 - Math.exp(-dt * 13)
      const delta = Math.hypot(v.d - h.d, v.x - h.x)
      const w = clamp(delta * 8)
      v.d = mix(v.d, h.d, a)
      v.x = mix(v.x, h.x, a)
      v.gait += delta * a
      v.speed = mix(v.speed, w, a)
      const signal = team.lastCall.get(h.id)
      v.actor.animate({
        d: v.d,
        x: v.x,
        yaw: h.yaw,
        gait: v.gait,
        weight: v.speed,
        time: this.clock,
        poles: true,
        brace: h.pose === 'brace',
        climb: h.pose === 'climb',
        crawl: h.pose === 'down',
        wave: !!signal && signal.expires > performance.now(),
      })
    }
  }
  private tagsFor(r: Run | undefined, team: Team) {
    this.tags.length = 0
    if (!r?.online) return
    for (const [id, v] of this.visitors) {
      const pos = v.actor.root.position.clone()
      pos.y += 2.05
      pos.project(this.world.camera)
      if (Math.abs(pos.x) > 0.945 || Math.abs(pos.y) > 0.92 || pos.z > 1 || pos.z < 0) continue
      const entry = team.lastCall.get(id)
      this.tags.push({
        id,
        name: team.hikers.get(id)?.name || '队友',
        x: (pos.x * 0.5 + 0.5) * 100,
        y: (0.5 - pos.y * 0.5) * 100,
        distance: Math.hypot(r.x - v.x, r.d - v.d),
        call: entry && entry.expires > performance.now() ? CALLS[entry.index] : '',
      })
    }
  }
  render(dt: number, shot: Shot, r: Run | undefined, team: Team) {
    this.clock += dt
    const t = this.clock,
      w = this.world
    const playing = shot.name === 'play' && !!r
    const state = playing ? r : undefined
    const id = shot.name + '-' + shot.area + '-' + (state?.mode ?? '') + '-' + shot.follow
    const instant = id !== this.last || !!this.ready !== this.init || detailed !== this.highDetail
    this.highDetail = detailed
    this.init = !!this.ready
    if (id !== this.last) {
      this.entered = t
      this.last = id
    }
    if (this.prevRun !== state) {
      this.prints.clear()
      this.prevRun = state
    }
    this.prepareColor(state?.kit.coat ?? shot.coat, state)
    const aspect = w.camera.aspect,
      portrait = aspect < 0.86
    const wide = aspect > 1.95
    const verticalKit = w.width <= 660
    const a: Animation = {
      d: 1290.77,
      x: 1.8,
      yaw: -0.51,
      gait: 0,
      weight: 0,
      time: t,
      poles: true,
      brace: false,
      climb: false,
      crawl: false,
      wave: false,
    }
    let lens: Lens = {
      d: 1287,
      eye: 1.5,
      x: 0,
      yaw: 0.045 + 0.011 * Math.sin(t * 0.14),
      pitch: -0.048 + 0.004 * Math.cos(t * 0.23),
      roll: 0,
      fov: 57,
    }
    let hour = 6.55,
      weather = shot.weather || 1,
      wind = 3.8
    let actor = true
    if (portrait) {
      a.x = 1.49
      lens.eye = 1.3
      lens.pitch = -0.107
      lens.yaw = 0.257 + 0.012 * Math.sin(t * 0.14)
      lens.fov = 72
    } else if (wide) {
      lens.fov = 52
      lens.pitch = -0.073
      lens.yaw = -0.026
    } else if (aspect < 1.28) {
      lens.yaw = 0.184
      lens.fov = 63
    }
    const topDeck = shot.name === 'kit' && verticalKit && !shot.zoom
    if (topDeck) {
      const offset = w.height <= 540 ? 0.35 : 0.34
      if (
        !w.camera.view?.enabled ||
        w.camera.view.fullWidth !== w.width ||
        w.camera.view.fullHeight !== w.height
      ) {
        w.camera.setViewOffset(w.width, w.height, 0, w.height * offset, w.width, w.height)
      }
    } else if (w.camera.view?.enabled) w.camera.clearViewOffset()
    if (w.width <= 660 && w.height <= 540 && shot.name === 'home') {
      lens.pitch = -0.13
      lens.eye = 1.35
      lens.fov = 68
      lens.yaw = 0.11
    }
    if (shot.name === 'kit') {
      a.d = 1290.77
      a.x = verticalKit ? 0 : 1.74
      a.yaw = shot.orbit + Math.PI - 0.22
      lens.d = a.d - (verticalKit ? (shot.zoom ? 2.34 : 6.1) : shot.zoom ? 2.07 : 3.12)
      lens.x = center(a.d) + a.x - center(lens.d) + (verticalKit ? 0 : (shot.zoom ? 0.61 : 0.87) * aspect)
      lens.eye = height(a.x, a.d) + (topDeck ? 1.87 : 1.11) - height(lens.x, lens.d)
      lens.yaw = 0
      lens.pitch = topDeck ? -0.147 : verticalKit ? -0.027 : shot.zoom ? 0.08 : -0.042
      lens.fov = verticalKit ? 71 : 53
      weather = 1
      hour = 9.2
    } else if (shot.name === 'film' || shot.name === 'atlas' || shot.name === 'preview') {
      const preview = shot.name === 'preview',
        film = shot.name === 'film'
      const z = preview ? (MODES[shot.area]?.start ?? 0) + 4 : at(shot.area)
      const age = t - this.entered
      const dist = film ? 12 : 6.8
      const ang = shot.orbit + (film ? Math.sin(age * 0.13) * 1.22 : 0.1)
      const d = z - dist * Math.cos(ang),
        x = center(z) - center(d) + dist * Math.sin(ang)
      const y = Math.max(height(x, d) + 1.32, height(0, z) + (film ? 4.2 + Math.sin(age * 0.28) : 2.47))
      lens = {
        d,
        x,
        eye: y - height(x, d),
        yaw: -ang + (shot.area === 18 && !preview ? 0.74 : 0),
        pitch: Math.atan2(height(0, z) + 1.15 - y, dist),
        fov: portrait ? 76 : 62,
        roll: 0,
      }
      if (preview) {
        lens = { ...lens, d: z, x: 0, eye: 1.57, pitch: 0.038, yaw: 0 }
        weather = [1, 1, 4, 5, 5][shot.area]
      }
      a.d = z
      a.x = -0.45
      a.yaw = -0.29
      actor = film
      hour = film ? 7.55 : 8.65
    } else if (state) {
      const env = air(state),
        d = worldD(state)
      hour = env.hour
      weather = state.weather
      wind = env.wind
      const follow = state.result === 'finish' ? 1 : state.camp ? 0 : shot.follow
      actor = follow !== 0
      const local = biome(d, state.mode)
      Object.assign(a, {
        d,
        x: state.x,
        yaw: state.yaw,
        gait: state.gait,
        weight: clamp(state.moving * 1.7),
        poles: wears(state, Gear.Poles),
        brace: state.held,
        climb: local === 'crag',
        crawl: state.mode === 4,
        lean: local === 'wind' ? clamp(0.65 + 0.3 * surge(state)) : 0,
      })
      lens = this.walkCamera(state, follow, shot.bob)
      if (state.camp) Object.assign(lens, { yaw: 0, pitch: -0.15, eye: 1.3 })
      if (state.result === 'finish') {
        a.weight = 0
        a.wave = state.mode !== 4
        a.brace = false
        const back = 5.14
        const bias = aspect < 1 ? 0.35 : 1.14
        const eye = height(a.x, d) + 2.36
        const px = center(d) + a.x + bias
        lens = {
          d: d - back,
          x: px - center(d - back),
          eye: eye - height(px - center(d - back), d - back),
          yaw: -0.053,
          pitch: -0.19,
          roll: 0,
          fov: 60,
        }
      }
      this.prints.mark(state)
    }
    const handsOn = !!state && !actor && !state.camp
    if (handsOn) this.prepareHands()
    if (this.arms) this.arms.group.visible = handsOn
    this.actor.root.visible = actor
    if (actor) this.actor.animate(a)
    w.pal.u.footprint.value.set(center(a.d) + a.x, -a.d, a.crawl ? 1.02 : 2.12, actor ? 1 : 0)
    if (handsOn && state) this.arms!.animate(state, aspect, t)
    const mode = state?.mode ?? (shot.name === 'preview' ? (shot.area as Mode) : 0)
    this.landmarks.update(state ? worldD(state) : lens.d, mode, state, state?.online ? team.posts : [])
    this.landmarks.group.visible = shot.name !== 'home' && shot.name !== 'kit'
    this.flurry.update(w.canvas.width, w.canvas.height, state?.hp ?? 100, state?.temp ?? 37)
    this.others(state, team, dt)
    // Both sides of the ridge feature the same surveyor. Stop waving once
    // the encounter has been resolved, but keep the character in the scene.
    const trailPosition = state?.d ?? lens.d
    const meetAt = [4, 10].find((i) => Math.abs(at(i) - trailPosition) < 37)
    if (!mode && !state?.online && meetAt !== undefined && this.landmarks.group.visible) {
      if (!this.encounter) {
        this.encounter = new Hiker(COATS[2])
        this.world.scene.add(this.encounter.root)
      }
      const completed = !!((state?.story ?? 0) & (meetAt === 4 ? 1 : 2))
      const ahead = at(meetAt) - trailPosition
      this.encounter.root.visible = true
      this.encounter.animate({
        d: at(meetAt) + 1.3,
        x: -1.31,
        yaw: Math.PI - 0.43,
        gait: 0,
        weight: 0,
        time: t,
        poles: true,
        brace: false,
        climb: false,
        crawl: false,
        wave: !completed && ahead > 0 && ahead < 12 && Math.sin(t * 1.25) > -0.18,
      })
    } else if (this.encounter) this.encounter.root.visible = false
    if (!mode && !state?.online && Math.abs(trailPosition - at(6)) < 39 && this.landmarks.group.visible) {
      if (!this.takin) {
        this.takin = new Takin()
        this.world.scene.add(this.takin.root)
      }
      this.takin.root.visible = true
      this.takin.update(
        dt,
        trailPosition,
        shot.name === 'atlas' ||
          shot.name === 'film' ||
          !!(state?.visits && state.visits & 2 && at(6) - state.d > 5.6)
      )
    } else if (this.takin) this.takin.root.visible = false
    w.render(lens, dt, weather, hour, state?.lamp, wind, shot.name === 'home', instant)
    this.tagsFor(state, team)
  }
}
