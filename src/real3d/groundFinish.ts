import type { MeshStandardMaterial } from 'three'

// Flamed stone scatters sunlight even at the grazing angles of a walking
// camera. Keep dry paving above both local reflection cutoffs (.74 / .76).
export const dryStone = { roughness: 0.91, specularIntensity: 0.1 }

// A single draw can contain paving and ironwork, or steps and a facade.
// Match MeshPhysicalMaterial.specularIntensity for the dielectric pixels
// without also dimming their diffuse skylight or the adjacent material.
export function mixedSpecular(source: string, intensity: string, prepare = '') {
  return source.replace(
    '#include <lights_physical_fragment>',
    `
    ${prepare}
    #include <lights_physical_fragment>
    float finishStrength=${intensity};
    material.specularColor*=finishStrength;
    material.specularF90*=finishStrength;
    `,
  )
}

// Quads and instanced blocks can both share a batch with painted walls,
// handrails or metal grates. Only flagged faces get the dry finish.
export function finishPavingBatch(material: MeshStandardMaterial) {
  const previous = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => key + ':dry-paving'
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    const varying = 'varying float vDryPaving;\n'
    shader.vertexShader =
      'attribute float dryPaving;\n' +
      varying +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vDryPaving=dryPaving;',
      )
    shader.fragmentShader =
      varying +
      mixedSpecular(
        shader.fragmentShader,
        'mix(1.,.15,vDryPaving)',
        `
        roughnessFactor=mix(roughnessFactor,.87,vDryPaving);
        metalnessFactor*=1.-vDryPaving;
        `,
      )
  }
}
