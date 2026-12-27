// East elevations P10/B08, service blocks B04/A20, parking 5820.
// The two stair towers face into the square. Third-floor use at No.2
// is documented by the university in the 2025-02-28 dining bulletin.
export const dining = [
  { name: '一食堂', z: -251.5, side: -1, y: 95, levels: 2 },
  { name: '二食堂', z: -386, side: 1, y: 70, levels: 3 },
] as const
export type Restaurant = (typeof dining)[number]

// 4953 and 5820 identify parking south of No.1 and in front of both
// halls. Exact bay counts vary between aerials, leave the doors clear.
export const diningBays = Array.from({ length: 18 }, (_, i) => ({
  x: -68 + i * 2.96,
  z: -234.14,
  across: false,
  color: ['#3c515a', '', '#e8e2d9', '', '', '#b9bcc2', '#704345', '', ''][i % 9],
})).concat(
  dining.flatMap(({ z }) =>
    [-1, 1].flatMap((side) =>
      [0, 1].map((i) => ({
        x: -9.81,
        z: z + side * (5.32 + i * 2.85),
        across: true,
        color: i === 0 ? '' : side < 0 ? '#e2e3dd' : '#485569',
      })),
    ),
  ),
)
