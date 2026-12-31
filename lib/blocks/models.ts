import { LOGO } from "./logo"
export type Block = [x: number, y: number, z: number, color: number]
type Paint = (...block: Block) => void
type Shape = (paint: Paint) => void
// Only keep exposed cubes. Later paint replaces earlier layers at the same position.
function surface(f: Shape) {
  const m = new Map<string, Block>()
  f((x, y, z, c) => m.set(x + "," + y + "," + z, [x, y, z, c]))
  let v = [...m.values()]
  const has = (x: number, y: number, z: number) => m.has(x + "," + y + "," + z)
  v = v.filter(
    ([x, y, z]) =>
      !(
        has(x + 1, y, z) &&
        has(x - 1, y, z) &&
        has(x, y + 1, z) &&
        has(x, y - 1, z) &&
        has(x, y, z + 1) &&
        has(x, y, z - 1)
      ),
  )
  const mid = (k: number) => {
    const a = v.map((q) => q[k])
    return (Math.min(...a) + Math.max(...a)) / 2
  }
  const cx = mid(0),
    cz = mid(2),
    y0 = Math.min(...v.map((q) => q[1]))
  v.forEach((q) => {
    q[0] -= cx
    q[2] -= cz
    q[1] -= y0
  })
  return v
}
const box = (
  p: Paint,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  c: number | ((x: number, y: number, z: number) => number),
) => {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++)
      for (let z = z0; z <= z1; z++)
        p(x, y, z, typeof c == "function" ? c(x, y, z) : c)
}
const disc = (
  p: Paint,
  cx: number,
  y: number,
  cz: number,
  r: number,
  c: number | ((x: number, z: number) => number),
) => {
  for (let x = -r; x <= r; x++)
    for (let z = -r; z <= r; z++)
      if (x * x + z * z <= r * r + r * 0.6)
        p(cx + x, y, cz + z, typeof c == "function" ? c(x, z) : c)
}
export const K = {
  o: 0xff7a00,
  t: 0x25d3cf,
  d: 0x0b8fa3,
  ink: 0x0a2f36,
  w: 0xfffaf0,
  cr: 0xf3dfb5,
  b: 0x2b4a9c,
  g: 0xffc02e,
  r: 0xe8383d,
  gr: 0x35a853,
  pu: 0x6b45c9,
  br: 0x7a4a21,
  tan: 0xd9ab6b,
  pk: 0xff8fb5,
  gy: 0x8b99a6,
}
const logo: Shape = (p) =>
  LOGO.forEach((r, j) =>
    [...r].forEach((c, i) => {
      if (c != ".")
        for (let z = 0; z < 3; z++)
          p(i, LOGO.length - 1 - j, z, K[c == "o" ? "o" : c == "t" ? "t" : "d"])
    }),
  )

const council: Shape = (p) => {
  for (let x = -13; x <= 13; x++)
    for (let z = -9; z <= 9; z++) {
      const a = Math.abs(x)
      p(x, 0, z, K.b)
      if (a <= 12 && Math.abs(z) <= 8) {
        const h =
          a == 0
            ? 1
            : Math.round(
                1 +
                  3 * Math.sin(Math.min(1, a / 7) * 1.57) -
                  (a > 8 ? (a - 8) * 0.4 : 0),
              )
        for (let y = 1; y <= h; y++)
          p(
            x,
            y,
            z,
            y == h
              ? a > 2 &&
                a < 11 &&
                Math.abs(z) < 7 &&
                z % 2 == 0 &&
                !(z == 6 && a > 7)
                ? K.gy
                : K.w
              : K.cr,
          )
      }
    }
  for (let z = -8; z <= 11; z++) p(0, 2, z, K.r)
}

const sats: Shape = (p) => {
  ;[
    [-8, 3, 5],
    [2, -4, 12],
    [8, 6, 8],
  ].forEach(([x, z, n], k) => {
    for (let y = 0; y < n; y++)
      disc(p, x, y, z, 5, (a, b) =>
        y == n - 1 && Math.abs(a) <= 1 && Math.abs(b) <= 2
          ? K.w
          : y % 2
            ? K.o
            : K.g,
      )
  })
}

const airtype: Shape = (p) => {
  box(p, -1, 29, 0, 0, -1, 15, K.pu)
  const lit = ["0,1", "0,5", "1,3", "2,4"]
  for (let r = 0; r < 4; r++)
    for (let k = 0; k < (r == 3 ? 1 : 7); k++) {
      const w = r == 3 ? 14 : 2,
        x = r == 3 ? 7 : k * 4 + [0, 1, 2][r]
      const on = lit.includes(r + "," + k)
      box(
        p,
        x,
        x + w,
        on ? 4 : 1,
        on ? 5 : 2,
        r * 4,
        r * 4 + 2,
        on ? (r % 2 ? K.o : K.t) : K.w,
      )
    }
}

const wallets: Shape = (p) => {
  box(p, 0, 20, 0, 12, 0, 5, (x, y, z) =>
    y == 12 && (z == 2 || z == 3)
      ? K.ink
      : (y == 1 || y == 11) && z == 5 && x % 2
        ? K.tan
        : K.br,
  )
  box(p, 15, 21, 4, 8, 5, 6, K.tan)
  p(17, 6, 7, K.g)
  p(18, 6, 7, K.g)
  box(p, 2, 17, 13, 14, 2, 2, K.gr)
  box(p, 3, 18, 13, 16, 3, 3, K.t)
  box(p, 1, 14, 13, 15, 1, 1, K.o)
}

