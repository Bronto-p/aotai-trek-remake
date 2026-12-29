import * as T from 'three'
import { surfaceTexture } from './stream'
import { clamp, mix } from '../game/land'

const common = `
uniform float uTime, uDensity, uStorm, uDay, uGold, uRain, uSnow, uTorch, uWind;
uniform vec3 uSun,uAir;
uniform sampler2D rockAtlas, botany, clouds, uShadow;
uniform mat4 lightMatrix; uniform vec4 footprint;
uniform float shadowTexel;
vec3 skyColor(vec2 uv){
  float u=fract(uv.x);
  float v=clamp(uv.y,.004,.996);
  vec3 col=texture2D(clouds,vec2(.046+.908*u,v)).rgb;
  float fringe=min(u,1.-u);
  if(fringe<.062){
    vec3 edge=texture2D(clouds,vec2(.046+.908*(1.-u),v)).rgb;
    col=mix(.5*(edge+col),col,smoothstep(.0,.062,fringe));
  }
  return col;
}
float tap(vec3 sc, vec2 offset){
  return step(sc.z,texture2D(uShadow,sc.xy+offset*shadowTexel).r);
}
float visibilityAt(vec3 p,vec3 n){
  vec3 sc=(lightMatrix*vec4(p+.026*n,1.)).xyz*.5+.5;
  float edge=max(abs(sc.x-.5),abs(sc.y-.5));
  if(edge>.499||sc.z>1.||sc.z<.0)return 1.;
  sc.z-=.00053+.0013*(1.-abs(dot(n,uSun)));
  float lit=tap(sc,vec2(-.53,-.66))+tap(sc,vec2(.62,-.51))+tap(sc,vec2(-.58,.47))+tap(sc,vec2(.49,.58));
  return mix(lit*.25,1.,smoothstep(.345,.49,edge));
}
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float field(vec2 p) {
  vec2 c=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(c),hash(c+vec2(1,0)),f.x),mix(hash(c+vec2(0,1)),hash(c+1.),f.x),f.y);
}
vec3 daylight(vec3 base, vec3 normal, vec3 p, float ao) {
  float cover=visibilityAt(p,normal);
  float direct=max(0.,dot(normal,uSun))*cover;
  float rim=pow(sat(dot(normalize(p-cameraPosition),uSun)),5.);
  vec3 warm=mix(vec3(1.,.96,.86),vec3(1.,.70,.38),uGold);
  float cloud=.50+.50*smoothstep(.30,.52,field(p.xz*.048+uTime*.012));
  vec3 sky=mix(vec3(.53,.62,.71),vec3(.38,.49,.59),uGold);
  vec3 col=base*(sky*(.76+normal.y*.31)*mix(.72,1.,cover)+warm*(.12+direct*.96)*cloud*(1.-uStorm*.91));
  col+=warm*rim*.058*(1.-uStorm);
  col=mix(col*vec3(.19,.30,.43),col,uDay);
  col+=base*vec3(1.13,1.,.68)*uTorch*max(0.,1.-length(p-cameraPosition)/15.);
  return col*ao;
}
vec3 airLight(vec3 base, vec3 p) {
  vec3 rel=p-cameraPosition;
  float d=length(rel);
  float ray=sat(dot(normalize(rel),uSun));
  float veil=exp(-max(0.,d-1.5)*uDensity);
  vec3 tint=uAir + (1.-uStorm)*uDay*vec3(.46,.265,.10)*pow(ray,9.);
  return mix(tint,base,veil)+.12*(1.-uStorm)*uDay*pow(ray,32.)*vec3(1.,.73,.47);
}
vec3 surface(vec2 uv,vec2 index) {
  // Mirrored tile edges keep the four atlas materials separated at every repeat.
  vec2 v=1.-abs(fract(uv*.5)*2.-1.);
  vec2 st=(index+.015+v*.97)*.5;
  return texture2D(rockAtlas,st).rgb;
}
`
const vertex = `
attribute vec3 patchData;
varying vec3 vN,vP,vData;
varying vec2 vUv;
uniform float uWind, uTime;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vData=patchData;
  vUv=uv;
  #ifdef PLANT
  float w=sin(p.x*.55+uTime*1.8)+.32*sin(p.z*1.4+uTime*4.27);
  p.x+=w*uWind*patchData.z;
  p.z+=w*uWind*patchData.z*.26;
  #endif
  vP=p.xyz;
  vN=mat3(modelMatrix)*normal;
  gl_Position=projectionMatrix*viewMatrix*p;
}
`
const varying = `
varying vec3 vN,vP,vData;
varying vec2 vUv;
`
const ground = `
void main(){
  vec3 n=normalize(vN);
  vec2 p=vP.xz;
  float distanceToEye=length(vP-cameraPosition);
  float broad=field(p*.27);
  float flecks=field(p*2.);
  float path=1.-smoothstep(.48,1.24,abs(vUv.x)+broad*.5-.28+flecks*.12);
  float alpine=vData.y;
  float fractured=vData.z;
  float wear=field(.87*p)*.28+.4*broad+.32*field(p*.064);
  vec2 warp=vec2(broad,wear)*.19;
  vec3 earth=surface(p*.63+warp,vec2(1.,1.));
  vec3 meadow=surface(p*.58+warp,vec2(0.,0.));
  vec3 rock=surface((p+vec2(0.,vP.y*.42))*.19+warp*.5,vec2(0.,1.));
  vec3 snow=surface(p*.27+warp*.6,vec2(1.,0.));
  vec3 grass=meadow*mix(vec3(.40,.60,.55),vec3(1.01,.89,.67),smoothstep(.19,.83,wear+vUv.y*.22));
  vec3 col=mix(earth*vec3(1.01,.93,.85),grass,(1.-path*.86)*smoothstep(.24,.61,wear+.05));
  col=mix(col,rock*vec3(.88,.93,.97),smoothstep(.50,.69,fractured*.54+wear*.41+(1.-n.y)*1.36+path*.11));
  float cap=smoothstep(.28,.64,alpine+wear*.38+(n.y-1.)*.52+uSnow*.1);
  snow*=mix(vec3(.66,.77,.91),vec3(1.,1.,1.),wear);
  col=mix(col,snow,cap);
  float grit=dot(col,vec3(.22,.70,.08));
  vec3 slope=normalize(vec3(dFdx(grit)*1.3,1.,dFdy(grit)*1.3));
  n=normalize(n+(slope-vec3(0,1,0))*.55*(1.-smoothstep(2.,12.,distanceToEye)));
  col*=.78+.38*broad;
  col*=1.-.21*uRain;
  col=daylight(col,n,vP,vData.x);
  vec2 local=(vP.xz-footprint.xy)*vec2(2.15,footprint.z);
  col*=1.-.56*exp(-dot(local,local)*.82)*footprint.w;
  col*=1.-.19*exp(-dot(local+vec2(.61,-.5),local+vec2(.61,-.5))*.49)*footprint.w;
  float spec=pow(sat(dot(n,normalize(uSun+normalize(cameraPosition-vP)))),26.);
  col+=vec3(1.,.87,.67)*spec*(.05+uRain*.2+cap*.06)*uDay;
  gl_FragColor=vec4(airLight(col,vP),1.);
}
`
const mineral = `
void main(){
  vec3 n=normalize(vN);
  vec3 w=pow(abs(n),vec3(3.5));w/=max(.01,w.x+w.y+w.z);
  vec3 p=vP*.51;
  p.y+=p.x*.16+.09*p.z;
  vec3 rock=surface(p.zy,vec2(0.,1.))*w.x+surface(p.xz,vec2(0.,1.))*w.y+surface(p.xy,vec2(0.,1.))*w.z;
  float luma=dot(rock,vec3(.28,.60,.12));
  float moist=field(vP.xz*1.13);
  vec3 color=mix(vec3(.71,.78,.84),vec3(.98,.93,.82),vData.z)*rock;
  color*=.7+.38*moist+.15*field(vP.xz*.08);
  float lich=smoothstep(.825,.94,moist*.7+n.y*.16+(1.-luma)*.25);
  color=mix(color,color*vec3(.81,.94,.69),lich);
  float snow=smoothstep(.28,.53,n.y+moist*.25+vData.y*.91-1.19);
  vec3 tc=surface(p.xz*.8,vec2(1.,0.));
  vec3 worn=mix(color*(1.-.19*uRain),tc,snow);
  n=normalize(n+vec3(dFdx(luma),0.,dFdy(luma))*.35);
  gl_FragColor=vec4(airLight(daylight(worn,n,vP,vData.x),vP),1.);
}
`
const plant = `
void main() {
  vec4 tex=texture2D(botany,vUv);
  if(tex.a<.43)discard;
  vec3 n=normalize(vN);
  if (!gl_FrontFacing)n=-n;
  vec3 base=tex.rgb*vec3(.88,.95,.92)*vData.y;
  float sunFace=sat(dot(normalize(vP-cameraPosition),uSun));
  float t=mix(.28,.80,abs(n.y));
  n=normalize(mix(n,vec3(0.,1.,0.),.62));
  vec3 c=daylight(base,n,vP,vData.x);
  c+=base*vec3(.83,.74,.36)*pow(sunFace,3.)*t*(1.-uStorm)*uDay;
  gl_FragColor=vec4(airLight(c,vP),1.);
}
`
const bark = `
void main(){
  vec3 n=normalize(vN);
  float lines=field(vUv*vec2(36.,.7))*.37+field(vUv*vec2(62.,5.3))*.21+field(vUv*vec2(117.,3.9))*.1;
  vec3 wood=mix(vec3(.122,.105,.069),vec3(.64,.58,.51),lines);
  gl_FragColor=vec4(airLight(daylight(wood,n,vP,vData.x),vP),1.);
}
`
const highlands = `
void main(){
  vec3 n=normalize(vN);
  vec3 p=vP;
  vec2 q=vUv;
  q+=field(q*.018)*vec2(9.,5.)+vec2(p.x*.2,p.z*.31);
  float fissure=field(q*vec2(.32,.064)+field(q*.133)*.84)*.57 + field(q*vec2(.68,.22))*.32+field(q*1.48)*.11;
  float rock=field(q*.06)*.25+field(q*.18)*.19+field(q*.49)*.08+field(q*1.33)*.08+.4*fissure;
  n=normalize(n+vec3((fissure-.5)*1.05,rock-.5,0.));
  float light=sat(dot(n,normalize(vec3(.87,.33,-.21)))*1.1+.05);
  float layer=vData.x;
  float peak=vData.y;
  float snow=smoothstep(.46,.54,n.y*.28+peak*.71+rock*.31-.515+.083*layer+fissure*.11);
  snow*=smoothstep(.32,.56,peak);
  vec3 base=mix(vec3(.16,.23,.25),vec3(.38,.37,.38),rock);
  if(layer<.1)base*=vec3(.62,.85,.8);
  base=mix(base,vec3(.96,.98,1.),snow);
  vec3 shade=base*vec3(.45,.57,.74);
  vec3 col=mix(shade,base*mix(vec3(1.20,1.06,.93),vec3(1.39,.96,.65),uGold),light*(1.-uStorm*.84));
  col*=.57+.78*rock;
  col*=.73+surface((vP.xz-cameraPosition.xz+vP.y*.36)*.12,vec2(0,1)).g*.44;
  float haze=clamp(.04+layer*.062+(1.-peak)*.36,.04,.93);
  float cloud=field(q*.009+vec2(uTime*.008,0.))*.6+field(q*.031)*.28+field(q*.081)*.12;
  haze+=smoothstep(.48,.78,cloud)*smoothstep(.04,.22,1.-peak)*.32;
  haze=sat(haze+min(.92, (uDensity-.003)*24.));
  vec3 dir=normalize(vP-cameraPosition);
  float glow=pow(sat(dot(dir,uSun)),8.);
  vec3 tint=mix(uAir*vec3(.74,.85,.93),vec3(1.,.81,.64),uDay*glow*.86*(1.-uStorm));
  col=mix(col*.27,col,uDay);
  col=mix(col,tint,haze);
  vec3 rel=p-cameraPosition;
  float broad=field((p.xz-cameraPosition.xz)*.056+uTime*.006);
  float fogBand=1.-smoothstep(-.235,-.018,dir.y+(cloud-.6)*.09+(broad-.5)*.038);
  vec3 sea=mix(tint,vec3(.98,.96,.95)*(.18+.82*uDay),clamp(.62*cloud+.32*broad,0.,1.)*(1.-uStorm));
  vec2 projected=vec2(dir.x*8.4+dir.z*2.12,dir.y*12.+dir.x*1.8);
  vec2 frame=vec2(uTime*.023,uTime*.009);
  float vapour=field(projected+frame)*.54+field(projected*2.13+frame)*.27
    +field(projected*4.48+frame*2.)*.14+field(projected*9.13)*.05;
  float shelf=smoothstep(.37,.66,vapour-.11*layer+.09);
  vec2 cloudUV=vec2(.65+atan(dir.x,-dir.z)*.15915494+sin(uTime*.008)*.091,
    clamp(.35+dir.y*.47+.038*vapour,.01,.38));
  vec3 billows=skyColor(cloudUV);
  vec3 vaporTint=mix(uAir*vec3(.52,.64,.78),mix(billows,vec3(1.,.86,.71),glow*.33)*(.26+.92*uDay),vapour*.59+.35);
  col=mix(col,sea,(.13+.25*cloud)*fogBand);
  col=mix(col,vaporTint,clamp(fogBand*(shelf*.51+.43+.3*layer)+.07*shelf,0.,.97));
  col=mix(col,uAir,smoothstep(.009,.042,uDensity));
  gl_FragColor=vec4(col+vec3(1.,.67,.34)*glow*.13*(1.-uStorm)*uDay,1.);
}
`
const sky = `
void main(){
  vec3 d=normalize(vP-cameraPosition);
  vec2 uv=vec2(.657+atan(d.x,-d.z)*.15915494+sin(uTime*.003)*.062,.357+asin(d.y)*.562);
  vec3 a=skyColor(uv);
  float br=pow(sat(dot(d,uSun)),19.);
  vec3 clear=mix(a*vec3(.81,.98,1.16),a*vec3(1.1,.99,.92),uGold);
  clear+=vec3(1.,.83,.53)*(.23*br+.43*pow(br,23.));
  vec3 grey=mix(vec3(.23,.30,.36),vec3(.73,.79,.87),a.g);
  vec3 night=vec3(.026,.066,.12)+a*vec3(.063,.088,.113);
  float stars=step(.9975,hash(floor(d.xz*524.+d.y*195.)));
  night+=stars*.53*smoothstep(.02,.37,d.y)*(1.-uStorm);
  vec3 col=mix(night,mix(clear,grey,uStorm),uDay);
  col=mix(uAir,col,smoothstep(-.05,.21,d.y)*.91+.09);
  col=mix(col,uAir,smoothstep(.009,.042,uDensity)*.95);
  gl_FragColor=vec4(col,1.);
}
`
export class Palette {
  private load = (name: string) => {
    const texture = surfaceTexture(name)
    texture.wrapS = T.RepeatWrapping
    texture.anisotropy = 4
    return texture
  }
  readonly u = {
    footprint: { value: new T.Vector4(0, 0, 1, 0) },
    uShadow: { value: null as T.DepthTexture | null },
    lightMatrix: { value: new T.Matrix4() },
    shadowTexel: { value: 1 / 1536 },
    rockAtlas: { value: this.load('alpine') },
    botany: { value: this.load('branches') },
    clouds: { value: this.load('sky') },
    uTime: { value: 0 },
    uDensity: { value: 0.003 },
    uStorm: { value: 0 },
    uDay: { value: 1 },
    uGold: { value: 1 },
    uRain: { value: 0 },
    uSnow: { value: 0 },
    uTorch: { value: 0 },
    uWind: { value: 0.21 },
    uDrift: { value: 0 },
    uAir: { value: new T.Vector3(0.68, 0.78, 0.87) },
    uSun: { value: new T.Vector3(0.52, 0.42, -0.74).normalize() },
  }
  private material(body: string, kind = '') {
    const m = new T.ShaderMaterial({
      uniforms: this.u,
      vertexShader: vertex,
      fragmentShader: common + varying + body,
      side:
        kind === 'SKY' ? T.BackSide : kind === 'PLANT' || kind === 'MOUNTAIN' ? T.DoubleSide : T.FrontSide,
      defines: kind ? { [kind]: 1 } : {},
    })
    m.defaultAttributeValues = {
      ...m.defaultAttributeValues,
      patchData: [1, 0, 0],
    } as typeof m.defaultAttributeValues
    return m
  }
  readonly floor = this.material(ground)
  readonly stone = this.material(mineral)
  readonly leaves = this.material(plant, 'PLANT')
  readonly wood = this.material(bark)
  readonly peak = this.material(highlands, 'MOUNTAIN')
  readonly sky = this.material(sky, 'SKY')
  update(
    time: number,
    dt: number,
    weather: number,
    hour: number,
    torch: boolean,
    wind: number,
    instant = false
  ) {
    const u = this.u
    const fade = instant ? 1 : 1 - Math.exp(-dt * 0.99)
    const lerp = (key: { value: number }, target: number) => (key.value = mix(key.value, target, fade))
    u.uTime.value = time
    lerp(u.uStorm, [0, 0.05, 0.84, 0.91, 0.58, 0.97, 0.84][weather] ?? 0)
    lerp(u.uRain, weather === 2 ? 1 : weather === 6 ? 0.54 : 0)
    lerp(u.uSnow, weather === 4 ? 0.49 : weather === 5 ? 1 : weather === 6 ? 0.5 : 0)
    lerp(u.uDensity, [0.003, 0.0028, 0.017, 0.062, 0.009, 0.047, 0.019][weather] ?? 0.003)
    const elevation = Math.cos(((hour - 12.7) * Math.PI) / 13.6)
    const day = clamp((elevation + 0.24) * 3.3, 0.025, 1)
    lerp(u.uDay, day)
    lerp(u.uGold, clamp(1.23 - elevation * 1.75))
    lerp(u.uTorch, torch ? 1 : 0)
    u.uWind.value = 0.13 + 0.05 * wind
    u.uDrift.value += u.uWind.value * dt
    const y = 0.19 + Math.max(0, elevation) * 0.69
    u.uSun.value.lerp(new T.Vector3(0.48, y, -0.77).normalize(), fade).normalize()
    const cloud = u.uStorm.value,
      tint = u.uGold.value
    u.uAir.value
      .set(
        0.66 + 0.15 * tint - 0.05 * cloud,
        0.77 + 0.04 * tint - 0.045 * cloud,
        0.86 - 0.06 * tint - 0.07 * cloud
      )
      .multiplyScalar(0.16 + u.uDay.value * 0.84)
  }
}
