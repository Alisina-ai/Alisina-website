import * as THREE from "three"
import type RAPIERNS from "@dimforge/rapier3d-compat"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js"
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js"
import { ambassadorships, brands, creatorPrograms } from "@/config/site"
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
 * Ali Drive: a small stylized island you explore in a toy car.
 * Real rigid-body physics (Rapier) with a ray-cast vehicle, knockable letters,
 * brand pins, crates and cones, a ramp, partner billboards and film reels to collect.
 * Models: Kenney Car / Racing / Nature / Platformer kits (CC0).
 */

const ISLAND_R = 62
const PLAY_R = 52
const ROAD_IN = 27
const ROAD_OUT = 34
const ROAD_MID = (ROAD_IN + ROAD_OUT) / 2
const PLAZA_R = 15
const REELS = 10
const BEST_KEY = "alidrive-best-time"
const MAX_SPEED = 19
const ENGINE = 760
const CAR_S = 1.75

export interface DriveText {
  reels: string
  time: string
  allFound: string
}

type Rapier = typeof RAPIERNS

interface Dyn {
  mesh: THREE.Object3D
  body: RAPIERNS.RigidBody
  offset: THREE.Vector3
  home: { p: THREE.Vector3; q: THREE.Quaternion }
}

interface Reel {
  group: THREE.Group
  x: number
  y: number
  z: number
  taken: boolean
}

const grassNoise = (x: number, z: number) =>
  Math.sin(x * 0.11 + Math.cos(z * 0.07) * 2) * 0.5 + Math.sin(z * 0.13 - x * 0.05) * 0.35 + Math.sin((x + z) * 0.31) * 0.15

function groundHeight(x: number, z: number) {
  const r = Math.hypot(x, z)
  if (r < PLAY_R - 2) return 0
  if (r < PLAY_R + 2) {
    // a gentle grassy berm that keeps the car on the island
    const k = (r - (PLAY_R - 2)) / 4
    return Math.sin(k * Math.PI) * 0.9 + grassNoise(x, z) * 0.15 * k
  }
  if (r < ISLAND_R) return THREE.MathUtils.lerp(0.1, -1.4, (r - (PLAY_R + 2)) / (ISLAND_R - PLAY_R - 2))
  return -1.4 - (r - ISLAND_R) * 0.25
}

