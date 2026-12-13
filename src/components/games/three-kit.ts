import * as THREE from "three"
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js"
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import {
  BloomEffect,
  BrightnessContrastEffect,
  EffectComposer,
  EffectPass,
  HueSaturationEffect,
  RenderPass,
  SMAAEffect,
  TiltShiftEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
  type Effect,
} from "postprocessing"
import { N8AOPostPass } from "n8ao"

/** Shared rendering, loading and post-processing helpers for the AlisinaOS games. */

export type Quality = "high" | "medium" | "low"

/** Picks a quality tier from the device; `?gq=high|medium|low` in the URL overrides it. */
export function detectQuality(): Quality {
  try {
    const forced = new URLSearchParams(window.location.search).get("gq")
    if (forced === "high" || forced === "medium" || forced === "low") return forced
  } catch {
    /* ignore */
  }
  const coarse = window.matchMedia("(pointer: coarse)").matches
  const cores = navigator.hardwareConcurrency || 4
  let gpu = ""
  try {
    const c = document.createElement("canvas")
    const gl = c.getContext("webgl2") as WebGL2RenderingContext | null
    if (!gl) return "low"
    const ext = gl.getExtension("WEBGL_debug_renderer_info")
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase()
    gl.getExtension("WEBGL_lose_context")?.loseContext()
  } catch {
    return "low"
  }
  if (/swiftshader|llvmpipe|software|mali-[gt][0-9]{1,2}\b|adreno \(tm\) [3-5]|powervr/.test(gpu)) return "low"
  if (coarse) return cores >= 8 && /apple|adreno \(tm\) [6-9]|mali-g7|immortalis/.test(gpu) ? "medium" : "low"
  if (/intel/.test(gpu) && !/arc|iris xe/.test(gpu)) return "medium"
  return cores <= 2 ? "medium" : "high"
}

export function makeRenderer(mount: HTMLDivElement, quality: Quality) {
  const cap = quality === "high" ? 2 : quality === "medium" ? 1.5 : 1.25
  const dpr = Math.min(window.devicePixelRatio || 1, cap)
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    stencil: false,
    depth: true,
    powerPreference: "high-performance",
    preserveDrawingBuffer: false,
  })
  renderer.setPixelRatio(dpr)
  renderer.setSize(Math.max(1, mount.clientWidth), Math.max(1, mount.clientHeight))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  // Tone mapping is done by the post-processing chain (ACES); see makePost.
  renderer.toneMapping = THREE.NoToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = quality === "low" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
  renderer.domElement.style.display = "block"
  renderer.domElement.style.width = "100%"
  renderer.domElement.style.height = "100%"
  mount.appendChild(renderer.domElement)
  return renderer
}

export interface PostOptions {
  bloom?: { intensity: number; threshold: number; smoothing?: number; radius?: number }
  ao?: { radius: number; intensity: number; falloff?: number; color?: string }
  vignette?: number
  saturation?: number
  contrast?: number
  brightness?: number
  tiltShift?: { offset: number; feather: number; focusArea: number; kernelSize?: number }
  exposure?: number
}

export interface Post {
  render: (dt: number) => void
  setSize: (w: number, h: number) => void
  /** Turns ambient occlusion off when the frame rate cannot afford it. */
  downgrade: () => boolean
  dispose: () => void
}

