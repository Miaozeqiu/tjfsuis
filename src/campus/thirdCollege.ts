// A16 and B02, viewed from the south. Count bays from outside each wall.
// The four round rises in the parapet sit over the narrower, square windows.
export const thirdFaces = {
  south: 'wraaaarwwwraaaarw',
  courtyard: 'wwwaaaaaawww',
  insideEast: 'waaaawnswaaaaw',
  returning: 'wraaarw',
} as const

// Parking lines at the west end of the gap between the two ranges, A13 and A16.
// Stall count and car positions are illustrative.
export const teachingLot = { x: 72, z: 28, w: 21, d: 27 }
export const teachingBays = [75, 90].flatMap((x, side) =>
  Array.from({ length: side ? 4 : 9 }, (_, i) => ({
    x,
    z: 30 + i * 2.76,
    side,
    paint: side
      ? ['', '', '#cbc9c4', '', '', '', '#464b60', '', ''][i]
      : ['#3f4b5c', '', '', '#dad8cb', '', '', '', '#834240', ''][i],
    tileX: side ? 78 : 74,
    tileY: 160 + Math.round(i / 2),
  })),
)

// Three compact white cabins with pitched sheet roofs, W01 near the right edge.
export const cabins = [43, 49, 55]
