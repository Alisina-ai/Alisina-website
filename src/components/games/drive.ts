import * as THREE from "three"
import { ambassadorships, brands, creatorPrograms } from "@/config/site"
import type { GameEngine, GameHooks } from "./GameShell"
import { canvasTexture, disposeScene, makeRenderer, readBest, runLoop, seeded, watchResize, writeBest } from "./three-kit"

/**
 * Ali Drive: a small low-poly island with a ring road, partner billboards and
 * film reels to collect. Arcade car movement, no physics engine.
 */

const ISLAND_R = 40
const DRIVE_R = 37.5
const ROAD_IN = 21
const ROAD_OUT = 27
const REELS = 10
const BEST_KEY = "alidrive-best-time"

interface Collider {
  x: number
  z: number
  r: number
}

interface Billboard {
  x: number
  z: number
  label: string
}

export interface DriveText {
  reels: string
  time: string
  allFound: string
}

export function createDrive(mount: HTMLDivElement, hooks: GameHooks, text: DriveText): GameEngine {
  const renderer = makeRenderer(mount)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.background = new THREE.Color("#8ed2ff")
  scene.fog = new THREE.Fog("#8ed2ff", 45, 110)

  const camera = new THREE.PerspectiveCamera(60, mount.clientWidth / Math.max(1, mount.clientHeight), 0.1, 200)

  scene.add(new THREE.HemisphereLight("#ffffff", "#5a8f4a", 1.4))
  const sun = new THREE.DirectionalLight("#fff3dc", 2.2)
  sun.position.set(30, 50, 20)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  const sc = sun.shadow.camera
  sc.left = -48
  sc.right = 48
  sc.top = 48
  sc.bottom = -48
  sc.far = 140
  scene.add(sun)

  const mat = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 })
  const rand = seeded(1997)
  const colliders: Collider[] = []
  const billboards: Billboard[] = []

  // --- Island ---------------------------------------------------------------
  const sea = new THREE.Mesh(new THREE.CircleGeometry(160, 48), mat("#2f8fe0"))
  sea.rotation.x = -Math.PI / 2
  sea.position.y = -1.4
  scene.add(sea)

  const foam = new THREE.Mesh(new THREE.RingGeometry(ISLAND_R + 1.5, ISLAND_R + 3.2, 40), new THREE.MeshBasicMaterial({ color: "#d9f3ff", transparent: true, opacity: 0.55 }))
  foam.rotation.x = -Math.PI / 2
  foam.position.y = -1.3
  scene.add(foam)

  const sand = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R + 1.5, ISLAND_R + 4, 2.4, 40), mat("#f2d49b"))
  sand.position.y = -1.25
  sand.receiveShadow = true
  scene.add(sand)

  const grass = new THREE.Mesh(new THREE.CylinderGeometry(ISLAND_R - 1.5, ISLAND_R + 0.5, 0.4, 40), mat("#7cc35a"))
  grass.position.y = -0.2
  grass.receiveShadow = true
  scene.add(grass)

  const road = new THREE.Mesh(new THREE.RingGeometry(ROAD_IN, ROAD_OUT, 72, 1), mat("#3b3a48"))
  road.rotation.x = -Math.PI / 2
  road.position.y = 0.02
  road.receiveShadow = true
  scene.add(road)

  // dashed centre line
  const dashGeo = new THREE.PlaneGeometry(0.35, 2)
  const dashMat = new THREE.MeshBasicMaterial({ color: "#ffcf3d" })
  const mid = (ROAD_IN + ROAD_OUT) / 2
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    const d = new THREE.Mesh(dashGeo, dashMat)
    d.rotation.x = -Math.PI / 2
    d.rotation.z = -a
    d.position.set(Math.sin(a) * mid, 0.04, Math.cos(a) * mid)
    scene.add(d)
  }

  // cross road through the middle (north-south) to the plaza
  const cross = new THREE.Mesh(new THREE.PlaneGeometry(5, ROAD_IN * 2), mat("#3b3a48"))
  cross.rotation.x = -Math.PI / 2
  cross.position.y = 0.015
  cross.receiveShadow = true
  scene.add(cross)

  // central plaza with a big name sign
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.3, 0.3, 24), mat("#e9e1cf"))
  plaza.position.y = 0.05
  plaza.receiveShadow = true
  scene.add(plaza)

  const signTex = canvasTexture(1024, 256, (g, w, h) => {
    g.fillStyle = "#15121f"
    g.fillRect(0, 0, w, h)
    g.fillStyle = "#ff6a3d"
    g.font = "bold 150px monospace"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText("ALISINA", w / 2 + 6, h / 2 + 6)
    g.fillStyle = "#ffffff"
    g.fillText("ALISINA", w / 2, h / 2)
  })
  const sign = new THREE.Group()
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(9, 2.25, 0.4), [mat("#15121f"), mat("#15121f"), mat("#15121f"), mat("#15121f"), new THREE.MeshBasicMaterial({ map: signTex }), new THREE.MeshBasicMaterial({ map: signTex })])
  signBoard.position.y = 3.6
  signBoard.castShadow = true
  sign.add(signBoard)
  for (const sx of [-3.5, 3.5]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.6, 0.4), mat("#241e6b"))
    p.position.set(sx, 1.3, 0)
    p.castShadow = true
    sign.add(p)
  }
  sign.rotation.y = Math.PI / 4
  scene.add(sign)
  colliders.push({ x: 0, z: 0, r: 5.2 })

  // avatar cube on the plaza
  const avatarTex = new THREE.TextureLoader().load("/images/alisina-avatar.jpg")
  avatarTex.colorSpace = THREE.SRGBColorSpace
  const avatarCube = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), new THREE.MeshStandardMaterial({ map: avatarTex, roughness: 0.6 }))
  avatarCube.position.set(0, 6.4, 0)
  avatarCube.castShadow = true
  scene.add(avatarCube)

  // --- Billboards -------------------------------------------------------------
  const pickBrands = ["WalletConnect", "Nabu", "MetaMask", "Ledger", "PayBox by MoonPay", "World"]
  const palette = ["#3396ff", "#ff6a3d", "#f6851b", "#15121f", "#7d00ff", "#2b2b2b"]
  const boards: { name: string; sub: string; color: string }[] = [
    ...ambassadorships.map((a) => ({ name: a.name, sub: a.role, color: a.color })),
    ...creatorPrograms.map((c) => ({ name: c.name, sub: "Creator Partner Program", color: c.color })),
    ...pickBrands
      .filter((n) => brands.some((b) => b.name === n))
      .map((n, i) => ({ name: n, sub: "Brand film by Ali", color: palette[i % palette.length] })),
  ]

  const postGeo = new THREE.BoxGeometry(0.3, 3, 0.3)
  const postMat = mat("#5b4a3a")
  boards.forEach((b, i) => {
    const big = i < 2
    // ambassadors sit on the plaza side of the road, the rest around the outside
    const a = big ? Math.PI * 0.5 + i * Math.PI : (i / boards.length) * Math.PI * 2 + 0.35
    const r = big ? 15 : 31
    const tex = canvasTexture(512, 256, (g, w, h) => {
      g.fillStyle = b.color
      g.fillRect(0, 0, w, h)
      g.fillStyle = "rgba(255,255,255,0.12)"
      for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2)
      g.strokeStyle = "#15121f"
      g.lineWidth = 14
      g.strokeRect(7, 7, w - 14, h - 14)
      g.fillStyle = "#ffffff"
      g.textAlign = "center"
      g.textBaseline = "middle"
      let size = 84
      g.font = `bold ${size}px monospace`
      while (g.measureText(b.name).width > w - 50 && size > 30) {
        size -= 4
        g.font = `bold ${size}px monospace`
      }
      g.fillText(b.name, w / 2, h * 0.43)
      g.font = "bold 28px monospace"
      g.fillStyle = "#ffcf3d"
      g.fillText(b.sub.toUpperCase(), w / 2, h * 0.76)
    })
    const scale = big ? 1.35 : 1
    const grp = new THREE.Group()
    const face = new THREE.MeshBasicMaterial({ map: tex })
    const board = new THREE.Mesh(new THREE.BoxGeometry(6 * scale, 3 * scale, 0.25), [mat("#15121f"), mat("#15121f"), mat("#15121f"), mat("#15121f"), face, mat("#2a2633")])
    board.position.y = 3 + 1.5 * scale
    board.castShadow = true
    grp.add(board)
    for (const sx of [-2 * scale, 2 * scale]) {
      const p = new THREE.Mesh(postGeo, postMat)
      p.position.set(sx, 1.5, 0)
      p.scale.y = (3 + 0.1) / 3
      p.castShadow = true
      grp.add(p)
    }
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    grp.position.set(x, 0, z)
    // face the road
    grp.lookAt(0, 0, 0)
    if (big) grp.rotateY(Math.PI)
    scene.add(grp)
    colliders.push({ x: x + Math.cos(a) * 2 * scale, z: z - Math.sin(a) * 2 * scale, r: 0.6 })
    colliders.push({ x: x - Math.cos(a) * 2 * scale, z: z + Math.sin(a) * 2 * scale, r: 0.6 })
    billboards.push({ x, z, label: `${b.name} — ${b.sub}` })
  })

  const reelSpots: { x: number; z: number }[] = []
  for (let i = 0; i < REELS; i++) {
    // alternate between road, plaza approach and the countryside
    const a = (i / REELS) * Math.PI * 2 + 0.2
    const r = i % 3 === 0 ? mid : i % 3 === 1 ? 33.5 : 12.5
    reelSpots.push({ x: Math.sin(a) * r, z: Math.cos(a) * r })
  }

  // --- Trees and rocks ------------------------------------------------------------
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 1.2, 6)
  const leafGeo = new THREE.ConeGeometry(1.2, 2.6, 7)
  const trunkMat = mat("#7a5638")
  const leafMats = [mat("#2f8f4e"), mat("#3aa35a"), mat("#24774a")]
  const rockGeo = new THREE.DodecahedronGeometry(0.9, 0)
  const rockMat = mat("#9a96a8")
  const free = (x: number, z: number, pad: number) => {
    const r = Math.hypot(x, z)
    if (r > ROAD_IN - pad && r < ROAD_OUT + pad) return false
    if (Math.abs(x) < 3.5 + pad && r < ROAD_IN) return false
    if (r < 8.5) return false
    return colliders.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + pad + 1.2) && billboards.every((b) => Math.hypot(b.x - x, b.z - z) > 4.5) && reelSpots.every((p) => Math.hypot(p.x - x, p.z - z) > 3.2)
  }
  let placed = 0
  for (let tries = 0; tries < 600 && placed < 46; tries++) {
    const a = rand() * Math.PI * 2
    const r = 9 + rand() * (ISLAND_R - 11)
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    if (!free(x, z, 1.2)) continue
    placed++
    if (rand() < 0.2) {
      const rock = new THREE.Mesh(rockGeo, rockMat)
      const s = 0.7 + rand() * 0.9
      rock.scale.set(s, s * 0.7, s)
      rock.position.set(x, 0.2, z)
      rock.rotation.y = rand() * 3
      rock.castShadow = true
      scene.add(rock)
      colliders.push({ x, z, r: 0.85 * s })
      continue
    }
    const tree = new THREE.Group()
    const trunk = new THREE.Mesh(trunkGeo, trunkMat)
    trunk.position.y = 0.6
    trunk.castShadow = true
    const leaves = new THREE.Mesh(leafGeo, leafMats[Math.floor(rand() * 3)])
    leaves.position.y = 2.3
    leaves.castShadow = true
    tree.add(trunk, leaves)
    const s = 0.8 + rand() * 0.7
    tree.scale.setScalar(s)
    tree.position.set(x, 0, z)
    scene.add(tree)
    colliders.push({ x, z, r: 0.55 * s })
  }

  // boost pads on the ring road
  const padTex = canvasTexture(128, 256, (g, w, h) => {
    g.fillStyle = "#ffcf3d"
    g.fillRect(0, 0, w, h)
    g.fillStyle = "#ff6a3d"
    for (let k = 0; k < 3; k++) {
      g.beginPath()
      g.moveTo(w / 2, 20 + k * 78)
      g.lineTo(w - 14, 70 + k * 78)
      g.lineTo(w / 2, 52 + k * 78)
      g.lineTo(14, 70 + k * 78)
      g.closePath()
      g.fill()
    }
  })
  const pads: { x: number; z: number }[] = []
  const padMat = new THREE.MeshBasicMaterial({ map: padTex })
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), padMat)
    pad.rotation.x = -Math.PI / 2
    pad.rotation.z = -a - Math.PI / 2
    pad.position.set(Math.sin(a) * mid, 0.05, Math.cos(a) * mid)
    scene.add(pad)
    pads.push({ x: pad.position.x, z: pad.position.z })
  }

  // --- Film reels to collect ---------------------------------------------------------
  const reelGeo = new THREE.CylinderGeometry(0.75, 0.75, 0.28, 16)
  const reelMat = new THREE.MeshStandardMaterial({ color: "#ffcf3d", emissive: "#ff9a1f", emissiveIntensity: 0.45, metalness: 0.4, roughness: 0.35 })
  const holeGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.3, 8)
  const holeMat = mat("#15121f")
  const reels = reelSpots.map((p) => {
    const g = new THREE.Group()
    const disc = new THREE.Mesh(reelGeo, reelMat)
    disc.rotation.x = Math.PI / 2
    g.add(disc)
    for (let k = 0; k < 5; k++) {
      const h = new THREE.Mesh(holeGeo, holeMat)
      const ha = (k / 5) * Math.PI * 2
      h.rotation.x = Math.PI / 2
      h.position.set(Math.sin(ha) * 0.42, Math.cos(ha) * 0.42, 0)
      g.add(h)
    }
    g.position.set(p.x, 1.3, p.z)
    g.castShadow = true
    scene.add(g)
    return { g, x: p.x, z: p.z, got: false }
  })

  // --- Car ---------------------------------------------------------------------------
  const car = new THREE.Group()
  const body = new THREE.Group()
  car.add(body)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 3.4), mat("#ff6a3d"))
  chassis.position.y = 0.65
  chassis.castShadow = true
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 1.7), mat("#fffdf6"))
  cabin.position.set(0, 1.25, -0.15)
  cabin.castShadow = true
  const glassMat = new THREE.MeshStandardMaterial({ color: "#39d0ff", roughness: 0.2, metalness: 0.3 })
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.45, 0.05), glassMat)
  windshield.position.set(0, 1.27, 0.72)
  const rearGlass = windshield.clone()
  rearGlass.position.z = -1.02
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 3.42), mat("#15121f"))
  stripe.position.y = 0.66
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.22, 0.2), mat("#15121f"))
  bumper.position.set(0, 0.42, 1.72)
  const lightMat = new THREE.MeshBasicMaterial({ color: "#fff6b0" })
  const tailMat = new THREE.MeshBasicMaterial({ color: "#ff2d55" })
  const hl1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.05), lightMat)
  hl1.position.set(-0.6, 0.75, 1.71)
  const hl2 = hl1.clone()
  hl2.position.x = 0.6
  const tl1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.05), tailMat)
  tl1.position.set(-0.6, 0.75, -1.71)
  const tl2 = tl1.clone()
  tl2.position.x = 0.6
  const roofTex = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = "#fffdf6"
    g.fillRect(0, 0, w, h)
    g.fillStyle = "#ff6a3d"
    g.font = "bold 70px monospace"
    g.textAlign = "center"
    g.textBaseline = "middle"
    g.fillText("AS", w / 2, h / 2 + 4)
  })
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: roofTex }))
  roof.rotation.x = -Math.PI / 2
  roof.rotation.z = Math.PI
  roof.position.set(0, 1.56, -0.15)
  body.add(chassis, cabin, windshield, rearGlass, stripe, bumper, hl1, hl2, tl1, tl2, roof)

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12)
  wheelGeo.rotateZ(Math.PI / 2)
  const wheelMat = mat("#1d1b26")
  const hubMat = mat("#d8d3c6")
  const hubGeo = new THREE.BoxGeometry(0.36, 0.18, 0.18)
  const wheels: THREE.Group[] = []
  ;[
    [-0.98, 1.1],
    [0.98, 1.1],
    [-0.98, -1.15],
    [0.98, -1.15],
  ].forEach(([x, z]) => {
    const pivot = new THREE.Group()
    pivot.position.set(x, 0.42, z)
    const spin = new THREE.Group()
    const w = new THREE.Mesh(wheelGeo, wheelMat)
    w.castShadow = true
    const hub = new THREE.Mesh(hubGeo, hubMat)
    spin.add(w, hub)
    pivot.add(spin)
    car.add(pivot)
    wheels.push(pivot)
  })
  scene.add(car)

  // dust puffs
  const puffGeo = new THREE.IcosahedronGeometry(0.25, 0)
  const puffMat = new THREE.MeshBasicMaterial({ color: "#f4ecdc", transparent: true, opacity: 0.8 })
  const puffs = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(puffGeo, puffMat.clone())
    m.visible = false
    scene.add(m)
    return { m, life: 0 }
  })
  let puffIdx = 0
  let puffTimer = 0

  // --- State ----------------------------------------------------------------------------
  const keys = { up: false, down: false, left: false, right: false }
  let x = 0
  let z = -mid
  let heading = Math.PI / 2
  let speed = 0
  let playing = false
  let paused = false
  let elapsed = 0
  let got = 0
  let boost = 0
  let toastFor = ""
  let hudTimer = 0
  let finished = false

  const reset = () => {
    x = 0
    z = -mid
    heading = Math.PI / 2
    speed = 0
  }

  const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`

  const pushHud = () => {
    let near: Billboard | undefined
    let nearD = 9
    for (const b of billboards) {
      const d = Math.hypot(b.x - x, b.z - z)
      if (d < nearD) {
        nearD = d
        near = b
      }
    }
    toastFor = near ? near.label : ""
    hooks.onHud({ reels: `${got}/${REELS}`, time: fmt(elapsed), toast: toastFor })
  }

  const camPos = new THREE.Vector3(0, 30, -mid - 30)
  const camLook = new THREE.Vector3()
  let idleT = 0

  const frame = (dt: number) => {
    const t = performance.now() / 1000
    reels.forEach((r, i) => {
      if (r.got) return
      r.g.rotation.y = t * 2 + i
      r.g.position.y = 1.3 + Math.sin(t * 2.5 + i) * 0.25
    })
    avatarCube.rotation.y = t * 0.6
    avatarCube.position.y = 6.4 + Math.sin(t * 1.4) * 0.2

    if (playing && !paused) {
      elapsed += dt
      const throttle = (keys.up ? 1 : 0) - (keys.down ? 1 : 0)
      const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0)
      const maxF = boost > 0 ? 34 : 22
      if (throttle > 0) speed += (speed < 0 ? 40 : 18) * dt
      else if (throttle < 0) speed -= (speed > 0 ? 34 : 12) * dt
      else speed -= speed * Math.min(1, 1.6 * dt)
      if (boost > 0) {
        boost -= dt
        speed += 20 * dt
      }
      speed = Math.max(-9, Math.min(maxF, speed))
      if (speed > maxF) speed = maxF
      const grip = Math.max(-1, Math.min(1, speed / 7))
      heading += steer * 2.1 * grip * dt
      x += Math.sin(heading) * speed * dt
      z += Math.cos(heading) * speed * dt

      const r = Math.hypot(x, z)
      if (r > DRIVE_R) {
        x *= DRIVE_R / r
        z *= DRIVE_R / r
        speed *= -0.35
      }
      for (const c of colliders) {
        const dx = x - c.x
        const dz = z - c.z
        const d = Math.hypot(dx, dz)
        const min = c.r + 1.25
        if (d < min && d > 0.0001) {
          x = c.x + (dx / d) * min
          z = c.z + (dz / d) * min
          speed *= 0.45
        }
      }
      for (const p of pads) {
        if (Math.hypot(p.x - x, p.z - z) < 2 && boost <= 0) boost = 1.1
      }
      for (const rl of reels) {
        if (!rl.got && Math.hypot(rl.x - x, rl.z - z) < 2.1) {
          rl.got = true
          rl.g.visible = false
          got++
          pushHud()
        }
      }
      if (got === REELS && !finished) {
        finished = true
        playing = false
        const prev = readBest(BEST_KEY)
        const newBest = prev === null || elapsed < prev
        if (newBest) writeBest(BEST_KEY, Number(elapsed.toFixed(1)))
        hooks.onOver({ score: fmt(elapsed), best: fmt(newBest ? elapsed : (prev as number)), newBest, headline: text.allFound })
      }

      // visuals
      const spin = (speed * dt) / 0.42
      wheels.forEach((w, i) => {
        w.children[0].rotation.x += spin
        if (i < 2) w.rotation.y = steer * 0.45
      })
      body.rotation.z = THREE.MathUtils.lerp(body.rotation.z, -steer * Math.min(1, Math.abs(speed) / 15) * 0.09, 1 - Math.exp(-8 * dt))
      body.rotation.x = THREE.MathUtils.lerp(body.rotation.x, -throttle * 0.035, 1 - Math.exp(-6 * dt))

      puffTimer -= dt
      if (Math.abs(speed) > 8 && puffTimer <= 0) {
        puffTimer = boost > 0 ? 0.03 : 0.07
        const p = puffs[puffIdx++ % puffs.length]
        const side = puffIdx % 2 ? 0.8 : -0.8
        p.m.position.set(x - Math.sin(heading) * 1.7 + Math.cos(heading) * side, 0.3, z - Math.cos(heading) * 1.7 - Math.sin(heading) * side)
        p.m.visible = true
        p.life = 0.6
      }

      hudTimer -= dt
      if (hudTimer <= 0) {
        hudTimer = 0.1
        pushHud()
      }
    }
    puffs.forEach((p) => {
      if (p.life <= 0) return
      p.life -= dt
      p.m.position.y += dt * 0.8
      p.m.scale.setScalar(1 + (0.6 - p.life) * 2.5)
      ;(p.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life / 0.6) * 0.8
      if (p.life <= 0) p.m.visible = false
    })

    car.position.set(x, 0, z)
    car.rotation.y = heading

    if (playing || finished) {
      const fx = Math.sin(heading)
      const fz = Math.cos(heading)
      const back = 9 + Math.max(0, speed) * 0.12
      const target = new THREE.Vector3(x - fx * back, 4.6 + Math.max(0, speed) * 0.05, z - fz * back)
      camPos.lerp(target, 1 - Math.exp(-3.5 * dt))
      camLook.lerp(new THREE.Vector3(x + fx * 4, 1.2, z + fz * 4), 1 - Math.exp(-6 * dt))
    } else {
      // title screen: slow orbit around the island
      idleT += dt * 0.12
      camPos.set(Math.sin(idleT) * 52, 26, Math.cos(idleT) * 52)
      camLook.set(0, 0, 0)
    }
    camera.position.copy(camPos)
    camera.lookAt(camLook)
    renderer.render(scene, camera)
  }

  const stopLoop = runLoop(mount, frame)
  const stopResize = watchResize(mount, renderer, camera)

  const map: Record<string, keyof typeof keys> = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
  }

  return {
    start() {
      reels.forEach((r) => {
        r.got = false
        r.g.visible = true
      })
      got = 0
      elapsed = 0
      finished = false
      boost = 0
      reset()
      camPos.set(x - 9, 5, z)
      camLook.set(x, 1, z)
      playing = true
      paused = false
      pushHud()
    },
    setPaused(p) {
      paused = p
      if (p) Object.keys(keys).forEach((k) => (keys[k as keyof typeof keys] = false))
    },
    key(code, down) {
      if (code === "KeyR" && down) {
        reset()
        return true
      }
      const k = map[code]
      if (!k) return code === "Space"
      keys[k] = down
      return true
    },
    press(control, down) {
      if (control in keys) keys[control as keyof typeof keys] = down
    },
    dispose() {
      stopLoop()
      stopResize()
      disposeScene(scene, renderer)
    },
  }
}
