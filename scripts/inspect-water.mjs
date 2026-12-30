// Read-only inspection of *local* packages. Usage and limitations in docs/real-water.md.
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'

const dir = resolve(process.argv[2] || process.env.CS || '.')
const cli =
  process.env.S2 || resolve(dir, 'tools/Source2Viewer-CLI' + (process.platform === 'win32' ? '.exe' : ''))
const game = process.env.GAME || resolve(dir, 'gamefiles/game/csgo')
if (!existsSync(resolve(game, 'shaders_pc_dir.vpk')) || !existsSync(resolve(game, 'pak01_dir.vpk'))) {
  throw Error('Expected local shaders_pc_dir.vpk and pak01_dir.vpk. See docs/real-water.md.')
}
const run = (pack, ...args) =>
  execFileSync(cli, ['-i', resolve(game, pack + '.vpk'), ...args], {
    maxBuffer: 150 * 1024 * 1024,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
const data = (pack, path) => run(pack, '-f', path, '-b', 'DATA')
const stage = (suffix) => data('shaders_pc_dir', 'shaders/vfx/csgo_water_fancy_pc_50_' + suffix + '.vcs')
const feature = stage('features'),
  ps = stage('ps')
const shaderInfo = (block) => ({
  version: Number(block.match(/Resource Type: Shader \[Version (\d+)\]/)?.[1]) || null,
  bytes: Number(block.match(/File Size:\s+(\d+) bytes/)?.[1]) || null,
})
const reflection = feature
  .match(/m_szName = "F_REFLECTION_TYPE"[\s\S]*?m_stringArray =\s*\[([^\]]+)/)[1]
  .match(/"[^"]+"/g)
  .map((v) => v.slice(1, -1))
const sources = Object.fromEntries(
  [
    ...ps.matchAll(/m_szName = "(g_t\w+)"\s+m_szUiGroup = "[^"]*"[\s\S]{0,130}?m_pSourceString = "(\w+)"/g),
  ].map((m) => [m[1], m[2]]),
)
const combos = run(
  'shaders_pc_dir',
  '-f',
  'shaders/vfx/csgo_water_fancy_pc_50_ps.vcs',
  '--shader_list_combos',
  '-q',
)
const profiles = {}
const maps = new Map()
for (const [id, material] of Object.entries({
  de_anubis: 'anubis/anubis_water_canal',
  coast: 'anubis/anubis_water_coast',
  de_ancient: 'de_aztec/hr_aztec/hr_aztec_water_shallow',
  de_inferno: 'liquids/inferno_fountain',
  de_nuke: 'liquids/nuke_water',
})) {
  const map = id === 'coast' ? 'de_anubis' : id
  if (!existsSync(resolve(game, 'maps/' + map + '.vpk'))) continue
  if (!maps.has(map)) {
    const ref = run('maps/' + map, '-e', 'vmdl_c,vwrld_c,vwnod_c', '-b', 'RERL')
    const ents = run('maps/' + map, '-e', 'vents_c', '-b', 'DATA')
    maps.set(map, {
      referenced: new Set([...ref.matchAll(/materials\/([^"\s]+)\.vmat\b/g)].map((m) => m[1])),
      waterVolumes: [...ents.matchAll(/classname = "func_water"/g)].length,
    })
  }
  const { referenced, waterVolumes } = maps.get(map)
  const text = data('pak01_dir', 'materials/' + material + '.vmat_c')
  const params = Object.fromEntries(
    [...text.matchAll(/m_name = "(\w+)"\s+m_(?:flValue|nValue|value) = ([^\n]+)/g)].map((m) => [
      m[1],
      JSON.parse(m[2]),
    ]),
  )
  const fields = [
    'F_REFLECTION_TYPE',
    'F_REFRACTION',
    'F_INTERACTION_EFFECTS',
    'F_CAUSTICS',
    'g_nWaveIterations',
    'g_vWaveScale',
    'g_flWavesSpeed',
    'g_flWavesSharpness',
    'g_flWavesHeightOffset',
    'g_flWavesNormalStrength',
    'g_nSSRMaxForwardSteps',
    'g_flSSRStepSize',
    'g_flSSRSampleJitter',
    'g_flSSRMaxThickness',
    'g_flSpecularPower',
    'g_flSpecularNormalMultiple',
    'g_flLowFreqWeight',
    'g_flMedFreqWeight',
    'g_flHighFreqWeight',
    'g_flDebrisMin',
    'g_flDebrisMax',
    'g_flDebrisWobble',
    'g_flRefractionLimit',
    'g_flWaterRoughnessMin',
    'g_flFresnelExponent',
    'g_flReflectance',
    'g_flFoamMax',
    'g_flWaterEffectFoamStrength',
    'g_flWaterEffectCausticStrength',
    'g_flWaterEffectDisturbanceStrength',
    'g_flWaterEffectSiltStrength',
    'g_flWaterEffectsRippleStrength',
    'g_flCausticDepthFallOffDistance',
    'g_flCausticShadowCutOff',
    'g_flCausticsStrength',
    'g_vWaterDecayColor',
    'g_vWaterFogColor',
    'g_flWaterDecayStrength',
    'g_flWaterFogStrength',
    'g_flWaterFogShadowStrength',
    'g_flWaterMaxDepth',
  ]
  profiles[id] = {
    map,
    material,
    referenced: referenced.has(material),
    waterVolumes,
    shader: text.match(/m_shaderName = "([^"]+)"/)[1],
    textures: [...text.matchAll(/m_name = "(g_t\w+)"\s+m_pValue = resource:/g)].map((m) => m[1]),
    ...Object.fromEntries(fields.map((k) => [k, params[k]])),
  }
}
// Check the two ways a scan by filename alone can yield a false positive.
// Keep these out of the five reference profiles above.
const controls = []
for (const [map, material] of [
  ['de_nuke', 'de_nuke/hr_nuke/hr_river_water_001'],
  ['de_anubis', 'anubis/anubis_water_coast_skybox'],
]) {
  const entry = maps.get(map)
  if (!entry) continue
  const text = data('pak01_dir', 'materials/' + material + '.vmat_c')
  controls.push({
    map,
    material,
    referenced: entry.referenced.has(material),
    shader: text.match(/m_shaderName = "([^"]+)"/)?.[1] ?? null,
  })
}

const effects = {}
for (const name of [
  'water_fx/water_wake_fast',
  'water_fx/water_wake_slow',
  'water_fx/water_wake_fast_ripple_rings',
  'water_fx/water_wake_fast_ripple_colliders',
  'water_fx/water_wake_fast_ripple_rings_collision_bounce',
  'water_fx/water_wake_continuous_silt',
  'water_fx/water_wake_fast_droplets',
  'water_fx/water_wake_splash',
  'water_impact/water_splash_01',
  'water_impact/water_splash_object_ripple_rings',
  'water_impact/water_splash_01_ripple_rings_secondary',
  'water_impact/water_splash_01_foam_delay',
  'water_impact/water_splash_01_silt',
  'water_impact/water_splash_column_wide',
  'water_impact/water_splash_01_droplet_trails',
  'impact_fx/impact_water',
  'impact_fx/impact_water_child_rings',
]) {
  const v = data('pak01_dir', 'particles/' + name + '.vpcf_c')
  effects[name] = {
    waterOnly: v.includes('m_bOnlyRenderInEffectsWaterPass = true'),
    worldTrace: v.includes('C_OP_WorldTraceConstraint'),
    renderers: [...v.matchAll(/_class = "C_OP_Render(\w+)"/g)].map((m) => m[1]),
    explicitBlendModes: [...v.matchAll(/m_nOutputBlendMode = "PARTICLE_OUTPUT_BLEND_MODE_(\w+)"/g)].map(
      (m) => m[1],
    ),
    children: [...v.matchAll(/m_ChildRef = resource:"[^"]+\/([^"]+)\.vpcf"/g)].map((m) => m[1]),
  }
}
console.log(
  JSON.stringify(
    {
      shader: { features: shaderInfo(feature), pixel: shaderInfo(ps) },
      reflection,
      sources,
      compiledSSRRefractionCausticsInteractions: combos.includes(
        'S_REFLECTION_TYPE=2, S_REFRACTION, S_CAUSTICS, S_INTERACTION_EFFECTS',
      ),
      profiles,
      controls,
      effects,
    },
    null,
    2,
  ),
)
