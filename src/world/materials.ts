import * as T from 'three'
import { surfaceTexture } from './stream'
import { clamp, mix } from '../game/land'

const common = `
uniform float uTime, uDensity, uStorm, uDay, uGold, uRain, uSnow, uTorch, uWind, uDrift;
uniform vec3 uSun,uAir;
uniform sampler2D rockAtlas, reliefMap, botany, clouds, uShadow;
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
float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float tap(vec3 sc, vec2 offset){
  return step(sc.z,texture2D(uShadow,sc.xy+offset*shadowTexel).r);
}
float visibilityAt(vec3 p,vec3 n){
  vec3 sc=(lightMatrix*vec4(p+.026*n,1.)).xyz*.5+.5;
  float edge=max(abs(sc.x-.5),abs(sc.y-.5));
  if(edge>.499||sc.z>1.||sc.z<.0)return 1.;
  sc.z-=.00053+.0013*(1.-abs(dot(n,uSun)));
  float turn=hash(p.xz*57.+p.y*31.)*6.283;
  mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*1.7;
  float lit=tap(sc,spin*vec2(-.53,-.66))+tap(sc,spin*vec2(.62,-.51))+tap(sc,spin*vec2(-.58,.47))
    +tap(sc,spin*vec2(.49,.58))+tap(sc,spin*vec2(.05,-.1));
  return mix(lit*.2,1.,smoothstep(.345,.49,edge));
}
float sat(float v){return clamp(v,0.,1.);}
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
  // Sky and bright ground behind the walker fill the faces turned from the sun.
  col+=base*vec3(.27,.30,.34)*max(0.,dot(normal,normalize(vec3(-uSun.x,.35,-uSun.z))))*uDay;
  col+=warm*rim*.058*(1.-uStorm);
  col=mix(col*vec3(.19,.30,.43),col,uDay);
  col+=base*vec3(1.13,1.,.68)*uTorch*max(0.,1.-length(p-cameraPosition)/15.);
  return col*ao;
}
// Soft shoulder: sunlit snow keeps its texture instead of clipping to flat white.
vec3 shoulder(vec3 c){
  vec3 over=max(c-.72,0.);
  return min(c,.72)+.27*(1.-exp(-over/.30));
}
vec3 airLight(vec3 base, vec3 p) {
  vec3 rel=p-cameraPosition;
  float d=length(rel);
  base=shoulder(base);
  // Drifting banks of blown snow open and close the view.
  d*=1.+uSnow*uStorm*1.1*(field(p.xz*.085-vec2(uDrift*.9,-uDrift*.6)+p.y*.12)-.45);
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
// Slope (xy), height and openness. Mirrored repeats also mirror the slope.
vec4 relief(vec2 uv,vec2 index){
  vec2 t=fract(uv*.5);
  vec2 st=(index+.015+(1.-abs(t*2.-1.))*.97)*.5;
  vec4 r=texture2D(reliefMap,st);
  r.xy=(r.xy*2.-1.)*(1.-2.*step(.5,t));
  return r;
}
const vec2 ROCK=vec2(0.,1.),EARTH=vec2(1.,1.),MEADOW=vec2(0.,0.),SNOW=vec2(1.,0.);
struct Stone { vec3 color; vec3 slope; float height; float open; };
Stone stoneAt(vec3 p,vec3 n,float close){
  vec3 w=pow(abs(n),vec3(5.));w/=max(.01,w.x+w.y+w.z);
  Stone s;
  s.color=surface(p.zy,ROCK)*w.x+surface(p.xz,ROCK)*w.y+surface(p.xy,ROCK)*w.z;
  vec4 a=relief(p.zy,ROCK),b=relief(p.xz,ROCK),c=relief(p.xy,ROCK);
  s.slope=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;
  s.height=a.z*w.x+b.z*w.y+c.z*w.z;
  s.open=a.a*w.x+b.a*w.y+c.a*w.z;
  // The same scan at a smaller scale supplies grain when a hand is on the rock.
  vec3 q=p*3.9+vec3(.37,.11,.73);
  vec4 d=relief(w.y>.5?q.xz:w.x>w.z?q.zy:q.xy,ROCK);
  s.slope+=(w.y>.5?vec3(d.x,0.,d.y):w.x>w.z?vec3(0.,d.y,d.x):vec3(d.xy,0.))*.26*close;
  s.color*=1.+(d.z-.5)*.34*close;
  return s;
}
// Wind-packed snow. Broad drifts and small sastrugi run across the wind.
vec3 drift(vec2 p,float close,out float crest){
  vec2 q=vec2(p.x*.86+p.y*.5,p.y*.86-p.x*.5);
  float e=.07;
  vec2 wide=q*vec2(.5,1.15)+field(q*.31)*1.6;
  float a=field(wide),b=field(wide+vec2(e,0.)),c=field(wide+vec2(0.,e));
  vec4 fine=relief(p*.34+a*.21,SNOW);
  vec4 grain=relief(p*2.1,SNOW);
  crest=a*.6+fine.z*.4;
  return vec3((a-b)*2.1+fine.x*.78+grain.x*.52*close,0.,(a-c)*2.7+fine.y*.78+grain.y*.52*close);
}
vec3 snowLight(vec3 n,vec3 p,float ao,float crest){
  vec3 view=normalize(cameraPosition-p);
  vec3 c=daylight(mix(vec3(.74,.82,.93),vec3(.95,.965,.985),crest*.7+.3),n,p,ao)*.93;
  // Light that entered the pack leaves it again on the shaded side.
  c+=vec3(.10,.15,.22)*(1.-ao*.6)*uDay;
  c*=1.+.13*uStorm;
  float glint=pow(sat(dot(reflect(-uSun,n),view)),22.)*.18;
  float d=length(cameraPosition-p);
  vec2 cell=floor(p.xz*190.);
  float spark=step(.9965,hash(cell))*step(.80,hash(cell+floor(view.xz*31.)));
  return c+(glint+spark*.8*smoothstep(7.,1.2,d))*vec3(1.,.93,.82)*(1.-uStorm*.93)*uDay*visibilityAt(p,n);
}
// Loose snow running over the ground in ribbons.
float spindrift(vec3 p,float d){
  vec2 q=vec2(p.x*.80-p.z*.60,p.z*.80+p.x*.60);
  float t=uDrift*7.5;
  float a=field(vec2(q.x*.34-t*.55,q.y*2.3+field(q*.5)*2.4));
  float b=field(vec2(q.x*1.1-t*1.3,q.y*6.5+a*3.));
  return smoothstep(.52,.95,a*.66+b*.36)*uSnow*uStorm*smoothstep(.8,3.5,d);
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
  float eye=length(vP-cameraPosition);
  float close=1.-smoothstep(1.5,9.,eye);
  float broad=field(p*.27);
  float flecks=field(p*2.);
  float path=1.-smoothstep(.48,1.24,abs(vUv.x)+broad*.5-.28+flecks*.12);
  float alpine=vData.y;
  float fractured=vData.z;
  float wear=field(.87*p)*.28+.4*broad+.32*field(p*.064);
  vec2 warp=vec2(broad,wear)*.19;
  vec3 earth=surface(p*.63+warp,EARTH);
  vec4 er=relief(p*.63+warp,EARTH);
  vec3 meadow=surface(p*.58+warp,MEADOW);
  vec4 mr=relief(p*.58+warp,MEADOW);
  Stone rock=stoneAt(vP*.47+vec3(warp.x,0.,warp.y)*.4,n,close);
  vec3 grass=meadow*mix(vec3(.40,.60,.55),vec3(1.01,.89,.67),smoothstep(.19,.83,wear+vUv.y*.22));
  // Heights decide which material pokes through at every boundary.
  float turf=(1.-path*.86)*smoothstep(.24,.61,wear+.05);
  turf=smoothstep(.36,.64,turf+(mr.z-er.z)*.42);
  vec3 col=mix(earth*vec3(1.01,.93,.85),grass,turf);
  vec3 slope=mix(vec3(er.x,0.,er.y)*.9,vec3(mr.x,0.,mr.y)*.75,turf);
  float open=mix(er.a,mr.a,turf);
  float bare=smoothstep(.44,.62,fractured*.54+wear*.41+(1.-n.y)*1.36+path*.11*fractured+(rock.height-.5)*mix(.05,.34,fractured));
  col=mix(col,rock.color*vec3(1.12,1.17,1.23),bare);
  slope=mix(slope,rock.slope*.8,bare);
  open=mix(open,rock.open,bare);
  float fade=1.-smoothstep(9.,34.,eye)*.7;
  vec3 m=normalize(n+slope*fade);
  col*=(.90+.38*broad)*(.70+.30*open);
  col*=1.-.24*uRain;
  col=daylight(col,m,vP,vData.x);
  float cap=smoothstep(.36,.56,alpine*1.02+wear*.34+(n.y-1.)*.52+uSnow*.12+(.5-mix(er.z,rock.height,bare))*.26);
  cap*=smoothstep(.03,.2,alpine);
  if(cap>.002){
    float crest;
    vec3 dn=drift(p,close,crest);
    vec3 sn=normalize(n+dn*fade);
    vec3 snow=snowLight(sn,vP,mix(vData.x,1.,.12),crest);
    // A thin crust lets the ground below darken its rim.
    col=mix(col*.82,snow,smoothstep(.25,.9,cap));
    m=normalize(mix(m,sn,cap));
  }
  vec2 local=(vP.xz-footprint.xy)*vec2(2.15,footprint.z);
  col*=1.-.56*exp(-dot(local,local)*.82)*footprint.w;
  col*=1.-.19*exp(-dot(local+vec2(.61,-.5),local+vec2(.61,-.5))*.49)*footprint.w;
  float spec=pow(sat(dot(m,normalize(uSun+normalize(cameraPosition-vP)))),26.);
  col+=vec3(1.,.87,.67)*spec*(.04+uRain*.22)*(1.-cap)*uDay;
  col=mix(col,uAir*1.13,spindrift(vP,eye)*.62);
  gl_FragColor=vec4(airLight(col,vP),1.);
}
`
const mineral = `
void main(){
  vec3 g=normalize(vN);
  float eye=length(vP-cameraPosition);
  float close=1.-smoothstep(1.5,9.,eye);
  // Every stone samples its own part of the outcrop, with its own bedding angle.
  vec3 p=vP*.47+vec3(13.1,7.7,19.3)*vData.z;
  p.y+=p.x*(vData.z-.5)*.7;
  // Project along the true face. Shading normals are rounded at the edges and would smear.
  vec3 face=normalize(cross(dFdx(vP),dFdy(vP)));
  face*=sign(dot(face,g));
  Stone s=stoneAt(p,normalize(mix(g,face,.75)),close);
  float fade=1.-smoothstep(10.,40.,eye)*.75;
  vec3 n=normalize(g+s.slope*.88*fade);
  float moist=field(vP.xz*1.13+vData.z*40.);
  vec3 color=mix(vec3(.74,.80,.87),vec3(1.02,.95,.84),vData.z)*s.color;
  color=mix(color,vec3(dot(color,vec3(.3,.59,.11))),.22);
  color*=(1.16+.40*moist)*(.56+.44*s.open);
  // Moss follows the damp upper faces, below the snow line.
  float level=face.y;
  float moss=(smoothstep(.62,.86,moist*.55+g.y*.36+(s.height-.5)*.4+field(vP.xz*4.3)*.14)*(1.-smoothstep(.05,.35,vData.y))*smoothstep(.74,.92,g.y+(s.height-.5)*.2)*smoothstep(.62,.84,level))*(1.-smoothstep(.2,.6,uSnow)*.88);
  color=mix(color,surface(p.xz*2.3,MEADOW)*vec3(.74,.92,.56),moss*.8);
  color*=1.-.27*uRain;
  vec3 lit=daylight(color,n,vP,vData.x);
  vec3 view=normalize(cameraPosition-vP);
  float spec=pow(sat(dot(n,normalize(uSun+view))),24.);
  lit+=vec3(1.,.88,.7)*spec*(.05+.32*uRain)*s.height*uDay*(1.-uStorm*.6);
  float lie=g.y+vData.y*.92+(.5-s.height)*.42+moist*.12+(field(vP.xz*2.7+vData.z*17.)-.5)*.34*smoothstep(.75,.3,vData.y)+uSnow*.05;
  float snow=smoothstep(1.24,1.33,lie);
  // Powder also catches in the cracks of steep faces.
  float dust=smoothstep(.86,1.3,lie)*(1.-s.open*.65)*smoothstep(.2,.6,vData.y);
  lit=mix(lit,vec3(.72,.80,.9)*(.25+.75*uDay),dust*.55);
  if(snow>.002){
    float crest;
    vec3 sn=normalize(g+vec3(0.,.35,0.)+drift(vP.xz,close,crest)*.55*fade);
    lit=mix(lit*.7,snowLight(sn,vP,mix(vData.x,1.,.4),crest),snow);
  }
  gl_FragColor=vec4(airLight(lit,vP),1.);
}
`
const plant = `
void main() {
  vec4 tex=texture2D(botany,vUv);
  // The grass scan has a soft halo between its blades.
  if(tex.a<(vUv.x>.5&&vUv.y<.5?.86:.43))discard;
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
  vec3 veil=uAir*(mix(1.05,.80,smoothstep(.0,.75,d.y))+.10*pow(sat(dot(d,uSun)),3.));
  vec3 clear=mix(a*vec3(.81,.98,1.16),a*vec3(1.1,.99,.92),uGold);
  clear+=vec3(1.,.83,.53)*(.23*br+.43*pow(br,23.));
  vec3 grey=mix(vec3(.23,.30,.36),vec3(.73,.79,.87),a.g);
  vec3 night=vec3(.026,.066,.12)+a*vec3(.063,.088,.113);
  float stars=step(.9975,hash(floor(d.xz*524.+d.y*195.)));
  night+=stars*.53*smoothstep(.02,.37,d.y)*(1.-uStorm);
  vec3 col=mix(night,mix(clear,grey,uStorm),uDay);
  col=mix(uAir,col,smoothstep(-.05,.21,d.y)*.91+.09);
  col=mix(col,veil,smoothstep(.009,.042,uDensity)*.95);
  gl_FragColor=vec4(shoulder(col),1.);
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
    reliefMap: { value: null as T.Texture | null },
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
      tint = u.uGold.value,
      wet = u.uRain.value
    u.uAir.value
      .set(
        mix(0.66 + 0.15 * tint, 0.685 - 0.08 * wet, cloud),
        mix(0.77 + 0.04 * tint, 0.74 - 0.05 * wet, cloud),
        mix(0.86 - 0.06 * tint, 0.805 - 0.04 * wet, cloud)
      )
      .multiplyScalar(0.16 + u.uDay.value * 0.84)
  }
}
