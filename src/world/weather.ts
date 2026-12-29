import * as T from 'three'
import { clamp, rng } from '../game/land'
import type { Palette } from './materials'

export class Skyfall {
  flurry: T.Points
  glass: T.Mesh
  constructor(private pal: Palette) {
    const random = rng(424412)
    const coords = new Float32Array(5100 * 3)
    for (let i = 0; i < coords.length; i++) coords[i] = random()
    // A speed derived from initial height would eventually put every particle
    // into the same horizontal plane. Use a separate stream of samples.
    const rates = Float32Array.from({ length: 5100 }, () => 1.17 + 0.52 * random())
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(coords, 3))
    g.setAttribute('pace', new T.BufferAttribute(rates, 1))
    const particle = new T.ShaderMaterial({
      uniforms: { ...pal.u, uScale: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float pace;
        uniform float uTime,uSnow,uRain,uWind,uScale,uDrift;
        varying float vSeed,vRain,vAlpha;
        void main(){
          float seed=fract(dot(position.xy,vec2(17.32,2.316)));
          float rain=step(.5,uRain)*step(seed,uRain);
          float time=uTime*pace;
          vec3 size=vec3(23.,12.,21.);
          vec3 motion=vec3(uDrift*2.28*pace+.24*time,-time*mix(1.26,10.,rain),uDrift*2.25*pace);
          motion.xz+=vec2(sin(time*1.53+seed*41.),cos(time*1.63+seed*120.))*.48*(1.-rain);
          vec3 pos=mod(position*size+motion-cameraPosition+size*.5,size)-size*.5;
          vec4 eye=viewMatrix*vec4(pos+cameraPosition,1.);
          float d=length(pos);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp(uScale*(3.5+seed*5.4+uWind*2.3)*(1.+rain*2.6)/max(1.45,-eye.z),1.,57.);
          vAlpha=smoothstep(.25,1.56,d)*(1.-smoothstep(9.,13.,d))*(.58+.54*seed)*max(uRain,uSnow);
          vSeed=seed;vRain=rain;
        }
      `,
      fragmentShader: `
        varying float vSeed,vRain,vAlpha;
        uniform float uDay,uWind,uTorch;
        void main(){
          vec2 uv=gl_PointCoord-.5;
          uv.x+=uv.y*(uWind*.65+.125+.18*vSeed);
          uv.x*=mix(1.23+uWind*.51,13.,vRain);
          float opacity=(1.-smoothstep(.05,.48,length(uv)))*vAlpha*(1.-.36*vRain);
          gl_FragColor=vec4(vec3(.91,.953,1.)*(.43+uDay*.58+.15*uTorch),opacity);
        }
      `,
    })
    this.flurry = new T.Points(g, particle)
    this.flurry.renderOrder = 8
    this.flurry.frustumCulled = false
    const screen = new T.ShaderMaterial({
      uniforms: { ...pal.u, weak: { value: 0 }, ice: { value: 0 }, gust: { value: 0 } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
        uniform float weak,ice,gust,uTime,uStorm,uDay,uRain,uWind,uSnow;
        varying vec2 vUv;
        float noise(vec2 p){
          vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);
          return fract((p3.x+p3.y)*p3.z);
        }
        void main(){
          vec2 p=vUv*2.-1.;
          float edge=smoothstep(.45,1.65,dot(p,p));
          float grain=noise(gl_FragCoord.xy);
          float chill=smoothstep(.6,1.23,max(abs(p.x),abs(p.y))+.13*grain)*ice;
          float danger=weak*(.65+.35*sin(uTime*6.8));
          vec3 tint=mix(vec3(.025,.054,.076),vec3(.63,.058,.013),danger);
          tint=mix(tint,vec3(.84,.93,.98),chill);
          float density=.24+.18*uStorm+.08*gust+.46*danger;
          float veil=smoothstep(.5,.95,gust)*uSnow*(.64+.36*cos(uTime*2.46));
          float a=edge*density+chill*.32+grain*.016;
          vec2 q=vec2(vUv.x+.71*vUv.y,vUv.y);
          float gustEdge=.35+.27*sin(q.y*14.-q.x*2.+uTime*3.1)+.23*sin(q.y*8.+q.x*4.-uTime*1.9);
          float flakes=veil*max(gustEdge,.01)*(.08+edge*.28);
          tint=mix(tint,vec3(.83,.91,.98),flakes/(a+flakes+.0001));
          a+=flakes;
          gl_FragColor=vec4(tint,min(.84,a));
        }
      `,
    })
    this.glass = new T.Mesh(new T.PlaneGeometry(2, 2), screen)
    this.glass.frustumCulled = false
    this.glass.renderOrder = 12
  }
  update(h: number, health: number, temp: number) {
    const m = this.flurry.material as T.ShaderMaterial
    const u = this.pal.u
    m.uniforms.uScale.value = h / 105
    this.flurry.visible = Math.max(u.uSnow.value, u.uRain.value) > 0.025
    this.flurry.geometry.setDrawRange(0, Math.round(800 + 4250 * Math.max(u.uSnow.value, u.uRain.value)))
    const overlay = (this.glass.material as T.ShaderMaterial).uniforms
    overlay.weak.value = clamp((47 - health) / 34)
    overlay.ice.value = clamp((35.6 - temp) / 2.2)
    overlay.gust.value = u.uWind.value * 0.81
  }
}
