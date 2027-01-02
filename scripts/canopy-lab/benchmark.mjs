import { pack } from './clusters.mjs'
import { selectClusters, drawLeaves } from './shaders.mjs'
import { diagnostic } from './diagnose.mjs'
import { size, groups, pyramidBytes, occlusionTest, opaqueDepth, verifyPyramid } from './pyramid.mjs'

const [width,height] = size
const indirectDraw = mode => mode !== 'direct' && mode !== 'ordered'
const U = GPUBufferUsage

function uploadAlpha(device, { width: w, height: h, alpha }) {
  if (w !== h || !alpha.some(a => a > 0) || !alpha.some(a => a < 255)) throw Error('Check leaf atlas')
  const mipLevelCount = 1 + Math.floor(Math.log2(w))
  const texture = device.createTexture({ size: [w,h], format: 'r8unorm', mipLevelCount,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST })
  for (let mipLevel = 0; mipLevel < mipLevelCount; mipLevel++) {
    device.queue.writeTexture({ texture, mipLevel }, alpha, { bytesPerRow: w }, [w,w])
    if (w === 1) break
    const n = w >> 1
    const reduced = new Uint8Array(n * n)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = 2 * (y * w + x)
      reduced[y * n + x] = (alpha[i] + alpha[i+1] + alpha[i+w] + alpha[i+w+1] + 2) >> 2
    }
    alpha = reduced
    w = n
  }
  return texture.createView()
}

async function pipelines(device, occlusion) {
  const compute = device.createShaderModule({ code: selectClusters() })
  const shader = device.createShaderModule({ code: drawLeaves })
  const occluded = occlusion && device.createShaderModule({ code: selectClusters(occlusionTest) })
  const mip = occlusion && device.createShaderModule({ code: opaqueDepth })
  for (const mod of [compute, shader, occluded, mip].filter(Boolean)) {
    const { messages } = await mod.getCompilationInfo()
    for (const e of messages) if (e.type === 'error') throw Error(e.lineNum + ': ' + e.message)
  }
  const dispatch = (cull, module = compute) => device.createComputePipelineAsync({ layout: 'auto',
    compute: { module, entryPoint: 'main', constants: { cull } } })
  const draw = entryPoint => device.createRenderPipelineAsync({ layout: 'auto',
    vertex: { module: shader, entryPoint },
    fragment: { module: shader, entryPoint: 'alpha', targets: [] },
    depthStencil: { format: 'depth32float', depthCompare: 'less', depthWriteEnabled: true },
  })
  const pipes = { grouped: await dispatch(false), culled: await dispatch(true),
    direct: await draw('direct'), indirect: await draw('indirect') }
  if (occlusion) {
    pipes.occluded = await dispatch(true, occluded)
    pipes.reduce = await device.createComputePipelineAsync({ layout: 'auto',
      compute: { module: mip, entryPoint: 'reduce' } })
    pipes.fill = await device.createRenderPipelineAsync({ layout: 'auto',
      vertex: { module: mip, entryPoint: 'screen' },
      fragment: { module: mip, entryPoint: 'depth', targets: [] },
      depthStencil: { format: 'depth32float', depthCompare: 'always', depthWriteEnabled: true },
    })
  }
  return pipes
}

