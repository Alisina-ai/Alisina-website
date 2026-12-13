import * as THREE from "three"
import type { GameEngine, GameHooks } from "./GameShell"
import { canvasTexture, disposeScene, makeRenderer, readBest, runLoop, seeded, watchResize, writeBest } from "./three-kit"

/**
 * Ali Run: three-lane endless runner on a synthwave track.
 * The runner stays at z = 0 and the world scrolls toward the camera (+z).
 */

const LANE_W = 2.2
const SPAWN_Z = -90
const BEST_KEY = "alirun-best"
const GRAVITY = -30
const JUMP_V = 10.5
const SLIDE_TIME = 0.75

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
  mesh: THREE.Mesh
  lane: number
  z: number
  y: number
  active: boolean
}

export function createRun(mount: HTMLDivElement, hooks: GameHooks): GameEngine {
  const renderer = makeRenderer(mount)
  const scene = new THREE.Scene()
  scene.background = canvasTexture(16, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, "#0d0b24")
    grad.addColorStop(0.55, "#3b1d6e")
    grad.addColorStop(0.8, "#c2367a")
    grad.addColorStop(1, "#ff6a3d")
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  })
  scene.fog = new THREE.Fog("#3b1d6e", 35, 95)

  const camera = new THREE.PerspectiveCamera(62, mount.clientWidth / Math.max(1, mount.clientHeight), 0.1, 200)
  scene.add(new THREE.HemisphereLight("#ffd9f0", "#2a1650", 1.6))
  const key = new THREE.DirectionalLight("#ffffff", 1.6)
  key.position.set(-4, 10, 6)
  scene.add(key)

  const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra })

  // --- Sun and mountains ------------------------------------------------------------
  const sunTex = canvasTexture(256, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, "#ffe46b")
    grad.addColorStop(1, "#ff3d8b")
    g.fillStyle = grad
    g.beginPath()
    g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2)
    g.fill()
    g.globalCompositeOperation = "destination-out"
    for (let i = 0; i < 7; i++) g.fillRect(0, h * 0.55 + i * 15, w, 3 + i * 1.4)
  })
  const sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ map: sunTex, transparent: true, fog: false }))
  sunMesh.position.set(0, 12, -150)
  scene.add(sunMesh)

  const rand = seeded(42)
  const mtnMat = mat("#2a1650", { emissive: "#1a0c38" })
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1
    const m = new THREE.Mesh(new THREE.ConeGeometry(6 + rand() * 8, 8 + rand() * 12, 4), mtnMat)
    m.position.set(side * (22 + rand() * 40), 0, -110 - rand() * 30)
    m.rotation.y = rand() * Math.PI
    scene.add(m)
  }

  // --- Ground + track (scrolling textures) ------------------------------------------------
  const gridTex = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#170b33"
    g.fillRect(0, 0, w, h)
    g.strokeStyle = "#ff3dc8"
    g.lineWidth = 3
    g.strokeRect(0, 0, w, h)
  })
  gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping
  gridTex.repeat.set(40, 60)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 360), new THREE.MeshBasicMaterial({ map: gridTex }))
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, -0.05, -120)
  scene.add(ground)

  const trackTex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = "#241e4b"
    g.fillRect(0, 0, w, h)
    g.fillStyle = "#2e2760"
    g.fillRect(0, 0, w, h / 2)
    g.fillStyle = "#39d0ff"
    g.fillRect(0, 0, 8, h)
    g.fillRect(w - 8, 0, 8, h)
    g.fillStyle = "#ffcf3d"
    for (const x of [w / 3, (2 * w) / 3]) g.fillRect(x - 3, 0, 6, h * 0.55)
  })
  trackTex.wrapS = trackTex.wrapT = THREE.RepeatWrapping
  trackTex.repeat.set(1, 36)
  const track = new THREE.Mesh(new THREE.PlaneGeometry(LANE_W * 3 + 0.6, 220), new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.6 }))
  track.rotation.x = -Math.PI / 2
  track.position.set(0, 0, -95)
  scene.add(track)
  const trackLen = 220 / 36

  // neon side pillars that recycle
  const pillarGeo = new THREE.BoxGeometry(0.4, 3.2, 0.4)
  const pillarMats = [new THREE.MeshBasicMaterial({ color: "#39d0ff" }), new THREE.MeshBasicMaterial({ color: "#ff3dc8" })]
  const pillars: THREE.Mesh[] = []
  for (let i = 0; i < 16; i++) {
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, pillarMats[i % 2])
      p.position.set(side * (LANE_W * 1.5 + 1.6), 1.6, -i * 7)
      scene.add(p)
      pillars.push(p)
    }
  }

  // --- Runner (procedural low-poly Ali) -----------------------------------------------------
  const avatarTex = new THREE.TextureLoader().load("/images/alisina-avatar.jpg")
  avatarTex.colorSpace = THREE.SRGBColorSpace
  const skin = mat("#e2ad88")
  const hoodie = mat("#ff6a3d")
  const pants = mat("#241e6b")
  const shoe = mat("#fffdf6")
  const hair = mat("#1d1712")

  const runner = new THREE.Group()
  const rig = new THREE.Group() // leans / squashes for slide
  runner.add(rig)

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.82, 0.44), hoodie)
  torso.position.y = 1.32
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.36), mat("#e85a30"))
  hood.position.set(0, 1.78, 0.06)
  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.2),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(128, 64, (g, w, h) => {
        g.fillStyle = "#15121f"
        g.fillRect(0, 0, w, h)
        g.fillStyle = "#ffcf3d"
        g.font = "bold 44px monospace"
        g.textAlign = "center"
        g.textBaseline = "middle"
        g.fillText("AS", w / 2, h / 2 + 2)
      }),
    }),
  )
  // the runner faces -z, so the chest is on the -z side
  logo.position.set(0, 1.42, -0.225)
  logo.rotation.y = Math.PI
  const backText = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.2),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(256, 64, (g, w, h) => {
        g.clearRect(0, 0, w, h)
        g.fillStyle = "#fffdf6"
        g.font = "bold 40px monospace"
        g.textAlign = "center"
        g.textBaseline = "middle"
        g.fillText("ALISINA", w / 2, h / 2 + 2)
      }),
      transparent: true,
    }),
  )
  backText.position.set(0, 1.5, 0.225)

  const headGroup = new THREE.Group()
  headGroup.position.y = 2.06
  const headMats = [skin, skin, hair, skin, hair, new THREE.MeshStandardMaterial({ map: avatarTex, roughness: 0.7 })]
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.54), headMats)
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.14, 0.58), hair)
  hairTop.position.y = 0.3
  headGroup.add(head, hairTop)

  const limb = (w: number, h: number, d: number, m: THREE.Material) => {
    const pivot = new THREE.Group()
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    mesh.position.y = -h / 2
    pivot.add(mesh)
    return pivot
  }
  const armL = limb(0.22, 0.74, 0.24, hoodie)
  armL.position.set(-0.52, 1.7, 0)
  const armR = limb(0.22, 0.74, 0.24, hoodie)
  armR.position.set(0.52, 1.7, 0)
  for (const a of [armL, armR]) {
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.22), skin)
    hand.position.y = -0.82
    a.add(hand)
  }
  const legL = limb(0.28, 0.86, 0.3, pants)
  legL.position.set(-0.2, 0.92, 0)
  const legR = limb(0.28, 0.86, 0.3, pants)
  legR.position.set(0.2, 0.92, 0)
  for (const l of [legL, legR]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.42), shoe)
    s.position.set(0, -0.86, -0.06)
    l.add(s)
  }
  rig.add(torso, hood, logo, backText, headGroup, armL, armR, legL, legR)
  scene.add(runner)

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.35 }))
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.02
  scene.add(shadow)

  // --- Obstacle & coin pools ------------------------------------------------------------------
  const stripeTex = canvasTexture(128, 32, (g, w, h) => {
    for (let i = -2; i < 10; i++) {
      g.fillStyle = i % 2 ? "#15121f" : "#ffcf3d"
      g.beginPath()
      g.moveTo(i * 16, 0)
      g.lineTo(i * 16 + 16, 0)
      g.lineTo(i * 16 + 32, h)
      g.lineTo(i * 16 + 16, h)
      g.fill()
    }
  })
  const lowMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 })
  const highMat = new THREE.MeshStandardMaterial({ color: "#ff3dc8", emissive: "#6b0d55", flatShading: true })
  const blockSide = mat("#39d0ff", { emissive: "#0b3a52" })
  const blockFront = new THREE.MeshStandardMaterial({
    map: canvasTexture(128, 160, (g, w, h) => {
      g.fillStyle = "#1e6bff"
      g.fillRect(0, 0, w, h)
      g.fillStyle = "#15121f"
      g.fillRect(10, 14, w - 20, 50)
      g.fillStyle = "#ffcf3d"
      g.fillRect(16, 20, w - 32, 38)
      g.fillStyle = "#fffdf6"
      g.font = "bold 22px monospace"
      g.textAlign = "center"
      g.fillText("GMI", w / 2, 110)
      g.fillText("EXPRESS", w / 2, 138)
    }),
    roughness: 0.5,
  })

  const makeOb = (kind: ObKind): Obstacle => {
    let mesh: THREE.Object3D
    let depth = 0.5
    if (kind === "low") {
      const g = new THREE.Group()
      const bar = new THREE.Mesh(new THREE.BoxGeometry(LANE_W - 0.3, 0.42, 0.3), lowMat)
      bar.position.y = 0.6
      const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.14), mat("#fffdf6"))
      l1.position.set(-0.75, 0.3, 0)
      const l2 = l1.clone()
      l2.position.x = 0.75
      g.add(bar, l1, l2)
      mesh = g
    } else if (kind === "high") {
      const g = new THREE.Group()
      const bar = new THREE.Mesh(new THREE.BoxGeometry(LANE_W - 0.1, 0.55, 0.35), highMat)
      bar.position.y = 1.62
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.16), mat("#fffdf6"))
      p1.position.set(-(LANE_W / 2 - 0.1), 0.95, 0)
      const p2 = p1.clone()
      p2.position.x = LANE_W / 2 - 0.1
      g.add(bar, p1, p2)
      mesh = g
    } else {
      depth = 4
      mesh = new THREE.Mesh(new THREE.BoxGeometry(LANE_W - 0.25, 2.7, depth), [blockSide, blockSide, blockSide, blockSide, blockFront, blockFront])
      mesh.position.y = 1.35
    }
    mesh.visible = false
    scene.add(mesh)
    return { kind, lane: 0, mesh, z: 0, depth, active: false }
  }
  const obstacles: Obstacle[] = []
  for (let i = 0; i < 10; i++) obstacles.push(makeOb("low"), makeOb("high"), makeOb("block"))

  const coinGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 14)
  coinGeo.rotateX(Math.PI / 2)
  const coinMat = new THREE.MeshStandardMaterial({ color: "#ffcf3d", emissive: "#ff9a1f", emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 })
  const coins: Coin[] = Array.from({ length: 60 }, () => {
    const m = new THREE.Mesh(coinGeo, coinMat)
    m.visible = false
    scene.add(m)
    return { mesh: m, lane: 0, z: 0, y: 0.9, active: false }
  })

  // --- State --------------------------------------------------------------------------------------
  let playing = false
  let paused = false
  let dead = false
  let deadT = 0
  let speed = 13
  let dist = 0
  let coinCount = 0
  let lane = 0
  let px = 0
  let py = 0
  let vy = 0
  let slideT = 0
  let nextSpawn = 0
  let runT = 0
  let hudT = 0
  let introT = 0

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
  }

  const place = (kind: ObKind, l: number, z: number) => {
    const o = obstacles.find((q) => !q.active && q.kind === kind)
    if (!o) return
    o.active = true
    o.lane = l
    o.z = z
    o.mesh.visible = true
    o.mesh.position.x = laneX(l)
    o.mesh.position.z = z
  }

  const coinRow = (l: number, z: number, n: number, arc = false) => {
    for (let i = 0; i < n; i++) {
      const c = coins.find((q) => !q.active)
      if (!c) return
      c.active = true
      c.lane = l
      c.z = z - i * 1.6
      c.y = arc ? 0.9 + Math.sin((i / (n - 1)) * Math.PI) * 1.4 : 0.9
      c.mesh.visible = true
      c.mesh.position.set(laneX(l), c.y, c.z)
    }
  }

  const spawnRow = (z: number) => {
    const lanes = [-1, 0, 1]
    // shuffle
    for (let i = 2; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[lanes[i], lanes[j]] = [lanes[j], lanes[i]]
    }
    const difficulty = Math.min(1, dist / 1500)
    const count = Math.random() < 0.35 + difficulty * 0.4 ? 2 : 1
    const used = lanes.slice(0, count)
    const freeLane = lanes[count]
    used.forEach((l, i) => {
      const r = Math.random()
      // at most one tall block per row keeps a lane always open
      const kind: ObKind = i === 0 && r < 0.4 ? "block" : r < 0.7 ? "low" : "high"
      place(kind, l, z)
      if (kind === "low" && Math.random() < 0.5) coinRow(l, z + 2.4, 4, true)
    })
    if (Math.random() < 0.65) coinRow(freeLane, z + 3, 5)
  }

  const resetRunner = () => {
    lane = 0
    px = 0
    py = 0
    vy = 0
    slideT = 0
    rig.rotation.set(0, 0, 0)
    rig.position.set(0, 0, 0)
    runner.rotation.set(0, 0, 0)
    runner.position.set(0, 0, 0)
  }

  const jump = () => {
    if (py <= 0.001 && !dead) {
      vy = JUMP_V
      slideT = 0
    }
  }
  const slide = () => {
    if (dead) return
    if (py > 0.001) vy = Math.min(vy, -16)
    slideT = SLIDE_TIME
  }
  const move = (d: number) => {
    if (dead) return
    lane = Math.max(-1, Math.min(1, lane + d))
  }

  const camPos = new THREE.Vector3(1.1, 2.1, -5.6)
  const camLook = new THREE.Vector3(0, 1.6, 0)

  const frame = (dt: number) => {
    const t = performance.now() / 1000
    const live = playing && !paused

    if (live && !dead) {
      runT += dt
      speed = Math.min(32, 13 + runT * 0.28)
      dist += speed * dt
      introT = Math.min(1, introT + dt * 1.6)

      // runner physics
      px = THREE.MathUtils.lerp(px, laneX(lane), 1 - Math.exp(-14 * dt))
      vy += GRAVITY * dt
      py = Math.max(0, py + vy * dt)
      if (py === 0) vy = 0
      if (slideT > 0) slideT -= dt

      // world scroll
      trackTex.offset.y += (speed * dt) / trackLen
      gridTex.offset.y += (speed * dt) / 6
      pillars.forEach((p) => {
        p.position.z += speed * dt
        if (p.position.z > 8) p.position.z -= 16 * 7
      })

      nextSpawn -= speed * dt
      if (nextSpawn <= 0) {
        spawnRow(SPAWN_Z)
        nextSpawn = Math.max(14, 26 - runT * 0.25) + Math.random() * 8
      }

      const sliding = slideT > 0
      const top = py + (sliding ? 0.85 : 1.95)
      for (const o of obstacles) {
        if (!o.active) continue
        o.z += speed * dt
        o.mesh.position.z = o.z
        if (o.z > 10) {
          o.active = false
          o.mesh.visible = false
          continue
        }
        // overlap in depth and lane
        if (Math.abs(o.z) < o.depth / 2 + 0.3 && Math.abs(laneX(o.lane) - px) < LANE_W / 2 - 0.15) {
          let hit = false
          if (o.kind === "block") hit = true
          else if (o.kind === "low") hit = py < 0.82
          else hit = top > 1.36
          if (hit) {
            dead = true
            deadT = 0
          }
        }
      }
      for (const c of coins) {
        if (!c.active) continue
        c.z += speed * dt
        c.mesh.position.z = c.z
        c.mesh.rotation.y = t * 5
        if (c.z > 6) {
          c.active = false
          c.mesh.visible = false
          continue
        }
        if (Math.abs(c.z) < 0.7 && Math.abs(laneX(c.lane) - px) < 0.8 && Math.abs(c.y - (py + (sliding ? 0.5 : 1))) < 1.1) {
          c.active = false
          c.mesh.visible = false
          coinCount++
        }
      }

      // pose
      const cyc = runT * (8 + speed * 0.25)
      const air = py > 0.01
      const swing = air ? 0.4 : Math.sin(cyc) * 0.9
      legL.rotation.x = air ? -0.7 : swing
      legR.rotation.x = air ? 0.5 : -swing
      armL.rotation.x = -swing * 0.9
      armR.rotation.x = swing * 0.9
      const targetLean = sliding ? -1.05 : 0.12
      rig.rotation.x = THREE.MathUtils.lerp(rig.rotation.x, targetLean, 1 - Math.exp(-18 * dt))
      rig.position.y = sliding ? 0.25 : Math.abs(Math.sin(cyc)) * 0.08
      rig.position.z = sliding ? 0.4 : 0
      runner.rotation.z = THREE.MathUtils.lerp(runner.rotation.z, (px - laneX(lane)) * 0.12, 1 - Math.exp(-10 * dt))
      runner.position.set(px, py, 0)

      hudT -= dt
      if (hudT <= 0) {
        hudT = 0.1
        hooks.onHud({ score: String(score()), coins: String(coinCount), best: String(Math.max(readBest(BEST_KEY) ?? 0, score())) })
      }
    } else if (live && dead) {
      // stumble, then show the game-over card
      deadT += dt
      rig.rotation.x = THREE.MathUtils.lerp(rig.rotation.x, 1.35, 1 - Math.exp(-10 * dt))
      rig.position.y = Math.max(-0.3, rig.position.y - dt)
      if (deadT > 0.7 && playing) {
        playing = false
        const s = score()
        const prev = readBest(BEST_KEY) ?? 0
        const newBest = s > prev
        if (newBest) writeBest(BEST_KEY, s)
        hooks.onOver({ score: String(s), best: String(Math.max(prev, s)), newBest })
      }
    } else if (!playing && !dead) {
      // title screen: runner faces the camera and waves
      runner.position.set(0, 0, 0)
      armR.rotation.x = 0
      armR.rotation.z = 2.4 + Math.sin(t * 6) * 0.35
      armL.rotation.x = Math.sin(t * 2) * 0.1
      legL.rotation.x = 0
      legR.rotation.x = 0
      headGroup.rotation.y = Math.sin(t * 1.2) * 0.25
      rig.position.y = Math.abs(Math.sin(t * 2)) * 0.05
      trackTex.offset.y += dt * 0.4
      gridTex.offset.y += dt * 0.6
    }

    shadow.position.set(runner.position.x, 0.02, 0.1)
    shadow.scale.setScalar(Math.max(0.4, 1 - py * 0.25))

    // camera: in front of Ali on the title card, behind him while running
    const front = new THREE.Vector3(1.1, 2.1, -5.6)
    const behind = new THREE.Vector3(px * 0.6, 3.6, 6.4)
    const k = playing || dead ? introT : 0
    const target = front.clone().lerp(behind, k * k * (3 - 2 * k))
    camPos.lerp(target, 1 - Math.exp(-10 * dt))
    const lookTarget = new THREE.Vector3(0, 1.5, 0).lerp(new THREE.Vector3(px * 0.5, 1.2, -8), k)
    camLook.lerp(lookTarget, 1 - Math.exp(-10 * dt))
    camera.position.copy(camPos)
    camera.lookAt(camLook)
    renderer.render(scene, camera)
  }

  const stopLoop = runLoop(mount, frame)
  const stopResize = watchResize(mount, renderer, camera)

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
  const canvas = renderer.domElement
  canvas.addEventListener("pointerdown", onDown)
  canvas.addEventListener("pointerup", onUp)
  canvas.addEventListener("pointercancel", () => (swiping = false))

  return {
    start() {
      clearWorld()
      resetRunner()
      armR.rotation.z = 0
      armL.rotation.z = 0
      headGroup.rotation.y = 0
      speed = 13
      dist = 0
      coinCount = 0
      runT = 0
      introT = 0
      nextSpawn = 30
      dead = false
      playing = true
      paused = false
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
      canvas.removeEventListener("pointerdown", onDown)
      canvas.removeEventListener("pointerup", onUp)
      stopLoop()
      stopResize()
      disposeScene(scene, renderer)
    },
  }
}
