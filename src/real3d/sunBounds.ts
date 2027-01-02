import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { leafTag } from './treeShade'
import { canopyLayout } from './canopyAtlas'

// One conservative receiver test for the entire 8x8 tile and its eight
// neighbours. All taps (including rounding to texel centres) are enclosed.
// Tagged leaves never prove full shade: wind and transmission remain live.
const reduce = `
  #include <packing>
  uniform sampler2D depths;
  ` + leafTag + `
  void main(){
    ivec2 corner=ivec2(gl_FragCoord.xy)*8;
    float lo=1.,hi=0.;
    for(int y=0;y<8;y++)for(int x=0;x<8;x++){
      vec4 sampleDepth=texelFetch(depths,corner+ivec2(x,y),0);
      float d=unpackRGBAToDepth(sampleDepth);
      lo=min(lo,d);
      hi=max(hi,max(d,isLeaf(sampleDepth)));
    }
    float lower=floor(clamp(lo,0.,1.)*65535.);
    gl_FragColor=vec4(floor(lower/256.),mod(lower,256.),ceil(hi*255.),255.)/255.;
  }
`
const combine = `
  uniform sampler2D tiles, horizon;
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(tiles,0);
    vec2 lo=vec2(0.);
    float hi=1.;
    if(all(lessThan(p,size))){
      lo=vec2(1.);hi=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec3 t=texelFetch(tiles,clamp(p+ivec2(x,y),ivec2(0),size-1),0).rgb;
        if(t.r<lo.r||(t.r==lo.r&&t.g<lo.g))lo=t.rg;
        hi=max(hi,t.b);
      }
    }
    gl_FragColor=vec4(texelFetch(horizon,p,0).r,lo,hi);
  }
`

// The merge just sampled the atlas and left the small RGBA8 field bound.
// Three r180 copyTextureToTexture queries five UNPACK parameters even for
// GPU copies, stalling behind queued draws on a sun refresh. Copy only the
// reserved rectangle, through Three's texture state, without touching pixel
// storage. If a later renderer hides the native texture, use its own copy.
function copyBounds(renderer: T.WebGLRenderer, field: T.WebGLRenderTarget, atlas: T.DataTexture) {
  const properties = renderer.properties.get(atlas) as { __webglTexture?: WebGLTexture } | undefined
  const texture = properties?.__webglTexture
  if (!texture) return renderer.copyTextureToTexture(field.texture, atlas)
  const gl = renderer.getContext()
  renderer.state.activeTexture(gl.TEXTURE0)
  renderer.state.bindTexture(gl.TEXTURE_2D, texture)
  try {
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, field.width, field.height)
  } finally {
    renderer.state.unbindTexture()
  }
}

// Reuse the horizon sampler. Several terrain materials already need all
// sixteen units. Preserve the exact horizon bytes in R and use GBA only
// for the local map. A red-only fallback reads as (r,0,0,1).
export function sunBounds(horizon: T.DataTexture) {
  const sampler = { value: horizon as T.Texture }
  const ready = { value: false }
  const layout = { depthBuffer: false }
  const tiles = new T.WebGLRenderTarget(1, 1, layout)
  // The sparse atlas has a reserved corner. Only refresh that square,
  // never copy or regenerate the (much larger) immutable tree pages.
  const field = new T.WebGLRenderTarget(1, 1, layout)
  const depths = { value: null as T.Texture | null }
  const shader = (fragmentShader: string, uniforms: Record<string, T.IUniform>) => new T.ShaderMaterial({
    fragmentShader,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending,
  })
  const minMax = shader(reduce, { depths })
  const merge = shader(combine, { tiles: { value: tiles.texture }, horizon: { value: horizon } })
  const draw = new FullScreenQuad(minMax)
  function reset() {
    sampler.value = horizon
    ready.value = false
    depths.value = null
  }
  function release() {
    reset()
    // A return to walking or the native-quality path should not keep
    // either GPU allocation. Re-entry repopulates them from the current sun.
    if (tiles.width !== 1 || tiles.height !== 1) {
      tiles.setSize(1, 1)
      field.dispose()
    }
  }
  return {
    sampler, ready, reset, release,
    update(renderer: T.WebGLRenderer, sun: T.DirectionalLight) {
      const map = sun.shadow.map
      const shared = !!horizon.userData.canopy?.rate.value
      const width = shared ? canopyLayout.table : horizon.image.width
      const height = shared ? canopyLayout.table : horizon.image.height
      if (
        !map || !renderer.shadowMap.enabled || renderer.shadowMap.needsUpdate || renderer.shadowMap.autoUpdate ||
        renderer.shadowMap.type !== T.PCFSoftShadowMap || map.width % 8 || map.height % 8 ||
        map.width > 8 * width || map.height > 8 * height
      ) {
        reset()
        return false
      }
      if (ready.value && depths.value === map.texture) return false
      reset()
      const previous = renderer.getRenderTarget()
      try {
        depths.value = map.texture
        tiles.setSize(map.width / 8, map.height / 8)
        field.setSize(width, height)
        draw.material = minMax
        renderer.setRenderTarget(tiles)
        draw.render(renderer)
        draw.material = merge
        renderer.setRenderTarget(field)
        draw.render(renderer)
        if (shared) copyBounds(renderer, field, horizon)
        else sampler.value = field.texture
        ready.value = true
        return true
      } finally {
        renderer.setRenderTarget(previous)
      }
    },
    dispose() {
      reset()
      minMax.dispose()
      merge.dispose()
      draw.dispose()
      tiles.dispose()
      field.dispose()
    },
  }
}
