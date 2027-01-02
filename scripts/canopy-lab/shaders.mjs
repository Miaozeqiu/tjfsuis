const common = /* wgsl */`
struct Tree {
  mvp: mat4x4f,
  data: vec4f,
  clusters: vec4u,
}
@group(0) @binding(0) var<storage, read> trees: array<Tree>;
`

// One group per already-visible tree layer. Each thread tests one or
// more object-space cluster boxes against the same six clip planes.
export const selectClusters = (test = '') => common + /* wgsl */`
struct Cluster {
  center: vec4f,
  extent: vec4f,
  info: vec4u,
}
@group(0) @binding(1) var<storage, read> clusters: array<Cluster>;
@group(0) @binding(2) var<storage, read_write> visible: array<vec4u>;
@group(0) @binding(3) var<storage, read_write> commands: array<atomic<u32>>;
override cull: bool;
${test}

fn outside(plane: vec4f, box: Cluster) -> bool {
  let d = dot(plane.xyz, box.center.xyz) + plane.w;
  return d + dot(abs(plane.xyz), box.extent.xyz) < -0.001;
}

@compute @workgroup_size(64)
fn main(@builtin(workgroup_id) id: vec3u, @builtin(local_invocation_index) lane: u32) {
  let tree = trees[id.x];
  let m = transpose(tree.mvp);
  for (var k = lane; k < tree.clusters.y; k += 64u) {
    let box = clusters[tree.clusters.x + k];
    if (cull && (outside(m[3] + m[0], box) || outside(m[3] - m[0], box)
              || outside(m[3] + m[1], box) || outside(m[3] - m[1], box)
              || outside(m[3] + m[2], box) || outside(m[3] - m[2], box))) {
      continue;
    }
    ${test ? 'if (hidden(tree.mvp,box)) { continue; }' : ''}
    let layer = box.info.z;
    let slot = atomicAdd(&commands[layer * 5u + 1u], 1u);
    visible[layer * (arrayLength(&visible) / 2u) + slot] = vec4u(box.info.xy, id.x, 0u);
  }
}
`

// All variants share the same deformation, atlas UVs, alpha test and
// depth format. Deliberately omit lighting and the colour attachment.
export const drawLeaves = common + /* wgsl */`
struct Leaf {
  position: vec4f,
  twig: vec4f,
  uv: vec2f,
}
struct Vertex {
  @builtin(position) clip: vec4f,
  @location(0) uv: vec2f,
}
@group(0) @binding(1) var<storage, read> leaves: array<Leaf>;
@group(0) @binding(2) var atlas: texture_2d<f32>;
@group(0) @binding(3) var linearSampler: sampler;
@group(0) @binding(4) var<storage, read> batches: array<vec4u>;

fn deform(index: u32, instance: u32) -> Vertex {
  let tree = trees[instance];
  let leaf = leaves[index];
  let twig = leaf.twig;
  let scale = tree.data.x;
  let origin = tree.data.yz;
  let t = tree.data.w;
  var p = twig.xyz + (leaf.position.xyz - twig.xyz) * scale;
  p.y = max(p.y, twig.y - 0.117);
  let phase = dot(origin, vec2f(.315,.239)) + t * 1.78;
  let gust = sin(phase + twig.y*5.) + .38*sin(phase*2.3 + twig.z*17.);
  p += vec3f(.007,0.,.003) * gust * twig.y * twig.y;
  p.y += .0023 * sin(t*3.1 + phase + twig.x*26.) * leaf.uv.y * min(1.,scale);
  let tile = fract(twig.w*7. + dot(origin,vec2f(.2137,.331)));
  let uv = (leaf.uv + floor(vec2f(tile*4., abs(leaf.position.w)-.5))) * .25;
  let v = tree.mvp * vec4f(p,1.);
  // Captured WebGL matrices have depth in [-w, w].
  return Vertex(vec4f(v.xy, .5*(v.z+v.w), v.w), uv);
}

@vertex fn direct(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> Vertex {
  return deform(i, j);
}

@vertex fn indirect(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> Vertex {
  let batch = batches[(i >> 10u) * (arrayLength(&batches)/2u) + j];
  // Padding in the last cluster collapses to degenerate triangles.
  return deform(batch.x + min(i & 1023u, batch.y - 1u), batch.z);
}

@fragment fn alpha(@location(0) uv: vec2f) {
  let footprint = length(fwidth(uv) * vec2f(textureDimensions(atlas, 0)));
  let cut = .37 - .194*smoothstep(7.,75.,footprint);
  if (textureSample(atlas, linearSampler, uv).r < cut) { discard; }
}
`
