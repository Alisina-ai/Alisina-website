/* Ali Knots: an original rope-untangle puzzle drawn on a 2D canvas.
 * Holes sit round a wooden ring; every rope runs straight between two pegs, and wherever two ropes cross,
 * one lies OVER the other. Move a peg to an empty hole:
 *   - a crossing the moved rope slides off (it was on top) comes undone: a knot loosens;
 *   - a rope pinned UNDER another rope cannot be dragged out from under it (the move is refused);
 *   - a rope the moved end newly sweeps across ends up lying on top of it: the moved rope is dragged
 *     underneath and a new knot is tied.
 * A rope with nothing lying on top of it lifts off the board. Lift every rope to solve the level.
 * Every level below was checked by a breadth-first solver over ropes + over/under orders; `par` is its
 * shortest solution. */

export interface KnotsLevel {
  holes: number
  par: number
  ropes: [number, number][]
  /** [top, bottom]: rope `top` lies over rope `bottom` where they cross */
  over: [number, number][]
}

export const KNOTS_LEVELS: KnotsLevel[] = (
  [
    [10, 1, [[5,9],[3,0],[8,1],[7,2]], [[0,2],[1,3],[2,1],[3,0]]],
    [10, 2, [[7,1],[8,5],[2,9],[0,6]], [[0,1],[0,2],[1,3],[2,3],[3,0]]],
    [10, 2, [[6,1],[3,8],[2,7],[0,4]], [[0,1],[0,2],[1,2],[2,3],[3,0],[3,1]]],
    [12, 3, [[11,7],[2,8],[0,4],[6,1],[10,3]], [[0,1],[1,2],[1,3],[2,3],[3,4],[4,0],[4,1],[4,2]]],
    [12, 4, [[11,4],[1,7],[9,2],[6,0],[10,3]], [[0,2],[0,4],[1,0],[1,2],[1,3],[2,3],[2,4],[3,0],[3,4],[4,1]]],
    [14, 4, [[2,8],[13,7],[6,10],[12,4],[1,9],[3,11]], [[0,2],[0,3],[1,0],[1,4],[2,1],[2,4],[3,1],[3,5],[4,3],[4,5],[5,0],[5,1]]],
    [14, 5, [[2,8],[9,1],[13,5],[12,6],[7,0],[3,11]], [[0,2],[0,3],[1,2],[1,4],[2,4],[2,5],[3,1],[3,5],[4,0],[4,3],[5,0],[5,1],[5,4]]],
    [14, 5, [[0,8],[9,3],[12,4],[2,7],[13,6],[11,5]], [[0,2],[1,0],[1,2],[1,5],[2,3],[2,4],[3,1],[3,4],[4,0],[4,1],[4,5],[5,0],[5,3]]],
    [16, 6, [[13,5],[11,3],[6,0],[1,7],[12,4],[8,14],[2,9]], [[0,1],[0,2],[0,5],[1,2],[1,3],[1,4],[1,6],[2,4],[2,6],[3,0],[3,2],[4,0],[4,3],[4,6],[5,1],[5,4],[6,0],[6,3],[6,5]]],
    [16, 7, [[4,11],[5,13],[10,0],[8,2],[3,12],[7,15],[9,1]], [[0,2],[0,5],[1,0],[1,4],[1,6],[2,1],[2,4],[3,0],[3,1],[4,3],[4,5],[5,1],[5,2],[5,3],[5,6],[6,0],[6,4]]],
    [16, 7, [[5,13],[12,4],[9,15],[11,3],[14,6],[8,1],[0,7]], [[0,3],[0,4],[0,5],[1,0],[1,2],[1,4],[2,0],[2,3],[3,1],[3,5],[3,6],[4,2],[4,3],[4,6],[5,1],[5,4],[5,6],[6,0],[6,1]]],
    [18, 8, [[10,1],[2,11],[3,12],[4,13],[6,17],[0,8],[7,14],[9,16]], [[0,2],[0,4],[0,6],[0,7],[1,0],[1,2],[1,6],[1,7],[2,4],[2,5],[3,0],[3,1],[3,2],[4,1],[4,3],[4,5],[5,0],[5,1],[5,3],[5,6],[6,2],[6,3],[6,7],[7,2],[7,3]]],
  ] as [number, number, [number, number][], [number, number][]][]
).map(([holes, par, ropes, over]) => ({ holes, par, ropes, over }))

/* ---------------- the knot model (pure: shared by the game and the solver check) ---------------- */
export type Chord = [number, number] | null
/** pair key "i,j" (i < j) -> index of the rope lying on top at that crossing */
export type OverMap = Record<string, number>

export const pairKey = (i: number, j: number) => (i < j ? `${i},${j}` : `${j},${i}`)
const pairOf = (k: string) => k.split(",").map(Number) as [number, number]

/** Two chords of a circle cross exactly when their end holes interleave. */
export function chordsCross(a: number, b: number, c: number, d: number) {
  if (a === c || a === d || b === c || b === d) return false
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  return lo < c && c < hi ? !(lo < d && d < hi) : lo < d && d < hi
}

const movedChord = (r: [number, number], end: 0 | 1, hole: number): [number, number] => (end === 0 ? [hole, r[1]] : [r[0], hole])

/** Ropes lying on top of rope i that the move would drag it out from under. Empty = the move is allowed. */
export function knotBlockers(ropes: Chord[], over: OverMap, i: number, end: 0 | 1, hole: number): number[] {
  const nc = movedChord(ropes[i]!, end, hole)
  const out: number[] = []
  for (const k in over) {
    const [p, q] = pairOf(k)
    if (p !== i && q !== i) continue
    const top = over[k]
    if (top === i) continue
    const t = ropes[top]
    if (t && !chordsCross(nc[0], nc[1], t[0], t[1])) out.push(top)
  }
  return out
}

/** Apply a (legal) move. Returns the new state and which ropes gained / lost a crossing with rope i. */
export function knotMove(ropes: Chord[], over: OverMap, i: number, end: 0 | 1, hole: number) {
  const old = ropes[i]!
  const nc = movedChord(old, end, hole)
  const nover: OverMap = {}
  for (const k in over) {
    const [p, q] = pairOf(k)
    if (p !== i && q !== i) nover[k] = over[k]
  }
  const added: number[] = []
  const removed: number[] = []
  ropes.forEach((r, j) => {
    if (j === i || !r) return
    const before = chordsCross(old[0], old[1], r[0], r[1])
    const after = chordsCross(nc[0], nc[1], r[0], r[1])
    const k = pairKey(i, j)
    if (before && after) nover[k] = over[k]
    else if (before) removed.push(j)
    else if (after) {
      nover[k] = j // the moved rope is dragged underneath the rope it sweeps across
      added.push(j)
    }
  })
  const nropes = ropes.slice()
  nropes[i] = nc
  return { ropes: nropes, over: nover, added, removed }
}

/** Ropes on the board with nothing lying on top of them: they lift off. */
export function knotFree(ropes: Chord[], over: OverMap): number[] {
  const under = new Set<number>()
  for (const k in over) {
    const [p, q] = pairOf(k)
    under.add(over[k] === p ? q : p)
  }
  return ropes.map((r, i) => (r && !under.has(i) ? i : -1)).filter((i) => i >= 0)
}

export function levelOverMap(L: KnotsLevel): OverMap {
  const m: OverMap = {}
  for (const [t, b] of L.over) m[pairKey(t, b)] = t
  return m
}

