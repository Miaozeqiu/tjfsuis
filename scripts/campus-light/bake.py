"""Bake the campus' own static surfaces and the light seen by moving objects.

Run collect.mjs first. Only the .bin files are needed on the web.
"""
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "embreex==4.4.0.post1", "scipy>=1.13"]
# ///
import argparse
import gzip
import json
import math
import struct
import time
from pathlib import Path

import numpy as np
from embreex.mesh_construction import TriangleMesh
from embreex.rtcore_scene import EmbreeScene
from scipy.ndimage import gaussian_filter

# Keep the last column and row clear of common integer building coordinates.
# The first 8 m slab ends just above the pavement, below canopies and ceilings.
ORIGIN = np.array([-278.61, -6.63, -767.61], 'f')
GRID = (70, 8, 128)
SIZE = 8
WIDTH, HEIGHT = 224, 256
PAGE_LAYERS = math.ceil(math.prod(GRID) * 6 / (WIDTH * HEIGHT))
PROBES = (.8, 1.8, 3.4)
AXES = np.eye(3, dtype='f')
LUMA = np.array([.2126, .7152, .0722], 'f')
SKY = np.array([.51, .66, .886], 'f')
SUN = np.array([1.78, 1.39, .98], 'f')
start = time.monotonic()


def status(*message):
    print(f'{time.monotonic() - start:.1f}s', *message, flush=True)


def scene(triangles):
    world = EmbreeScene()
    TriangleMesh(world, np.ascontiguousarray(triangles, dtype='f'))
    return world


def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1.e-9)


def leaves(sites):
    # Wind and LOD change the outline every frame. Keep the shaded sky and
    # green bounce of the crowns, but leave sharp leaf shadows to the sun pass.
    center = sites[:, :3].copy()
    center[:, 1] += sites[:, 4] * .7
    radii = sites[:, 3:] * np.array([.365, .302, .365], 'f')
    shape = np.array([[a, b, c] for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], 'f')
    faces = shape[:, :, None] * AXES
    return (center[:, None, None] + radii[:, None, None] * faces).reshape(-1, 3, 3)


def load(folder, campus):
    meta = json.loads((folder / (campus + '.json')).read_text())
    sun = np.asarray(meta['sun'], 'f')
    src = np.memmap(folder / (campus + '.f32'), dtype='<f4', mode='r', shape=(meta['count'], 13))
    tri = src[:, :9].reshape(-1, 3, 3)
    # Discard miniature trim, the drawing far plane and off-campus backdrops.
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    area = np.linalg.norm(n, axis=-1) * .5
    mid = tri.mean(1)
    bounds = ((mid > ORIGIN - 30) & (mid < ORIGIN + np.array(GRID) * SIZE + 30)).all(-1)
    keep = ((area > .016) | (src[:, 12] == 3)) & bounds & (area < 18000)
    if campus == 'machangdao':
        keep &= (mid[:, 2] > -465) & (mid[:, 2] < -18)
    kind = src[keep, 12]
    points = tri[keep]
    normal = unit(n[keep])
    rgb = np.clip(src[keep, 9:12], .022, .7)
    # Roads, lawns and plazas use shader-defined base colours at runtime.
    # The actual paving overlays the terrain even at nearly coincident heights.
    points[kind == 1, :, 1] -= .028
    # A paved sheet can be split into much finer triangles than a wall.
    receiver = (kind != 2) & ((area[keep] >= .18) | (kind == 1) | (kind == 3))
    crowns = leaves(np.asarray(meta['trees'], 'f'))
    status(campus, len(points), 'opaque faces,', len(crowns), 'foliage faces')
    return points, normal, rgb, receiver, crowns, sun, meta['lamps'], meta['panels']


def chunks(array, size=150000):
    for k in range(0, len(array), size):
        yield array[k:k + size]