/** ACES filmic tone mapping, AO (N8AO), bloom, colour grading, vignette and SMAA via `postprocessing`. */
export function makePost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, quality: Quality, o: PostOptions): Post {
  renderer.toneMappingExposure = o.exposure ?? 1
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType })
  const w = Math.max(1, renderer.domElement.clientWidth)
  const h = Math.max(1, renderer.domElement.clientHeight)
  composer.addPass(new RenderPass(scene, camera))

  let ao: N8AOPostPass | null = null
  if (o.ao && quality !== "low") {
    ao = new N8AOPostPass(scene, camera, w, h)
    ao.configuration.aoRadius = o.ao.radius
    ao.configuration.distanceFalloff = o.ao.falloff ?? 1
    ao.configuration.intensity = o.ao.intensity
    ao.configuration.gammaCorrection = false
    ao.configuration.halfRes = quality !== "high"
    if (o.ao.color) ao.configuration.color = new THREE.Color(o.ao.color)
    ao.setQualityMode(quality === "high" ? "Medium" : "Performance")
    composer.addPass(ao)
  }

  const effects: Effect[] = []
  if (o.bloom) {
    effects.push(
      new BloomEffect({
        intensity: o.bloom.intensity,
        luminanceThreshold: o.bloom.threshold,
        luminanceSmoothing: o.bloom.smoothing ?? 0.2,
        mipmapBlur: true,
        radius: o.bloom.radius ?? 0.7,
      }),
    )
  }
  if (o.tiltShift && quality === "high") {
    effects.push(new TiltShiftEffect({ offset: o.tiltShift.offset, feather: o.tiltShift.feather, focusArea: o.tiltShift.focusArea, kernelSize: o.tiltShift.kernelSize ?? 2 }))
  }
  effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }))
  if (o.saturation !== undefined) effects.push(new HueSaturationEffect({ saturation: o.saturation }))
  if (o.contrast !== undefined || o.brightness !== undefined) effects.push(new BrightnessContrastEffect({ contrast: o.contrast ?? 0, brightness: o.brightness ?? 0 }))
  if (o.vignette) effects.push(new VignetteEffect({ darkness: o.vignette, offset: 0.32 }))
  if (quality !== "low") effects.push(new SMAAEffect())
  composer.addPass(new EffectPass(camera, ...effects))

  return {
    render: (dt) => composer.render(dt),
    setSize: (ww, hh) => {
      composer.setSize(ww, hh)
      ao?.setSize(ww, hh)
    },
    downgrade: () => {
      if (!ao) return false
      ao.enabled = false
      ao = null
      return true
    },
    dispose: () => composer.dispose(),
  }
}

/** Runs `frame(dt)` every animation frame while the game is on screen; returns a stop function. */
export function runLoop(mount: HTMLDivElement, frame: (dt: number) => void) {
  let raf = 0
  let last = performance.now()
  // `?gdt=30` steps the game by a fixed 1/30 s per rendered frame (used to record smooth captures on slow machines).
  let fixed = 0
  let errors = 0
  try {
    fixed = Number(new URLSearchParams(window.location.search).get("gdt")) || 0
  } catch {
    /* ignore */
  }
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    // rAF timestamps can predate `last` on the first frame; never step backwards.
    let dt = fixed > 0 ? 1 / fixed : Math.max(0, Math.min(0.05, (now - last) / 1000))
    // scripted captures set this to hold the game still (dt = 0) while a screenshot is taken
    if ((window as unknown as { __gameHold?: boolean }).__gameHold) dt = 0
    last = now
    // Skip work while the window is minimized or the tab is hidden.
    if (document.hidden || mount.offsetParent === null) return
    // A thrown frame must never freeze the game: log it (rate-limited) and keep the loop alive.
    try {
      frame(dt)
    } catch (e) {
      if (errors++ < 5) console.error("[game] frame error", e)
    }
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

export function watchResize(mount: HTMLDivElement, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, post?: Post) {
  const ro = new ResizeObserver(() => {
    const w = Math.max(1, mount.clientWidth)
    const h = Math.max(1, mount.clientHeight)
    renderer.setSize(w, h)
    post?.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  })
  ro.observe(mount)
  return () => ro.disconnect()
}

/** Watches the frame rate during play and steps quality down (AO, then pixel ratio) when it is too slow. */
export function adaptiveQuality(renderer: THREE.WebGLRenderer, post: Post, mount: HTMLDivElement) {
  let acc = 0
  let frames = 0
  let steps = 0
  return (dt: number) => {
    if (steps >= 3) return
    acc += dt
    frames++
    if (acc < 2.5) return
    const fps = frames / acc
    acc = 0
    frames = 0
    if (fps > 42) return
    steps++
    if (post.downgrade()) return
    const pr = renderer.getPixelRatio()
    if (pr > 0.8) {
      renderer.setPixelRatio(Math.max(0.75, pr * 0.8))
      renderer.setSize(mount.clientWidth, mount.clientHeight)
    }
  }
}

export function disposeScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const seen = new Set<unknown>()
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.geometry && !seen.has(m.geometry)) {
      seen.add(m.geometry)
      m.geometry.dispose()
    }
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []
    mats.forEach((mat) => {
      if (seen.has(mat)) return
      seen.add(mat)
      Object.values(mat).forEach((v) => {
        if (v instanceof THREE.Texture && !seen.has(v)) {
          seen.add(v)
          v.dispose()
        }
      })
      mat.dispose()
    })
  })
  if (scene.background instanceof THREE.Texture) scene.background.dispose()
  if (scene.environment instanceof THREE.Texture) scene.environment.dispose()
  renderer.dispose()
  renderer.forceContextLoss()
  renderer.domElement.remove()
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  draw(c.getContext("2d")!, w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Deterministic pseudo-random numbers so the world looks the same every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

export function readBest(key: string): number | null {
  try {
    const v = localStorage.getItem(key)
    return v === null ? null : Number(v)
  } catch {
    return null
  }
}

export function writeBest(key: string, v: number) {
  try {
    localStorage.setItem(key, String(v))
  } catch {
    /* storage may be blocked; the game still works */
  }
}

// --- Loading -----------------------------------------------------------------

/** Downloads several files reporting combined progress (0..1), so the title card can show a real bar. */
export async function fetchAll(urls: string[], onProgress: (p: number) => void, signal: AbortSignal) {
  const loaded = new Array(urls.length).fill(0)
  const totals = new Array(urls.length).fill(0)
  const report = () => {
    const t = totals.reduce((a, b) => a + (b || 1_000_000), 0)
    onProgress(Math.min(1, loaded.reduce((a, b) => a + b, 0) / t))
  }
  return Promise.all(
    urls.map(async (url, i) => {
      const res = await fetch(url, { signal })
      if (!res.ok || !res.body) throw new Error(`Failed to load ${url}`)
      totals[i] = Number(res.headers.get("content-length")) || 0
      const reader = res.body.getReader()
      const chunks: Uint8Array[] = []
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        loaded[i] += value.length
        if (!totals[i]) totals[i] = loaded[i] * 1.5
        report()
      }
      totals[i] = loaded[i]
      report()
      const out = new Uint8Array(loaded[i])
      let o = 0
      for (const c of chunks) {
        out.set(c, o)
        o += c.length
      }
      return out.buffer
    }),
  )
}

