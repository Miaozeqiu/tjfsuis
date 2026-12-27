// A15 and W01. Keep the crossing in front of both colonnades open.
// Vehicles indicate scale. Their numbers differ between the photos.
export const gatewayBays = [-1, 1].flatMap((s) =>
  [70.9, 82.24].flatMap((x, row) =>
    Array.from({ length: 10 }, (_, i) => ({
      x: s * x,
      z: 60 + i * 2.93,
      color:
        row === 0
          ? i === 4
            ? '#5b4540'
            : i === 0
              ? '#ced1d3'
              : ''
          : i === 7
            ? '#425570'
            : i === 1
              ? '#e6e4d8'
              : '',
      tileX: 56 + s * (row ? 20 : 18),
      tileY: 166 + Math.floor(i * 0.6),
    })),
  ),
)