interface RopeColor {
  base: string
  light: string
  dark: string
  groove: string
}
const CREAM: RopeColor = { base: "#ece0c4", light: "#fffaf0", dark: "#b7a27c", groove: "#7d6a4c" }
const ACCENTS: RopeColor[] = [
  { base: "#f0bf2c", light: "#ffe98a", dark: "#b8850c", groove: "#7c5704" }, // yellow
  { base: "#d97a4e", light: "#ffc29c", dark: "#9c4a27", groove: "#6a2e14" }, // terracotta
  { base: "#93ae7f", light: "#d7e8c3", dark: "#5f7a4f", groove: "#3d5232" }, // sage
  { base: "#7fa3c8", light: "#cfe3f7", dark: "#4c6f93", groove: "#2f4762" }, // dusty blue
  { base: "#e39aa9", light: "#ffd9e1", dark: "#a8606f", groove: "#723c48" }, // rose
]
/** Which rope gets which colour: one accent from level 1, another every two levels; the rest cream. */
function levelColors(levelIndex: number, count: number): RopeColor[] {
  const accents = Math.min(ACCENTS.length, count - 1, 1 + Math.floor(levelIndex / 2))
  const out: RopeColor[] = Array.from({ length: count }, () => CREAM)
  for (let i = 0; i < accents; i++) out[(i * 2 + 1) % count] = ACCENTS[i]
  return out
}

export interface KnotsHooks {
  onState: (s: { moves: number; knots: number; ropesLeft: number; canUndo: boolean }) => void
  onSolved: (moves: number) => void
  onBlocked?: () => void
  /** where the board sits inside the canvas (CSS px), so the HUD can hug it */
  onLayout?: (b: { top: number; bottom: number; height: number }) => void
  isMuted: () => boolean
}

export interface KnotsApi {
  load: (levelIndex: number) => void
  undo: () => void
  restart: () => void
  destroy: () => void
}