export function parseGLB(buf: ArrayBuffer): Promise<GLTF> {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  return loader.parseAsync(buf, "")
}

export function parseHDR(buf: ArrayBuffer, renderer: THREE.WebGLRenderer) {
  const data = new RGBELoader().setDataType(THREE.HalfFloatType).parse(buf)
  const tex = new THREE.DataTexture(data.data as unknown as Uint16Array<ArrayBuffer>, data.width, data.height, THREE.RGBAFormat, data.type)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.LinearSRGBColorSpace
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = false
  tex.flipY = true
  tex.needsUpdate = true
  const pm = new THREE.PMREMGenerator(renderer)
  const env = pm.fromEquirectangular(tex).texture
  tex.dispose()
  pm.dispose()
  return env
}

/** Clones a named sub-tree of a packed GLB with shadows on. */
export function cloneNamed(root: THREE.Object3D, name: string, opts: { cast?: boolean; receive?: boolean } = {}) {
  const src = root.getObjectByName(name)
  if (!src) throw new Error(`Missing model ${name}`)
  const c = src.clone(true)
  c.position.set(0, 0, 0)
  c.rotation.set(0, 0, 0)
  c.scale.set(1, 1, 1)
  c.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh) {
      m.castShadow = opts.cast ?? true
      m.receiveShadow = opts.receive ?? true
    }
  })
  return c
}

/**
 * Kenney's nature kit uses teal foliage; shift teal/cyan materials to warm, lively greens
 * so the worlds read as sunny and natural. Autumn tones are nudged warmer.
 */
export function warmFoliage(root: THREE.Object3D) {
  const seen = new Set<THREE.Material>()
  const hsl = { h: 0, s: 0, l: 0 }
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (seen.has(mat)) continue
      seen.add(mat)
      const sm = mat as THREE.MeshStandardMaterial
      if (!sm.color || sm.map) continue
      sm.color.getHSL(hsl)
      if (hsl.h > 0.4 && hsl.h < 0.56 && hsl.s > 0.25) sm.color.setHSL(0.27 + (hsl.l - 0.4) * 0.05, Math.min(1, hsl.s * 0.85), hsl.l * 0.92)
      else if (/fall|leafsFall/i.test(sm.name)) sm.color.offsetHSL(-0.01, 0.05, 0)
      sm.roughness = 0.85
    }
  })
}

