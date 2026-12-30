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
      program.fragmentShader
        .replace(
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
      // Snow packs onto shoulders and folds, and rimes the side facing the wind.
      vec3 outward=normalize(facing);
      vec3 lump=weavePosition*vec3(23.,19.,23.);
      float clump=sin(lump.x+1.7*sin(lump.y*.8+lump.z))*sin(lump.z*1.13+1.4*sin(lump.x*.7))*.5+.5;
      float fleck=texture2D(wearMap,patchUv(weavePosition.xy*3.1+weavePosition.z*2.3,vec2(1.,0.))).r;
      float exposed=max(smoothstep(.25,.95,outward.y),.72*smoothstep(.1,.95,dot(outward,normalize(vec3(-.62,.28,-.73)))));
      float ice=snowfall*smoothstep(.52,.66,exposed*.62+clump*.16+fleck*.42-.12);
      float materialLight=clamp(.31+surface*1.28,.48,1.42);
      diffuseColor.rgb*=materialLight*(1.+.037*fiber+.084*(speck-.5)-.16*dampness);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.93),ice*.88);
    `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      {
        // Weave, grain and creases also catch the light.
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
        float raised=(surface*${kind === 0 ? '.0021' : '.0042'}+ice*.0022);
        vec3 r1=cross(sy,normal),r2=cross(normal,sx);
        float det=dot(sx,r1);
        vec3 grad=sign(det)*(dFdx(raised)*r1+dFdy(raised)*r2);
        normal=normalize(abs(det)*normal-grad*.8);
      }
    `
        )
  }
  return mat
}
export const cloth = textile(0)
export const timber = textile(1)
export const masonry = textile(2)
