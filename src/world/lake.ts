import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { Palette } from './materials'

const shader = {
  name: 'Alpine water',
  uniforms: {
    tDiffuse: { value: null },
    color: { value: new T.Color() },
    textureMatrix: { value: new T.Matrix4() },
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 reflected;
    varying vec3 p;
    varying vec2 st;
    void main(){
      vec4 at=vec4(position,1.);
      p=(modelMatrix*at).xyz;
      reflected=textureMatrix*at;
      st=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*at;
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uAir,uSun;
    uniform float uTime,uDensity,uDay,uStorm;
    varying vec4 reflected;
    varying vec3 p;
    varying vec2 st;
    float wave(vec2 q){
      return .23*sin(q.x+q.y*.43+uTime*1.2)
           + .12*sin(q.x*1.77-q.y*1.28-uTime*2.5)
           + .048*sin(q.x*3.68+q.y*2.31+uTime*2.);
    }
    void main(){
      vec2 delta=p.xz*.86;
      vec2 ripple=vec2(wave(delta.yx),wave(delta+1.1))*vec2(.006,.009);
      vec2 uv=reflected.xy/reflected.w;
      vec3 mirror=texture2D(tDiffuse,clamp(uv+ripple,.008,.992)).rgb;
      vec3 toward=normalize(cameraPosition-p);
      float shore=smoothstep(.52,.99,length(st)+ripple.y*5.);
      vec3 deep=mix(vec3(.037,.182,.213),vec3(.172,.475,.453),shore);
      float fresnel=.21+.63*pow(1.-clamp(toward.y,0.,1.),2.8);
      vec3 n=normalize(vec3(ripple.x*6.,1.,ripple.y*7.));
      float reflection=pow(max(0.,dot(reflect(-uSun,n),toward)),320.);
      vec3 water=mix(deep*(.19+.86*uDay),mirror*vec3(.82,.94,.98),fresnel);
      water+=vec3(1.,.87,.63)*reflection*(1.-uStorm);
      water+=.016*wave(3.3*delta);
      float visibility=exp(-length(p-cameraPosition)*uDensity);
      gl_FragColor=vec4(mix(uAir,water,visibility),1.);
    }
  `,
}

export function iceLake(pal: Palette) {
  const group = new T.Group()
  const surface = new Reflector(new T.CircleGeometry(1, 104), {
    shader,
    textureWidth: 512,
    textureHeight: 320,
    multisample: 0,
    clipBias: 0.002,
  })
  surface.getRenderTarget().texture.type = T.UnsignedByteType
  Object.assign((surface.material as T.ShaderMaterial).uniforms, pal.u)
  surface.rotation.x = -Math.PI / 2
  surface.scale.set(21, 27, 1)
  let last = -Infinity
  const draw = surface.onBeforeRender
  surface.onBeforeRender = function (...args) {
    const position = args[2].position
    if (position.y < surface.parent!.position.y || pal.u.uTime.value - last < 0.052) return
    last = pal.u.uTime.value
    draw.apply(surface, args)
  }
  group.add(surface)
  return group
}