export function createDrive(mount: HTMLDivElement, hooks: GameHooks, text: DriveText): GameEngine {
  const quality = detectQuality()
  const renderer = makeRenderer(mount, quality)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, mount.clientWidth / Math.max(1, mount.clientHeight), 0.5, 400)
  camera.position.set(60, 55, 60)
  camera.lookAt(0, 0, 0)

  // Warm afternoon sky; fog fades the sea into the horizon.
  const SKY_TOP = "#6fb6ff"
  const HORIZON = "#ffd9b0"
  scene.background = canvasTexture(8, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, "#4f97f0")
    grad.addColorStop(0.45, SKY_TOP)
    grad.addColorStop(0.8, "#ffc9a1")
    grad.addColorStop(1, HORIZON)
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  })
  scene.fog = new THREE.Fog(HORIZON, 90, 230)

  const hemi = new THREE.HemisphereLight("#cfe6ff", "#8a63b8", 0.9)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight("#ffe2bd", 3.1)
  sun.castShadow = true
  const shadowSize = quality === "high" ? 2048 : quality === "medium" ? 1536 : 1024
  sun.shadow.mapSize.set(shadowSize, shadowSize)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.04
  sun.shadow.radius = 4
  const SUN_OFF = new THREE.Vector3(-22, 38, 16)
  const sc = sun.shadow.camera
  sc.left = -30
  sc.right = 30
  sc.top = 30
  sc.bottom = -30
  sc.near = 1
  sc.far = 120
  scene.add(sun, sun.target)

  const post = makePost(renderer, scene, camera, quality, {
    ao: { radius: 1.6, intensity: 2.4, falloff: 0.9, color: "#3b2160" },
    bloom: { intensity: 0.55, threshold: 0.85, radius: 0.6 },
    vignette: 0.42,
    saturation: 0.14,
    contrast: 0.06,
    exposure: 1,
  })

  const sfx = new Sfx()
  const rand = seeded(1997)
  const dyn: Dyn[] = []
  const reels: Reel[] = []
  const occupied: { x: number; z: number; r: number }[] = []
  const free = (x: number, z: number, r: number) => occupied.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r)

  // Mutable game state
  let RAPIER: Rapier | null = null
  let world: RAPIERNS.World | null = null
  let vehicle: RAPIERNS.DynamicRayCastVehicleController | null = null
  let chassis: RAPIERNS.RigidBody | null = null
  let car: THREE.Group | null = null
  const wheels: THREE.Object3D[] = []
  const wheelBase: THREE.Vector3[] = []
  let grassMat: THREE.ShaderMaterial | null = null
  let waterMat: THREE.ShaderMaterial | null = null
  let dust: Particles | null = null
  let sparks: Particles | null = null
  let petals: Particles | null = null
  let ready = false
  let playing = false
  let paused = false
  let found = 0
  let elapsed = 0
  let toastT = 0
  let toast = ""
  let disposed = false
  let attract = 0
  let acc = 0
  let honkCd = 0
  let hudT = 0
  const keys = { up: false, down: false, left: false, right: false, brake: false }
  let steer = 0
  const camPos = new THREE.Vector3(30, 30, 50)
  const camLook = new THREE.Vector3()
  const tmpV = new THREE.Vector3()
  const tmpQ = new THREE.Quaternion()
  const abort = new AbortController()

  const hud = () => {
    const s = elapsed
    hooks.onHud({
      time: `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`,
      reels: `${found}/${REELS}`,
      ...(toastT > 0 ? { toast } : {}),
    })
  }

  // --- Building the island -------------------------------------------------------
  function buildGround() {
    const size = ISLAND_R * 2 + 30
    const seg = quality === "low" ? 110 : 170
    const geo = new THREE.PlaneGeometry(size, size, seg, seg)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const colors = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    const gA = new THREE.Color("#7fc24a")
    const gB = new THREE.Color("#5ea83e")
    const gC = new THREE.Color("#c9cf5a")
    const sand = new THREE.Color("#f3d79c")
    const wet = new THREE.Color("#d7b77d")
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      const y = groundHeight(x, z)
      pos.setY(i, y)
      const r = Math.hypot(x, z)
      const n = grassNoise(x, z)
      c.copy(gA).lerp(gB, THREE.MathUtils.smoothstep(n, -0.2, 0.6))
      c.lerp(gC, THREE.MathUtils.smoothstep(-n, 0.45, 0.9) * 0.6)
      const sandK = THREE.MathUtils.smoothstep(r, PLAY_R + 1, PLAY_R + 4)
      c.lerp(sand, sandK)
      c.lerp(wet, THREE.MathUtils.smoothstep(r, ISLAND_R - 4, ISLAND_R))
      colors.set([c.r, c.g, c.b], i * 3)
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }))
    mesh.receiveShadow = true
    scene.add(mesh)
    return geo
  }

  function ringStrip(rIn: number, rOut: number, y: number, segs: number, uRepeat: number) {
    const g = new THREE.BufferGeometry()
    const p: number[] = []
    const uv: number[] = []
    const idx: number[] = []
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      p.push(ca * rIn, y, sa * rIn, ca * rOut, y, sa * rOut)
      uv.push((i / segs) * uRepeat, 0, (i / segs) * uRepeat, 1)
      if (i < segs) {
        const k = i * 2
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    }
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }

  function buildRoad() {
    const asphalt = canvasTexture(512, 256, (g, w, h) => {
      g.fillStyle = "#454055"
      g.fillRect(0, 0, w, h)
      const r = seeded(7)
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)"
        g.fillRect(r() * w, r() * h, 2, 2)
      }
      g.fillStyle = "#f4f1ea"
      g.fillRect(0, 10, w, 7)
      g.fillRect(0, h - 17, w, 7)
      g.fillStyle = "#ffc94a"
      for (let x = 0; x < w; x += 128) g.fillRect(x + 20, h / 2 - 4, 70, 8)
    })
    asphalt.wrapS = THREE.RepeatWrapping
    const segs = 220
    const road = new THREE.Mesh(ringStrip(ROAD_IN, ROAD_OUT, 0.03, segs, 52), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.85 }))
    road.receiveShadow = true
    scene.add(road)
    const curbTex = canvasTexture(64, 8, (g, w, h) => {
      g.fillStyle = "#e8453c"
      g.fillRect(0, 0, w / 2, h)
      g.fillStyle = "#fbf7f0"
      g.fillRect(w / 2, 0, w / 2, h)
    })
    curbTex.wrapS = THREE.RepeatWrapping
    const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.7 })
    for (const [a, b] of [
      [ROAD_IN - 0.7, ROAD_IN],
      [ROAD_OUT, ROAD_OUT + 0.7],
    ]) {
      const curb = new THREE.Mesh(ringStrip(a, b, 0.06, segs, 90), curbMat)
      curb.receiveShadow = true
      scene.add(curb)
    }
    // Checkered start line across the road at the south
    const check = canvasTexture(128, 32, (g, w, h) => {
      for (let x = 0; x < 16; x++)
        for (let y = 0; y < 4; y++) {
          g.fillStyle = (x + y) % 2 ? "#15121f" : "#ffffff"
          g.fillRect(x * 8, y * 8, 8, 8)
        }
    })
    const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_OUT - ROAD_IN, 1.6), new THREE.MeshStandardMaterial({ map: check, roughness: 0.8 }))
    line.rotation.x = -Math.PI / 2
    line.position.set(0, 0.05, ROAD_MID)
    line.receiveShadow = true
    scene.add(line)

    // Plaza: warm paving tiles, like a little town square
    const tiles = canvasTexture(512, 512, (g, w, h) => {
      g.fillStyle = "#f0b47a"
      g.fillRect(0, 0, w, h)
      const r = seeded(11)
      const n = 8
      for (let x = 0; x < n; x++)
        for (let y = 0; y < n; y++) {
          const s = 0.9 + r() * 0.15
          g.fillStyle = `rgb(${Math.round(236 * s)},${Math.round(165 * s)},${Math.round(108 * s)})`
          g.fillRect(x * (w / n) + 3, y * (h / n) + 3, w / n - 6, h / n - 6)
        }
    })
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping
    tiles.repeat.set(4, 4)
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_R, 96), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.9 }))
    plaza.rotation.x = -Math.PI / 2
    plaza.position.y = 0.025
    plaza.receiveShadow = true
    scene.add(plaza)
    const rim = new THREE.Mesh(ringStrip(PLAZA_R, PLAZA_R + 0.6, 0.05, 160, 60), new THREE.MeshStandardMaterial({ color: "#fbe6c8", roughness: 0.8 }))
    rim.receiveShadow = true
    scene.add(rim)
    // A path from the plaza to the ring road
    const path = new THREE.Mesh(new THREE.PlaneGeometry(6, ROAD_IN - PLAZA_R), new THREE.MeshStandardMaterial({ map: tiles.clone(), roughness: 0.9 }))
    ;(path.material as THREE.MeshStandardMaterial).map!.repeat.set(1.5, 2.2)
    path.rotation.x = -Math.PI / 2
    path.position.set(0, 0.024, (PLAZA_R + ROAD_IN) / 2)
    path.receiveShadow = true
    scene.add(path)
    occupied.push({ x: 0, z: 0, r: PLAZA_R + 1 })
  }

  function buildWater() {
    waterMat = new THREE.ShaderMaterial({
      transparent: true,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        { uTime: { value: 0 }, uShallow: { value: new THREE.Color("#6fe3e0") }, uDeep: { value: new THREE.Color("#2a7fd6") }, uFoam: { value: new THREE.Color("#ffffff") } },
      ]),
      vertexShader: `varying vec3 vW; 
        #include <fog_pars_vertex>
        void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        }`,
      fragmentShader: `uniform float uTime; uniform vec3 uShallow; uniform vec3 uDeep; uniform vec3 uFoam; varying vec3 vW;
        #include <fog_pars_fragment>
        void main(){
          float r = length(vW.xz);
          float d = clamp((r - ${ISLAND_R.toFixed(1)} + 6.0)/26.0, 0.0, 1.0);
          vec3 col = mix(uShallow, uDeep, smoothstep(0.0,1.0,d));
          float wave = sin(r*1.4 - uTime*1.6 + sin(atan(vW.z,vW.x)*7.0)*0.8);
          float foamBand = smoothstep(${(ISLAND_R - 5).toFixed(1)}, ${(ISLAND_R - 3).toFixed(1)}, r) * (1.0 - smoothstep(${(ISLAND_R - 1.5).toFixed(1)}, ${(ISLAND_R + 2.5).toFixed(1)}, r));
          float foam = foamBand * smoothstep(0.2, 0.9, wave*0.5+0.5);
          float sparkle = pow(max(0.0, sin(vW.x*0.9+uTime)*sin(vW.z*0.8-uTime*1.3)), 18.0)*0.5;
          col = mix(col, uFoam, foam*0.85) + sparkle;
          gl_FragColor = vec4(col, 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })
    const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600, 1, 1), waterMat)
    water.rotation.x = -Math.PI / 2
    water.position.y = -0.55
    scene.add(water)
  }

  function buildGrass() {
    const count = quality === "high" ? 36000 : quality === "medium" ? 18000 : 7000
    const blade = new THREE.BufferGeometry()
    const w = 0.09
    const h = 0.55
    blade.setAttribute("position", new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, -w * 0.6, h * 0.5, 0, w * 0.6, h * 0.5, 0, 0, h, 0], 3))
    blade.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 0.5, 1, 0.5, 0.5, 1], 2))
    blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4])
    grassMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uCar: { value: new THREE.Vector3(0, -99, 0) },
          uBase: { value: new THREE.Color("#4f9a36") },
          uTip: { value: new THREE.Color("#d7e86a") },
        },
      ]),
      vertexShader: `uniform float uTime; uniform vec3 uCar; varying float vH; varying float vShade;
        #include <fog_pars_vertex>
        void main(){
          vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0);
          vec3 root = (modelMatrix * instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
          float h = uv.y; vH = h;
          float wind = sin(uTime*1.7 + root.x*0.35 + root.z*0.27) * 0.12 + sin(uTime*3.1 + root.x*1.3) * 0.04;
          wp.x += wind * h * h; wp.z += wind * 0.6 * h * h;
          vec3 away = root - uCar; float d = length(away.xz);
          float push = (1.0 - smoothstep(0.6, 2.4, d)) * h;
          wp.xz += normalize(away.xz + 0.0001) * push * 0.55; wp.y -= push * 0.3;
          vShade = 0.85 + 0.15 * sin(root.x*0.7+root.z*0.3);
          vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `uniform vec3 uBase; uniform vec3 uTip; varying float vH; varying float vShade;
        #include <fog_pars_fragment>
        void main(){ vec3 c = mix(uBase*0.75, uTip, vH) * vShade; gl_FragColor = vec4(c,1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    })
    const mesh = new THREE.InstancedMesh(blade, grassMat, count)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const p = new THREE.Vector3()
    const r = seeded(404)
    let n = 0
    let guard = 0
    while (n < count && guard++ < count * 12) {
      const a = r() * Math.PI * 2
      const rr = Math.sqrt(r()) * (PLAY_R + 1)
      const x = Math.cos(a) * rr
      const z = Math.sin(a) * rr
      if (rr > ROAD_IN - 1.2 && rr < ROAD_OUT + 1.2) continue
      if (rr < PLAZA_R + 1) continue
      if (Math.abs(x) < 3.5 && z > PLAZA_R && z < ROAD_IN) continue
      // patches: denser where the noise says so
      if (grassNoise(x * 1.3, z * 1.3) < -0.15 + r() * 0.3) continue
      p.set(x, groundHeight(x, z) - 0.02, z)
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI)
      const k = 0.6 + r() * 0.9
      s.set(k, k * (0.8 + r() * 0.6), k)
      m.compose(p, q, s)
      mesh.setMatrixAt(n++, m)
    }
    mesh.count = n
    mesh.frustumCulled = false
    scene.add(mesh)
  }

  /** Merges many static clones into a few draw calls (one per material). */
  function batchStatic(objs: THREE.Object3D[]) {
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>()
    for (const o of objs) {
      o.updateMatrixWorld(true)
      o.traverse((c) => {
        const m = c as THREE.Mesh
        if (!m.isMesh || Array.isArray(m.material)) return
        // meshopt-quantized attributes are integers; expand to floats before baking transforms
        const src = m.geometry
        const g = new THREE.BufferGeometry()
        for (const k of ["position", "normal", "uv"]) {
          const a = src.getAttribute(k) as THREE.BufferAttribute | undefined
          const size = k === "uv" ? 2 : 3
          const arr = new Float32Array(src.getAttribute("position").count * size)
          if (a) for (let i = 0; i < a.count; i++) for (let c = 0; c < size; c++) arr[i * size + c] = a.getComponent(i, c)
          g.setAttribute(k, new THREE.BufferAttribute(arr, size))
        }
        if (src.index) g.setIndex(Array.from(src.index.array))
        g.applyMatrix4(m.matrixWorld)
        const ng = g.index ? g.toNonIndexed() : g
        const list = byMat.get(m.material) ?? []
        list.push(ng)
        byMat.set(m.material, list)
      })
    }
    byMat.forEach((list, mat) => {
      const merged = mergeGeometries(list, false)
      if (!merged) return
      const mesh = new THREE.Mesh(merged, mat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      scene.add(mesh)
      list.forEach((g) => g.dispose())
    })
  }

  function fitHeight(o: THREE.Object3D, h: number) {
    const b = new THREE.Box3().setFromObject(o)
    const s = h / Math.max(0.001, b.max.y - b.min.y)
    o.scale.multiplyScalar(s)
    return s
  }

  function staticBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, rotY = 0) {
    if (!world || !RAPIER) return
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY)
    // low friction so the car scrapes along walls instead of pinning against them
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(q).setFriction(0.25))
  }

  function addDynamic(mesh: THREE.Object3D, half: THREE.Vector3, center: THREE.Vector3, density: number, friction = 0.7, restitution = 0.15) {
    if (!world || !RAPIER) return
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(mesh.position.x, mesh.position.y, mesh.position.z)
        .setRotation(mesh.quaternion)
        .setLinearDamping(0.15)
        .setAngularDamping(0.25)
        .setCanSleep(true),
    )
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(center.x, center.y, center.z).setDensity(density).setFriction(friction).setRestitution(restitution),
      body,
    )
    body.sleep()
    dyn.push({ mesh, body, offset: new THREE.Vector3(), home: { p: mesh.position.clone(), q: mesh.quaternion.clone() } })
  }

  function localBox(o: THREE.Object3D) {
    const q = o.quaternion.clone()
    o.quaternion.identity()
    o.updateMatrixWorld(true)
    const b = new THREE.Box3().setFromObject(o)
    o.quaternion.copy(q)
    o.updateMatrixWorld(true)
    const half = b.getSize(new THREE.Vector3()).multiplyScalar(0.5)
    const center = b.getCenter(new THREE.Vector3()).sub(o.position)
    return { half, center }
  }

  function brandTexture(name: string, mark: string, color: string, sub: string, w = 1024, h = 512) {
    return canvasTexture(w, h, (g) => {
      const grad = g.createLinearGradient(0, 0, w, h)
      grad.addColorStop(0, color)
      grad.addColorStop(1, shade(color, -0.35))
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
      g.fillStyle = "rgba(255,255,255,0.08)"
      for (let i = -h; i < w; i += 46) {
        g.beginPath()
        g.moveTo(i, h)
        g.lineTo(i + h, 0)
        g.lineTo(i + h + 18, 0)
        g.lineTo(i + 18, h)
        g.fill()
      }
      g.fillStyle = "#ffffff"
      g.beginPath()
      g.arc(h * 0.42, h * 0.5, h * 0.27, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = color
      g.font = `900 ${Math.round(h * (mark.length > 2 ? 0.17 : 0.22))}px system-ui, sans-serif`
      g.textAlign = "center"
      g.textBaseline = "middle"
      g.fillText(mark, h * 0.42, h * 0.52)
      g.fillStyle = "#ffffff"
      g.textAlign = "left"
      let fs = h * 0.2
      g.font = `900 ${fs}px system-ui, sans-serif`
      while (g.measureText(name).width > w - h * 0.85 && fs > 20) {
        fs -= 4
        g.font = `900 ${fs}px system-ui, sans-serif`
      }
      g.fillText(name, h * 0.8, h * 0.44)
      g.font = `600 ${Math.round(h * 0.085)}px system-ui, sans-serif`
      g.fillStyle = "rgba(255,255,255,0.85)"
      g.fillText(sub, h * 0.8, h * 0.66)
    })
  }

  function buildProps(pack: THREE.Object3D, font: ReturnType<FontLoader["parse"]>) {
    if (!world || !RAPIER) return
    const statics: THREE.Object3D[] = []

    // Trees, rocks, bushes, flowers across the island (static, batched)
    const blossom = new THREE.MeshStandardMaterial({ color: "#f6a5c0", roughness: 0.85, name: "leafsBlossom" })
    const treeKinds = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree_pineRoundA", "tree_oak", "tree_detailed", "tree_cone"]
    const palms = ["tree_palmTall", "tree_palmDetailedTall"]
    const place = (name: string, x: number, z: number, h: number, colliderR: number, rot = rand() * Math.PI * 2) => {
      const o = cloneNamed(pack, name)
      fitHeight(o, h)
      o.position.set(x, groundHeight(x, z), z)
      o.rotation.y = rot
      statics.push(o)
      if (colliderR > 0) world!.createCollider(RAPIER!.ColliderDesc.cylinder(2, colliderR).setTranslation(x, 2, z).setFriction(0.1))
      occupied.push({ x, z, r: Math.max(colliderR, 0.8) })
      return o
    }

    // Billboards facing the road, one per partner
    const partners = [
      ...ambassadorships.map((p) => ({ name: p.name, mark: p.mark, color: p.color, sub: p.role })),
      ...creatorPrograms.map((p) => ({ name: p.name, mark: p.mark, color: p.color, sub: "Creator Partner Program" })),
    ]
    const brandList = brands.slice(0, 4).map((b, i) => ({ name: b.name, mark: b.name.slice(0, 2).toUpperCase(), color: ["#3b99fc", "#7a5cff", "#f6851b", "#14b8a6"][i % 4], sub: "Brand collab" }))
    const boards = [...partners, ...brandList].slice(0, 9)
    boards.forEach((b, i) => {
      const a = (i / boards.length) * Math.PI * 2 + 0.35
      const r = ROAD_OUT + 5.2
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      const o = cloneNamed(pack, "billboard")
      fitHeight(o, 5.2)
      o.position.set(x, 0, z)
      // the chase camera always looks north, so boards face south (+z) to stay readable
      o.rotation.y = THREE.MathUtils.clamp(-x / 60, -0.45, 0.45)
      const tex = brandTexture(b.name, b.mark, b.color, b.sub)
      // the kit's banner UVs run past 0..1 and rely on repeat wrapping
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping
      o.traverse((c) => {
        const m = c as THREE.Mesh
        if (!m.isMesh) return
        const mats = Array.isArray(m.material) ? m.material : [m.material]
        m.material = mats.map((mm) => {
          const sm = mm as THREE.MeshStandardMaterial
          if (sm.map && sm.name === "tankco") {
            const n = sm.clone()
            tex.flipY = sm.map.flipY
            n.map = tex
            n.emissive = new THREE.Color("#ffffff")
            n.emissiveMap = tex
            n.emissiveIntensity = 0.35
            return n
          }
          return sm
        }) as unknown as THREE.Material
        if (Array.isArray(m.material) && m.material.length === 1) m.material = m.material[0]
      })
      scene.add(o)
      // collide with the two legs and the raised panel only, not a solid block down to the ground
      const { half } = localBox(o)
      const ry = o.rotation.y
      for (const sx of [-1, 1]) {
        const lx = sx * half.x * 0.82
        staticBox(x + Math.cos(ry) * lx, half.y, z - Math.sin(ry) * lx, 0.22, half.y, 0.22, ry)
      }
      staticBox(x, half.y * 1.45, z, half.x, half.y * 0.55, Math.max(0.3, half.z), ry)
      occupied.push({ x, z, r: half.x + 1 })
    })

    // Start gantry: banner towers and flags either side of the checkered line
    for (const sx of [-1, 1]) {
      const t = cloneNamed(pack, sx < 0 ? "bannerTowerRed" : "bannerTowerGreen")
      fitHeight(t, 5)
      const x = sx * (ROAD_OUT - ROAD_IN) * 0.5 + 0
      t.position.set(x * 1.35, 0, ROAD_MID + (sx < 0 ? -1.8 : 1.8))
      t.position.x = sx * 4.6
      t.position.z = sx < 0 ? ROAD_OUT + 1.6 : ROAD_IN - 1.6
      statics.push(t)
      staticBox(t.position.x, 2.5, t.position.z, 0.5, 2.5, 0.5)
    }
    const flag = cloneNamed(pack, "flagCheckers")
    fitHeight(flag, 3.4)
    flag.position.set(-1.6, 0, ROAD_OUT + 1.4)
    statics.push(flag)

    // Grandstand + tent overlooking the start
    const stand = cloneNamed(pack, "grandStandCovered")
    fitHeight(stand, 4.2)
    stand.position.set(0, 0, ROAD_OUT + 7.5)
    stand.rotation.y = Math.PI
    scene.add(stand)
    {
      const { half } = localBox(stand)
      staticBox(stand.position.x, half.y, stand.position.z, half.x, half.y, half.z)
      occupied.push({ x: 0, z: ROAD_OUT + 7.5, r: half.x + 1 })
    }
    const tent = cloneNamed(pack, "tent_detailedOpen")
    fitHeight(tent, 2.6)
    tent.position.set(-12, 0, ROAD_OUT + 6)
    tent.rotation.y = 0.5
    statics.push(tent)
    staticBox(-12, 1.2, ROAD_OUT + 6, 1.5, 1.2, 1.5, 0.5)
    occupied.push({ x: -12, z: ROAD_OUT + 6, r: 2.5 })

    // Ramps: one on the east straight of the ring, one in the west field
    // the kit ramp rises toward -z from a corner origin; centre it, then aim it along the
    // anticlockwise driving direction (north on the east side, south on the west side)
    const ramps: [number, number, number][] = [
      [ROAD_MID, 2, 0],
      [-ROAD_MID, -2, Math.PI],
    ]
    for (const [x, z, rot] of ramps) {
      const model = cloneNamed(pack, "ramp")
      fitHeight(model, 1.25)
      model.scale.x *= 1.6
      const c = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3())
      model.position.set(-c.x, 0, -c.z)
      const ramp = new THREE.Group()
      ramp.add(model)
      ramp.position.set(x, 0, z)
      ramp.rotation.y = rot
      scene.add(ramp)
      ramp.updateMatrixWorld(true)
      const verts: number[] = []
      ramp.traverse((c) => {
        const m = c as THREE.Mesh
        if (!m.isMesh) return
        const p = m.geometry.attributes.position
        for (let i = 0; i < p.count; i++) {
          tmpV.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)
          verts.push(tmpV.x, tmpV.y, tmpV.z)
        }
      })
      const hull = RAPIER.ColliderDesc.convexHull(new Float32Array(verts))
      if (hull) world.createCollider(hull.setFriction(0.9))
      occupied.push({ x, z, r: 3.2 })
    }

    // Big knockable letters spelling the name in the plaza
    const letters = "ALISINA"
    const letterMat = [new THREE.MeshStandardMaterial({ color: "#ff6a3d", roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: "#ffd2a8", roughness: 0.6 })]
    let cursor = 0
    const geos = letters.split("").map((ch) => {
      const g = new TextGeometry(ch, { font, size: 2.3, depth: 0.9, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 })
      g.computeBoundingBox()
      return g
    })
    const widths = geos.map((g) => g.boundingBox!.max.x - g.boundingBox!.min.x)
    const total = widths.reduce((a, b) => a + b, 0) + (letters.length - 1) * 0.45
    cursor = -total / 2
    geos.forEach((g, i) => {
      const bb = g.boundingBox!
      g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2)
      const m = new THREE.Mesh(g, letterMat)
      m.castShadow = true
      m.receiveShadow = true
      const x = cursor + widths[i] / 2
      cursor += widths[i] + 0.45
      m.position.set(x, 0.02, -6.5)
      scene.add(m)
      const h = bb.max.y - bb.min.y
      addDynamic(m, new THREE.Vector3(widths[i] / 2, h / 2, 0.5), new THREE.Vector3(0, h / 2, 0), 0.9, 0.8, 0.05)
    })

    // Brand "bowling pins": tall blocks with partner marks, triangle formation, east plaza
    const pinTex = boards.map((b) => brandTexture(b.name, b.mark, b.color, "", 256, 512))
    let pi = 0
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k <= row; k++) {
        const b = boards[pi % boards.length]
        const tex = pinTex[pi % pinTex.length]
        pi++
        tex.wrapS = THREE.ClampToEdgeWrapping
        const side = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.5 })
        const face = new THREE.MeshStandardMaterial({ map: canvasTexture(256, 512, (g, w, h) => {
          g.fillStyle = "#ffffff"
          g.fillRect(0, 0, w, h)
          g.fillStyle = b.color
          g.fillRect(0, 0, w, 40)
          g.fillRect(0, h - 40, w, 40)
          g.beginPath()
          g.arc(w / 2, h * 0.42, w * 0.36, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = "#ffffff"
          g.font = `900 ${b.mark.length > 2 ? 64 : 84}px system-ui, sans-serif`
          g.textAlign = "center"
          g.textBaseline = "middle"
          g.fillText(b.mark, w / 2, h * 0.43)
          g.fillStyle = "#15121f"
          let fs = 44
          g.font = `800 ${fs}px system-ui, sans-serif`
          while (g.measureText(b.name).width > w - 20 && fs > 14) {
            fs -= 2
            g.font = `800 ${fs}px system-ui, sans-serif`
          }
          g.fillText(b.name, w / 2, h * 0.75)
        }), roughness: 0.5 })
        const pin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.9), [side, side, side, side, face, face])
        pin.castShadow = true
        pin.receiveShadow = true
        pin.position.set(8.5 + row * 1.15, 0.01, 1.5 + (k - row / 2) * 1.25)
        pin.rotation.y = -Math.PI / 2
        scene.add(pin)
        addDynamic(pin, new THREE.Vector3(0.45, 1, 0.45), new THREE.Vector3(0, 1, 0), 0.35, 0.6, 0.1)
      }
    }

    // Crate wall, west plaza
    const crateNames = ["p_crate", "p_crate-strong"]
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4 - row; k++) {
        const c = cloneNamed(pack, crateNames[(row + k) % 2])
        fitHeight(c, 1)
        c.position.set(-9, 0.01 + row * 1.0, -1.5 + (k - (3 - row) / 2) * 1.05)
        scene.add(c)
        const { half, center } = localBox(c)
        addDynamic(c, half, center, 0.25)
      }
    }

    // Cones along the ring road + a few barrels
    const coneSpots = [0.9, 1.0, 1.1, 2.4, 2.5, 2.6, 4.0, 4.1, 4.2, 5.4, 5.5]
    coneSpots.forEach((a, i) => {
      const c = cloneNamed(pack, "cone")
      fitHeight(c, 0.75)
      const r = ROAD_MID + ((i % 3) - 1) * 1.8
      c.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r)
      scene.add(c)
      const { half, center } = localBox(c)
      addDynamic(c, half, center, 0.15, 0.6, 0.2)
    })
    for (let i = 0; i < 6; i++) {
      const c = cloneNamed(pack, "p_barrel")
      fitHeight(c, 1)
      const a = -2.2 + i * 0.12
      c.position.set(Math.cos(a) * (PLAZA_R + 4), 0.02, Math.sin(a) * (PLAZA_R + 4))
      scene.add(c)
      const { half, center } = localBox(c)
      addDynamic(c, half, center, 0.3)
    }

    // Parked cars near the grandstand
    ;[
      ["taxi", 8, ROAD_OUT + 6, 1.2],
      ["van", 12, ROAD_OUT + 4, 1.0],
      ["police", -7, ROAD_OUT + 3.2, -1.3],
    ].forEach(([n, x, z, r]) => {
      const o = cloneNamed(pack, n as string)
      fitHeight(o, n === "van" ? 2.2 : 1.6)
      o.position.set(x as number, 0, z as number)
      o.rotation.y = r as number
      scene.add(o)
      const { half, center } = localBox(o)
      staticBox(o.position.x + center.x, half.y, o.position.z + center.z, half.x, half.y, half.z, r as number)
      occupied.push({ x: x as number, z: z as number, r: 2.5 })
    })

    // Light posts around the plaza
    // Angles keep the posts clear of the plaza path (+z) and the usual lines through the plaza.
    for (const deg of [45, 135, 160, 200, 300, 330]) {
      const a = THREE.MathUtils.degToRad(deg)
      const o = cloneNamed(pack, "lightPostModern")
      fitHeight(o, 4.2)
      const x = Math.cos(a) * (PLAZA_R + 1.2)
      const z = Math.sin(a) * (PLAZA_R + 1.2)
      o.position.set(x, 0, z)
      o.lookAt(0, 0, 0)
      statics.push(o)
      // a rounded, slippery post so the car glances off instead of wedging against it
      world.createCollider(RAPIER.ColliderDesc.cylinder(2.1, 0.22).setTranslation(x, 2.1, z).setFriction(0.05).setRestitution(0.2))
      occupied.push({ x, z, r: 1.6 })
    }

    // Vegetation
    const fieldR = (min: number, max: number) => {
      const a = rand() * Math.PI * 2
      const r = min + rand() * (max - min)
      return [Math.cos(a) * r, Math.sin(a) * r] as const
    }
    let tries = 0
    let placed = 0
    while (placed < 70 && tries++ < 2000) {
      const [x, z] = rand() < 0.75 ? fieldR(ROAD_OUT + 3, PLAY_R - 1) : fieldR(PLAZA_R + 3, ROAD_IN - 2.5)
      if (!free(x, z, 2.2)) continue
      const kind = treeKinds[Math.floor(rand() * treeKinds.length)]
      const t = place(kind, x, z, 4.2 + rand() * 3.2, 0.45)
      if (rand() < 0.22) {
        t.traverse((c) => {
          const m = c as THREE.Mesh
          if (m.isMesh && /leaf/i.test((m.material as THREE.Material).name)) m.material = blossom
        })
      }
      placed++
    }
    // Palms on the beach ring
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rand() * 0.2
      const r = PLAY_R + 2.5 + rand() * 2
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      if (!free(x, z, 1.5)) continue
      place(palms[i % 2], x, z, 6 + rand() * 2.5, 0.4)
    }
    // Rocks (static)
    for (let i = 0, t = 0; i < 22 && t < 600; t++) {
      const [x, z] = fieldR(ROAD_OUT + 3, PLAY_R + 3)
      if (!free(x, z, 1.6)) continue
      const kinds = ["rock_largeA", "rock_largeB", "rock_largeC", "rock_tallA", "stone_largeA"]
      place(kinds[i % kinds.length], x, z, 0.9 + rand() * 1.4, 0.9)
      i++
    }
    // Bushes, flowers, mushrooms (no collision)
    const small = ["plant_bushDetailed", "plant_bushLarge", "plant_bush", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "mushroom_redGroup"]
    const smallH = [1.0, 1.3, 0.8, 0.6, 0.6, 0.6, 0.6, 0.5]
    for (let i = 0, t = 0; i < (quality === "low" ? 90 : 180) && t < 4000; t++) {
      const [x, z] = rand() < 0.7 ? fieldR(ROAD_OUT + 1.5, PLAY_R + 1) : fieldR(PLAZA_R + 1.2, ROAD_IN - 1.5)
      if (!free(x, z, 0.3)) continue
      const k = Math.floor(rand() * small.length)
      const o = cloneNamed(pack, small[k])
      fitHeight(o, smallH[k] * (0.8 + rand() * 0.6))
      o.position.set(x, groundHeight(x, z), z)
      o.rotation.y = rand() * Math.PI * 2
      statics.push(o)
      i++
    }
    // Picnic corner: campfire + log stack + fence
    const camp = cloneNamed(pack, "campfire_stones")
    fitHeight(camp, 0.5)
    camp.position.set(-20, 0, -38)
    statics.push(camp)
    const logs = cloneNamed(pack, "log_stack")
    fitHeight(logs, 1)
    logs.position.set(-17.5, 0, -39)
    statics.push(logs)
    staticBox(-17.5, 0.5, -39, 1, 0.5, 0.7)

    batchStatic(statics)
  }

  function makeReel() {
    const g = new THREE.Group()
    const shape = new THREE.Shape()
    shape.absarc(0, 0, 0.7, 0, Math.PI * 2, false)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const hole = new THREE.Path()
      hole.absarc(Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.15, 0, Math.PI * 2, true)
      shape.holes.push(hole)
    }
    const hub = new THREE.Path()
    hub.absarc(0, 0, 0.09, 0, Math.PI * 2, true)
    shape.holes.push(hub)
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 28 })
    geo.center()
    const metal = new THREE.MeshStandardMaterial({ color: "#ffd36a", metalness: 0.9, roughness: 0.25, emissive: "#ff9a1a", emissiveIntensity: 0.25 })
    const a = new THREE.Mesh(geo, metal)
    a.position.z = 0.13
    const b = new THREE.Mesh(geo, metal)
    b.position.z = -0.13
    const film = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.2, 32), new THREE.MeshStandardMaterial({ color: "#2a1f3d", roughness: 0.35, metalness: 0.2 }))
    film.rotation.x = Math.PI / 2
    ;[a, b, film].forEach((m) => {
      m.castShadow = true
      g.add(m)
    })
    // soft glow halo + light beam so reels read from far away
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot("#ffd36a"), color: "#ffb347", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }))
    halo.scale.set(2.6, 2.6, 1)
    g.add(halo)
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.6, 7, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: "#ffcf6a", transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    )
    beam.position.y = 2.6
    beam.name = "beam"
    g.add(beam)
    return g
  }

  function buildReels() {
    const spots: [number, number, number][] = [
      [0, 1.4, -11.5],
      [ROAD_MID, 2.6, -8],
      [Math.cos(2.5) * ROAD_MID, 1.3, Math.sin(2.5) * ROAD_MID],
      [Math.cos(4.0) * ROAD_MID, 1.3, Math.sin(4.0) * ROAD_MID],
      [Math.cos(5.3) * ROAD_MID, 1.3, Math.sin(5.3) * ROAD_MID],
      [-41, 1.3, 14],
      [38, 1.3, 26],
      [-14, 1.3, -40],
      [24, 1.3, -40],
      [-ROAD_MID, 2.6, 8],
    ]
    spots.slice(0, REELS).forEach(([x, y, z]) => {
      const group = makeReel()
      group.position.set(x, y, z)
      scene.add(group)
      reels.push({ group, x, y, z, taken: false })
    })
  }

  function buildCar(pack: THREE.Object3D) {
    if (!world || !RAPIER) return
    car = new THREE.Group()
    const model = cloneNamed(pack, "sedan-sports")
    model.scale.setScalar(CAR_S)
    // Paint the body in Ali's purple while keeping the kit's colormap details.
    model.traverse((c) => {
      const m = c as THREE.Mesh
      if (m.isMesh && m.material) {
        const mat = (m.material as THREE.MeshStandardMaterial).clone()
        mat.roughness = 0.35
        mat.metalness = 0.15
        m.material = mat
      }
    })
    car.add(model)
    car.updateMatrixWorld(true)
    const names = ["wheel-front-left", "wheel-front-right", "wheel-back-left", "wheel-back-right"]
    names.forEach((n) => {
      const w = model.getObjectByName(n)
      if (!w) return
      // pivot each wheel on its hub (bbox centre) so it spins true, keeping its own (dequantization) transform
      const c = new THREE.Box3().setFromObject(w).getCenter(new THREE.Vector3())
      wheelBase.push(c.clone())
      const holder = new THREE.Group()
      holder.position.copy(c)
      car!.add(holder)
      holder.updateMatrixWorld(true)
      holder.attach(w)
      car!.remove(holder)
      wheels.push(holder)
      scene.add(holder)
    })
    scene.add(car)

    const start = new THREE.Vector3(2.5, 1.2, ROAD_MID)
    chassis = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(start.x, start.y, start.z)
        .setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2))
        .setCanSleep(false)
        .setAngularDamping(0.8)
        .setLinearDamping(0.08)
        .setCcdEnabled(true),
    )
    const box = new THREE.Box3().setFromObject(model)
    const hx = (box.max.x - box.min.x) / 2
    const hz = (box.max.z - box.min.z) / 2
    world.createCollider(RAPIER.ColliderDesc.cuboid(hx * 0.92, 0.32, hz * 0.95).setTranslation(0, 0.62, 0).setDensity(32).setFriction(0.3).setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min).setRestitution(0.05), chassis)
    vehicle = world.createVehicleController(chassis)
    ;(vehicle as unknown as { setIndexForwardAxis: number }).setIndexForwardAxis = 2
    const radius = 0.3 * CAR_S
    wheelBase.forEach((p, i) => {
      vehicle!.addWheel({ x: p.x, y: p.y + 0.25, z: p.z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.3, radius)
      vehicle!.setWheelSuspensionStiffness(i, 28)
      vehicle!.setWheelSuspensionCompression(i, 2.6)
      vehicle!.setWheelSuspensionRelaxation(i, 3.4)
      vehicle!.setWheelMaxSuspensionTravel(i, 0.35)
      vehicle!.setWheelFrictionSlip(i, 2.4)
      vehicle!.setWheelSideFrictionStiffness(i, 1)
      vehicle!.setWheelMaxSuspensionForce(i, 1e5)
    })
  }

  function resetCar(toStart = false) {
    if (!chassis) return
    const p = chassis.translation()
    const yaw = toStart ? Math.PI / 2 : new THREE.Euler().setFromQuaternion(new THREE.Quaternion(chassis.rotation().x, chassis.rotation().y, chassis.rotation().z, chassis.rotation().w), "YXZ").y
    const pos = toStart ? { x: 2.5, y: 1.2, z: ROAD_MID } : { x: p.x, y: Math.max(1.2, p.y + 1), z: p.z }
    chassis.setTranslation(pos, true)
    chassis.setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), true)
    chassis.setLinvel({ x: 0, y: 0, z: 0 }, true)
    chassis.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }

  // --- Load everything ------------------------------------------------------------
  ;(async () => {
    try {
      const rapierP = import("@dimforge/rapier3d-compat")
      const [worldBuf, hdrBuf, fontBuf] = await fetchAll(["/games/drive/world.glb", "/games/drive/sky.hdr", "/games/drive/letters.json"], (p) => hooks.onProgress(p * 0.85), abort.signal)
      const R = (await rapierP).default
      await R.init()
      if (disposed) return
      hooks.onProgress(0.92)
      RAPIER = R
      world = new R.World({ x: 0, y: -22, z: 0 })
      const gltf = await parseGLB(worldBuf)
      warmFoliage(gltf.scene)
      const env = parseHDR(hdrBuf, renderer)
      scene.environment = env
      scene.environmentIntensity = 0.55
      const font = new FontLoader().parse(JSON.parse(new TextDecoder().decode(fontBuf)))

      const groundGeo = buildGround()
      // Ground collider straight from the rendered terrain
      const gp = groundGeo.attributes.position.array as Float32Array
      world.createCollider(R.ColliderDesc.trimesh(new Float32Array(gp), new Uint32Array(groundGeo.index!.array)).setFriction(1))
      buildRoad()
      buildWater()
      buildProps(gltf.scene, font)
      buildGrass()
      buildReels()
      buildCar(gltf.scene)

      dust = new Particles(quality === "low" ? 120 : 260, softDot("#ffffff"), "#f3dcc0", { gravity: 0.6, drag: 2.2, grow: 2.2, opacity: 0.55 })
      sparks = new Particles(160, softDot("#ffffff"), "#ffd36a", { gravity: -6, drag: 1.2, grow: 0.6, additive: true })
      petals = new Particles(90, softDot("#ffffff"), "#ffb3c8", { gravity: -0.15, drag: 0.2, grow: 1, opacity: 0.8 })
      ;[dust, sparks, petals].forEach((p) => scene.add(p.points))
      // let the physics settle the props before the first frame
      for (let i = 0; i < 30; i++) world.step()
      ready = true
      hooks.onProgress(1)
      hooks.onReady()
    } catch (e) {
      if (!disposed) hooks.onError(e instanceof Error ? e.message : "Could not load the game")
    }
  })()

  // --- Simulation ---------------------------------------------------------------------
  const adapt = adaptiveQuality(renderer, post, mount)

  function stepPhysics(dt: number) {
    if (!world || !vehicle || !chassis) return
    const speed = vehicle.currentVehicleSpeed()
    const throttle = playing && !paused ? (keys.up ? 1 : 0) - (keys.down ? 1 : 0) : 0
    const steerTarget = playing && !paused ? (keys.left ? 1 : 0) - (keys.right ? 1 : 0) : 0
    const steerMax = THREE.MathUtils.lerp(0.55, 0.22, Math.min(1, Math.abs(speed) / MAX_SPEED))
    steer = THREE.MathUtils.damp(steer, steerTarget * steerMax, 10, dt)
    let engine = 0
    let brake = 0
    if (throttle > 0) engine = ENGINE * Math.max(0, 1 - Math.max(0, speed) / MAX_SPEED)
    else if (throttle < 0) {
      if (speed > 1) brake = 9
      else engine = -ENGINE * 0.6 * Math.max(0, 1 - Math.max(0, -speed) / (MAX_SPEED * 0.45))
    } else brake = 0.8
    if (keys.brake) brake = 6
    for (let i = 0; i < 4; i++) {
      if (i < 2) vehicle.setWheelSteering(i, steer)
      vehicle.setWheelEngineForce(i, i >= 2 ? engine : engine * 0.35)
      vehicle.setWheelBrake(i, i >= 2 && keys.brake ? 14 : brake)
      if (i >= 2) vehicle.setWheelFrictionSlip(i, keys.brake ? 0.9 : 2.4)
    }
    vehicle.updateVehicle(dt)
    world.step()
    guardChassis(dt, throttle)
  }

  // Keeps the car drivable after any crash: no NaN, no runaway spin, auto-recover when flipped or wedged.
  let lastGood = { x: 2.5, y: 1.2, z: ROAD_MID }
  let flipT = 0
  let pinT = 0
  let trailT = 0
  const trail: { x: number; y: number; z: number }[] = []
  let recoveries = 0
  let wedgeT = 0
  const finite = (v: { x: number; y: number; z: number }) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)
  function guardChassis(dt: number, throttle: number) {
    if (!chassis || !vehicle) return
    const p = chassis.translation()
    const lv = chassis.linvel()
    const av = chassis.angvel()
    const r = chassis.rotation()
    if (!finite(p) || !finite(lv) || !finite(av) || !Number.isFinite(r.w)) {
      chassis.setTranslation({ x: lastGood.x, y: lastGood.y + 1, z: lastGood.z }, true)
      chassis.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      chassis.setLinvel({ x: 0, y: 0, z: 0 }, true)
      chassis.setAngvel({ x: 0, y: 0, z: 0 }, true)
      return
    }
    // clamp explosive velocities from deep penetrations
    const ls = Math.hypot(lv.x, lv.y, lv.z)
    if (ls > 40) chassis.setLinvel({ x: (lv.x / ls) * 40, y: (lv.y / ls) * 40, z: (lv.z / ls) * 40 }, true)
    const as = Math.hypot(av.x, av.y, av.z)
    if (as > 12) chassis.setAngvel({ x: (av.x / as) * 12, y: (av.y / as) * 12, z: (av.z / as) * 12 }, true)
    // fell off the world
    if (p.y < -8 || Math.hypot(p.x, p.z) > 400) {
      resetCar(true)
      return
    }
    const upY = 1 - 2 * (r.x * r.x + r.z * r.z) // world-up component of the car's up axis
    const contacts = [0, 1, 2, 3].filter((i) => vehicle!.wheelIsInContact(i)).length
    // breadcrumb of recent spots where the car was driving freely; recovery goes back ~1.5 s
    trailT += dt
    if (trailT > 0.5) {
      trailT = 0
      if (upY > 0.8 && contacts >= 3 && ls > 2) {
        trail.push({ x: p.x, y: p.y, z: p.z })
        if (trail.length > 4) trail.shift()
        lastGood = trail[0]
      }
    }
    flipT = upY < 0.45 && ls < 3 ? flipT + dt : 0
    // throttle held but nothing moving: beached on a prop (wheels off the ground) or pinned against a wall
    const still = throttle !== 0 && ls < 0.5
    wedgeT = still && contacts < 3 ? wedgeT + dt : 0
    pinT = still ? pinT + dt : 0
    if (flipT > 1.2 || wedgeT > 1.5 || pinT > 3) {
      const moveBack = wedgeT > 1.5 || pinT > 3
      flipT = 0
      wedgeT = 0
      pinT = 0
      resetCar()
      if (moveBack) {
        const g = lastGood
        // face along the ring (anticlockwise) when on/near the road, else keep heading
        const rr = Math.hypot(g.x, g.z)
        if (rr > ROAD_IN - 4 && rr < ROAD_OUT + 4) {
          const yaw = Math.atan2(g.z / rr, -g.x / rr)
          chassis.setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), true)
        }
        chassis.setTranslation({ x: g.x, y: g.y + 0.6, z: g.z }, true)
        trail.length = 0
      }
      recoveries++
    }
  }

  function syncVisuals(dt: number, t: number) {
    if (!chassis || !car || !vehicle) return
    const p = chassis.translation()
    const r = chassis.rotation()
    car.position.set(p.x, p.y, p.z)
    car.quaternion.set(r.x, r.y, r.z, r.w)
    car.updateMatrixWorld(true)
    wheels.forEach((w, i) => {
      const base = wheelBase[i]
      const susp = vehicle!.wheelSuspensionLength(i) ?? 0.3
      tmpV.set(base.x, base.y + 0.25 - susp, base.z).applyMatrix4(car!.matrixWorld)
      w.position.copy(tmpV)
      tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), vehicle!.wheelSteering(i) ?? 0)
      w.quaternion.copy(car!.quaternion).multiply(tmpQ)
      const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), vehicle!.wheelRotation(i) ?? 0)
      w.quaternion.multiply(spin)
    })
    dyn.forEach((d) => {
      const bp = d.body.translation()
      const br = d.body.rotation()
      d.mesh.position.set(bp.x, bp.y, bp.z)
      d.mesh.quaternion.set(br.x, br.y, br.z, br.w)
    })

    // Dust from the rear wheels
    const speed = Math.abs(vehicle.currentVehicleSpeed())
    const lv = chassis.linvel()
    const fwd = tmpV.set(0, 0, 1).applyQuaternion(car.quaternion)
    const lateral = Math.abs(lv.x * fwd.z - lv.z * fwd.x)
    const amount = (speed > 6 ? (speed - 6) / 10 : 0) + (lateral > 2.5 ? 0.6 : 0) + (keys.brake && speed > 3 ? 0.8 : 0)
    if (dust && amount > 0) {
      for (const i of [2, 3]) {
        if (!vehicle.wheelIsInContact(i)) continue
        if (Math.random() > amount * dt * 40) continue
        const w = wheels[i].position
        dust.emit(w.x + (Math.random() - 0.5) * 0.3, 0.2, w.z + (Math.random() - 0.5) * 0.3, -lv.x * 0.15 + (Math.random() - 0.5), 0.6 + Math.random() * 0.6, -lv.z * 0.15 + (Math.random() - 0.5), 0.9 + Math.random() * 0.5, 0.45)
      }
    }
    // Drifting petals near the camera target
    if (petals && Math.random() < dt * 6) {
      petals.emit(p.x + (Math.random() - 0.5) * 40, 6 + Math.random() * 4, p.z + (Math.random() - 0.5) * 30 - 6, 0.6 + Math.random() * 0.5, -0.4, 0.3, 9, 0.18)
    }
    dust?.update(dt)
    sparks?.update(dt)
    petals?.update(dt)

    // Reels: spin, bob, collect
    reels.forEach((rl, i) => {
      if (rl.taken) return
      rl.group.rotation.y = t * 1.6 + i
      rl.group.position.y = rl.y + Math.sin(t * 2 + i) * 0.18
      if (playing && Math.hypot(rl.x - p.x, rl.z - p.z) < 2.3 && Math.abs(rl.group.position.y - p.y) < 3) {
        rl.taken = true
        rl.group.visible = false
        found++
        sfx.coin()
        for (let k = 0; k < 40; k++) {
          const a = Math.random() * Math.PI * 2
          const v = 2 + Math.random() * 4
          sparks?.emit(rl.x, rl.group.position.y, rl.z, Math.cos(a) * v, 3 + Math.random() * 5, Math.sin(a) * v, 0.8 + Math.random() * 0.6, 0.35)
        }
        if (found >= REELS) finish()
      }
    })

    if (grassMat) {
      grassMat.uniforms.uTime.value = t
      grassMat.uniforms.uCar.value.set(p.x, p.y, p.z)
    }
    if (waterMat) waterMat.uniforms.uTime.value = t

    // Shadow camera follows the car for crisp shadows
    sun.position.set(p.x + SUN_OFF.x, SUN_OFF.y, p.z + SUN_OFF.z)
    sun.target.position.set(p.x, 0, p.z)
  }

  function updateCamera(dt: number, t: number) {
    if (!chassis) {
      camera.position.set(Math.cos(t * 0.1) * 70, 48, Math.sin(t * 0.1) * 70)
      camera.lookAt(0, 0, 0)
      return
    }
    const p = chassis.translation()
    const lv = chassis.linvel()
    if (!playing) {
      // attract mode: slow orbit around the island, drifting toward the car
      attract += dt
      const a = attract * 0.08 + 0.6
      tmpV.set(Math.cos(a) * 46, 30, Math.sin(a) * 46)
      camPos.lerp(tmpV, 1 - Math.exp(-dt * 1.5))
      camLook.lerp(new THREE.Vector3(p.x * 0.4, 0, p.z * 0.4), 1 - Math.exp(-dt * 2))
    } else {
      const portrait = camera.aspect < 0.9
      const dist = portrait ? 1.35 : 1
      tmpV.set(p.x + lv.x * 0.25, 0, p.z + lv.z * 0.25)
      camLook.lerp(tmpV, 1 - Math.exp(-dt * 5))
      const target = new THREE.Vector3(camLook.x, 11.5 * dist, camLook.z + 10.5 * dist)
      camPos.lerp(target, 1 - Math.exp(-dt * 4))
    }
    camera.position.copy(camPos)
    camera.lookAt(camLook.x, camLook.y + 0.6, camLook.z)
  }

  function finish() {
    playing = false
    const best = readBest(BEST_KEY)
    const newBest = best === null || elapsed < best
    if (newBest) writeBest(BEST_KEY, elapsed)
    const f = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`
    hooks.onOver({ score: f(elapsed), best: f(newBest ? elapsed : best!), newBest, headline: text.allFound })
  }

  let tAll = 0
  const stop = runLoop(mount, (dt) => {
    tAll += dt
    if (ready && !paused) {
      acc += dt
      const h = 1 / 60
      let n = 0
      while (acc >= h && n < 4) {
        stepPhysics(h)
        acc -= h
        n++
      }
      if (n === 4) acc = 0
      if (playing) {
        elapsed += dt
        if (toastT > 0) toastT -= dt
        honkCd -= dt
        hudT -= dt
        if (hudT <= 0) {
          hudT = 0.1
          hud()
        }
        adapt(dt)
      }
    }
    if (ready) syncVisuals(paused ? 0 : dt, tAll)
    updateCamera(dt, tAll)
    post.render(dt)
  })
  const unwatch = watchResize(mount, renderer, camera, post)

  // `?gdebug=1` exposes the car state so scripted captures can steer (no effect otherwise).
  if (/[?&]gdebug=1/.test(window.location.search)) {
    ;(window as unknown as { __aliDrive?: unknown }).__aliDrive = {
      state: () => {
        if (!chassis || !vehicle) return null
        const p = chassis.translation()
        const r = chassis.rotation()
        const yaw = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(r.x, r.y, r.z, r.w), "YXZ").y
        const upY = 1 - 2 * (r.x * r.x + r.z * r.z)
        const contacts = [0, 1, 2, 3].filter((i) => vehicle!.wheelIsInContact(i)).length
        return { x: p.x, y: p.y, z: p.z, yaw, upY, contacts, recoveries, speed: vehicle.currentVehicleSpeed(), t: elapsed, tAll }
      },
      near: (rad = 5) => {
        if (!chassis || !world) return []
        const p = chassis.translation()
        const out: unknown[] = []
        world.forEachCollider((c) => {
          if (c.parent() === chassis) return
          const t = c.translation()
          if (Math.hypot(t.x - p.x, t.z - p.z) > rad) return
          const sh = c.shape as unknown as { type: number; halfExtents?: { x: number; y: number; z: number }; radius?: number; halfHeight?: number }
          out.push({ type: sh.type, x: t.x, y: t.y, z: t.z, he: sh.halfExtents, r: sh.radius, hh: sh.halfHeight, dyn: !!c.parent() })
        })
        return out
      },
    }
  }

  const keyMap: Record<string, keyof typeof keys> = {
    ArrowUp: "up",
    KeyW: "up",
    ArrowDown: "down",
    KeyS: "down",
    ArrowLeft: "left",
    KeyA: "left",
    ArrowRight: "right",
    KeyD: "right",
    Space: "brake",
  }

  return {
    start() {
      if (!ready) return
      // fresh run: put everything back
      found = 0
      elapsed = 0
      reels.forEach((r) => {
        r.taken = false
        r.group.visible = true
      })
      resetCar(true)
      trail.length = 0
      lastGood = { x: 2.5, y: 1.2, z: ROAD_MID }
      // stand every letter, pin, crate and cone back up for a fresh run
      dyn.forEach((d) => {
        d.body.setTranslation(d.home.p, false)
        d.body.setRotation(d.home.q, false)
        d.body.setLinvel({ x: 0, y: 0, z: 0 }, false)
        d.body.setAngvel({ x: 0, y: 0, z: 0 }, false)
        d.body.sleep()
      })
      camPos.set(2.5, 12, ROAD_MID + 11)
      playing = true
      paused = false
      toast = text.reels
      toastT = 0
      hud()
    },
    setPaused(p) {
      paused = p
    },
    key(code, down) {
      if (code === "KeyR") {
        if (down) resetCar()
        return true
      }
      if (code === "KeyH") {
        if (down && honkCd <= 0) {
          sfx.honk()
          honkCd = 0.4
        }
        return true
      }
      const k = keyMap[code]
      if (!k) return false
      keys[k] = down
      return true
    },
    press(control, down) {
      if (control === "honk") {
        if (down) sfx.honk()
        return
      }
      if (control === "reset") {
        if (down) resetCar()
        return
      }
      if (control in keys) keys[control as keyof typeof keys] = down
    },
    dispose() {
      disposed = true
      abort.abort()
      stop()
      unwatch()
      post.dispose()
      sfx.dispose()
      world?.free()
      disposeScene(scene, renderer)
    },
  }
}

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + k * hsl.l)))
  return `#${c.getHexString()}`
}
