import * as THREE from "three"

/** Small helpers shared by the AlisinaOS games. */

export function makeRenderer(mount: HTMLDivElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  const renderer = new THREE.WebGLRenderer({ antialias: dpr < 1.5, powerPreference: "high-performance" })
  renderer.setPixelRatio(dpr)
  renderer.setSize(Math.max(1, mount.clientWidth), Math.max(1, mount.clientHeight))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.domElement.style.display = "block"
  renderer.domElement.style.width = "100%"
  renderer.domElement.style.height = "100%"
  mount.appendChild(renderer.domElement)
  return renderer
}

/** Runs `frame(dt)` every animation frame while the game is on screen; returns a stop function. */
export function runLoop(mount: HTMLDivElement, frame: (dt: number) => void) {
  let raf = 0
  let last = performance.now()
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    // rAF timestamps can predate `last` on the first frame; never step backwards.
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
    last = now
    // Skip work while the window is minimized or the tab is hidden.
    if (document.hidden || mount.offsetParent === null) return
    frame(dt)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

export function watchResize(mount: HTMLDivElement, renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
  const ro = new ResizeObserver(() => {
    const w = Math.max(1, mount.clientWidth)
    const h = Math.max(1, mount.clientHeight)
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  })
  ro.observe(mount)
  return () => ro.disconnect()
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
  tex.anisotropy = 4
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