// All uploads, pipeline creation and visibility readbacks stay outside
// timed passes. Each variant sees exactly the same captured instances.
function prepare(device, pipes, atlas, trace, limit) {
  const { poses, vertices, bounds, original, indices, templates } = pack(trace, limit)
  const resources = []
  function upload(data, usage = U.STORAGE) {
    const buffer = device.createBuffer({ size: data.byteLength, usage, mappedAtCreation: true })
    new data.constructor(buffer.getMappedRange()).set(data)
    buffer.unmap()
    resources.push(buffer)
    return buffer
  }
  const mesh = upload(vertices), clusters = upload(bounds)
  const patterns = upload(templates, U.INDEX), normal = upload(indices, U.INDEX)
  const source = upload(original)
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear' })
  const maxJobs = Math.max(...poses.map(p => p.jobs))
  const list = device.createBuffer({ size: 2 * 16 * maxJobs, usage: U.STORAGE | U.COPY_SRC })
  const count = limit * 3
  const commands = upload(new Uint32Array([count,0,0,0,0, count,0,count,0,0]),
    U.STORAGE | U.INDIRECT | U.COPY_SRC | U.COPY_DST)
  function bind(pipeline, buffers) {
    return device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((v,binding) => ({ binding, resource: v instanceof GPUBuffer ? { buffer: v } : v })) })
  }
  const variants = pipes.occluded ? ['direct', 'culled', 'rebuilt', 'cached'] : ['direct', 'ordered', 'grouped', 'culled']
  for (const [i,pose] of poses.entries()) {
    const trees = upload(pose.instances)
    const args = [trees, clusters, list, commands]
    const drawing = [trees, mesh, atlas, sampler]
    pose.bindings = {
      grouped: bind(pipes.grouped, args), culled: bind(pipes.culled, args),
      direct: bind(pipes.direct, [trees, source, atlas, sampler]), ordered: bind(pipes.direct, drawing),
      indirect: bind(pipes.indirect, [...drawing, list]),
    }
    if (pipes.occluded) {
      pose.opaque = trace.frames[i].depth
      if (pose.opaque.length !== width * height) throw Error('Unexpected depth size')
      const raw = upload(pose.opaque)
      pose.mips = device.createBuffer({ size: pyramidBytes, usage: U.STORAGE | U.COPY_SRC })
      resources.push(pose.mips)
      pose.bindings.fill = bind(pipes.fill, [raw])
      pose.bindings.reduce = bind(pipes.reduce, [raw,pose.mips])
      pose.bindings.occluded = bind(pipes.occluded, [...args,pose.mips])
    }
  }
  const depth = device.createTexture({ size, format: 'depth32float',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
  const view = depth.createView()
  function record(enc, pose, mode, start, finish, leavesOnly = false) {
    const indirect = indirectDraw(mode)
    if (indirect) {
      enc.clearBuffer(commands, 4, 4)
      enc.clearBuffer(commands, 24, 4)
      const prep = enc.beginComputePass({ timestampWrites: start })
      if (mode === 'rebuilt') {
        prep.setPipeline(pipes.reduce)
        prep.setBindGroup(0, pose.bindings.reduce)
        prep.dispatchWorkgroups(...groups)
      }
      const filter = mode === 'cached' || mode === 'rebuilt' ? 'occluded' : mode
      prep.setPipeline(pipes[filter])
      prep.setBindGroup(0, pose.bindings[filter])
      prep.dispatchWorkgroups(pose.n)
      prep.end()
    }
    const draw = enc.beginRenderPass({ colorAttachments: [], timestampWrites: finish ?? (!indirect ? start : undefined),
      depthStencilAttachment: { view, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store' } })
    if (pose.opaque && !leavesOnly) {
      draw.setPipeline(pipes.fill)
      draw.setBindGroup(0, pose.bindings.fill)
      draw.draw(3)
    }
    const path = indirect ? 'indirect' : 'direct'
    draw.setPipeline(pipes[path])
    draw.setBindGroup(0, pose.bindings[indirect ? 'indirect' : mode])
    draw.setIndexBuffer(indirect ? patterns : normal, 'uint32')
    if (indirect) {
      draw.drawIndexedIndirect(commands, 0)
      draw.drawIndexedIndirect(commands, 20)
    } else {
      for (const call of pose.calls) draw.drawIndexed(...call)
    }
    draw.end()
  }
  return { poses, depth, commands, list, record, limit, variants, dispose() {
    for (const r of [...resources, list, depth]) r.destroy()
  } }
}

function counters(data, offset, entriesBytes, limit) {
  const cmd = new Uint32Array(data, offset, 10)
  const entries = new Uint32Array(data, offset + cmd.byteLength, entriesBytes / 4)
  const kept = cmd[1] + cmd[6]
  let useful = 0
  for (let layer = 0; layer < 2; layer++) {
    for (let j = 0; j < cmd[1 + 5 * layer]; j++) {
      const n = entries[layer * entries.length / 2 + j * 4 + 1]
      useful += layer === 0 ? n / 9 * 8 : n / 6 * 4
    }
  }
  return { kept, useful, output: kept * limit }
}

async function validate(device, { poses, depth, commands, list, record, limit, variants }, inspect) {
  const bytes = width * height * 4
  const base = bytes * variants.length
  const stride = commands.size + list.size
  const mips = base + stride * variants.length
  const extra = mips + pyramidBytes
  const out = device.createBuffer({ size: extra + (poses[0].opaque ? 2 * bytes : 0), usage: U.COPY_DST | U.MAP_READ })
  const results = []
  for (const pose of poses) {
    const enc = device.createCommandEncoder()
    // First use of each per-view pyramid is its full build. Keep it for
    // the best-case cached measurement only for this exact same pose.
    for (const [i, mode] of variants.entries()) {
      record(enc, pose, mode)
      enc.copyTextureToBuffer({ texture: depth, aspect: 'depth-only' },
        { buffer: out, offset: i * bytes, bytesPerRow: width * 4 }, size)
      if (indirectDraw(mode)) {
        const offset = base + stride * i
        enc.copyBufferToBuffer(commands, 0, out, offset, commands.size)
        enc.copyBufferToBuffer(list, 0, out, offset + commands.size, list.size)
      }
    }
    if (pose.mips) enc.copyBufferToBuffer(pose.mips, 0, out, mips, pyramidBytes)
    if (pose.opaque) {
      for (const [i,mode] of ['direct','cached'].entries()) {
        record(enc, pose, mode, undefined, undefined, true)
        enc.copyTextureToBuffer({ texture: depth, aspect: 'depth-only' },
          { buffer: out, offset: extra + i * bytes, bytesPerRow: width * 4 }, size)
      }
    }
    device.queue.submit([enc.finish()])
    await out.mapAsync(GPUMapMode.READ)
    const data = out.getMappedRange()
    const z = new Float32Array(data, 0, base / 4)
    // Some poses face a solid courtyard facade. Zero *visible* leaf
    // pixels is valid only if the leaf-only view is non-empty and both
    // layers reproduce the reference under the captured opaque depth.
    const before = pose.opaque && new Float32Array(data, extra, bytes/4)
    const after = pose.opaque && new Float32Array(data, extra + bytes, bytes/4)
    let pixels = 0, different = 0, unobstructed = 0
    for (let i = 0; i < width * height; i++) {
      const original = pose.opaque ? pose.opaque[i] : 1
      if (before) {
        if (before[i] < 1) unobstructed++
        if (Math.min(original,before[i]) !== z[i] || Math.min(original,after[i]) !== z[i] ||
            after[i] < before[i]) different++
      }
      if (z[i] < original) pixels++
      if (!(z[i] >= 0 && z[i] <= original)) different++
      for (let j = i + width * height; j < z.length; j += width * height)
        if (z[i] !== z[j]) different++
    }
    const count = name => counters(data, base + stride * variants.indexOf(name), list.size, limit)
    const frustum = count('culled')
    const final = pose.opaque ? count('rebuilt') : frustum
    if (pose.opaque) {
      verifyPyramid(pose.opaque, new Float32Array(data, mips, pyramidBytes / 4))
      const reused = count('cached')
      if (final.kept !== reused.kept || final.useful !== reused.useful ||
          final.kept > frustum.kept || final.useful > frustum.useful) throw Error('Unexpected Hi-Z counts')
    } else if (count('grouped').useful !== pose.input) throw Error('Missing unculled geometry')
    const maps = inspect && diagnostic(pose.opaque, before, after)
    if (maps && (maps.counts.visible !== pixels || pixels + maps.counts.removed + maps.counts.retained !== unobstructed))
      throw Error('Unexpected leaf coverage')
    out.unmap()
    if (!(pose.opaque ? unobstructed : pixels) || !frustum.kept || frustum.kept > pose.jobs ||
        !frustum.useful || frustum.useful > pose.input || (pixels && (!final.kept || !final.useful)) || different)
      throw Error(JSON.stringify({ site: pose.site, frame: results.length, pixels, ...final, different }))
    results.push({ site: pose.site, input: pose.input, tests: pose.jobs,
      ...(pose.opaque && { frustum, unobstructed }), ...(maps && { maps }), ...final, pixels, different })
  }
  out.destroy()
  return results
}

async function measure(device, { poses, record, variants }, rounds) {
  // A tiled GPU can overlap passes. Summing individual pass spans counts
  // overlapped work twice. Use one interval for the entire 24-pose batch.
  const queries = device.createQuerySet({ type: 'timestamp', count: 2 })
  const resolved = device.createBuffer({ size: 16, usage: U.QUERY_RESOLVE | U.COPY_SRC })
  const dst = device.createBuffer({ size: 16, usage: U.COPY_DST | U.MAP_READ })
  const start = { querySet: queries, beginningOfPassWriteIndex: 0 }
  const finish = { querySet: queries, endOfPassWriteIndex: 1 }
  const results = Object.fromEntries(variants.map(v => [v, []]))
  // Balance the predecessor and order of each variant. Warm up all four.
  for (let r = -1; r < rounds; r++) {
    for (const j of [0,1,3,2]) {
      const mode = variants[(j + r + variants.length) % variants.length]
      const enc = device.createCommandEncoder()
      for (let i = 0; i < poses.length; i++)
        record(enc, poses[i], mode, i === 0 ? start : undefined, i === poses.length-1 ? finish : undefined)
      enc.resolveQuerySet(queries, 0, 2, resolved, 0)
      enc.copyBufferToBuffer(resolved, 0, dst, 0, 16)
      device.queue.submit([enc.finish()])
      await dst.mapAsync(GPUMapMode.READ)
      const stamps = new BigUint64Array(dst.getMappedRange())
      if (stamps[1] <= stamps[0]) throw Error('Invalid hardware timings')
      if (r >= 0) results[mode].push(Number(stamps[1] - stamps[0]))
      dst.unmap()
    }
  }
  for (const r of [queries, resolved, dst]) r.destroy()
  return results
}

export async function benchmark(adapter, trace, inspect = false) {
  const device = await adapter.requestDevice({ requiredFeatures: inspect ? [] : ['timestamp-query'] })
  const { vendor, architecture } = adapter.info
  try {
    const occlusion = !!trace.frames[0].depth
    const pipes = await pipelines(device, occlusion)
    const atlas = uploadAlpha(device, trace.atlas)
    const runs = []
    for (const limit of inspect ? [96] : [96, 48, 192]) {
      device.pushErrorScope('validation')
      try {
        const lab = prepare(device, pipes, atlas, trace, limit)
        const coverage = await validate(device, lab, inspect)
        const samplesNs = inspect ? undefined : await measure(device, lab, 16)
        runs.push({ limit, coverage, samplesNs })
        lab.dispose()
      } finally {
        const error = await device.popErrorScope()
        if (error) throw Error(error.message)
      }
    }
    return { vendor, architecture, size, occlusion, runs }
  } finally {
    device.destroy()
  }
}
