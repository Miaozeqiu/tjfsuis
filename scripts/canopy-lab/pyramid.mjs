// One invocation reduces eight rows of eight adjacent depth samples.
// An 8 x 8 workgroup also emits the next three mips in shared memory.
export const size = [1920,1080]
const [w,h] = size
export const groups = size.map(n => Math.ceil(n / 64))
const offsets = [], widths = []
let cells = 0
for (const step of [8,4,2,1]) {
  offsets.push(cells)
  widths.push(groups[0] * step)
  cells += widths.at(-1) * groups[1] * step
}
export const pyramidBytes = cells * 4

const layout = /* wgsl */`
const base = array<u32,4>(${offsets.map(n => n + 'u')});
const stride = array<u32,4>(${widths.map(n => n + 'u')});
fn cell(l: u32, p: vec2u) -> u32 {
  return base[l] + p.x + p.y * stride[l];
}
`

// Each timed variant seeds the same depth buffer, including the direct
// baseline. WebGL capture, CPU readback and upload are not part of the test.
export const opaqueDepth = layout + /* wgsl */`
@group(0) @binding(0) var<storage, read> raw: array<vec4f>;
@group(0) @binding(1) var<storage, read_write> mips: array<f32>;

@vertex fn screen(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let uv = vec2f(f32(i & 1u), f32(i >> 1u));
  return vec4f(uv * 4. - 1., 0., 1.);
}
@fragment fn depth(@builtin(position) at: vec4f) -> @builtin(frag_depth) f32 {
  let i = u32(at.y) * ${w}u + u32(at.x);
  return raw[i >> 2u][i & 3u];
}

var<workgroup> tile: array<f32,64>;

@compute @workgroup_size(8,8)
fn reduce(@builtin(global_invocation_id) gid: vec3u, @builtin(local_invocation_index) i: u32) {
  var row = vec4f(0.);
  for (var y = 0u; y < 8u; y++) {
    let j = min(gid.y * 8u + y, ${h-1}u) * ${w/4}u + gid.x * 2u;
    row = max(row, max(raw[j], raw[j+1u]));
  }
  let z = max(max(row.x, row.y), max(row.z, row.w));
  tile[i] = z;
  mips[cell(0u,gid.xy)] = z;
  for (var l = 1u; l <= 3u; l++) {
    workgroupBarrier();
    let s = 1u << (l - 1u);
    if (all((gid.xy & vec2u(2u*s - 1u)) == vec2u(0))) {
      let farthest = max(max(tile[i], tile[i+s]), max(tile[i+8u*s], tile[i+9u*s]));
      tile[i] = farthest;
      mips[cell(l, gid.xy >> vec2u(l))] = farthest;
    }
  }
}
`

// Never occlude on the basis of a centre sample, an average, or an old
// pose. The closest possible leaf must be behind *every* covered pixel.
export const occlusionTest = layout + /* wgsl */`
@group(0) @binding(4) var<storage, read> mips: array<f32>;

fn hidden(mvp: mat4x4f, box: Cluster) -> bool {
  var lo = vec2f(1.);
  var hi = vec2f(0.);
  var nearest = 1.;
  for (var i = 0u; i < 8u; i++) {
    let sign = select(vec3f(-1.), vec3f(1.), (vec3u(i) & vec3u(1,2,4)) != vec3u(0));
    let p = mvp * vec4f(box.center.xyz + box.extent.xyz * sign, 1.);
    if (p.w <= .05 || p.z <= -p.w) { return false; }
    let uv = p.xy / p.w * vec2f(.5,-.5) + .5;
    lo = min(lo,uv);
    hi = max(hi,uv);
    nearest = min(nearest, .5 * (p.z / p.w + 1.));
  }
  let screen = vec2f(${w},${h});
  let a = vec2u(clamp(lo * screen - 1., vec2f(0.), screen - 1.)) >> vec2u(3);
  let b = vec2u(clamp(hi * screen + 1., vec2f(0.), screen - 1.)) >> vec2u(3);
  for (var l = 0u; l <= 3u; l++) {
    let s = a >> vec2u(l);
    let t = b >> vec2u(l);
    if (all(t <= s + vec2u(1))) {
      let farZ = max(max(mips[cell(l,s)], mips[cell(l,t)]),
                     max(mips[cell(l,vec2u(s.x,t.y))], mips[cell(l,vec2u(t.x,s.y))]));
      return nearest > farZ + 0.000002;
    }
  }
  return false;
}
`

// Verify every texel, including partial tiles at the bottom edge. An
// accidental all-far pyramid passes a final image check but culls nothing.
export function verifyPyramid(depth, data) {
  for (let l = 0; l < 4; l++) {
    const width = widths[l], step = l ? 2 : 8, rows = groups[1] * (8 >> l)
    for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) {
      let z = 0
      for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) {
        const col = x * step + i, row = y * step + j
        z = Math.max(z, l ? data[offsets[l-1] + row * widths[l-1] + col]
          : depth[Math.min(h-1, row) * w + col])
      }
      if (data[offsets[l] + y * width + x] !== z) throw Error('Incorrect Hi-Z cell ' + [l,x,y])
    }
  }
}