def tiles(points, normals, receiver, campus):
    # Each tile is an orthographic UV chart for one grid face. A depth test
    # in the shader rejects a different wall projecting onto that same chart.
    ix = np.arange(math.prod(GRID))
    ijk = np.stack(np.unravel_index(ix, GRID, order='F'), 1).astype('f')
    origin = ORIGIN + ijk * SIZE
    centre = origin + SIZE / 2
    valid = np.ones(len(ix), bool)
    if campus == 'machangdao':
        valid &= (np.abs(centre[:, 2] + 240) < 214) & (np.abs(centre[:, 0]) < 235)
        focus = np.maximum(abs(centre[:, 0] + 41), abs(centre[:, 2] + 352))
    else:
        focus = np.maximum(abs(centre[:, 0]), abs(centre[:, 2] - 5))
    size = np.where((focus < 88) & (centre[:, 1] < 43), 16, 8)
    size[(focus < 47) & (centre[:, 1] < 34)] = 32
    if campus == 'binhai':
        size[(np.abs(centre[:, 0]) < 38) & (np.abs(centre[:, 2] - 64) < 27) & (centre[:, 1] < 3)] = 32
        # Resolve the strip of sunlight between the two curtained vestibule
        # returns. A distant eight-sample chart would span most of the door.
        entrance = (abs(centre[:, 0] + 13) < 7) & (abs(centre[:, 2] + 251) < 10)
        size[entrance & (centre[:, 1] < 7)] = 32
    for axis in range(3):
        dominant = receiver & (np.abs(normals[:, axis]) > .86)
        field = scene(points[dominant])
        for sign in (1, -1):
            face = axis + (3 if sign < 0 else 0)
            uv = [(axis + 1) % 3, (axis + 2) % 3]
            back = -sign * AXES[axis:axis + 1]
            def project(which, width):
                f = (np.arange(width, dtype='f') - .5) / (width - 2)
                patch = np.zeros((width, width, 3), 'f')
                patch[:, :, uv[0]] = f * SIZE
                patch[:, :, uv[1]] = f[:, None] * SIZE
                patch[:, :, axis] = SIZE if sign == 1 else 0
                base = (origin[which, None, None] + patch).reshape(-1, 3)
                d = field.run(base, back, np.full(len(base), SIZE + .01, 'f'), query='DISTANCE')
                hit = (d <= SIZE).reshape(-1, width, width)
                return hit, base + back * d[:, None]
            # A sparse first pass avoids allocating empty pages in the sky.
            # The underside of the terrain is never a receiver.
            select = np.flatnonzero(valid & (ijk[:, 1] > 0)) if face == 4 else np.flatnonzero(valid)
            occupied = project(select, 5)[0][:, 1:-1, 1:-1].any((1, 2))
            select = select[occupied]
            for width in (32, 16, 8):
                keys = select[size[select] == width]
                for batch in chunks(keys, 262144 // (width * width)):
                    hit, positions = project(batch, width)
                    pages = batch + face * len(ix)
                    depth = positions[:, axis].reshape(hit.shape) - origin[batch, axis, None, None]
                    yield face, pages, positions[hit.ravel()], hit, depth[hit] / SIZE


def pack(value):
    return np.clip(np.rint(value * 255), 0, 255).astype('u1')


def directions(total):
    i = np.arange(total, dtype='f') + .5
    y = 1 - 2 * i / total
    r = np.sqrt(1 - y * y)
    a = i * (np.pi * (3 - np.sqrt(5.)))
    return np.stack((np.cos(a) * r, y, np.sin(a) * r), 1).astype('f')


class Transport:
    def __init__(self, points, normals, rgb, crowns, sun, lamps):
        self.sun = sun
        self.solid = scene(points)
        self.world = scene(np.concatenate((points, crowns)))
        self.count = len(points)
        # Radiance leaving the first hit. Work in diffuse radiance, i.e.
        # incident irradiance divided by pi. Evaluate the solar visibility
        # at the hit itself, since one large triangle can span a whole road.
        self.normals = np.vstack((normals, np.zeros((len(crowns) + 1, 3), 'f')))
        self.colour = np.vstack((rgb, np.zeros((len(crowns) + 1, 3), 'f')))
        self.sun_cos = self.normals @ sun
        self.banks = []
        for bank in lamps:
            emitters = np.asarray(bank['positions'], 'f')
            # Put the source just below the visible face of each fixture.
            emitters[:, 1] -= .055
            indoor = bank['name'] == 'main-lobby-ceiling'
            power = np.array([1., .866, .702], 'f') * (2.62 if indoor else .91)
            self.banks.append((emitters, power))

    def lights(self, p):
        # Trim each bank to its room, then test the segment to the emitter.
        # This keeps the lobby fixtures out of the portico and lets beams,
        # door frames and pillars interrupt their pools on the marble.
        for lamps, power in self.banks:
            low, high = lamps.min(0) - 10, lamps.max(0) + np.array([10, 0, 10], 'f')
            nearby = np.flatnonzero(((p > low) & (p < high)).all(1))
            if not len(nearby):
                continue
            sample = p[nearby]
            for lamp in lamps:
                to = lamp - sample
                d = np.linalg.norm(to, axis=1)
                cone = np.clip((to[:, 1] / np.maximum(.01, d) - .61) / .31, 0., 1.)
                take = np.flatnonzero((cone > 0) & (d < 10))
                if not len(take):
                    continue
                ray = to[take] / d[take, None]
                visible = self.solid.run(sample[take], ray, d[take] - .014, query='OCCLUDED') < 0
                k = take[visible]
                falloff = cone[k] ** 2 * (3 - 2 * cone[k]) * np.minimum(1., (10 - d[k]) * .5)
                flux = power * (falloff / (d[k] ** 2 + 1.44))[:, None]
                yield nearby[k], ray[visible], flux

    def sample(self, p, direction):
        data = self.world.run(p, direction[None], np.full(len(p), 108, 'f'), output=1)
        idx = data['primID']
        # Sky radiance becomes less saturated towards the horizon.
        sky = SKY + np.array([.117, .068, -.044], 'f') * (1 - abs(direction[1])) ** 2
        if direction[1] < 0:
            sky = np.array([.23, .24, .21], 'f')
        energy = np.empty_like(p)
        energy[:] = sky
        energy[idx >= self.count] = (.127, .19, .101)
        mask = np.flatnonzero((idx >= 0) & (idx < self.count))
        if len(mask):
            tri = idx[mask]
            n = self.normals[tri]
            facing = np.where(n @ direction < 0, 1., -1.).astype('f')
            direct = facing * self.sun_cos[tri]
            lit = np.flatnonzero(direct > 0)
            direct = np.maximum(direct, 0.)
            if len(lit):
                point = mask[lit]
                q = p[point] + direction * data['tfar'][point, None] + self.sun * .018
                blocked = self.world.run(q, self.sun[None], query='OCCLUDED')
                direct[lit] *= np.where(blocked < 0, 1., .04).astype('f')
            ambient = (.72 + .23 * n[:, 1] * facing)[:, None] * SKY
            energy[mask] = self.colour[tri] * (ambient + direct[:, None] * SUN)
        return energy

    def indirect(self, p, rays, face=None):
        axis = face % 3 if face is not None else None
        normal = (AXES[axis] if face < 3 else -AXES[axis]) if face is not None else None
        data = np.zeros((len(p), 6, 3), 'f') if face is None else np.zeros((len(p), 6), 'f')
        weight = np.zeros(6, 'f')
        if face is not None:
            p = p + normal * .047
        for direction in directions(rays * 2):
            if face is None:
                v = self.sample(p, direction)
                for k, d in enumerate(direction):
                    f = k if d > 0 else k + 3
                    data[:, f] += v * abs(d)
                    weight[f] += abs(d)
            else:
                w = normal @ direction
                if w <= 0:
                    continue
                sample = self.sample(p, direction) * w
                data[:, :3] += sample
                data[:, 3:] += (sample @ LUMA)[:, None] * direction
                weight[0] += w
        if face is None:
            data /= weight[None, :, None]
            for k, ray, flux in self.lights(p):
                lobes = np.maximum(0, np.hstack((ray, -ray)))
                data[k] += lobes[:, :, None] * flux[:, None]
            return data
        data /= weight[0]
        for k, ray, flux in self.lights(p):
            local = flux * np.maximum(0, ray @ normal)[:, None]
            data[k, :3] += local
            data[k, 3:] += (local @ LUMA)[:, None] * ray
        # Sun coverage at the four offsets is kept apart from indirect.
        visibility = np.zeros(len(p), 'f')
        for a, b in ((-1, -1), (-1, 1), (1, -1), (1, 1)):
            q = p + .05 * (a * AXES[(axis + 1) % 3] + b * AXES[(axis + 2) % 3])
            visibility += .25 * (self.solid.run(q, self.sun[None], query='OCCLUDED') < 0)
        return data, visibility


def panel_map(transport, panels, table, rays):
    # Indexing 70*8*128*6 grid faces leaves 128 rows on the last slice.
    # Endpoints sit on texel centres, so filtering never crosses a panel.
    if not panels:
        return 0
    corners = np.array([s['xyz'] for s in panels], 'f')
    edge = corners[:, 1] - corners[:, 0]
    up = corners[:, 3] - corners[:, 0]
    face = unit(np.cross(edge, up))
    # Average the normals at neighbouring ends of a curved strip. Do not
    # smooth across the right angle of a door reveal or a square pier.
    a = corners[:, :2].reshape(-1, 3)
    n = np.repeat(face, 2, axis=0)
    joins = (np.linalg.norm(a[:, None] - a, axis=2) < .012) & (n @ n.T > .93)
    axis = unit(joins.astype('f') @ n).reshape(-1, 2, 3)
    rows, cols, positions, normals = [], [], [], []
    for i, panel in enumerate(panels):
        x, y, right, top = panel['box']
        assert (PAGE_LAYERS - 1) * WIDTH * HEIGHT + y * WIDTH >= math.prod(GRID) * 6
        v, u = np.mgrid[y:top + 1, x:right + 1]
        rows.append(v.ravel())
        cols.append(u.ravel())
        s = ((u.ravel() - x) / (right - x)).astype('f')[:, None]
        t = ((v.ravel() - y) / (top - y)).astype('f')[:, None]
        positions.append(corners[i, 0] + s * edge[i] + t * up[i])
        normals.append(unit((1 - s) * axis[i, 0] + s * axis[i, 1]))
    normal = np.vstack(normals)
    p = np.vstack(positions) + normal * .036
    flux = np.zeros_like(p)
    weights = np.zeros((len(p), 1), 'f')
    for direction in directions(2 * rays):
        w = normal @ direction
        front = np.flatnonzero(w > 0)
        if len(front):
            flux[front] += transport.sample(p[front], direction) * w[front, None]
            weights[front] += w[front, None]
    flux /= weights
    for k, ray, colour in transport.lights(p):
        flux[k] += colour * np.maximum(0, (ray * normal[k]).sum(1))[:, None]
    sun = transport.solid.run(p, transport.sun[None], query='OCCLUDED') < 0
    pixels = np.empty((len(p), 4), 'u1')
    pixels[:, :3] = pack(np.sqrt(flux / 1.65))
    pixels[:, 3] = np.where(sun, 255, 128)
    table[-1, np.concatenate(rows), np.concatenate(cols)] = pixels
    return len(p)


def probes(transport, count):
    # Same grid coordinates as the fallback sky volume. Independently
    # integrate the +/- X,Y,Z lobes so a sky-facing glove stays cool while
    # the side facing a wall receives that wall's reflected light.
    v, u = np.mgrid[:HEIGHT, :WIDTH].astype('f') + .5
    for h in PROBES:
        xyz = np.stack((u * 2.5 - 280, u * 0 + h, v * 4 - 768), -1)
        flux = transport.indirect(xyz.reshape(-1, 3), count).reshape(HEIGHT, WIDTH, 6, 3)
        for face in range(6):
            layer = np.zeros((HEIGHT, WIDTH, 4), 'u1')
            layer[:, :, :3] = pack(np.sqrt(flux[:, :, face] / 1.65))
            yield layer


def reflections(transport, name):
    # Ten layers cover the whole campus. Two denser layers resolve the
    # porticoes and courtyards on either side of the central building.
    def centres(nx, nz, pitch, x0, z0):
        z, x = np.mgrid[:nz, :nx].astype('f') * pitch
        return np.stack((x + x0, x * 0 + 1.85, z + z0), -1).reshape(-1, 3)

    origin = (-48, -120) if name == 'binhai' else (-88, -424)
    p = np.vstack((centres(35, 64, 16, -272, -752), centres(14, 32, 8, *origin)))
    # The octahedral border folds across an edge. Include its texels so
    # hardware filtering cannot sample a neighbouring probe at the seam.
    q = (np.arange(16, dtype='f') - 7.5) / 7
    x, z = np.meshgrid(q, q)
    for a, b in ((x, z), (z, x)):
        beyond = np.abs(a) > 1
        a[beyond] = np.sign(a[beyond]) * (2 - np.abs(a[beyond]))
        b[beyond] *= -1
    y = 1 - abs(x) - abs(z)
    ax = np.where(y >= 0, x, np.sign(x) * (1 - abs(z)))
    az = np.where(y >= 0, z, np.sign(z) * (1 - abs(x)))
    rays = unit(np.stack((ax, y, az), -1).reshape(-1, 3))
    radiance = np.stack([transport.sample(p, ray) for ray in rays], 1)
    # Integrate over solid angle rather than blurring across folded seams.
    omega = np.sum(abs(rays), 1) ** 3
    omega = omega.reshape(16, 16)
    omega[[0, -1], :] = 0
    omega[:, [0, -1]] = 0
    omega = omega.ravel()
    mean = (radiance @ LUMA) @ (omega / omega.sum())
    cosine = np.maximum(0, rays @ rays.T)
    lamps = list(transport.lights(p))
    results = []
    for power in (64, 4):
        kernel = (cosine ** power) * omega
        kernel /= kernel.sum(1)[:, None]
        colours = kernel @ radiance
        # Integrate small emitters analytically. At 16x16 resolution a
        # single sample in a bulb would otherwise switch its highlight on/off.
        for k, ray, flux in lamps:
            lobe = np.maximum(0, ray @ rays.T) ** power
            colours[k] += lobe[:, :, None] * flux[:, None] * ((power + 1) * .5)
        mip = np.empty((len(p), 256, 4), 'u1')
        mip[:, :, :3] = pack(np.sqrt(colours / 2.))
        mip[:, :, 3] = pack(mean[:, None] / 2.)
        results.append(mip.reshape(-1, 16, 14, 16, 16, 4).transpose(0, 1, 3, 2, 4, 5)
                       .reshape(-1, HEIGHT, WIDTH, 4))
    # Adjacent slices store the two convolved lobes for hardware interpolation.
    return np.stack(results, 1).reshape(-1, HEIGHT, WIDTH, 4)


def maps(transport, face, pos, hit, depth, rays):
    # One gutter texel around every tile. Bilinear filtering can cross a
    # boundary without touching unrelated buildings in neighbouring charts.
    raw, sun = transport.indirect(pos, rays, face)
    light = np.zeros((*hit.shape, 4), 'f')
    extra = np.zeros_like(light)
    # Normalized filtering at the holes, then leave invalid texels empty.
    def blur(values):
        return gaussian_filter(values, sigma=(0, .66, .66, 0), radius=(0, 1, 1, 0), mode='nearest')

    moments = np.zeros((*hit.shape, 7), 'f')
    moments[hit, :6] = raw
    moments[hit, 6] = 1
    filtered = blur(moments)[hit]
    filtered = filtered[:, :6] / filtered[:, 6:]
    flux = filtered[:, :3]
    axis = face % 3
    tangent = filtered[:, [3 + (axis + 1) % 3, 3 + (axis + 2) % 3]]
    tangent /= np.maximum((flux @ LUMA)[:, None], .015)
    light[hit, :3] = np.sqrt(flux / 1.65)
    light[hit, 3] = depth
    extra[hit, :2] = tangent * .5 + .5
    extra[hit, 2] = sun
    extra[hit, 3] = 1
    return pack(light), pack(extra)


def build(folder, dest, name, rays):
    points, normals, colour, receiver, crowns, sun, lamps, panels = load(folder, name)
    transport = Transport(points, normals, colour, crowns, sun, lamps)
    table = np.zeros((PAGE_LAYERS, HEIGHT, WIDTH, 4), 'u1')
    layers = list(table)
    layers.extend(probes(transport, max(20, rays)))
    layers.extend(reflections(transport, name))
    slots = {8: [], 16: [], 32: []}
    total = panel_map(transport, panels, table, rays * 2)
    by_face = -1
    for face, indices, pos, hit, depth in tiles(points, normals, receiver, name):
        width = hit.shape[1]
        if face != by_face:
            status('baking face', face, 'after', total, 'samples')
            by_face = face
        if not len(pos):
            continue
        n = max(12, int(rays * {8: .55, 16: .85, 32: 1.5}[width]))
        rgb, direction = maps(transport, face, pos, hit, depth, n)
        total += len(pos)
        for i, key in enumerate(indices):
            if not hit[i].any():
                continue
            if not slots[width]:
                sentinel = len(layers)
                if sentinel > 235:
                    raise ValueError('3D texture exceeds 256 slices')
                layers.extend(np.zeros((2, HEIGHT, WIDTH, 4), 'u1'))
                slots[width] = [(x, y, sentinel) for y in range(0, HEIGHT, width)
                                for x in range(0, WIDTH, width)]
            x, y, z = slots[width].pop()
            layers[z][y:y + width, x:x + width] = rgb[i]
            layers[z + 1][y:y + width, x:x + width] = direction[i]
            table.reshape(-1, 4)[key] = (x, y, z, width)
    data = np.stack(layers)
    header = struct.pack('<4sHHHH', b'CLM1', WIDTH, HEIGHT, len(data), int(name == 'machangdao'))
    # Encode vertical differences inside each layer before deflate.
    data[:, 1:] = data[:, 1:] - data[:, :-1]
    raw = gzip.compress(header + data.tobytes(), compresslevel=6, mtime=0)
    out = dest / (name + '-light-v1.bin')
    out.write_bytes(raw)
    status(out, len(data), 'layers,', total, 'texels,', round(len(raw) / 1048576, 2), 'MiB')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('work', type=Path)
    cli.add_argument('dest', type=Path)
    cli.add_argument('--campus', choices=['binhai', 'machangdao'])
    cli.add_argument('--rays', type=int, default=160)
    args = cli.parse_args()
    args.dest.mkdir(parents=True, exist_ok=True)
    for campus in ([args.campus] if args.campus else ['binhai', 'machangdao']):
        build(args.work, args.dest, campus, args.rays)
