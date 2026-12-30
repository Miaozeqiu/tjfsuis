"""Integrate the outdoor diffuse light field used by the Binhai vegetation."""
# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy>=2", "embreex==4.4.0.post1", "scipy>=1.13"]
# ///
import argparse
import gzip
import struct
from copy import copy
from pathlib import Path

import numpy as np

from bake import HEIGHT, WIDTH, LUMA, Transport, load, pack, status


def grove(folder, dest, rays):
    points, normals, rgb, _, crowns, sun, lamps, _ = load(folder, 'binhai')
    transport = Transport(points, normals, rgb, crowns, sun, lamps)
    clear = copy(transport)
    clear.world = transport.solid
    v, u = np.mgrid[:HEIGHT, :WIDTH].astype('f') + .5
    layers = 6
    data = np.empty((2, layers, HEIGHT, WIDTH, 4), 'u1')
    for i in range(layers):
        h = .4 + i * 3
        p = np.stack((u * 2.5 - 280, u * 0 + h, v * 4 - 768), -1).reshape(-1, 3)
        # The proxies have no holes. A second integral with the same masonry
        # and no foliage estimates the sky visible through gaps in the crown.
        covered = transport.indirect(p, rays)
        opened = clear.indirect(p, rays)
        lobes = (.69 * covered + .31 * opened).reshape(HEIGHT, WIDTH, 6, 3)
        # Two RGB hemispheres and two signed horizontal contrasts fit in
        # two trilinear reads. Preserve the spherical mean, including light
        # from the sides. A flat grey room must stay grey for every normal.
        mean = lobes.mean(2)
        vertical = (lobes[:, :, 1] - lobes[:, :, 4]) * .5
        for side, axis in enumerate((0, 2)):
            flux = mean + (1 - 2 * side) * vertical
            contrast = ((lobes[:, :, axis] - lobes[:, :, axis + 3]) @ LUMA) / np.maximum(.08, mean @ LUMA)
            data[side, i, :, :, :3] = pack(np.sqrt(np.maximum(0, flux) / 1.65))
            data[side, i, :, :, 3] = pack((128 + 63 * contrast) / 255)
        status(round(h, 1), 'm, average radiance', mean.mean((0, 1)))
    # Predict from the previous row within each slice. Never predict across
    # slice boundaries, which would prevent independent validation of slabs.
    data[:, :, 1:] = data[:, :, 1:] - data[:, :, :-1]
    header = struct.pack('<4sHHHH', b'GRV1', WIDTH, HEIGHT, layers, 2)
    payload = gzip.compress(header + data.tobytes(), compresslevel=9, mtime=0)
    dest.mkdir(parents=True, exist_ok=True)
    out = dest / 'binhai-grove-v1.bin'
    out.write_bytes(payload)
    status(out, len(payload), 'bytes')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('work', type=Path)
    cli.add_argument('dest', type=Path)
    cli.add_argument('--rays', type=int, default=160)
    args = cli.parse_args()
    grove(args.work, args.dest, args.rays)