const bridge: Shape = (p) => {
  box(p, 0, 22, 0, 0, 0, 16, (x, y, z) => ((x + z) % 2 ? 0x33466b : 0x3d527c))
  box(p, 2, 20, 2, 12, 0, 0, (x, y) =>
    x == 2 || x == 20 || y == 2 || y == 12
      ? K.gy
      : (x * 7 + y * 13) % 11 == 0
        ? K.w
        : (x - 15) ** 2 + (y - 8) ** 2 < 6
          ? K.t
          : 0x0b1026,
  )
  box(p, 3, 3, 1, 1, 0, 0, K.gy)
  box(p, 19, 19, 1, 1, 0, 0, K.gy)
  box(p, 9, 13, 1, 2, 10, 13, K.r)
  box(p, 9, 13, 3, 6, 13, 13, K.r)
  ;[
    [0, 3],
    [20, 3],
    [0, 9],
    [20, 9],
  ].forEach(([x, z], i) => {
    box(p, x, x + 2, 1, 3, z, z + 3, K.gy)
    box(p, x, x + 2, 4, 4, z, z + 3, [K.o, K.t, K.g, K.pk][i])
  })
  ;[
    [5, 6],
    [16, 7],
  ].forEach(([x, z], i) => {
    box(p, x, x + 1, 1, 3, z, z, i ? K.g : K.b)
    box(p, x, x + 1, 4, 5, z, z, 0xe8b98d)
  })
}

const schizo: Shape = (p) => {
  box(p, 0, 26, 0, 18, 0, 1, (x, y) =>
    x == 0 || x == 26 || y == 0 || y == 18 ? K.br : K.tan,
  )
  const n = [
    [3, 11, K.g],
    [19, 12, K.pk],
    [10, 7, K.w],
    [4, 2, K.t],
    [19, 3, 0xb9a2ff],
  ]
  n.forEach(([x, y, c]) => {
    box(p, x, x + 4, y, y + 4, 2, 2, c)
    p(x + 2, y + 4, 3, K.r)
  })
  const ln = (a: number[], b: number[]) => {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      p(
        Math.round(a[0] + (b[0] - a[0]) * t),
        Math.round(a[1] + (b[1] - a[1]) * t - Math.sin(t * 3.14) * 2),
        3,
        K.r,
      )
    }
  }
  const c = n.map(([x, y]) => [x + 2, y + 4])
  ln(c[0], c[2])
  ln(c[2], c[1])
  ln(c[3], c[2])
  ln(c[2], c[4])
}

const maple: Shape = (p) => {
  const L = [
    "..........#..........",
    ".........###.........",
    "........#####........",
    "...#....#####....#...",
    "...##.#.#####.#.##...",
    "...###############...",
    "....#############....",
    "##...###########...##",
    ".###.###########.###.",
    ".###################.",
    "..#################..",
    "...###############...",
    ".....###########.....",
    "......#########......",
    "....#############....",
    "...####..###..####...",
    ".........###.........",
    "..........#..........",
    "..........#..........",
    "..........#..........",
  ]
  L.forEach((r, j) =>
    [...r].forEach((c, i) => {
      if (c == "#")
        for (let z = 0; z < 2; z++)
          p(
            i,
            19 - j,
            z,
            j > 16
              ? K.br
              : i == 10 || (Math.abs(i - 10) == Math.abs(j - 13) && j < 13)
                ? 0xffa24d
                : K.r,
          )
    }),
  )
}

const idk: Shape = (p) => {
  for (let y = 0; y < 2; y++) disc(p, 0, y, 0, 8, K.tan)
  disc(p, 0, 2, 0, 9, (x, z) => ((x * 3 + z * 5) % 4 ? K.gr : 0x67c15e))
  for (let y = 3; y < 5; y++) disc(p, 0, y, 0, 8, K.br)
  box(p, -7, 7, 5, 5, -7, 7, K.g)
  disc(p, 0, 6, 0, 8, K.r)
  ;[8, 8, 7, 6, 4].forEach((r, i) =>
    disc(p, 0, 7 + i, 0, r, (x, z) =>
      i > 1 && (x * 5 + z * 3) % 9 == 0 ? K.w : K.tan,
    ),
  )
}

const camera: Shape = (p) => {
  box(p, 0, 22, 0, 13, 0, 6, (x, y) => (y > 10 || y < 2 ? K.gy : K.ink))
  box(p, 7, 15, 14, 16, 1, 5, K.gy)
  box(p, 2, 4, 14, 14, 2, 4, K.o)
  box(p, 18, 20, 8, 9, 7, 7, K.w)
  for (let z = 7; z < 12; z++)
    for (let x = -5; x <= 5; x++)
      for (let y = -5; y <= 5; y++) {
        const d = x * x + y * y
        if (d <= 28 && (d > 12 || z < 9))
          p(
            11 + x,
            6 + y,
            z,
            d > 12 ? (z == 11 ? K.gy : 0x1d4650) : d < 4 ? K.w : K.t,
          )
      }
}

const mail: Shape = (p) => {
  box(p, 0, 24, 0, 15, 0, 2, (x, y, z) => {
    const f = 15 - Math.min(x, 24 - x) * 0.75
    return z == 2 &&
      (Math.abs(y - f) < 1 || x == 0 || x == 24 || y == 0 || y == 15)
      ? K.d
      : K.w
  })
  box(p, 10, 14, 5, 9, 3, 3, K.r)
}

export const models = {
  logo: surface(logo),
  council: surface(council),
  sats: surface(sats),
  airtype: surface(airtype),
  wallets: surface(wallets),
  bridge: surface(bridge),
  schizo: surface(schizo),
  maple: surface(maple),
  idk: surface(idk),
  camera: surface(camera),
  mail: surface(mail),
}
export type Model = keyof typeof models
