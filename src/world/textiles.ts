import * as T from 'three'
import { surfaceTexture } from './stream'

const shared = {
  wearMap: { value: null as T.Texture | null },
  snowfall: { value: 0 },
  dampness: { value: 0 },
}
export function dressWorld(snow: number, rain: number) {
  if (!shared.wearMap.value) {
    const texture = surfaceTexture('textures')
    texture.anisotropy = 4
    shared.wearMap.value = texture
  }
  shared.snowfall.value = snow
  shared.dampness.value = rain
}
function textile(kind: number) {
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: kind === 0 ? 0.81 : 0.92,
    metalness: 0.017,
  })
  mat.customProgramCacheKey = () => 'trek-surface-' + kind
  mat.onBeforeCompile = (program) => {
    Object.assign(program.uniforms, shared)
    const vary = 'varying vec3 weavePosition, weaveNormal, facing;\n'
    program.vertexShader =
      vary +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      weavePosition=position;
      weaveNormal=normal;
      facing=mat3(modelMatrix)*normal;
    `
      )
    program.fragmentShader =
      vary +
      `
      uniform sampler2D wearMap;
      uniform float snowfall,dampness;
      vec2 patchUv(vec2 uv,vec2 cell){
        vec2 xy=1.-abs(fract(.5*uv)*2.-1.);
        return .5*cell+.014+.472*xy;
      }
    ` +
      program.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec3 coords=weavePosition;
      float isDark=1.-smoothstep(.012,.08,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
      vec2 cell=${kind === 0 ? 'vec2(step(.62,isDark),1.)' : kind === 1 ? 'vec2(0.,0.)' : 'vec2(1.,0.)'};
      coords*=${kind === 0 ? 'vec3(2.35,1.64,2.35)*(1.+isDark*.54)' : kind === 1 ? 'vec3(1.28,.76,1.28)' : 'vec3(1.87)'};
      vec3 weights=pow(abs(weaveNormal),vec3(3.4));
      weights/=max(weights.x+weights.y+weights.z,.001);
      float surface=dot(weights,vec3(texture2D(wearMap,patchUv(coords.zy,cell)).r,
        texture2D(wearMap,patchUv(coords.xz,cell)).r,texture2D(wearMap,patchUv(coords.xy,cell)).r));
      float fiber=sin(coords.x*1240.)*sin(coords.y*1710.);
      float speck=fract(52.982*fract(dot(floor((coords.xy+coords.z*.441)*215.),vec2(.06711056,.00583715))));
      float top=smoothstep(.12,.88,normalize(facing).y);
      float ice=snowfall*smoothstep(.60,.93,surface*.54+speck*.31+.23*top)*top;
      ice*=.47+.39*smoothstep(.01,.66,surface);
      float materialLight=clamp(.31+surface*1.28,.48,1.42);
      diffuseColor.rgb*=materialLight*(1.+.037*fiber+.084*(speck-.5)-.16*dampness);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.84,.93),ice*.65);
    `
      )
  }
  return mat
}
export const cloth = textile(0)
export const timber = textile(1)
export const masonry = textile(2)