type End = 0 | 1
interface Rope {
  a: number
  b: number
  color: RopeColor
  state: "on" | "freeing" | "gone"
  t0: number
}
interface Pt {
  x: number
  y: number
}
interface Fx {
  kind: "tight" | "loose" | "block"
  x: number
  y: number
  t0: number
  dur: number
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function mulberry(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** segment–segment intersection, null when they don't meet */
function segX(p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt | null {
  const den = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x)
  if (Math.abs(den) < 1e-6) return null
  const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / den
  const u = -((p1.x - p2.x) * (p1.y - p3.y) - (p1.y - p2.y) * (p1.x - p3.x)) / den
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return { x: p1.x + t * (p2.x - p1.x), y: p1.y + t * (p2.y - p1.y) }
}
const distToSeg = (p: Pt, a: Pt, b: Pt) => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

export function createKnots(canvas: HTMLCanvasElement, hooks: KnotsHooks): KnotsApi {
  const ctx = canvas.getContext("2d")!
  let dpr = 1
  let W = 0
  let H = 0
  const PAD_TOP = 50
  const PAD_BOTTOM = 34
  // geometry
  let cx = 0
  let cy = 0
  let R = 0
  let Rm = 0
  let rp = 0 // peg radius
  let rh = 0 // hole radius
  let rw = 0 // rope width
  let N = 10

  let bgCache: HTMLCanvasElement | null = null
  let boardCache: HTMLCanvasElement | null = null
  let pegSprite: HTMLCanvasElement | null = null
  const ropeTiles = new Map<RopeColor, { canvas: HTMLCanvasElement; pattern: CanvasPattern | null; w: number; h: number }>()

  let levelIndex = 0
  let ropes: Rope[] = []
  let over: OverMap = {}
  let moves = 0
  let history: { ropes: Rope[]; over: OverMap; moves: number }[] = []
  let selected: { r: number; e: End } | null = null
  let drag: { r: number; e: End; x: number; y: number; sx: number; sy: number; moved: boolean; id: number } | null = null
  let anim: { r: number; e: End; from: Pt; t0: number; dur: number; move: boolean; added: number[] } | null = null
  let hover: Pt | null = null
  let solved = false
  let destroyed = false
  const fx: Fx[] = []
  const confetti: { x: number; y: number; vx: number; vy: number; rot: number; vr: number; s: number; c: string; life: number }[] = []

  /* ---------------- sound (Web Audio, off unless the player turns it on) ---------------- */
  let actx: AudioContext | null = null
  const tone = (freq: number, dur: number, type: OscillatorType = "sine", vol = 0.18, slide = 0, delay = 0) => {
    if (hooks.isMuted()) return
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      actx = actx ?? new AC()
      const t = actx.currentTime + delay
      const o = actx.createOscillator()
      const g = actx.createGain()
      o.type = type
      o.frequency.setValueAtTime(freq, t)
      if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur)
      g.gain.setValueAtTime(vol, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      o.connect(g).connect(actx.destination)
      o.start(t)
      o.stop(t + dur + 0.02)
    } catch {
      /* audio is optional */
    }
  }
  const sfx = {
    pick: () => tone(520, 0.08, "triangle", 0.12, 1.5),
    place: () => {
      tone(150, 0.16, "sine", 0.3, 0.6)
      tone(900, 0.04, "square", 0.04)
    },
    // rope creaking tight around another rope
    tight: () => {
      tone(140, 0.32, "sawtooth", 0.07, 0.55)
      tone(95, 0.22, "square", 0.04, 0.7, 0.08)
    },
    loose: () => {
      tone(330, 0.18, "triangle", 0.1, 1.6)
      tone(495, 0.16, "sine", 0.06, 1.4, 0.06)
    },
    block: () => {
      tone(110, 0.12, "square", 0.08, 0.8)
      tone(92, 0.14, "square", 0.08, 0.8, 0.11)
    },
    free: () => [660, 880, 1175].forEach((f, i) => tone(f, 0.22, "triangle", 0.1, 1, i * 0.07)),
    win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, "triangle", 0.12, 1, i * 0.1)),
  }

  /* ---------------- geometry ---------------- */
  const holePos = (i: number): Pt => {
    const a = -Math.PI / 2 + (i / N) * Math.PI * 2
    return { x: cx + Math.cos(a) * Rm, y: cy + Math.sin(a) * Rm }
  }

  const layout = () => {
    const rect = canvas.getBoundingClientRect()
    W = Math.max(1, rect.width)
    H = Math.max(1, rect.height)
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    const top = PAD_TOP
    const availH = H - top - PAD_BOTTOM
    const avail = Math.min(W - 12, availH)
    R = Math.max(60, (avail / 2) * 0.96)
    cx = W / 2
    // tall (phone) windows: sit the board a little above centre so the hint can hug it from below
    const spare = availH - 2 * R
    cy = top + R + (spare > 80 ? spare * 0.38 : spare / 2)
    Rm = R * 0.85
    const spacing = (2 * Math.PI * Rm) / N
    rp = Math.min(R * 0.105, spacing * 0.37)
    rh = rp * 0.72
    rw = rp * 1.15
    bgCache = drawFabric()
    boardCache = drawBoard()
    pegSprite = drawPegSprite()
    ropeTiles.clear()
    hooks.onLayout?.({ top: cy - R, bottom: cy + R * 1.06, height: H })
  }

  const offscreen = () => {
    const c = document.createElement("canvas")
    c.width = Math.round(W * dpr)
    c.height = Math.round(H * dpr)
    const g = c.getContext("2d")!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    return { c, g }
  }

  /* ---------------- embroidered fabric background ---------------- */
  function drawFabric() {
    const { c, g } = offscreen()
    const rnd = mulberry(7)
    const base = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.75)
    base.addColorStop(0, "#efe7d7")
    base.addColorStop(1, "#d9cdb6")
    g.fillStyle = base
    g.fillRect(0, 0, W, H)
    // linen weave
    const tile = document.createElement("canvas")
    tile.width = tile.height = 6
    const tg = tile.getContext("2d")!
    tg.fillStyle = "rgba(120,100,70,0.07)"
    tg.fillRect(0, 0, 6, 1)
    tg.fillRect(0, 3, 6, 1)
    tg.fillStyle = "rgba(255,255,255,0.10)"
    tg.fillRect(1, 0, 1, 6)
    tg.fillRect(4, 0, 1, 6)
    const pat = g.createPattern(tile, "repeat")
    if (pat) {
      g.fillStyle = pat
      g.fillRect(0, 0, W, H)
    }
    for (let i = 0; i < (W * H) / 90; i++) {
      g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.08)" : "rgba(90,70,40,0.05)"
      g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1)
    }
    const S = Math.min(W, H)
    const spots: [number, number, number, number][] = [
      [0.06, 0.1, 0.2, 0.2],
      [0.94, 0.08, 0.17, 2.1],
      [0.97, 0.56, 0.15, 3.4],
      [0.03, 0.64, 0.16, 1.2],
      [0.14, 0.97, 0.19, 4.4],
      [0.86, 0.98, 0.21, 5.6],
      [0.5, 0.52, 0.1, 0.8],
      [0.33, 0.03, 0.09, 2.8],
      [0.7, 0.04, 0.08, 1.9],
    ]
    for (const [fx, fy, fs, rot] of spots) flower(g, fx * W, fy * H, fs * S + 18, rot, rnd)
    // soft vignette
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8)
    v.addColorStop(0, "rgba(0,0,0,0)")
    v.addColorStop(1, "rgba(60,40,15,0.22)")
    g.fillStyle = v
    g.fillRect(0, 0, W, H)
    return c
  }

  function stitchFill(g: CanvasRenderingContext2D, path: Path2D, from: Pt, len: number, angle: number, spread: number, colors: string[], count: number, rnd: () => number, width = 1.3) {
    g.save()
    g.clip(path)
    g.lineCap = "round"
    for (let i = 0; i < count; i++) {
      const a = angle + (rnd() - 0.5) * spread
      const l = len * (0.75 + rnd() * 0.35)
      const ox = (rnd() - 0.5) * len * 0.1
      const oy = (rnd() - 0.5) * len * 0.1
      g.strokeStyle = colors[Math.floor(rnd() * colors.length)]
      g.lineWidth = width
      g.beginPath()
      g.moveTo(from.x + ox, from.y + oy)
      g.lineTo(from.x + ox + Math.cos(a) * l, from.y + oy + Math.sin(a) * l)
      g.stroke()
    }
    g.restore()
  }

  function flower(g: CanvasRenderingContext2D, x: number, y: number, size: number, rot: number, rnd: () => number) {
    g.save()
    g.translate(x, y)
    g.rotate(rot)
    // stem, chain stitch
    g.strokeStyle = "#8d9b72"
    g.lineWidth = Math.max(1.5, size * 0.03)
    g.setLineDash([size * 0.06, size * 0.03])
    g.beginPath()
    g.moveTo(0, 0)
    g.quadraticCurveTo(size * 0.6, size * 0.5, size * 0.4, size * 1.5)
    g.stroke()
    g.setLineDash([])
    // leaves, satin stitch from the midrib out
    const leafCols = ["#9aab84", "#86996f", "#b2c19b", "#a3b38c"]
    for (const [la, ll] of [
      [0.7, 1.05],
      [2.3, 0.9],
      [-0.6, 0.8],
    ]) {
      g.save()
      g.rotate(la)
      g.translate(size * 0.55, 0)
      const L = size * ll
      const leaf = new Path2D()
      leaf.moveTo(0, 0)
      leaf.quadraticCurveTo(L * 0.5, -L * 0.32, L, 0)
      leaf.quadraticCurveTo(L * 0.5, L * 0.32, 0, 0)
      g.shadowColor = "rgba(60,50,30,0.25)"
      g.shadowBlur = 3 * dpr
      g.shadowOffsetY = 1 * dpr
      g.fillStyle = "#93a57d"
      g.fill(leaf)
      g.shadowColor = "transparent"
      for (let s = 0; s < 26; s++) {
        const t = s / 26
        const side = s % 2 ? 1 : -1
        stitchFill(g, leaf, { x: t * L, y: 0 }, L * 0.25, side * (Math.PI / 2 - 0.6), 0.15, leafCols, 2, rnd, 1.4)
      }
      g.strokeStyle = "#6f8159"
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(L * 0.95, 0)
      g.stroke()
      g.restore()
    }
    // petals, long-and-short stitch fanning from the centre
    const petals = 5 + Math.floor(rnd() * 2)
    const petalCols = ["#f8f2e6", "#f1e4cc", "#ead6b4", "#fbf7ef", "#e8c9a2"]
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2 + rnd() * 0.2
      const L = size * (0.78 + rnd() * 0.12)
      const wdt = L * 0.62
      const petal = new Path2D()
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const P = (px: number, py: number): [number, number] => [px * ca - py * sa, px * sa + py * ca]
      petal.moveTo(...P(0, 0))
      petal.bezierCurveTo(...P(L * 0.25, -wdt * 0.75), ...P(L * 0.95, -wdt * 0.62), ...P(L, 0))
      petal.bezierCurveTo(...P(L * 0.95, wdt * 0.62), ...P(L * 0.25, wdt * 0.75), ...P(0, 0))
      g.shadowColor = "rgba(70,50,25,0.28)"
      g.shadowBlur = 4 * dpr
      g.shadowOffsetY = 1.5 * dpr
      g.fillStyle = "#efe2c8"
      g.fill(petal)
      g.shadowColor = "transparent"
      stitchFill(g, petal, { x: 0, y: 0 }, L * 1.05, a, 1.1, petalCols, Math.round(L * 2.2), rnd, Math.max(1, size * 0.018))
      // peach blush near the tip
      stitchFill(g, petal, { x: ca * L * 0.55, y: sa * L * 0.55 }, L * 0.5, a, 0.9, ["#e7bf95", "#dcae80", "#efcfaa"], Math.round(L * 0.5), rnd, 1)
      g.strokeStyle = "rgba(170,135,90,0.75)"
      g.lineWidth = 1
      g.setLineDash([3, 2])
      g.stroke(petal)
      g.setLineDash([])
    }
    // french knots in the middle
    const knots = 22
    for (let k = 0; k < knots; k++) {
      const rr = size * 0.17 * Math.sqrt(rnd())
      const ka = rnd() * Math.PI * 2
      const kx = Math.cos(ka) * rr
      const ky = Math.sin(ka) * rr
      const kr = size * 0.045
      g.fillStyle = ["#d4a03f", "#b9852e", "#e6bf68", "#a8742a"][k % 4]
      g.beginPath()
      g.arc(kx, ky, kr, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = "rgba(255,240,200,0.55)"
      g.beginPath()
      g.arc(kx - kr * 0.3, ky - kr * 0.3, kr * 0.35, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }

  /* ---------------- wooden ring ---------------- */
  function drawBoard() {
    const { c, g } = offscreen()
    const Ro = R
    const Ri = R * 0.7
    const T = R * 0.05 // board thickness seen from slightly above
    const ring = (dy: number) => {
      const p = new Path2D()
      p.arc(cx, cy + dy, Ro, 0, Math.PI * 2)
      p.arc(cx, cy + dy, Ri, 0, Math.PI * 2, true)
      return p
    }
    // drop shadow + side wall
    g.save()
    g.shadowColor = "rgba(50,30,10,0.45)"
    g.shadowBlur = R * 0.08 * dpr
    g.shadowOffsetY = R * 0.03 * dpr
    const side = g.createLinearGradient(0, cy - Ro, 0, cy + Ro + T)
    side.addColorStop(0, "#8e5a2c")
    side.addColorStop(1, "#6a3f1c")
    g.fillStyle = side
    g.fill(ring(T))
    g.restore()
    // top face
    const top = ring(0)
    const face = g.createLinearGradient(cx - Ro, cy - Ro, cx + Ro, cy + Ro)
    face.addColorStop(0, "#e9bd80")
    face.addColorStop(0.5, "#d9a564")
    face.addColorStop(1, "#c48a4b")
    g.fillStyle = face
    g.fill(top)
    // grain
    g.save()
    g.clip(top)
    const rnd = mulberry(31)
    const lines = 170
    for (let i = 0; i < lines; i++) {
      const y0 = cy - Ro + (i / lines) * Ro * 2 + (rnd() - 0.5) * 6
      const amp = 2 + rnd() * R * 0.02
      const fq = 0.004 + rnd() * 0.01
      const ph = rnd() * 10
      g.strokeStyle = rnd() < 0.25 ? `rgba(120,64,24,${0.12 + rnd() * 0.16})` : `rgba(140,82,36,${0.04 + rnd() * 0.09})`
      g.lineWidth = 0.6 + rnd() * (rnd() < 0.1 ? 3 : 1.4)
      g.beginPath()
      for (let x = cx - Ro; x <= cx + Ro; x += 6) {
        const y = y0 + Math.sin(x * fq + ph) * amp + Math.sin(x * fq * 3.1 + ph * 2) * amp * 0.3
        if (x === cx - Ro) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.stroke()
    }
    // a couple of knots in the wood
    for (let k = 0; k < 3; k++) {
      const a = rnd() * Math.PI * 2
      const kr = (Ri + Ro) / 2 + (rnd() - 0.5) * (Ro - Ri) * 0.4
      const kx = cx + Math.cos(a) * kr
      const ky = cy + Math.sin(a) * kr
      for (let r = 1; r < 5; r++) {
        g.strokeStyle = `rgba(110,60,22,${0.18 - r * 0.03})`
        g.lineWidth = 1
        g.beginPath()
        g.ellipse(kx, ky, r * R * 0.012, r * R * 0.006, 0.3, 0, Math.PI * 2)
        g.stroke()
      }
    }
    // bevels: light catches the top-left edges
    const bevel = (r: number, w: number, light: string, dark: string) => {
      const lg = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
      lg.addColorStop(0, light)
      lg.addColorStop(1, dark)
      g.strokeStyle = lg
      g.lineWidth = w
      g.beginPath()
      g.arc(cx, cy, r, 0, Math.PI * 2)
      g.stroke()
    }
    bevel(Ro - R * 0.012, R * 0.024, "rgba(255,236,200,0.75)", "rgba(110,60,20,0.45)")
    bevel(Ri + R * 0.012, R * 0.024, "rgba(110,60,20,0.5)", "rgba(255,236,200,0.6)")
    const sheen = g.createRadialGradient(cx - Ro * 0.4, cy - Ro * 0.5, 0, cx - Ro * 0.4, cy - Ro * 0.5, Ro * 1.2)
    sheen.addColorStop(0, "rgba(255,245,220,0.25)")
    sheen.addColorStop(1, "rgba(255,245,220,0)")
    g.fillStyle = sheen
    g.fillRect(cx - Ro, cy - Ro, Ro * 2, Ro * 2)
    g.restore()
    // inner wall of the opening (visible at the top)
    g.save()
    const opening = new Path2D()
    opening.arc(cx, cy, Ri, 0, Math.PI * 2)
    g.clip(opening)
    const wall = new Path2D()
    wall.arc(cx, cy, Ri, 0, Math.PI * 2)
    wall.arc(cx, cy + T, Ri, 0, Math.PI * 2, true)
    g.fillStyle = "#8a5428"
    g.fill(wall, "evenodd")
    g.restore()
    // holes
    for (let i = 0; i < N; i++) {
      const p = holePos(i)
      const hg = g.createRadialGradient(p.x, p.y + rh * 0.35, rh * 0.1, p.x, p.y, rh)
      hg.addColorStop(0, "#1a0d05")
      hg.addColorStop(0.75, "#2c170a")
      hg.addColorStop(1, "#4a2a12")
      g.fillStyle = hg
      g.beginPath()
      g.arc(p.x, p.y, rh, 0, Math.PI * 2)
      g.fill()
      // shadowed top wall, lit lower lip
      g.strokeStyle = "rgba(20,8,0,0.55)"
      g.lineWidth = rh * 0.22
      g.beginPath()
      g.arc(p.x, p.y, rh * 0.9, Math.PI * 1.05, Math.PI * 1.95)
      g.stroke()
      g.strokeStyle = "rgba(255,226,180,0.55)"
      g.lineWidth = rh * 0.12
      g.beginPath()
      g.arc(p.x, p.y, rh * 1.04, Math.PI * 0.15, Math.PI * 0.85)
      g.stroke()
    }
    return c
  }

  /* ---------------- wooden peg ---------------- */
  function drawPegSprite() {
    const size = Math.ceil(rp * 2.6 * dpr)
    const c = document.createElement("canvas")
    c.width = c.height = size
    const g = c.getContext("2d")!
    g.scale(dpr, dpr)
    const o = size / dpr / 2
    const r = rp
    // side of the knob
    g.fillStyle = "#4e2c12"
    g.beginPath()
    g.arc(o, o + r * 0.2, r, 0, Math.PI * 2)
    g.fill()
    // top
    const tg = g.createRadialGradient(o - r * 0.32, o - r * 0.38, 0, o, o, r * 1.15)
    tg.addColorStop(0, "#d39a5c")
    tg.addColorStop(0.45, "#a86b35")
    tg.addColorStop(1, "#6a3c18")
    g.fillStyle = tg
    g.beginPath()
    g.arc(o, o, r, 0, Math.PI * 2)
    g.fill()
    // end-grain rings
    for (let k = 1; k < 5; k++) {
      g.strokeStyle = `rgba(70,35,12,${0.1 + k * 0.015})`
      g.lineWidth = 0.8
      g.beginPath()
      g.arc(o + r * 0.05, o + r * 0.04, r * k * 0.19, 0, Math.PI * 2)
      g.stroke()
    }
    // rim highlight and specular
    g.strokeStyle = "rgba(255,225,180,0.5)"
    g.lineWidth = r * 0.09
    g.beginPath()
    g.arc(o, o, r * 0.93, Math.PI * 1.0, Math.PI * 1.6)
    g.stroke()
    g.strokeStyle = "rgba(40,18,4,0.5)"
    g.lineWidth = r * 0.06
    g.beginPath()
    g.arc(o, o, r * 0.97, Math.PI * 0.1, Math.PI * 0.9)
    g.stroke()
    const sp = g.createRadialGradient(o - r * 0.38, o - r * 0.42, 0, o - r * 0.38, o - r * 0.42, r * 0.45)
    sp.addColorStop(0, "rgba(255,248,230,0.55)")
    sp.addColorStop(1, "rgba(255,248,230,0)")
    g.fillStyle = sp
    g.beginPath()
    g.arc(o - r * 0.38, o - r * 0.42, r * 0.45, 0, Math.PI * 2)
    g.fill()
    return c
  }

  /* ---------------- twisted rope ---------------- */
  function ropeTile(color: RopeColor) {
    let t = ropeTiles.get(color)
    if (t) return t
    const h = Math.max(4, Math.round(rw * dpr))
    const w = Math.max(4, Math.round(rw * 0.9 * dpr))
    const c = document.createElement("canvas")
    c.width = w
    c.height = h
    const g = c.getContext("2d")!
    g.fillStyle = color.groove
    g.fillRect(0, 0, w, h)
    const ang = -1.0 // strand slant
    for (let k = -2; k <= 2; k++) {
      const x = k * w + w / 2
      g.save()
      g.translate(x, h / 2)
      g.rotate(ang)
      const rx = h * 0.78
      const ry = w * 0.44
      const sg = g.createLinearGradient(0, -ry, 0, ry)
      sg.addColorStop(0, color.dark)
      sg.addColorStop(0.3, color.light)
      sg.addColorStop(0.55, color.base)
      sg.addColorStop(1, color.dark)
      g.fillStyle = sg
      g.beginPath()
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      g.fill()
      // fibres
      g.strokeStyle = "rgba(255,255,255,0.22)"
      g.lineWidth = Math.max(0.6, dpr * 0.5)
      for (let f = -2; f <= 2; f++) {
        g.beginPath()
        g.moveTo(-rx * 0.8, f * ry * 0.3)
        g.lineTo(rx * 0.8, f * ry * 0.3 + ry * 0.1)
        g.stroke()
      }
      g.restore()
    }
    t = { canvas: c, pattern: ctx.createPattern(c, "repeat"), w, h }
    ropeTiles.set(color, t)
    return t
  }

  function drawRope(p: Pt, q: Pt, color: RopeColor, alpha: number, lift: number, shadow = true) {
    const dx = q.x - p.x
    const dy = q.y - p.y
    const len = Math.hypot(dx, dy)
    if (len < 1) return
    const tile = ropeTile(color)
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(p.x, p.y)
    ctx.rotate(Math.atan2(dy, dx))
    // soft drop shadow on whatever lies below
    ctx.shadowColor = shadow ? `rgba(45,25,8,${0.42 - lift * 0.15})` : "transparent"
    ctx.shadowBlur = rw * (0.45 + lift * 0.8) * dpr
    ctx.shadowOffsetX = rw * (0.18 + lift * 0.5) * dpr
    ctx.shadowOffsetY = rw * (0.3 + lift * 0.7) * dpr
    ctx.fillStyle = color.groove
    ctx.fillRect(0, -rw / 2, len, rw)
    ctx.shadowColor = "transparent"
    if (tile.pattern) {
      tile.pattern.setTransform(new DOMMatrix().translate(0, -rw / 2).scale(rw / tile.h, rw / tile.h))
      ctx.fillStyle = tile.pattern
      ctx.fillRect(0, -rw / 2, len, rw)
    }
    // round cross-section shading
    const sh = ctx.createLinearGradient(0, -rw / 2, 0, rw / 2)
    sh.addColorStop(0, "rgba(40,20,5,0.45)")
    sh.addColorStop(0.22, "rgba(255,255,255,0.10)")
    sh.addColorStop(0.42, "rgba(255,255,255,0.16)")
    sh.addColorStop(0.7, "rgba(40,20,5,0.06)")
    sh.addColorStop(1, "rgba(40,20,5,0.5)")
    ctx.fillStyle = sh
    ctx.fillRect(0, -rw / 2, len, rw)
    ctx.restore()
  }

  function drawPeg(p: Pt, lift: number, alpha = 1) {
    if (!pegSprite) return
    const off = rp * (0.22 + lift * 0.9)
    const sg = ctx.createRadialGradient(p.x + off * 0.6, p.y + off, 0, p.x + off * 0.6, p.y + off, rp * (1.25 + lift * 0.4))
    sg.addColorStop(0, `rgba(30,14,4,${0.5 - lift * 0.2})`)
    sg.addColorStop(1, "rgba(30,14,4,0)")
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.arc(p.x + off * 0.6, p.y + off, rp * (1.25 + lift * 0.4), 0, Math.PI * 2)
    ctx.fill()
    const s = (pegSprite.width / dpr) * (1 + lift * 0.14)
    ctx.drawImage(pegSprite, p.x - s / 2, p.y - s / 2 - lift * rp * 0.35, s, s)
    ctx.restore()
  }

  function drawNeedle(tip: Pt) {
    const L = Math.min(R * 0.8, 260)
    const w = Math.max(2.2, R * 0.014)
    ctx.save()
    ctx.translate(tip.x, tip.y)
    ctx.rotate(-2.3)
    const body = new Path2D()
    body.moveTo(0, 0)
    body.lineTo(L * 0.12, -w / 2)
    body.lineTo(L, -w / 2)
    body.arc(L, 0, w / 2, -Math.PI / 2, Math.PI / 2)
    body.lineTo(L * 0.12, w / 2)
    body.closePath()
    ctx.save()
    ctx.translate(6, 9)
    ctx.fillStyle = "rgba(40,25,10,0.22)"
    ctx.fill(body)
    ctx.restore()
    const mg = ctx.createLinearGradient(0, -w / 2, 0, w / 2)
    mg.addColorStop(0, "#7c818b")
    mg.addColorStop(0.35, "#f6f8fb")
    mg.addColorStop(1, "#5c616b")
    ctx.fillStyle = mg
    ctx.fill(body)
    // eye
    ctx.fillStyle = "rgba(60,60,70,0.55)"
    ctx.beginPath()
    ctx.ellipse(L * 0.93, 0, L * 0.045, w * 0.18, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  /* ---------------- rules ---------------- */
  const chords = (): Chord[] => ropes.map((r) => (r.state === "on" ? [r.a, r.b] : null))
  const occupied = (h: number) => ropes.some((r) => r.state !== "gone" && (r.a === h || r.b === h))
  const knotCount = () => Object.keys(over).length
  const underOf = (i: number) => {
    for (const k in over) {
      const [p, q] = k.split(",").map(Number)
      if ((p === i || q === i) && over[k] !== i) return true
    }
    return false
  }
  const report = () =>
    hooks.onState({ moves, knots: knotCount(), ropesLeft: ropes.filter((r) => r.state === "on").length, canUndo: history.length > 0 && !solved })

  const endPos = (i: number, e: End): Pt => {
    if (drag && drag.r === i && drag.e === e && drag.moved) return { x: drag.x, y: drag.y }
    const r = ropes[i]
    const home = holePos(e === 0 ? r.a : r.b)
    if (anim && anim.r === i && anim.e === e) {
      const k = easeInOut(Math.min(1, (performance.now() - anim.t0) / anim.dur))
      return { x: anim.from.x + (home.x - anim.from.x) * k, y: anim.from.y + (home.y - anim.from.y) * k - Math.sin(k * Math.PI) * rp * 0.8 }
    }
    return home
  }
  const endLift = (i: number, e: End) => {
    if (drag && drag.r === i && drag.e === e && drag.moved) return 1
    if (anim && anim.r === i && anim.e === e) return 1 - Math.pow(Math.min(1, (performance.now() - anim.t0) / anim.dur), 3) * 0.7
    if (selected && selected.r === i && selected.e === e) return 0.75
    return 0
  }
  const crossPt = (i: number, j: number) => segX(endPos(i, 0), endPos(i, 1), endPos(j, 0), endPos(j, 1))

  const addFx = (kind: Fx["kind"], p: Pt | null, dur = 650) => {
    if (p) fx.push({ kind, x: p.x, y: p.y, t0: performance.now(), dur })
  }

  /** lift every rope with nothing on top of it; when they're gone, look again (one rope leaving can free the next) */
  const settle = () => {
    const free = knotFree(chords(), over)
    const now = performance.now()
    free.forEach((i) => {
      ropes[i].state = "freeing"
      ropes[i].t0 = now
      const p = holePos(ropes[i].a)
      const q = holePos(ropes[i].b)
      burst((p.x + q.x) / 2, (p.y + q.y) / 2, 14, [ropes[i].color.base, ropes[i].color.light, "#ffffff", "#7be07f"], 0.6)
    })
    if (free.length) {
      for (const k of Object.keys(over)) {
        const [p, q] = k.split(",").map(Number)
        if (free.includes(p) || free.includes(q)) delete over[k]
      }
      sfx.free()
    }
    report()
  }

  const busy = () => Boolean(anim) || ropes.some((r) => r.state === "freeing")

  const tryMove = (i: number, e: End, hole: number, from: Pt) => {
    const blockers = knotBlockers(chords(), over, i, e, hole)
    if (blockers.length) {
      // the rope is pinned: it can't be dragged out from under these ropes. Tug, flash the knots, snap back.
      blockers.forEach((b) => addFx("block", crossPt(i, b), 800))
      sfx.block()
      hooks.onBlocked?.()
      anim = { r: i, e, from, t0: performance.now(), dur: 240, move: false, added: [] }
      selected = null
      return
    }
    sfx.place()
    history.push({ ropes: ropes.map((r) => ({ ...r })), over: { ...over }, moves })
    if (history.length > 80) history.shift()
    const res = knotMove(chords(), over, i, e, hole)
    // knots that come undone loosen where they were
    res.removed.forEach((j) => addFx("loose", crossPt(i, j), 700))
    const r = ropes[i]
    if (e === 0) r.a = hole
    else r.b = hole
    over = res.over
    moves++
    anim = { r: i, e, from, t0: performance.now(), dur: 300, move: true, added: res.added }
    selected = null
    if (res.removed.length && !res.added.length) sfx.loose()
    report()
  }

  const burst = (x: number, y: number, n: number, colors: string[], speed = 1) => {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2
      const v = (1.5 + Math.random() * 4) * speed
      confetti.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2 * speed, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, s: 3 + Math.random() * 5, c: colors[k % colors.length], life: 1 })
    }
  }

  const celebrate = () => {
    const cols = ["#ffcf3d", "#ff6a3d", "#6b3bd1", "#39d0ff", "#93ae7f", "#fffaf0"]
    for (let k = 0; k < 140; k++) {
      confetti.push({ x: cx + (Math.random() - 0.5) * R * 2, y: cy - R - Math.random() * R * 0.6, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 3, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, s: 4 + Math.random() * 6, c: cols[k % cols.length], life: 1.6 })
    }
  }

  /* ---------------- input ---------------- */
  const local = (ev: PointerEvent): Pt => {
    const rect = canvas.getBoundingClientRect()
    return { x: ((ev.clientX - rect.left) / rect.width) * W, y: ((ev.clientY - rect.top) / rect.height) * H }
  }
  const pegAt = (p: Pt) => {
    let best: { r: number; e: End; d: number } | null = null
    ropes.forEach((r, i) => {
      if (r.state !== "on") return
      ;([0, 1] as End[]).forEach((e) => {
        const h = holePos(e === 0 ? r.a : r.b)
        const d = Math.hypot(h.x - p.x, h.y - p.y)
        if (d < rp * 1.6 && (!best || d < best.d)) best = { r: i, e, d }
      })
    })
    return best as { r: number; e: End; d: number } | null
  }
  const emptyHoleAt = (p: Pt) => {
    const lim = Math.max(rp * 1.7, ((2 * Math.PI * Rm) / N) * 0.5)
    let best = -1
    let bd = Infinity
    for (let h = 0; h < N; h++) {
      if (occupied(h)) continue
      const q = holePos(h)
      const d = Math.hypot(q.x - p.x, q.y - p.y)
      if (d < lim && d < bd) {
        bd = d
        best = h
      }
    }
    return best
  }

  const onDown = (ev: PointerEvent) => {
    if (solved || busy()) return
    const p = local(ev)
    if (ev.pointerType === "mouse") hover = p
    const peg = pegAt(p)
    if (peg) {
      canvas.setPointerCapture(ev.pointerId)
      drag = { r: peg.r, e: peg.e, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, id: ev.pointerId }
      if (!(selected && selected.r === peg.r && selected.e === peg.e)) sfx.pick()
      selected = { r: peg.r, e: peg.e }
      return
    }
    if (selected) {
      const h = emptyHoleAt(p)
      if (h >= 0) {
        const s = selected
        tryMove(s.r, s.e, h, holePos(s.e === 0 ? ropes[s.r].a : ropes[s.r].b))
      } else selected = null
    }
  }
  const onMove = (ev: PointerEvent) => {
    const p = local(ev)
    if (ev.pointerType === "mouse") hover = p
    if (drag && drag.id === ev.pointerId) {
      drag.x = p.x
      drag.y = p.y
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 8) drag.moved = true
    }
  }
  const onUp = (ev: PointerEvent) => {
    if (!drag || drag.id !== ev.pointerId) return
    const d = drag
    drag = null
    if (!d.moved) return // a tap: the peg stays picked up, waiting for a hole
    const from = { x: d.x, y: d.y }
    const h = emptyHoleAt(from)
    if (h >= 0) tryMove(d.r, d.e, h, from)
    else {
      // fly back home without spending a move
      anim = { r: d.r, e: d.e, from, t0: performance.now(), dur: 220, move: false, added: [] }
      selected = null
    }
  }
  const onLeave = () => {
    hover = null
  }
  canvas.addEventListener("pointerdown", onDown)
  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerup", onUp)
  canvas.addEventListener("pointercancel", onUp)
  canvas.addEventListener("pointerleave", onLeave)

  /* ---------------- drawing the weave ---------------- */
  /** bottom-to-top order that respects as many over/under pairs as possible (knots are cycles, so not all) */
  const stackOrder = (ids: number[]) => {
    const left = ids.slice()
    const out: number[] = []
    while (left.length) {
      let bi = 0
      let bs = Infinity
      left.forEach((i, n) => {
        // how many remaining ropes lie on top of i
        let s = 0
        for (const j of left) if (j !== i && over[pairKey(i, j)] === j) s++
        if (s < bs) {
          bs = s
          bi = n
        }
      })
      out.push(left.splice(bi, 1)[0])
    }
    return out
  }

  const ropeEnds = (i: number, dy = 0): [Pt, Pt] => {
    const p = endPos(i, 0)
    const q = endPos(i, 1)
    return [
      { x: p.x, y: p.y + dy },
      { x: q.x, y: q.y + dy },
    ]
  }

  function drawPin(x: number, y: number, s: number, glow: number) {
    if (glow > 0) {
      ctx.fillStyle = `rgba(230,40,40,${0.22 * glow})`
      ctx.beginPath()
      ctx.arc(x, y, s * 2.4, 0, Math.PI * 2)
      ctx.fill()
    }
    // short steel shaft going into the rope
    ctx.strokeStyle = "rgba(200,205,215,0.95)"
    ctx.lineWidth = Math.max(1, s * 0.32)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + s * 1.1, y + s * 1.3)
    ctx.stroke()
    const g = ctx.createRadialGradient(x - s * 0.35, y - s * 0.4, s * 0.1, x, y, s)
    g.addColorStop(0, "#ff8a7a")
    g.addColorStop(0.5, "#d62828")
    g.addColorStop(1, "#7d0d0d")
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(x, y, s, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "rgba(255,255,255,0.8)"
    ctx.beginPath()
    ctx.arc(x - s * 0.35, y - s * 0.38, s * 0.28, 0, Math.PI * 2)
    ctx.fill()
  }

  /* ---------------- frame ---------------- */
  let raf = 0
  const frame = () => {
    raf = requestAnimationFrame(frame)
    if (destroyed || document.hidden || !bgCache) return
    const now = performance.now()
    // finish animations
    if (anim && now - anim.t0 >= anim.dur) {
      const a = anim
      anim = null
      if (a.move) {
        // the moved rope lands: every rope it swept across now lies on top of it — knots tighten
        a.added.forEach((j) => addFx("tight", crossPt(a.r, j), 620))
        if (a.added.length) sfx.tight()
        settle()
      }
    }
    let goneNow = false
    ropes.forEach((r) => {
      if (r.state === "freeing" && now - r.t0 > 750) {
        r.state = "gone"
        goneNow = true
      }
    })
    if (goneNow) {
      if (!solved && ropes.every((r) => r.state === "gone")) {
        solved = true
        sfx.win()
        celebrate()
        report()
        setTimeout(() => !destroyed && hooks.onSolved(moves), 650)
      } else settle()
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(bgCache, 0, 0)
    if (boardCache) ctx.drawImage(boardCache, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const pulse = 0.5 + 0.5 * Math.sin(now / 260)
    const inHand = drag && drag.moved ? drag.r : -1
    const onBoard = ropes.map((_, i) => i).filter((i) => ropes[i].state === "on" && i !== inHand)
    const order = stackOrder(onBoard)
    const rank = new Map(order.map((i, n) => [i, n]))

    // 1. ropes lying on the board, bottom first
    for (const i of order) {
      const [p, q] = ropeEnds(i)
      drawRope(p, q, ropes[i].color, 1, 0)
    }
    // 2. the weave: at every crossing redraw the ropes there so the one on top really is on top,
    //    and the one underneath disappears beneath it in its shadow
    const crossings: { top: number; under: number; pt: Pt }[] = []
    for (const k in over) {
      const [i, j] = k.split(",").map(Number)
      if (ropes[i].state !== "on" || ropes[j].state !== "on" || i === inHand || j === inHand) continue
      const pt = crossPt(i, j)
      if (!pt) continue
      const top = over[k]
      crossings.push({ top, under: top === i ? j : i, pt })
    }
    for (const c of crossings) {
      // the only pixels to fix are where the lower rope's body meets the top rope: clip to the lower rope,
      // over a length that covers the overlap even for shallow crossings
      const [ua, ub] = ropeEnds(c.under)
      const [ta, tb] = ropeEnds(c.top)
      const uang = Math.atan2(ub.y - ua.y, ub.x - ua.x)
      const sinT = Math.abs(Math.sin(Math.atan2(tb.y - ta.y, tb.x - ta.x) - uang))
      const patchR = Math.min(rw * 3.2, (rw * 0.6) / Math.max(sinT, 0.2) + rw * 0.5)
      const near = order.filter((k) => {
        const [p, q] = ropeEnds(k)
        return distToSeg(c.pt, p, q) < patchR + rw * 0.6
      })
      near.sort((x, y) => rank.get(x)! - rank.get(y)!)
      // the rope on top goes right after the one beneath it (if it isn't already above it)
      const ti = near.indexOf(c.top)
      const ui = near.indexOf(c.under)
      if (ti >= 0 && ui >= 0 && ti < ui) {
        near.splice(ti, 1)
        near.splice(near.indexOf(c.under) + 1, 0, c.top)
      }
      ctx.save()
      ctx.beginPath()
      ctx.arc(c.pt.x, c.pt.y, patchR, 0, Math.PI * 2)
      ctx.clip()
      ctx.save()
      ctx.translate(ua.x, ua.y)
      ctx.rotate(uang)
      ctx.beginPath()
      ctx.rect(-1, -rw * 0.52, Math.hypot(ub.x - ua.x, ub.y - ua.y) + 2, rw * 1.04)
      ctx.restore()
      ctx.clip()
      for (const k of near) {
        const [p, q] = ropeEnds(k)
        if (k === c.top) {
          // the top rope's shadow and a pooled contact shadow fall only on the rope beneath it
          const [a, b] = ropeEnds(c.under)
          const ang = Math.atan2(b.y - a.y, b.x - a.x)
          ctx.save()
          ctx.translate(a.x, a.y)
          ctx.rotate(ang)
          ctx.beginPath()
          ctx.rect(0, -rw / 2, Math.hypot(b.x - a.x, b.y - a.y), rw)
          ctx.restore()
          ctx.save()
          ctx.clip()
          drawRope(p, q, ropes[k].color, 1, 0.35)
          ctx.translate(c.pt.x, c.pt.y)
          ctx.rotate(ang)
          const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, rw * 1.3)
          sg.addColorStop(0, "rgba(35,18,4,0.5)")
          sg.addColorStop(1, "rgba(35,18,4,0)")
          ctx.fillStyle = sg
          ctx.fillRect(-rw * 1.3, -rw * 0.5, rw * 2.6, rw)
          ctx.restore()
          drawRope(p, q, ropes[k].color, 1, 0.35, false)
        } else drawRope(p, q, ropes[k].color, 1, 0, false)
      }
      ctx.restore()
      // second pass over the top rope's own body near the crossing: clears any shadow the lower rope
      // dropped on it in the first pass
      ctx.save()
      ctx.beginPath()
      ctx.arc(c.pt.x, c.pt.y, patchR, 0, Math.PI * 2)
      ctx.clip()
      ctx.save()
      ctx.translate(ta.x, ta.y)
      ctx.rotate(Math.atan2(tb.y - ta.y, tb.x - ta.x))
      ctx.beginPath()
      ctx.rect(-1, -rw * 0.5, Math.hypot(tb.x - ta.x, tb.y - ta.y) + 2, rw)
      ctx.restore()
      ctx.clip()
      for (const k of near) {
        if (k === c.under) continue
        const [p, q] = ropeEnds(k)
        drawRope(p, q, ropes[k].color, 1, 0, false)
      }
      ctx.restore()
    }
    // 3. red pins: on the lower rope right beside each crossing — "this rope is pinned under here"
    const sel = selected ? selected.r : inHand
    const pinS = Math.max(2.3, rw * 0.17)
    for (const c of crossings) {
      const [a, b] = ropeEnds(c.under)
      const [ta, tb] = ropeEnds(c.top)
      const ux = b.x - a.x
      const uy = b.y - a.y
      const ul = Math.hypot(ux, uy) || 1
      const tx = tb.x - ta.x
      const ty = tb.y - ta.y
      const tl = Math.hypot(tx, ty) || 1
      const sin = Math.abs((ux * ty - uy * tx) / (ul * tl))
      const d = (rw * 0.55) / Math.max(0.3, sin) + pinS * 1.1
      // put the pin on the side of the crossing nearer the middle of the lower rope (away from its pegs)
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const dir = (mid.x - c.pt.x) * ux + (mid.y - c.pt.y) * uy >= 0 ? 1 : -1
      const px = c.pt.x + (ux / ul) * d * dir
      const py = c.pt.y + (uy / ul) * d * dir
      const mine = sel === c.under
      drawPin(px, py, pinS * (mine ? 1.45 + pulse * 0.2 : 1), mine ? 0.6 + pulse * 0.4 : 0)
    }
    // 4. ropes lifting away (free: nothing on top of them), glowing green
    for (let i = 0; i < ropes.length; i++) {
      const r = ropes[i]
      if (r.state !== "freeing") continue
      const k = Math.min(1, (now - r.t0) / 750)
      const [p, q] = ropeEnds(i, -k * R * 0.14)
      ctx.save()
      ctx.globalAlpha = 1 - k * k
      ctx.strokeStyle = "rgba(110,230,120,0.55)"
      ctx.lineCap = "round"
      ctx.lineWidth = rw * 1.9
      ctx.shadowColor = "rgba(90,220,110,0.9)"
      ctx.shadowBlur = rw * 1.2 * dpr
      ctx.beginPath()
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(q.x, q.y)
      ctx.stroke()
      ctx.restore()
      drawRope(p, q, r.color, 1 - k * k, k)
    }
    // 5. the rope in hand rides above everything
    if (inHand >= 0) {
      const [p, q] = ropeEnds(inHand)
      drawRope(p, q, ropes[inHand].color, 1, 0.8)
    }
    // 6. knot effects
    for (let k = fx.length - 1; k >= 0; k--) {
      const f = fx[k]
      const t = (now - f.t0) / f.dur
      if (t >= 1) {
        fx.splice(k, 1)
        continue
      }
      ctx.save()
      if (f.kind === "tight") {
        // a ring cinching in on the new knot
        const rr = rw * (2.6 - 1.9 * easeInOut(t))
        ctx.strokeStyle = `rgba(214,40,40,${0.9 * (1 - t)})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(f.x, f.y, rr, 0, Math.PI * 2)
        ctx.stroke()
        ctx.strokeStyle = `rgba(255,220,200,${0.6 * (1 - t)})`
        ctx.lineWidth = 1.5
        for (let s = 0; s < 4; s++) {
          const a = (s / 4) * Math.PI * 2 + t * 2
          ctx.beginPath()
          ctx.moveTo(f.x + Math.cos(a) * rr * 1.35, f.y + Math.sin(a) * rr * 1.35)
          ctx.lineTo(f.x + Math.cos(a) * rr * 1.05, f.y + Math.sin(a) * rr * 1.05)
          ctx.stroke()
        }
      } else if (f.kind === "loose") {
        const rr = rw * (0.7 + 2.2 * t)
        ctx.strokeStyle = `rgba(80,200,95,${0.85 * (1 - t)})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(f.x, f.y, rr, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        const on = Math.floor(t * 6) % 2 === 0
        ctx.strokeStyle = `rgba(214,40,40,${on ? 0.95 : 0.35})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(f.x, f.y, rw * 1.3, 0, Math.PI * 2)
        ctx.stroke()
        const s = rw * 0.5
        ctx.beginPath()
        ctx.moveTo(f.x - s, f.y - s)
        ctx.lineTo(f.x + s, f.y + s)
        ctx.moveTo(f.x + s, f.y - s)
        ctx.lineTo(f.x - s, f.y + s)
        ctx.stroke()
      }
      ctx.restore()
    }
    // 7. pegs
    const lifted: { i: number; e: End }[] = []
    for (let i = 0; i < ropes.length; i++) {
      const r = ropes[i]
      if (r.state === "gone") continue
      const fade = r.state === "freeing" ? Math.min(1, (now - r.t0) / 750) : 0
      for (const e of [0, 1] as End[]) {
        const l = endLift(i, e)
        if (l > 0 && r.state === "on") {
          lifted.push({ i, e })
          continue
        }
        const p = endPos(i, e)
        if (r.state === "freeing") {
          ctx.strokeStyle = `rgba(90,220,110,${0.9 * (1 - fade)})`
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.arc(p.x, p.y - fade * R * 0.14, rp * 1.25, 0, Math.PI * 2)
          ctx.stroke()
        }
        drawPeg({ x: p.x, y: p.y - fade * R * 0.14 }, fade, 1 - fade * fade)
      }
    }
    for (const { i, e } of lifted) {
      const p = endPos(i, e)
      const l = endLift(i, e)
      if (selected && selected.r === i && selected.e === e && !(drag && drag.moved)) {
        // target ring around the picked-up peg: red while the rope is pinned under something
        const pinned = underOf(i)
        ctx.save()
        ctx.strokeStyle = pinned ? `rgba(230,90,60,${0.65 + pulse * 0.35})` : `rgba(80,210,90,${0.65 + pulse * 0.35})`
        ctx.lineWidth = 2.5
        ctx.setLineDash([6, 5])
        ctx.lineDashOffset = -now / 40
        ctx.beginPath()
        ctx.arc(p.x, p.y - l * rp * 0.35, rp * 1.35, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      drawPeg(p, l)
    }
    // 8. empty holes while a peg is in hand: warm glow where it can go, a red ring where the knot won't let it
    const hand = drag && drag.moved ? { r: drag.r, e: drag.e } : selected
    if (hand && ropes[hand.r]?.state === "on") {
      const ch = chords()
      for (let h = 0; h < N; h++) {
        if (occupied(h)) continue
        const q = holePos(h)
        const ok = knotBlockers(ch, over, hand.r, hand.e, h).length === 0
        ctx.save()
        if (ok) {
          ctx.strokeStyle = `rgba(255,236,170,${0.45 + pulse * 0.45})`
          ctx.lineWidth = 2.5
        } else {
          ctx.strokeStyle = "rgba(200,50,40,0.6)"
          ctx.lineWidth = 2
          ctx.setLineDash([3, 3])
        }
        ctx.beginPath()
        ctx.arc(q.x, q.y, rh * 1.3, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    }
    // confetti
    for (let k = confetti.length - 1; k >= 0; k--) {
      const c = confetti[k]
      c.x += c.vx
      c.y += c.vy
      c.vy += 0.12
      c.vx *= 0.99
      c.rot += c.vr
      c.life -= 0.012
      if (c.life <= 0 || c.y > H + 20) {
        confetti.splice(k, 1)
        continue
      }
      ctx.save()
      ctx.globalAlpha = Math.min(1, c.life)
      ctx.translate(c.x, c.y)
      ctx.rotate(c.rot)
      ctx.fillStyle = c.c
      ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2)
      ctx.restore()
    }
    // the needle: follows the mouse, or points at the peg in hand on touch screens
    let tip: Pt | null = null
    if (drag && drag.moved) tip = { x: drag.x, y: drag.y }
    else if (hover) tip = hover
    else if (selected) {
      const p = endPos(selected.r, selected.e)
      tip = { x: p.x, y: p.y - rp * 0.3 }
    }
    if (tip && !solved) drawNeedle(tip)
    canvas.style.cursor = hover && !solved ? "none" : "default"
  }

  /* ---------------- api ---------------- */
  const load = (li: number) => {
    levelIndex = Math.max(0, Math.min(KNOTS_LEVELS.length - 1, li))
    const L = KNOTS_LEVELS[levelIndex]
    N = L.holes
    const colors = levelColors(levelIndex, L.ropes.length)
    ropes = L.ropes.map(([a, b], i) => ({ a, b, color: colors[i], state: "on" as const, t0: 0 }))
    over = levelOverMap(L)
    moves = 0
    history = []
    selected = null
    drag = null
    anim = null
    solved = false
    fx.length = 0
    confetti.length = 0
    layout()
    report()
  }

  const ro = new ResizeObserver(() => {
    if (!destroyed) layout()
  })
  ro.observe(canvas)
  raf = requestAnimationFrame(frame)

  return {
    load,
    restart: () => load(levelIndex),
    undo: () => {
      if (solved || busy()) return
      const h = history.pop()
      if (!h) return
      ropes = h.ropes
      over = h.over
      moves = h.moves
      selected = null
      fx.length = 0
      report()
    },
    destroy: () => {
      destroyed = true
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener("pointerdown", onDown)
      canvas.removeEventListener("pointermove", onMove)
      canvas.removeEventListener("pointerup", onUp)
      canvas.removeEventListener("pointercancel", onUp)
      canvas.removeEventListener("pointerleave", onLeave)
      actx?.close().catch(() => {})
    },
  }
}
