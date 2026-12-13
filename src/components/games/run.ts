import * as THREE from "three"
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js"
import type { GameEngine, GameHooks } from "./GameShell"
import {
  adaptiveQuality,
  warmFoliage,
  canvasTexture,
  cloneNamed,
  detectQuality,
  disposeScene,
  fetchAll,
  makePost,
  makeRenderer,
  parseGLB,
  parseHDR,
  Particles,
  readBest,
  runLoop,
  seeded,
  Sfx,
  softDot,
  watchResize,
  writeBest,
} from "./three-kit"

/**
 * Ali Run: three-lane endless runner down a city avenue at sunset.
 * The runner (a rigged, animated character) stays near z = 0 and the city scrolls toward the camera (+z).
 * Models: Quaternius Ultimate Animated Character Pack, Kenney City / Car / Platformer kits (all CC0).
 */

const LANE_W = 2.4
const ROAD_HALF = LANE_W * 1.5 + 0.6
const WALK_W = 3.4
const SPAWN_Z = -95
const BEST_KEY = "alirun-best"
const GRAVITY = -32
const JUMP_V = 11.2
const SLIDE_TIME = 0.8
const BLOCK_LEN = 170

type ObKind = "low" | "high" | "block"
interface Obstacle {
  kind: ObKind
  lane: number
  mesh: THREE.Object3D
  z: number
  depth: number
  active: boolean
}
interface Coin {
  mesh: THREE.Object3D
  lane: number
  z: number
  y: number
  active: boolean
  fly: boolean
  x: number
}
interface Power {
  kind: "magnet" | "shield"
  mesh: THREE.Object3D
  lane: number
  z: number
  active: boolean
}

export interface RunText {
  magnet: string
  shield: string
  shieldSaved: string
}

