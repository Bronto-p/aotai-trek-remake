import * as T from 'three'
import { clamp, rng } from '../game/land'
import type { Palette } from './materials'

const COUNT = 11500
export class Skyfall {
  flurry: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  glass: T.Mesh
  constructor(private pal: Palette) {
    const random = rng(424412)
    const coords = new Float32Array(COUNT * 3)
    for (let i = 0; i < coords.length; i++) coords[i] = random()
    // A speed derived from initial height would eventually put every particle
    // into the same horizontal plane. Use a separate stream of samples.
    const rates = Float32Array.from({ length: COUNT }, () => 1.17 + 0.52 * random())
    const g = new T.InstancedBufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3))
    g.setIndex([0, 1, 2, 2, 1, 3])
    g.setAttribute('flake', new T.InstancedBufferAttribute(coords, 3))
    g.setAttribute('pace', new T.InstancedBufferAttribute(rates, 1))
    g.instanceCount = COUNT
    // Each flake is a ribbon from where it was when the shutter opened to
    // where it is now, so its angle and length follow the wind and the lens.
    const particle = new T.ShaderMaterial({
      uniforms: { ...pal.u, uView: { value: new T.Vector2(1280, 720) } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        attribute vec3 flake;
        attribute float pace;
        uniform float uTime,uSnow,uRain,uWind,uDrift;
        uniform vec2 uView;
        varying vec2 vAt;
        varying float vSpan,vAlpha,vRain;
        void main(){
          float seed=fract(dot(flake.xy,vec2(17.32,2.316)));
          float rain=step(.5,uRain)*step(seed,uSnow>.2?uRain:1.);
          float time=uTime*pace;
          // Half of the flakes fill a tighter box around the lens.
          vec3 size=vec3(23.,12.,21.)*(fract(seed*7.)<.45?.36:fract(seed*7.)<.8?.68:1.);
          vec3 wind=vec3(3.7,0.,2.9)*pace;
          float fall=mix(1.26,10.,rain);
          vec3 motion=wind*uDrift+vec3(.24*time,-time*fall,0.);
          vec2 swirl=vec2(sin(time*1.53+seed*41.),cos(time*1.63+seed*120.))*(1.-rain);
          motion.xz+=swirl*.42;
          motion.y+=swirl.x*.18*uWind;
          vec3 pos=mod(flake*size+motion-cameraPosition+size*.5,size)-size*.5;
          vec3 speed=wind*uWind+vec3(.24,-fall,0.)*pace;
          vec4 a=viewMatrix*vec4(pos+cameraPosition,1.);
          vec4 b=viewMatrix*vec4(pos+cameraPosition-speed*mix(.0105,.026,rain),1.);
          float depth=-a.z;
          float d=length(pos);
          if(depth<.22||-b.z<.12){gl_Position=vec4(2.,2.,2.,1.);return;}
          vec4 ca=projectionMatrix*a,cb=projectionMatrix*b;
          vec2 pa=ca.xy/ca.w*uView*.5,pb=cb.xy/cb.w*uView*.5;
          vec2 along=pa-pb;
          float len=length(along);
          along=len>.01?along/len:vec2(1.,0.);
          vec2 across=vec2(-along.y,along.x);
          float focal=projectionMatrix[1][1]*uView.y*.5;
          float grain=mix(.0068+.0150*seed*seed*seed,.0016,rain);
          float blur=(1.-rain)*smoothstep(1.7,.35,d);
          float want=focal*grain*(1.+blur*1.5)/depth;
          float radius=clamp(want,.75,uView.y*.034);
          len=min(len,uView.y*mix(.13,.3,rain));
          vec2 at=mix(pb,pa,1.)-along*(len+radius)*(1.-position.x)+along*radius*position.x+across*radius*position.y;
          vAt=vec2(mix(-1.,len/radius+1.,position.x),position.y);
          vSpan=len/radius;
          gl_Position=vec4(at/(uView*.5)*ca.w,ca.z,ca.w);
          float reach=size.x*.5;
          vAlpha=smoothstep(.22,.7,d)*(1.-smoothstep(reach*.66,reach*.98,d))*max(uRain,uSnow);
          vAlpha*=min(1.,want/.75)*mix(1.,.36,blur)*mix(.72+.28*seed,.42,rain);
          vRain=rain;
        }
      `,
      fragmentShader: `
        varying vec2 vAt;
        varying float vSpan,vAlpha,vRain;
        uniform float uDay,uTorch;
        void main(){
          float x=max(max(-vAt.x,vAt.x-vSpan),0.);
          float r=length(vec2(x,vAt.y));
          float body=1.-smoothstep(.12,1.,r);
          // The trail thins out where the flake has already passed.
          float trail=mix(.38,1.,clamp((vAt.x+1.)/(vSpan+2.),0.,1.));
          gl_FragColor=vec4(mix(vec3(.965,.98,1.),vec3(.78,.86,.93),vRain)*(.40+uDay*.60+.2*uTorch),body*trail*vAlpha);
        }
      `,
    })
    this.flurry = new T.Mesh(g, particle)
    this.flurry.renderOrder = 8
    this.flurry.frustumCulled = false
    const screen = new T.ShaderMaterial({
      uniforms: {
        ...pal.u,
        weak: { value: 0 },
        ice: { value: 0 },
        gust: { value: 0 },
        uAspect: { value: 1.7 },
      },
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
        uniform float uAspect;
        float smooth2(vec2 p){
          vec2 c=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(noise(c),noise(c+vec2(1.,0.)),f.x),mix(noise(c+vec2(0.,1.)),noise(c+1.),f.x),f.y);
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
          float veil=smoothstep(.45,.95,gust)*uSnow*(.72+.28*sin(uTime*1.31)*sin(uTime*.57));
          float a=edge*density+chill*.32+grain*.016;
          // Powder sheets cross the frame along the wind during a gust.
          vec2 q=vec2(vUv.x*uAspect+vUv.y*.62,vUv.y-vUv.x*uAspect*.34);
          float sheet=smooth2(vec2(q.x*1.6-uTime*2.7,q.y*7.+smooth2(q*2.4-uTime*.7)*2.2));
          sheet=smoothstep(.42,1.,sheet*.72+.28*smooth2(vec2(q.x*4.-uTime*5.6,q.y*21.)));
          // Rime grows inward from the corners as branching needles.
          vec2 k=vUv*vec2(uAspect,1.);
          float vein=abs(smooth2(k*17.)-.5)+abs(smooth2(k.yx*39.+4.)-.5)*.6;
          float corner=smoothstep(1.02,1.9,dot(p,p)+(smooth2(k*6.)-.5)*.5);
          float rime=corner*(1.-smoothstep(.04,.42,vein))*max(uSnow*uStorm*.8,ice);
          float flakes=veil*sheet*(.20+edge*.24)+rime*.5;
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
  update(w: number, h: number, health: number, temp: number) {
    const m = this.flurry.material
    const u = this.pal.u
    m.uniforms.uView.value.set(w, h)
    const amount = Math.max(u.uSnow.value, u.uRain.value)
    this.flurry.visible = amount > 0.025
    this.flurry.geometry.instanceCount = Math.round(
      500 + (COUNT - 500) * Math.min(1, u.uSnow.value > 0.6 ? amount : amount * 0.42)
    )
    const overlay = (this.glass.material as T.ShaderMaterial).uniforms
    overlay.weak.value = clamp((47 - health) / 34)
    overlay.ice.value = clamp((35.6 - temp) / 2.2)
    overlay.uAspect.value = w / h
    overlay.gust.value = u.uWind.value * 0.81
  }
}
