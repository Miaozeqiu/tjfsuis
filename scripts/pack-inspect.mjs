import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

// These exported text graphs contain plain objects, arrays and scalars.
// Resolve the pins at build time. Only the selected timings and weights
// travel with the GLB, never the graph or a reference to the source tree.
async function graph(source, name) {
  const path = new URL('Source/animation/graphs/viewmodel/viewmodel_' + name + '.vnmgraph', source)
  const text = await readFile(path, 'utf8')
  const nodes = new Map()
  const wires = new Map()
  const json = text
    .replace(/^<!--.*?-->/, '')
    .replace(/^\s*(\w+)\s*=\s*/gm, '"$1":')
    .replace(/([^\[{:,\s])\s*\n\s*(?="\w+":)/g, '$1,')
    .replace(/,\s*\]/g, ']')
  JSON.parse(json, (_, v) => {
    if (v?.m_ID && v._class) nodes.set(v.m_ID, v)
    if (v?.m_inputPinID) wires.set(v.m_inputPinID, v.m_fromNodeID)
    return v
  })
  const input = (node, pin) => nodes.get(wires.get(node.m_inputPins.find(p => p.m_name === pin).m_ID))
  const all = [...nodes.values()]
  const route = (from, to) =>
    all.find(n => nodes.get(n.m_startStateID)?.m_name === from && nodes.get(n.m_endStateID)?.m_name === to)
      .m_pSecondaryGraph.m_nodes
  return { all, input, route }
}

export async function inspectionData(source, def) {
  const id = def.path.split('/')[0]
  const knife = id === 'knife'
  const takes = await graph(source, knife ? 'knife_butterfly' : 'inspects.vnmgraph+' + id)
  const outer = knife ? takes : await graph(source, 'gun.vnmgraph+' + id)
  const selectors = takes.all.filter(n => n.m_optionLabels?.[0] === 'Inspect0')
  assert(selectors.length >= 2, 'Missing inspect states for ' + id)
  const weights = new Map()
  for (const selector of selectors) {
    assert.equal(takes.input(selector, 'Parameter').m_parameterName, 'inspect_variation')
    selector.m_optionLabels.forEach((label, i) => {
      const clip = takes.input(selector, label).m_pDefaultVariationData.m_clip
      // The Deagle selector has a third slot with a weight but no clip.
      if (!clip && selector.m_bIgnoreInvalidOptions) return
      const key = clip
        .split('/')
        .pop()
        .replace(/\.vnmclip$/, '')
      const weight = selector.m_pDefaultVariationData.m_optionWeights[i]
      assert(def.files.includes(key) && weight > 0, 'Unknown inspect option ' + key)
      if (weights.has(key)) assert.equal(weight, weights.get(key))
      weights.set(key, weight)
    })
  }
  const files = def.files.filter(name => name.startsWith('lookat'))
  const base = files.filter(name => !/_(draw|transfix)_/.test(name))
  for (const [i, file] of files.entries()) {
    assert(weights.has(file), 'Missing inspect weight ' + file)
    assert.equal(weights.get(file), weights.get(base[i % base.length]))
  }
  const enter = outer.all.find(n => n._class === 'CNmGraphDocGlobalTransitionNode' && n.m_name === 'Inspect')
  const cancel = outer.route('Inspect', 'Idle').find(n => n.m_name === 'Transition')
  const restart = takes
    .route('inspect0', 'inspect1')
    .find(n => n.m_name === (knife ? 'Restart' : 'ForceRestart'))
  assert.equal(cancel.m_blendWeightEasing, 'InOutQuad')
  assert.equal(restart.m_blendWeightEasing, 'InOutQuad')
  assert.equal(enter.m_blendWeightEasing, knife ? 'Linear' : 'InOutQuad')
  const data = {
    weights: base.map(key => weights.get(key)),
    enter: enter.m_flDurationSeconds,
    cancel: cancel.m_flDurationSeconds,
    restart: restart.m_flDurationSeconds,
    // Fraction of the first sync event (WPN_INSPECT_INTRO).
    offset: restart.m_flTimeOffset,
  }
  if (!knife) {
    const reload = outer.all.find(
      n => n._class === 'CNmGraphDocGlobalTransitionNode' && n.m_name === 'Reload',
    )
    assert.equal(reload.m_blendWeightEasing, 'Linear')
    data.reload = reload.m_flDurationSeconds
    const branch = outer.input(enter, 'Duration Override')
    assert.equal(outer.input(branch, 'Bool').m_conditions[0].m_eventID, 'WPN_STATE_IDLE')
    data.enter = outer.input(branch, 'If True').m_flValue
    data.recover = outer.input(branch, 'If False').m_flValue
    const draw = outer.route('Deploying', 'Inspect')
    data.draw = draw.find(n => n.m_name === 'Deploy').m_flDurationSeconds
    assert.equal(data.draw, draw.find(n => n.m_name === 'Transition Fix').m_flDurationSeconds)
  }
  return data
}
