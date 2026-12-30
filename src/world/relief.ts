import * as T from 'three'

// Derives surface relief from the albedo atlas on the GPU once per texture level.
// RG hold the tangent-space slope, B the height and A how enclosed a point is.
// It costs no download and keeps the slope data free of WebP chroma artefacts.
export class Relief {
  private target = new T.WebGLRenderTarget(1024, 1024, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    magFilter: T.LinearFilter,
  })
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private scene = new T.Scene()
  private material: T.ShaderMaterial
  private version = -1
  constructor(private source: { value: T.Texture }) {
    this.target.texture.anisotropy = 4
    this.material = new T.ShaderMaterial({
      uniforms: { atlas: source },
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `
        uniform sampler2D atlas;varying vec2 vUv;
        float tone(vec2 cell,vec2 f,float lod){
          return dot(textureLod(atlas,(cell+clamp(f,.012,.988))*.5,lod).rgb,vec3(.3,.59,.11));
        }
        float raised(vec2 cell,vec2 f){
          return tone(cell,f,0.)*.30+tone(cell,f,1.6)*.45+tone(cell,f,3.2)*.75+tone(cell,f,4.8)*.7;
        }
        void main(){
          vec2 cell=floor(vUv*2.),f=fract(vUv*2.);
          float e=1.6/512.;
          float h=raised(cell,f);
          vec2 slope=vec2(raised(cell,f+vec2(e,0.))-raised(cell,f-vec2(e,0.)),
            raised(cell,f+vec2(0.,e))-raised(cell,f-vec2(0.,e)));
          float near=tone(cell,f,.8),around=tone(cell,f,4.6);
          gl_FragColor=vec4(clamp(.5-slope*2.1,0.,1.),clamp(.5+(near-around)*1.7+(around-.45)*.35,0.,1.),
            clamp(1.+(near-around)*2.6,0.,1.));
        }`,
    })
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.material)
    quad.frustumCulled = false
    this.scene.add(quad)
  }
  get texture() {
    return this.target.texture
  }
  update(renderer: T.WebGLRenderer) {
    const texture = this.source.value
    if (!texture.image || texture.version === this.version) return
    this.version = texture.version
    renderer.setRenderTarget(this.target)
    renderer.render(this.scene, this.camera)
    renderer.setRenderTarget(null)
  }
  dispose() {
    this.target.dispose()
    this.material.dispose()
  }
}