export function createRun(mount: HTMLDivElement, hooks: GameHooks, text: RunText): GameEngine {
  const quality = detectQuality()
  const renderer = makeRenderer(mount, quality)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(58, mount.clientWidth / Math.max(1, mount.clientHeight), 0.3, 420)

  const FOG = "#f2907a"
  scene.background = canvasTexture(8, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, "#1c1650")
    grad.addColorStop(0.35, "#5a2a82")
    grad.addColorStop(0.62, "#d4558c")
    grad.addColorStop(0.82, "#ff9a6b")
    grad.addColorStop(1, "#ffd39a")
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  })
  scene.fog = new THREE.Fog(FOG, 45, 200)

  const hemi = new THREE.HemisphereLight("#ffc3a6", "#5a3a7b", 1.0)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight("#ffb27a", 2.6)
  sun.position.set(-14, 22, -60)
  sun.target.position.set(0, 0, -10)
  sun.castShadow = true
  const sm = quality === "high" ? 2048 : quality === "medium" ? 1536 : 1024
  sun.shadow.mapSize.set(sm, sm)
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.03
  const sc = sun.shadow.camera
  sc.left = -22
  sc.right = 22
  sc.top = 40
  sc.bottom = -40
  sc.near = 10
  sc.far = 140
  scene.add(sun, sun.target)
  const fill = new THREE.DirectionalLight("#b9c2ff", 1.5)
  fill.position.set(6, 10, 14)
  scene.add(fill)

  const post = makePost(renderer, scene, camera, quality, {
    ao: { radius: 1.2, intensity: 2.2, falloff: 1, color: "#2a1440" },
    bloom: { intensity: 0.9, threshold: 0.78, radius: 0.7 },
    vignette: 0.5,
    saturation: 0.12,
    contrast: 0.08,
  })

  // Sun disc + glow at the end of the avenue
  const sunDisc = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: canvasTexture(256, 256, (g, w, h) => {
        const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
        grad.addColorStop(0, "#fff6d8")
        grad.addColorStop(0.32, "#ffd07a")
        grad.addColorStop(0.36, "rgba(255,150,90,0.55)")
        grad.addColorStop(1, "rgba(255,90,120,0)")
        g.fillStyle = grad
        g.fillRect(0, 0, w, h)
      }),
      fog: false,
      depthWrite: false,
      transparent: true,
    }),
  )
  sunDisc.scale.set(150, 150, 1)
  sunDisc.position.set(0, 26, -330)
  scene.add(sunDisc)

  const sfx = new Sfx()
  const rand = seeded(2026)
  const abort = new AbortController()
  let disposed = false
  let ready = false

  // Scrolling ground textures
  const roadTex = canvasTexture(512, 1024, (g, w, h) => {
    g.fillStyle = "#575067"
    g.fillRect(0, 0, w, h)
    const r = seeded(3)
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.09)"
      g.fillRect(r() * w, r() * h, 2, 2)
    }
    const lane = w / 3
    g.fillStyle = "#f6f1e7"
    for (const x of [lane, lane * 2]) for (let y = 0; y < h; y += 256) g.fillRect(x - 5, y + 40, 10, 150)
    g.fillStyle = "#ffcf4a"
    g.fillRect(8, 0, 10, h)
    g.fillRect(w - 18, 0, 10, h)
  })
  roadTex.wrapT = THREE.RepeatWrapping
  roadTex.repeat.set(1, 10)
  const walkTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#cdb8b0"
    g.fillRect(0, 0, w, h)
    const r = seeded(5)
    for (let x = 0; x < 4; x++)
      for (let y = 0; y < 4; y++) {
        const s = 0.9 + r() * 0.14
        g.fillStyle = `rgb(${Math.round(222 * s)},${Math.round(205 * s)},${Math.round(196 * s)})`
        g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60)
      }
  })
  walkTex.wrapS = walkTex.wrapT = THREE.RepeatWrapping
  walkTex.repeat.set(1.5, 70)

  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 260), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.78, metalness: 0.05 }))
  road.rotation.x = -Math.PI / 2
  road.position.z = -100
  road.receiveShadow = true
  scene.add(road)
  for (const s of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(WALK_W, 0.22, 260), new THREE.MeshStandardMaterial({ map: walkTex, roughness: 0.9 }))
    walk.position.set(s * (ROAD_HALF + WALK_W / 2), 0.11, -100)
    walk.receiveShadow = true
    scene.add(walk)
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.24, 260), new THREE.MeshStandardMaterial({ color: "#efe6de", roughness: 0.7 }))
    curb.position.set(s * (ROAD_HALF + 0.12), 0.12, -100)
    curb.receiveShadow = true
    scene.add(curb)
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: "#6b4a6e", roughness: 1 }))
  back.rotation.x = -Math.PI / 2
  back.position.set(0, -0.02, -120)
  back.receiveShadow = true
  scene.add(back)

  // World state
  const scrollers: THREE.Object3D[] = [] // buildings, lights, trees: recycle when behind the camera
  const obstacles: Obstacle[] = []
  const coins: Coin[] = []
  const powers: Power[] = []
  let runner: THREE.Object3D | null = null
  let mixer: THREE.AnimationMixer | null = null
  const actions: Record<string, THREE.AnimationAction> = {}
  let current: THREE.AnimationAction | null = null
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 32, 20),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.5); vec3 c = mix(vec3(0.25,0.8,1.0), vec3(1.0,0.4,0.9), 0.5+0.5*sin(uTime*3.0)); gl_FragColor = vec4(c*1.6, f*0.85); }`,
    }),
  )
  shieldMesh.visible = false
  scene.add(shieldMesh)

  const sparkles = new Particles(220, softDot("#ffffff"), "#ffd76a", { gravity: -5, drag: 1.4, grow: 0.7, additive: true })
  const puffs = new Particles(80, softDot("#ffffff"), "#f2d9cc", { gravity: 0.4, drag: 2.5, grow: 2.4, opacity: 0.5 })
  const lines = new Particles(120, softDot("#ffffff"), "#ffffff", { gravity: 0, drag: 0, grow: 1, additive: true, opacity: 0.45 })
  scene.add(sparkles.points, puffs.points, lines.points)

  function fitHeight(o: THREE.Object3D, h: number) {
    const b = new THREE.Box3().setFromObject(o)
    o.scale.multiplyScalar(h / Math.max(0.001, b.max.y - b.min.y))
  }
  function fitLength(o: THREE.Object3D, l: number) {
    const b = new THREE.Box3().setFromObject(o)
    const s = b.getSize(new THREE.Vector3())
    o.scale.multiplyScalar(l / Math.max(0.001, Math.max(s.x, s.z)))
  }
  function sizeOf(o: THREE.Object3D) {
    return new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3())
  }
  const glowTex = softDot("#ffffff")
  function glow(color: string, size: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
    s.scale.set(size, size, 1)
    return s
  }

  function buildCity(pack: THREE.Object3D) {
    const tall = ["building-skyscraper-a", "building-skyscraper-b", "building-skyscraper-c", "building-skyscraper-d", "building-skyscraper-e"]
    const mid = ["building-a", "building-b", "building-c", "building-d", "building-e", "building-f", "building-g", "building-h", "building-i", "building-j", "building-k", "building-l", "building-m", "building-n"]
    for (const side of [-1, 1]) {
      let z = 12
      const row: THREE.Object3D[] = []
      while (z > -BLOCK_LEN - 40) {
        const isTall = rand() < 0.35
        const name = isTall ? tall[Math.floor(rand() * tall.length)] : mid[Math.floor(rand() * mid.length)]
        const b = cloneNamed(pack, name)
        fitHeight(b, isTall ? 22 + rand() * 16 : 9 + rand() * 7)
        const s = sizeOf(b)
        // buildings face the street
        b.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
        const depth = s.z
        const width = s.x
        b.position.set(side * (ROAD_HALF + WALK_W + depth / 2 + 0.2), 0, z - width / 2)
        scene.add(b)
        scrollers.push(b)
        row.push(b)
        z -= width + 0.4
      }
      row.forEach((b) => (b.userData.loop = 12 - z))
    }
    // Street lights with warm glowing lamps
    for (let i = 0; i < 12; i++) {
      for (const side of [-1, 1]) {
        const l = cloneNamed(pack, "light-curved")
        fitHeight(l, 5.2)
        l.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2
        const z = 8 - i * 14 - (side > 0 ? 7 : 0)
        l.position.set(side * (ROAD_HALF + 0.6), 0.22, z)
        const lamp = glow("#ffcf8a", 2.6)
        const s = sizeOf(l)
        lamp.position.set(-side * (s.x - 0.4), 5.0, 0)
        lamp.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0)
        const holder = new THREE.Group()
        holder.position.copy(l.position)
        l.position.set(0, 0.22, 0)
        holder.add(l)
        const bulb = glow("#fff1cf", 1.1)
        lamp.position.set(-side * Math.max(0.6, s.x - 0.5), 4.95, 0)
        bulb.position.copy(lamp.position)
        holder.add(lamp, bulb)
        holder.userData.loop = 12 * 14
        scene.add(holder)
        scrollers.push(holder)
      }
    }
    // Trees in planters along the sidewalk
    for (let i = 0; i < 10; i++) {
      for (const side of [-1, 1]) {
        const t = cloneNamed(pack, "tree_oak")
        fitHeight(t, 4.2 + rand() * 1.2)
        t.position.set(side * (ROAD_HALF + WALK_W - 0.9), 0.22, -3 - i * 14 - (side > 0 ? 3.5 : 10))
        t.rotation.y = rand() * 6
        t.userData.loop = 10 * 14
        scene.add(t)
        scrollers.push(t)
      }
    }
    // Far skyline silhouettes beyond the end of the avenue
    const far = ["low-detail-building-a", "low-detail-building-c", "low-detail-building-e", "low-detail-building-wide-a", "building-skyscraper-c", "building-skyscraper-e"]
    for (let i = 0; i < 26; i++) {
      const b = cloneNamed(pack, far[i % far.length], { cast: false, receive: false })
      fitHeight(b, 18 + rand() * 40)
      const x = (rand() - 0.5) * 220
      if (Math.abs(x) < 14) continue
      b.position.set(x, 0, -200 - rand() * 60)
      b.rotation.y = rand() * Math.PI
      scene.add(b)
    }
  }

  function buildPools(pack: THREE.Object3D) {
    // low: construction barriers to jump over
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group()
      const b = cloneNamed(pack, i % 2 ? "barrierWhite" : "barrierRed")
      const inner = new THREE.Group()
      inner.add(b)
      const s0 = sizeOf(b)
      if (s0.z > s0.x) b.rotation.y = Math.PI / 2
      const s = sizeOf(inner)
      // stretch the race barrier across one lane, knee height
      inner.scale.set((LANE_W - 0.2) / s.x, 0.95 / s.y, Math.min(0.6, s.z * (0.95 / s.y)) / s.z)
      const c = new THREE.Box3().setFromObject(inner).getCenter(new THREE.Vector3())
      inner.position.set(-c.x, 0, -c.z)
      g.add(inner)
      const lamp = glow("#ff8a3d", 0.8)
      lamp.position.set(0, 1.12, 0)
      g.add(lamp)
      g.visible = false
      scene.add(g)
      obstacles.push({ kind: "low", lane: 0, mesh: g, z: 0, depth: 0.9, active: false })
    }
    // high: a glowing gate bar to slide under
    const stripe = canvasTexture(256, 32, (g2, w, h) => {
      for (let x = -h; x < w; x += 32) {
        g2.fillStyle = "#ffcf3d"
        g2.beginPath()
        g2.moveTo(x, h)
        g2.lineTo(x + h, 0)
        g2.lineTo(x + h + 16, 0)
        g2.lineTo(x + 16, h)
        g2.fill()
      }
    })
    const stripeMat = new THREE.MeshStandardMaterial({ map: stripe, color: "#ffffff", roughness: 0.4, emissive: "#3a1d00", emissiveIntensity: 0.4 })
    stripeMat.map!.colorSpace = THREE.SRGBColorSpace
    const barBase = new THREE.MeshStandardMaterial({ color: "#15121f", roughness: 0.5, metalness: 0.4 })
    const neon = new THREE.MeshStandardMaterial({ color: "#ff3d9a", emissive: "#ff3d9a", emissiveIntensity: 3.2 })
    for (let i = 0; i < 8; i++) {
      const g = new THREE.Group()
      const bar = new THREE.Mesh(new THREE.BoxGeometry(LANE_W - 0.1, 0.55, 0.32), [barBase, barBase, barBase, barBase, stripeMat, stripeMat])
      bar.position.y = 1.72
      bar.castShadow = true
      g.add(bar)
      const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, LANE_W - 0.3, 4, 8), neon)
      tube.rotation.z = Math.PI / 2
      tube.position.set(0, 1.42, 0.17)
      g.add(tube)
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.0, 10), barBase)
        post.position.set(sx * (LANE_W / 2 - 0.08), 1.0, 0)
        post.castShadow = true
        g.add(post)
      }
      const halo = glow("#ff3d9a", 2.2)
      halo.position.set(0, 1.42, 0.25)
      halo.scale.set(LANE_W * 1.3, 0.9, 1)
      g.add(halo)
      g.visible = false
      scene.add(g)
      obstacles.push({ kind: "high", lane: 0, mesh: g, z: 0, depth: 0.5, active: false })
    }
    // block: parked vehicles you must steer around
    const cars = ["taxi", "van", "delivery", "police", "sedan", "truck"]
    for (let i = 0; i < 10; i++) {
      const name = cars[i % cars.length]
      const g = new THREE.Group()
      const c = cloneNamed(pack, name)
      fitLength(c, name === "truck" || name === "van" || name === "delivery" ? 5 : 4.3)
      g.add(c)
      if (name === "police") {
        const red = glow("#ff2040", 1.3)
        const blue = glow("#2a6bff", 1.3)
        const h = sizeOf(c).y
        red.position.set(-0.35, h + 0.05, 0)
        blue.position.set(0.35, h + 0.05, 0)
        red.name = "sirenA"
        blue.name = "sirenB"
        g.add(red, blue)
      }
      // headlights facing the runner
      const hl = sizeOf(c)
      for (const sx of [-1, 1]) {
        const h = glow("#fff4d6", 0.45)
        h.position.set(sx * hl.x * 0.3, hl.y * 0.3, hl.z / 2 + 0.08)
        g.add(h)
      }
      g.visible = false
      scene.add(g)
      obstacles.push({ kind: "block", lane: 0, mesh: g, z: 0, depth: sizeOf(c).z, active: false })
    }
    // coins
    for (let i = 0; i < 46; i++) {
      const c = cloneNamed(pack, "p_coin-gold")
      fitHeight(c, 0.72)
      c.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh) {
          const mat = (m.material as THREE.MeshStandardMaterial).clone()
          mat.emissive = new THREE.Color("#ffb21a")
          mat.emissiveIntensity = 0.55
          mat.metalness = 0.6
          mat.roughness = 0.3
          m.material = mat
          m.castShadow = false
        }
      })
      const g = new THREE.Group()
      const b = new THREE.Box3().setFromObject(c)
      c.position.y = -(b.min.y + b.max.y) / 2
      g.add(c)
      g.visible = false
      scene.add(g)
      coins.push({ mesh: g, lane: 0, z: 0, y: 1, active: false, fly: false, x: 0 })
    }
    // power-ups
    ;(["magnet", "shield"] as const).forEach((kind) => {
      for (let i = 0; i < 2; i++) {
        const g = new THREE.Group()
        const m = cloneNamed(pack, kind === "magnet" ? "p_star" : "p_heart")
        fitHeight(m, 1.0)
        m.traverse((o) => {
          const mm = o as THREE.Mesh
          if (mm.isMesh) {
            const mat = (mm.material as THREE.MeshStandardMaterial).clone()
            mat.emissive = new THREE.Color(kind === "magnet" ? "#ffcc33" : "#ff4d8d")
            mat.emissiveIntensity = 0.8
            mm.material = mat
          }
        })
        const b = new THREE.Box3().setFromObject(m)
        m.position.y = -(b.min.y + b.max.y) / 2
        g.add(m)
        const h = glow(kind === "magnet" ? "#ffd04a" : "#ff5aa0", 2.4)
        g.add(h)
        g.visible = false
        scene.add(g)
        powers.push({ kind, mesh: g, lane: 0, z: 0, active: false })
      }
    })
  }

  function buildRunner(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }) {
    const model = SkeletonUtils.clone(gltf.scene)
    // Outfit evoking Ali: black hoodie, dark denim, black hair
    const tint: Record<string, [string, number]> = {
      Shirt: ["#1b1a22", 0.75],
      Pants: ["#2c3550", 0.8],
      Hair: ["#121015", 0.6],
      Belt: ["#3a2f2a", 0.6],
      Skin: ["#d8a27c", 0.7],
    }
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh
      if (!m.isMesh) return
      m.castShadow = true
      m.receiveShadow = true
      m.frustumCulled = false
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      m.material = mats.map((mat) => {
        const n = (mat as THREE.MeshStandardMaterial).clone()
        const t = tint[n.name]
        if (t) {
          n.color = new THREE.Color(t[0])
          n.roughness = t[1]
        }
        n.metalness = 0
        return n
      }) as unknown as THREE.Material
      if (Array.isArray(m.material) && m.material.length === 1) m.material = m.material[0]
    })
    fitHeight(model, 1.85)
    const holder = new THREE.Group()
    holder.add(model)
    scene.add(holder)
    runner = holder
    mixer = new THREE.AnimationMixer(model)
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip)
    ;["Jump", "Death", "Roll"].forEach((n) => {
      const a = actions[n]
      if (!a) return
      a.setLoop(THREE.LoopOnce, 1)
      a.clampWhenFinished = true
    })
    play("Idle", 0)
  }

  function play(name: string, fade = 0.15, timeScale = 1) {
    const a = actions[name]
    if (!a) return
    a.reset()
    a.setEffectiveTimeScale(timeScale)
    a.setEffectiveWeight(1)
    if (current && current !== a) a.crossFadeFrom(current, fade, false)
    a.play()
    current = a
  }

  // --- Load --------------------------------------------------------------------------
  ;(async () => {
    try {
      const [worldBuf, runnerBuf, hdrBuf] = await fetchAll(["/games/run/world.glb", "/games/run/runner.glb", "/games/run/sunset.hdr"], (p) => hooks.onProgress(p * 0.92), abort.signal)
      if (disposed) return
      const [pack, who] = await Promise.all([parseGLB(worldBuf), parseGLB(runnerBuf)])
      warmFoliage(pack.scene)
      scene.environment = parseHDR(hdrBuf, renderer)
      scene.environmentIntensity = 0.5
      buildCity(pack.scene)
      buildPools(pack.scene)
      buildRunner(who)
      ready = true
      hooks.onProgress(1)
      hooks.onReady()
    } catch (e) {
      if (!disposed) hooks.onError(e instanceof Error ? e.message : "Could not load the game")
    }
  })()

  // --- Game state -----------------------------------------------------------------------
  let playing = false
  let paused = false
  let dead = false
  let deadT = 0
  let speed = 14
  let dist = 0
  let coinCount = 0
  let lane = 0
  let px = 0
  let py = 0
  let vy = 0
  let slideT = 0
  let nextSpawn = 0
  let nextPower = 0
  let runT = 0
  let hudT = 0
  let introT = 0
  let magnetT = 0
  let shield = false
  let invulnT = 0
  let toast = ""
  let toastT = 0
  let tAll = 0

  const laneX = (l: number) => l * LANE_W
  const score = () => Math.floor(dist) + coinCount * 10

  const clearWorld = () => {
    obstacles.forEach((o) => {
      o.active = false
      o.mesh.visible = false
    })
    coins.forEach((c) => {
      c.active = false
      c.mesh.visible = false
    })
    powers.forEach((p) => {
      p.active = false
      p.mesh.visible = false
    })
  }

  const place = (kind: ObKind, l: number, z: number) => {
    const free = obstacles.filter((q) => !q.active && q.kind === kind)
    const o = free[Math.floor(Math.random() * free.length)]
    if (!o) return
    o.active = true
    o.lane = l
    o.z = z
    o.mesh.visible = true
    o.mesh.position.set(laneX(l), 0, z)
  }

  const coinRow = (l: number, z: number, n: number, arc = false) => {
    for (let i = 0; i < n; i++) {
      const c = coins.find((q) => !q.active)
      if (!c) return
      c.active = true
      c.fly = false
      c.lane = l
      c.x = laneX(l)
      c.z = z - i * 1.7
      c.y = arc ? 1.0 + Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 1.6 : 1.0
      c.mesh.visible = true
      c.mesh.position.set(c.x, c.y, c.z)
    }
  }

  const spawnRow = (z: number) => {
    const lanes = [-1, 0, 1]
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[lanes[i], lanes[j]] = [lanes[j], lanes[i]]
    }
    const difficulty = Math.min(1, dist / 1600)
    const count = Math.random() < 0.35 + difficulty * 0.4 ? 2 : 1
    const used = lanes.slice(0, count)
    const freeLane = lanes[count]
    used.forEach((l, i) => {
      const r = Math.random()
      // at most one vehicle per row keeps a lane always open
      const kind: ObKind = i === 0 && r < 0.4 ? "block" : r < 0.7 ? "low" : "high"
      place(kind, l, z)
      if (kind === "low" && Math.random() < 0.55) coinRow(l, z + 2.6, 5, true)
    })
    if (Math.random() < 0.7) coinRow(freeLane, z + 3, 6)
    if (nextPower <= 0) {
      const p = powers.filter((q) => !q.active)[Math.floor(Math.random() * 2)]
      if (p) {
        p.active = true
        p.lane = freeLane
        p.z = z - 9
        p.mesh.visible = true
        p.mesh.position.set(laneX(freeLane), 1.2, p.z)
        nextPower = 420 + Math.random() * 300
      }
    }
  }

  const resetRunner = () => {
    lane = 0
    px = 0
    py = 0
    vy = 0
    slideT = 0
    if (runner) {
      runner.position.set(0, 0, 0)
      runner.rotation.set(0, Math.PI, 0)
    }
  }

  const jump = () => {
    if (py <= 0.001 && !dead && playing) {
      vy = JUMP_V
      slideT = 0
      const air = (2 * JUMP_V) / -GRAVITY
      const clip = actions.Jump?.getClip()
      play("Jump", 0.08, clip ? Math.max(1, (clip.duration * 0.85) / air) : 1)
    }
  }
  const slide = () => {
    if (dead || !playing) return
    if (py > 0.001) vy = Math.min(vy, -18)
    slideT = SLIDE_TIME
    const clip = actions.Roll?.getClip()
    play("Roll", 0.08, clip ? clip.duration / SLIDE_TIME : 1)
  }
  const move = (d: number) => {
    if (dead || !playing) return
    lane = Math.max(-1, Math.min(1, lane + d))
  }
  const say = (s: string) => {
    toast = s
    toastT = 1.6
  }

  const camPos = new THREE.Vector3(0, 1.8, -4.2)
  const camLook = new THREE.Vector3(0, 1.3, 0)
  const adapt = adaptiveQuality(renderer, post, mount)

  const scrollWorld = (d: number) => {
    roadTex.offset.y += d / (260 / roadTex.repeat.y)
    walkTex.offset.y += d / (260 / walkTex.repeat.y)
    for (const o of scrollers) {
      o.position.z += d
      if (o.position.z > 20) o.position.z -= o.userData.loop as number
    }
  }

  const frame = (dt: number) => {
    tAll += dt
    const t = tAll
    const live = playing && !paused
    if (!ready) {
      camera.position.set(0, 2, 6)
      camera.lookAt(0, 1.5, -20)
      post.render(dt)
      return
    }

    if (live && !dead) {
      runT += dt
      speed = Math.min(34, 14 + runT * 0.3)
      const d = speed * dt
      dist += d
      introT = Math.min(1, introT + dt * 1.4)
      px = THREE.MathUtils.lerp(px, laneX(lane), 1 - Math.exp(-14 * dt))
      vy += GRAVITY * dt
      const wasAir = py > 0
      py = Math.max(0, py + vy * dt)
      if (py === 0) {
        if (wasAir && vy < -4) {
          for (let k = 0; k < 6; k++) puffs.emit(px + (Math.random() - 0.5) * 0.6, 0.15, 0.2, (Math.random() - 0.5) * 2, 0.4, 1 + Math.random(), 0.6, 0.5)
          if (slideT <= 0) play("Run", 0.12, 1 + (speed - 14) / 40)
        }
        vy = 0
      }
      if (slideT > 0) {
        slideT -= dt
        if (slideT <= 0 && py === 0) play("Run", 0.12, 1 + (speed - 14) / 40)
      }
      if (current === actions.Run) current.setEffectiveTimeScale(1 + (speed - 14) / 40)
      scrollWorld(d)

      nextSpawn -= d
      nextPower -= d
      if (nextSpawn <= 0) {
        spawnRow(SPAWN_Z)
        nextSpawn = Math.max(15, 27 - runT * 0.25) + Math.random() * 8
      }

      if (invulnT > 0) invulnT -= dt
      const sliding = slideT > 0
      const top = py + (sliding ? 0.9 : 1.9)
      for (const o of obstacles) {
        if (!o.active) continue
        o.z += d
        o.mesh.position.z = o.z
        if (o.mesh.getObjectByName("sirenA")) {
          const on = Math.sin(t * 14) > 0
          o.mesh.getObjectByName("sirenA")!.visible = on
          o.mesh.getObjectByName("sirenB")!.visible = !on
        }
        if (o.z > 12) {
          o.active = false
          o.mesh.visible = false
          continue
        }
        if (invulnT <= 0 && Math.abs(o.z) < o.depth / 2 + 0.3 && Math.abs(laneX(o.lane) - px) < LANE_W / 2 - 0.2) {
          let hit = false
          if (o.kind === "block") hit = true
          else if (o.kind === "low") hit = py < 0.95
          else hit = top > 1.42
          if (hit) {
            if (shield) {
              shield = false
              invulnT = 1.2
              say(text.shieldSaved)
              sfx.thump(0.08)
            } else {
              dead = true
              deadT = 0
              play("Death", 0.1)
              sfx.thump()
            }
          }
        }
      }
      const reach = magnetT > 0 ? 9 : 0
      for (const c of coins) {
        if (!c.active) continue
        c.z += d
        if (reach && Math.abs(c.z) < reach && c.z < 2) c.fly = true
        if (c.fly) {
          c.x = THREE.MathUtils.lerp(c.x, px, 1 - Math.exp(-12 * dt))
          c.y = THREE.MathUtils.lerp(c.y, py + 1.1, 1 - Math.exp(-12 * dt))
          c.z = THREE.MathUtils.lerp(c.z, 0, 1 - Math.exp(-10 * dt))
        }
        c.mesh.position.set(c.x, c.y + Math.sin(t * 4 + c.z) * 0.06, c.z)
        c.mesh.rotation.y = t * 4
        if (c.z > 8) {
          c.active = false
          c.mesh.visible = false
          continue
        }
        if (Math.abs(c.z) < 0.8 && Math.abs(c.x - px) < 0.9 && Math.abs(c.y - (py + (sliding ? 0.5 : 1))) < 1.2) {
          c.active = false
          c.mesh.visible = false
          coinCount++
          sfx.coin()
          for (let k = 0; k < 10; k++) sparkles.emit(c.x, c.y, c.z, (Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 2 + 2, 0.5 + Math.random() * 0.3, 0.22)
        }
      }
      for (const p of powers) {
        if (!p.active) continue
        p.z += d
        p.mesh.position.z = p.z
        p.mesh.rotation.y = t * 2.5
        p.mesh.position.y = 1.3 + Math.sin(t * 3) * 0.15
        if (p.z > 8) {
          p.active = false
          p.mesh.visible = false
          continue
        }
        if (Math.abs(p.z) < 0.9 && Math.abs(laneX(p.lane) - px) < 1.0) {
          p.active = false
          p.mesh.visible = false
          sfx.power()
          if (p.kind === "magnet") {
            magnetT = 8
            say(text.magnet)
          } else {
            shield = true
            say(text.shield)
          }
          for (let k = 0; k < 30; k++) sparkles.emit(px, 1.3, 0, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.8, 0.3)
        }
      }
      if (magnetT > 0) magnetT -= dt
      if (toastT > 0) toastT -= dt

      // speed lines at high speed
      if (speed > 20 && Math.random() < (speed - 20) * dt * 4) {
        const side = Math.random() < 0.5 ? -1 : 1
        lines.emit(side * (2 + Math.random() * 4), 0.5 + Math.random() * 3.5, -30, 0, 0, speed * 2.2, 0.5, 0.12)
      }

      runner!.position.set(px, py, 0)
      runner!.rotation.set(0, Math.PI, THREE.MathUtils.lerp(runner!.rotation.z, (px - laneX(lane)) * 0.08, 1 - Math.exp(-10 * dt)))
      adapt(dt)

      hudT -= dt
      if (hudT <= 0) {
        hudT = 0.1
        hooks.onHud({
          score: String(score()),
          coins: String(coinCount),
          best: String(Math.max(readBest(BEST_KEY) ?? 0, score())),
          ...(toastT > 0 ? { toast } : {}),
        })
      }
    } else if (live && dead) {
      deadT += dt
      const d = speed * dt * Math.max(0, 1 - deadT * 2.5)
      scrollWorld(d)
      for (const o of obstacles) if (o.active) o.mesh.position.z = o.z += d
      if (deadT > 1.3 && playing) {
        playing = false
        const s = score()
        const prev = readBest(BEST_KEY) ?? 0
        const newBest = s > prev
        if (newBest) writeBest(BEST_KEY, s)
        hooks.onOver({ score: String(s), best: String(Math.max(prev, s)), newBest })
      }
    } else if (!playing && !dead && runner) {
      // title: Ali stands on the avenue facing the camera, the city slowly drifts by
      runner.position.set(0, 0, 0)
      runner.rotation.set(0, Math.PI, 0)
      scrollWorld(dt * 2)
    }

    shieldMesh.visible = shield || invulnT > 0
    if (shieldMesh.visible) {
      shieldMesh.position.set(px, py + 1.0, 0)
      ;(shieldMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = t
    }
    sparkles.update(dt)
    puffs.update(dt)
    lines.update(dt)
    mixer?.update(paused ? 0 : dt)

    // camera: in front of Ali on the title card, behind him while running
    // the camera swings around Ali from the front (title) to behind him (running)
    const portrait = camera.aspect < 0.85
    const k = playing || dead ? introT : 0
    const ease = k * k * (3 - 2 * k)
    const theta = 0.18 + ease * (Math.PI - 0.18)
    const radius = THREE.MathUtils.lerp(4.6, portrait ? 8.2 : 6.6, ease)
    const target = new THREE.Vector3(Math.sin(theta) * radius * 0.9 + px * 0.55 * ease, THREE.MathUtils.lerp(1.5, portrait ? 4.4 : 3.3, ease), -Math.cos(theta) * radius)
    if (dead) target.add(new THREE.Vector3(0, 0.6, 1.2))
    camPos.lerp(target, 1 - Math.exp(-8 * dt))
    const lookTarget = new THREE.Vector3(camera.aspect > 1.1 ? 1.25 : 0, 1.05, 0).lerp(new THREE.Vector3(px * 0.5, 1.4, -9), ease)
    camLook.lerp(lookTarget, 1 - Math.exp(-8 * dt))
    camera.position.copy(camPos)
    camera.lookAt(camLook)
    const fov = 56 + (playing ? (speed - 14) * 0.45 : 0)
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, fov, 3, dt)
      camera.updateProjectionMatrix()
    }
    post.render(dt)
  }

  const stopLoop = runLoop(mount, frame)
  const stopResize = watchResize(mount, renderer, camera, post)

  // `?gdebug=1` exposes lane/obstacle state so scripted captures can play (no effect otherwise).
  if (/[?&]gdebug=1/.test(window.location.search)) {
    ;(window as unknown as { __aliRun?: unknown }).__aliRun = {
      state: () => ({
        lane,
        py,
        speed,
        dead,
        t: runT,
        obstacles: obstacles.filter((o) => o.active).map((o) => ({ kind: o.kind, lane: o.lane, z: o.z, depth: o.depth })),
      }),
    }
  }

  // swipe / tap controls on the canvas
  let sx = 0
  let sy = 0
  let swiping = false
  const onDown = (e: PointerEvent) => {
    if (!playing || paused) return
    sx = e.clientX
    sy = e.clientY
    swiping = true
  }
  const onUp = (e: PointerEvent) => {
    if (!swiping) return
    swiping = false
    const dx = e.clientX - sx
    const dy = e.clientY - sy
    const m = Math.max(Math.abs(dx), Math.abs(dy))
    if (m < 24) return jump()
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1)
    else if (dy < 0) jump()
    else slide()
  }
  const onCancel = () => (swiping = false)
  const canvas = renderer.domElement
  canvas.addEventListener("pointerdown", onDown)
  canvas.addEventListener("pointerup", onUp)
  canvas.addEventListener("pointercancel", onCancel)

  return {
    start() {
      if (!ready) return
      clearWorld()
      resetRunner()
      speed = 14
      dist = 0
      coinCount = 0
      runT = 0
      introT = 0
      nextSpawn = 28
      nextPower = 260
      magnetT = 0
      shield = false
      invulnT = 0
      toastT = 0
      dead = false
      playing = true
      paused = false
      play("Run", 0.2)
      // something to react to straight away
      spawnRow(-55)
      hooks.onHud({ score: "0", coins: "0", best: String(readBest(BEST_KEY) ?? 0) })
    },
    setPaused(p) {
      paused = p
    },
    key(code, down) {
      if (!down) return ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "KeyA", "KeyD", "KeyW", "KeyS"].includes(code)
      switch (code) {
        case "ArrowLeft":
        case "KeyA":
          move(-1)
          return true
        case "ArrowRight":
        case "KeyD":
          move(1)
          return true
        case "ArrowUp":
        case "KeyW":
        case "Space":
          jump()
          return true
        case "ArrowDown":
        case "KeyS":
          slide()
          return true
      }
      return false
    },
    press(control, down) {
      if (!down) return
      if (control === "left") move(-1)
      if (control === "right") move(1)
      if (control === "jump") jump()
      if (control === "slide") slide()
    },
    dispose() {
      disposed = true
      abort.abort()
      canvas.removeEventListener("pointerdown", onDown)
      canvas.removeEventListener("pointerup", onUp)
      canvas.removeEventListener("pointercancel", onCancel)
      stopLoop()
      stopResize()
      post.dispose()
      sfx.dispose()
      disposeScene(scene, renderer)
    },
  }
}