/** Soft round sprite used for dust, sparkles and leaves. */
export function softDot(color = "#ffffff") {
  return canvasTexture(64, 64, (g, w, h) => {
    const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    grad.addColorStop(0, color)
    grad.addColorStop(0.4, color + "aa")
    grad.addColorStop(1, color + "00")
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
  })
}

/** A small pooled particle system (dust puffs, sparkles). Points with per-particle size/alpha. */
export class Particles {
  readonly points: THREE.Points
  private pos: Float32Array
  private vel: Float32Array
  private life: Float32Array
  private max: Float32Array
  private size: Float32Array
  private alpha: Float32Array
  private next = 0
  constructor(
    count: number,
    texture: THREE.Texture,
    color: string,
    private opts: { gravity?: number; drag?: number; grow?: number; additive?: boolean; opacity?: number } = {},
  ) {
    const g = new THREE.BufferGeometry()
    this.pos = new Float32Array(count * 3).fill(-9999)
    this.vel = new Float32Array(count * 3)
    this.life = new Float32Array(count)
    this.max = new Float32Array(count).fill(1)
    this.size = new Float32Array(count)
    this.alpha = new Float32Array(count)
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3))
    g.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1))
    g.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: texture }, color: { value: new THREE.Color(color) }, scale: { value: 300 }, opacity: { value: opts.opacity ?? 1 } },
      vertexShader: `attribute float aSize; attribute float aAlpha; varying float vA; uniform float scale;
        void main(){ vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=aSize*scale/max(0.1,-mv.z); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 color; uniform float opacity; varying float vA;
        void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(color*t.rgb, t.a*vA*opacity); }`,
    })
    this.points = new THREE.Points(g, mat)
    this.points.frustumCulled = false
  }
  setScale(px: number) {
    ;(this.points.material as THREE.ShaderMaterial).uniforms.scale.value = px
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number) {
    const i = this.next
    this.next = (this.next + 1) % this.life.length
    this.pos.set([x, y, z], i * 3)
    this.vel.set([vx, vy, vz], i * 3)
    this.life[i] = life
    this.max[i] = life
    this.size[i] = size
  }
  update(dt: number) {
    const gr = this.opts.gravity ?? 0
    const drag = Math.exp(-(this.opts.drag ?? 1) * dt)
    const grow = this.opts.grow ?? 1
    for (let i = 0; i < this.life.length; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0
        continue
      }
      this.life[i] -= dt
      const k = Math.max(0, this.life[i] / this.max[i])
      this.vel[i * 3] *= drag
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * drag + gr * dt
      this.vel[i * 3 + 2] *= drag
      this.pos[i * 3] += this.vel[i * 3] * dt
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt
      this.size[i] *= 1 + (grow - 1) * dt
      this.alpha[i] = Math.sin(k * Math.PI) * 1.0
    }
    const g = this.points.geometry
    g.attributes.position.needsUpdate = true
    g.attributes.aSize.needsUpdate = true
    g.attributes.aAlpha.needsUpdate = true
  }
}

/** Tiny WebAudio synth for honks, pickups and thumps; no audio files to download. */
export class Sfx {
  private ctx: AudioContext | null = null
  private get ac() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = AC ? new AC() : null
    }
    if (this.ctx?.state === "suspended") void this.ctx.resume()
    return this.ctx
  }
  tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.15, slideTo?: number) {
    const ac = this.ac
    if (!ac) return
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, ac.currentTime)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur)
    g.gain.setValueAtTime(vol, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur)
    o.connect(g).connect(ac.destination)
    o.start()
    o.stop(ac.currentTime + dur + 0.02)
  }
  honk() {
    this.tone(392, 0.32, "square", 0.07)
    this.tone(494, 0.32, "square", 0.05)
  }
  coin() {
    this.tone(988, 0.08, "square", 0.05)
    setTimeout(() => this.tone(1319, 0.16, "square", 0.05), 70)
  }
  thump(v = 0.12) {
    this.tone(120, 0.18, "triangle", v, 50)
  }
  power() {
    this.tone(440, 0.4, "sawtooth", 0.05, 1320)
  }
  dispose() {
    void this.ctx?.close()
    this.ctx = null
  }
}
