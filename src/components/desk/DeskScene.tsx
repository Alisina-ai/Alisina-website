"use client"

import { useEffect, useRef } from "react"
import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"

export type DeskPhase = "desk" | "zoomIn" | "os" | "zoomOut"
export interface ScreenRect {
  left: number
  top: number
  width: number
  height: number
}

interface Props {
  phase: DeskPhase
  onRequestEnter: () => void
  onZoomInDone: () => void
  onZoomOutDone: () => void
  onScreenRect: (r: ScreenRect) => void
  onReady?: () => void
}

/* Screen size in world units (4:3). The OS DOM layer is laid exactly over this plane. */
const SCREEN_W = 0.5
const SCREEN_H = 0.375
const SCREEN_CENTER = new THREE.Vector3(0, 0.395, -0.06)
const DESK_CAM = new THREE.Vector3(0.95, 0.78, 1.6)
const DESK_LOOK = new THREE.Vector3(0.02, 0.33, -0.12)
const INTRO_CAM = new THREE.Vector3(1.9, 1.35, 2.9)
const FOV = 34
const FILL = 0.96 // fraction of the viewport the glass fills when zoomed in (limiting axis)

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export default function DeskScene({ phase, onRequestEnter, onZoomInDone, onZoomOutDone, onScreenRect, onReady }: Props) {
  const mountRef = useRef<HTMLDivElement>(null)
  const phaseRef = useRef<DeskPhase>(phase)
  const api = useRef<{ setPhase: (p: DeskPhase) => void } | null>(null)
  const cbs = useRef({ onRequestEnter, onZoomInDone, onZoomOutDone, onScreenRect, onReady })
  useEffect(() => {
    cbs.current = { onRequestEnter, onZoomInDone, onZoomOutDone, onScreenRect, onReady }
  })

  useEffect(() => {
    phaseRef.current = phase
    api.current?.setPhase(phase)
  }, [phase])

  useEffect(() => {
    const mount = mountRef.current!
    // Phones and tablets get a lighter renderer: capped pixel ratio, cheaper shadows.
    const touch = window.matchMedia("(pointer: coarse)").matches
    const mobile = touch || Math.min(window.innerWidth, window.innerHeight) < 600
    const dpr = window.devicePixelRatio || 1
    const renderer = new THREE.WebGLRenderer({ antialias: !mobile || dpr < 2, powerPreference: mobile ? "default" : "high-performance" })
    renderer.setPixelRatio(Math.min(dpr, mobile ? 1.5 : 1.75))
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)
    renderer.domElement.style.display = "block"

    const scene = new THREE.Scene()
    scene.background = new THREE.Color("#0b0a14")

    /* Framing: landscape screens use the classic three-quarter view. Narrow / portrait screens widen the lens and
       step the camera back (and a little more to the front) so the whole computer and keyboard fit the width. */
    const deskCam = DESK_CAM.clone()
    const deskLook = DESK_LOOK.clone()
    const introCam = INTRO_CAM.clone()
    const frameCamera = () => {
      const aspect = mount.clientWidth / Math.max(1, mount.clientHeight)
      const fov = aspect < 0.85 ? 50 : aspect < 1.25 ? 42 : FOV
      if (aspect >= 1.25) {
        deskCam.copy(DESK_CAM)
        deskLook.copy(DESK_LOOK)
        introCam.copy(INTRO_CAM)
      } else {
        deskLook.set(0.0, aspect < 0.85 ? 0.27 : 0.3, -0.1)
        const dir = new THREE.Vector3(0.42, 0.34, 1).normalize()
        const visW = 1.02 // world units across: monitor, keyboard and a bit of the desk
        const d = Math.max(1.6, visW / 2 / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect))
        deskCam.copy(deskLook).addScaledVector(dir, d)
        introCam.copy(deskLook).addScaledVector(new THREE.Vector3(0.55, 0.45, 1).normalize(), d * 1.55)
      }
      const dist = deskCam.distanceTo(deskLook)
      scene.fog = new THREE.Fog("#0b0a14", dist + 1.2, dist + 5)
      return fov
    }
    const camera = new THREE.PerspectiveCamera(frameCamera(), mount.clientWidth / mount.clientHeight, 0.01, 30)
    camera.position.copy(introCam)
    const look = deskLook.clone()
    camera.lookAt(look)

    const disposables: { dispose: () => void }[] = []
    const track = <T extends { dispose: () => void }>(o: T) => (disposables.push(o), o)

    /* ---------------- textures (procedural, no downloads) ---------------- */
    const woodTex = (() => {
      const c = document.createElement("canvas")
      c.width = 1024
      c.height = 512
      const g = c.getContext("2d")!
      g.fillStyle = "#5a3a24"
      g.fillRect(0, 0, c.width, c.height)
      for (let i = 0; i < 260; i++) {
        const y = Math.random() * c.height
        g.strokeStyle = `rgba(${30 + Math.random() * 40},${15 + Math.random() * 20},8,${0.08 + Math.random() * 0.18})`
        g.lineWidth = 1 + Math.random() * 3
        g.beginPath()
        g.moveTo(0, y)
        for (let x = 0; x <= c.width; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 4)
        g.stroke()
      }
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      return track(t)
    })()

    const screenCanvas = document.createElement("canvas")
    screenCanvas.width = 1024
    screenCanvas.height = 768
    const screenTex = track(new THREE.CanvasTexture(screenCanvas))
    screenTex.colorSpace = THREE.SRGBColorSpace
    const avatarImg = new Image()
    avatarImg.src = "/images/alisina-avatar.jpg"
    let blinkOn = true
    const drawScreen = () => {
      const g = screenCanvas.getContext("2d")!
      const W = screenCanvas.width
      const H = screenCanvas.height
      const grad = g.createLinearGradient(0, 0, W, H)
      grad.addColorStop(0, "#221b5a")
      grad.addColorStop(0.55, "#15123a")
      grad.addColorStop(1, "#0d0b24")
      g.fillStyle = grad
      g.fillRect(0, 0, W, H)
      const glow = g.createRadialGradient(W * 0.78, H * 0.18, 10, W * 0.78, H * 0.18, 520)
      glow.addColorStop(0, "rgba(255,106,61,0.35)")
      glow.addColorStop(1, "rgba(255,106,61,0)")
      g.fillStyle = glow
      g.fillRect(0, 0, W, H)
      g.strokeStyle = "rgba(255,255,255,0.05)"
      for (let x = 0; x < W; x += 32) g.strokeRect(x, 0, 0.5, H)
      for (let y = 0; y < H; y += 32) g.strokeRect(0, y, W, 0.5)
      // desktop icons
      const colors = ["#fffdf6", "#ffcf3d", "#ff6a3d", "#241e6b", "#ffcf3d", "#ff6a3d", "#241e6b", "#39d0ff", "#fffdf6"]
      colors.forEach((c, i) => {
        // phones open the compact desktop (icons in rows along the top), so the glass previews that layout
        const x = mobile ? 40 + (i % 5) * 120 : 36
        const y = mobile ? 26 + Math.floor(i / 5) * 92 : 22 + i * 74
        g.fillStyle = "#15121f"
        g.fillRect(x, y, 44, 40)
        g.fillStyle = c
        g.fillRect(x + 3, y + 3, 38, 34)
        g.fillStyle = "rgba(255,255,255,0.85)"
        g.fillRect(x - 8, y + 47, 60, 7)
      })
      // brand
      if (avatarImg.complete && avatarImg.naturalWidth) g.drawImage(avatarImg, W - 230, H - 330, 150, 150)
      g.font = "bold 92px monospace"
      g.textAlign = "right"
      g.fillStyle = "#ff6a3d"
      g.fillText("ALISINA", W - 64 + 5, H - 110 + 5)
      g.fillStyle = "#ffffff"
      g.fillText("ALISINA", W - 64, H - 110)
      g.font = "32px monospace"
      g.fillStyle = "rgba(255,255,255,0.7)"
      g.fillText("AI films · UGC · motion", W - 64, H - 70)
      // call to action
      g.textAlign = "center"
      g.fillStyle = "#ffcf3d"
      g.fillRect(W / 2 - 230, H / 2 - 60, 460, 96)
      g.fillStyle = "#15121f"
      g.fillRect(W / 2 - 230, H / 2 + 36, 460, 6)
      g.font = "bold 44px monospace"
      const cta = touch ? "TAP TO START" : "CLICK TO START"
      g.fillText(blinkOn ? `▶ ${cta}` : `  ${cta}`, W / 2, H / 2 + 4)
      // taskbar
      g.fillStyle = "#dcd6c8"
      g.fillRect(0, H - 44, W, 44)
      g.fillStyle = "#fffdf6"
      g.fillRect(0, H - 44, W, 2)
      g.fillStyle = "#15121f"
      g.font = "bold 26px monospace"
      g.textAlign = "left"
      g.fillText("■ Start", 14, H - 13)
      screenTex.needsUpdate = true
    }
    // While the HTML OS sits on the glass, the 3D screen is a plain dark CRT so only one desktop shows.
    let screenBlank = false
    const drawBlank = () => {
      const g = screenCanvas.getContext("2d")!
      g.fillStyle = "#0d0b24"
      g.fillRect(0, 0, screenCanvas.width, screenCanvas.height)
      screenTex.needsUpdate = true
    }
    const setScreenBlank = (b: boolean) => {
      screenBlank = b
      if (b) drawBlank()
      else drawScreen()
    }
    avatarImg.onload = () => {
      if (!screenBlank) drawScreen()
    }
    drawScreen()

    const labelTex = (text: string, w = 512, h = 128, bg = "#ffcf3d", fg = "#15121f", font = "bold 64px monospace") => {
      const c = document.createElement("canvas")
      c.width = w
      c.height = h
      const g = c.getContext("2d")!
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      g.fillStyle = fg
      g.font = font
      g.textAlign = "center"
      g.textBaseline = "middle"
      text.split("\n").forEach((line, i, arr) => g.fillText(line, w / 2, h / 2 + (i - (arr.length - 1) / 2) * (h / (arr.length + 0.6))))
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      return track(t)
    }

    /* ---------------- materials ---------------- */
    const mat = {
      wood: track(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.62, metalness: 0.05 })),
      beige: track(new THREE.MeshStandardMaterial({ color: "#d8cdb2", roughness: 0.55 })),
      beigeDark: track(new THREE.MeshStandardMaterial({ color: "#b9ad90", roughness: 0.6 })),
      bezelInner: track(new THREE.MeshStandardMaterial({ color: "#1a1a1e", roughness: 0.4 })),
      keycap: track(new THREE.MeshStandardMaterial({ color: "#e6dcc4", roughness: 0.5 })),
      keyAccent: track(new THREE.MeshStandardMaterial({ color: "#ff6a3d", roughness: 0.5 })),
      wall: track(new THREE.MeshStandardMaterial({ color: "#211c3a", roughness: 0.95 })),
      floor: track(new THREE.MeshStandardMaterial({ color: "#14111f", roughness: 0.9 })),
      metal: track(new THREE.MeshStandardMaterial({ color: "#2a2836", roughness: 0.35, metalness: 0.8 })),
      mug: track(new THREE.MeshStandardMaterial({ color: "#6b3bd1", roughness: 0.4 })),
      pad: track(new THREE.MeshStandardMaterial({ color: "#241e6b", roughness: 0.9 })),
      pot: track(new THREE.MeshStandardMaterial({ color: "#c2643c", roughness: 0.8 })),
      leaf: track(new THREE.MeshStandardMaterial({ color: "#2f7a4a", roughness: 0.7 })),
    }
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, pos: [number, number, number], parent: THREE.Object3D = scene, shadow = true) => {
      track(geo)
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(...pos)
      mesh.castShadow = shadow
      mesh.receiveShadow = true
      parent.add(mesh)
      return mesh
    }

    /* ---------------- room ---------------- */
    add(new THREE.PlaneGeometry(12, 6), mat.wall, [0, 2, -0.75], scene, false)
    const floor = add(new THREE.PlaneGeometry(12, 12), mat.floor, [0, -0.76, 0], scene, false)
    floor.rotation.x = -Math.PI / 2

    // poster with Ali's X banner
    const bannerTex = new THREE.TextureLoader().load("/images/alisina-banner.jpg", (t) => {
      t.colorSpace = THREE.SRGBColorSpace
    })
    track(bannerTex)
    const frame = add(new THREE.BoxGeometry(0.96, 0.34, 0.03), mat.metal, [-0.8, 0.74, -0.73], scene, false)
    frame.receiveShadow = true
    add(new THREE.PlaneGeometry(0.9, 0.3), track(new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.7 })), [-0.8, 0.74, -0.712], scene, false)
    // neon-ish sign
    const sign = add(
      new THREE.PlaneGeometry(0.5, 0.125),
      track(new THREE.MeshBasicMaterial({ map: labelTex("AI FILMS · UGC", 1024, 256, "#0b0a14", "#ff6a3d", "bold 120px monospace"), toneMapped: false })),
      [0.3, 0.76, -0.735],
      scene,
      false,
    )
    sign.castShadow = false

    /* ---------------- desk ---------------- */
    add(new RoundedBoxGeometry(2.4, 0.06, 1.15, 3, 0.012), mat.wood, [0, -0.03, 0])
    for (const [x, z] of [[-1.1, -0.48], [1.1, -0.48], [-1.1, 0.48], [1.1, 0.48]]) add(new THREE.BoxGeometry(0.06, 0.7, 0.06), mat.metal, [x, -0.41, z])

    /* ---------------- CRT monitor ---------------- */
    const crt = new THREE.Group()
    scene.add(crt)
    // stand
    add(new RoundedBoxGeometry(0.36, 0.03, 0.3, 2, 0.01), mat.beigeDark, [0, 0.015, -0.18], crt)
    add(new THREE.CylinderGeometry(0.07, 0.1, 0.06, 24), mat.beigeDark, [0, 0.055, -0.18], crt)
    // front bezel
    const bezelZ = SCREEN_CENTER.z - 0.05
    add(new RoundedBoxGeometry(0.64, 0.54, 0.09, 4, 0.03), mat.beige, [0, SCREEN_CENTER.y, bezelZ], crt)
    // tapered back housing: a box whose rear face is shrunk into a frustum
    const backGeo = new THREE.BoxGeometry(0.61, 0.51, 0.46, 1, 1, 1)
    const bp = backGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < bp.count; i++) {
      if (bp.getZ(i) < 0) {
        bp.setX(i, bp.getX(i) * 0.68)
        bp.setY(i, bp.getY(i) * 0.7 + 0.02)
      }
    }
    backGeo.computeVertexNormals()
    add(backGeo, mat.beige, [0, SCREEN_CENTER.y - 0.005, bezelZ - 0.27], crt)
    // recessed screen frame
    add(new THREE.BoxGeometry(SCREEN_W + 0.036, SCREEN_H + 0.036, 0.004), mat.bezelInner, [0, SCREEN_CENTER.y, SCREEN_CENTER.z - 0.003], crt, false)
    // screen
    const screenMat = track(new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }))
    const screen = add(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), screenMat, [SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z], crt, false)
    // glass reflection sheen
    add(
      new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
      track(new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0, clearcoat: 1 })),
      [SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z + 0.002],
      crt,
      false,
    )
    // badge + LED + knobs on the chin
    add(
      new THREE.PlaneGeometry(0.12, 0.022),
      track(new THREE.MeshStandardMaterial({ map: labelTex("ALISINA", 512, 96, "#b9ad90", "#3a3326", "bold 70px monospace"), roughness: 0.6 })),
      [-0.2, SCREEN_CENTER.y - 0.235, bezelZ + 0.046],
      crt,
      false,
    )
    const led = add(new THREE.SphereGeometry(0.006, 12, 12), track(new THREE.MeshBasicMaterial({ color: "#3dff8a", toneMapped: false })), [0.25, SCREEN_CENTER.y - 0.235, bezelZ + 0.046], crt, false)
    for (const x of [0.17, 0.205]) {
      const k = add(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 16), mat.beigeDark, [x, SCREEN_CENTER.y - 0.235, bezelZ + 0.048], crt, false)
      k.rotation.x = Math.PI / 2
    }
    // sticky note
    const note = add(
      new THREE.PlaneGeometry(0.075, 0.075),
      track(new THREE.MeshStandardMaterial({ map: labelTex("START\nHERE ↓", 256, 256, "#ffcf3d", "#15121f", "bold 56px monospace"), roughness: 0.8 })),
      [0.272, SCREEN_CENTER.y + 0.228, bezelZ + 0.0465],
      crt,
      false,
    )
    note.rotation.z = -0.12

    /* ---------------- keyboard + mouse ---------------- */
    const kb = new THREE.Group()
    kb.position.set(0, 0, 0.3)
    kb.rotation.x = 0.06
    scene.add(kb)
    add(new RoundedBoxGeometry(0.5, 0.03, 0.18, 2, 0.008), mat.beige, [0, 0.015, 0], kb)
    const keyGeo = track(new RoundedBoxGeometry(0.026, 0.014, 0.026, 1, 0.004))
    const cols = 16
    const rows = 5
    const keys = new THREE.InstancedMesh(keyGeo, mat.keycap, cols * rows)
    keys.castShadow = true
    keys.receiveShadow = true
    const m4 = new THREE.Matrix4()
    let n = 0
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        m4.makeTranslation(-0.225 + c * 0.03, 0.036, -0.062 + r * 0.03)
        keys.setMatrixAt(n++, m4)
      }
    kb.add(keys)
    add(new RoundedBoxGeometry(0.17, 0.014, 0.026, 1, 0.004), mat.keycap, [0, 0.036, 0.09], kb) // space bar
    add(new RoundedBoxGeometry(0.026, 0.014, 0.026, 1, 0.004), mat.keyAccent, [0.225, 0.037, 0.058], kb) // enter
    add(new THREE.BoxGeometry(0.26, 0.004, 0.22), mat.pad, [0.46, 0.002, 0.3], scene, false)
    const mouse = add(new THREE.SphereGeometry(0.03, 24, 16), mat.beige, [0.46, 0.012, 0.3])
    mouse.scale.set(0.8, 0.45, 1.25)

    /* ---------------- props ---------------- */
    // mug
    add(new THREE.CylinderGeometry(0.04, 0.036, 0.1, 24), mat.mug, [-0.52, 0.05, 0.22])
    const handle = add(new THREE.TorusGeometry(0.026, 0.008, 10, 20), mat.mug, [-0.565, 0.055, 0.22])
    handle.rotation.y = Math.PI / 2
    // floppy disks
    const floppyColors = ["#15121f", "#ff6a3d", "#39d0ff"]
    floppyColors.forEach((c, i) => {
      const f = add(new THREE.BoxGeometry(0.09, 0.004, 0.094), track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })), [-0.36, 0.003 + i * 0.0045, 0.35])
      f.rotation.y = 0.2 + i * 0.25
    })
    // plant
    add(new THREE.CylinderGeometry(0.06, 0.045, 0.1, 20), mat.pot, [0.72, 0.05, -0.3])
    for (let i = 0; i < 7; i++) {
      const leaf = add(new THREE.ConeGeometry(0.018, 0.16 + Math.random() * 0.06, 6), mat.leaf, [0.72, 0.17, -0.3])
      leaf.rotation.set((Math.random() - 0.5) * 0.9, 0, (Math.random() - 0.5) * 0.9)
    }
    // desk lamp
    const lamp = new THREE.Group()
    lamp.position.set(-0.98, 0, -0.3)
    scene.add(lamp)
    add(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 24), mat.metal, [0, 0.01, 0], lamp)
    const arm1 = add(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 10), mat.metal, [0.05, 0.21, 0], lamp)
    arm1.rotation.z = -0.25
    const arm2 = add(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 10), mat.metal, [0.2, 0.44, 0], lamp)
    arm2.rotation.z = -1.1
    const head = add(new THREE.ConeGeometry(0.07, 0.1, 24, 1, true), track(new THREE.MeshStandardMaterial({ color: "#ff6a3d", roughness: 0.4, side: THREE.DoubleSide })), [0.34, 0.47, 0], lamp)
    head.rotation.z = 0.7
    add(new THREE.SphereGeometry(0.022, 12, 12), track(new THREE.MeshBasicMaterial({ color: "#ffe2b8", toneMapped: false })), [0.355, 0.445, 0], lamp, false)

    /* ---------------- lights ---------------- */
    scene.add(new THREE.HemisphereLight("#8b80ff", "#1a1020", 0.55))
    const lampLight = new THREE.SpotLight("#ffb27a", 9, 3, 0.85, 0.55, 1.6)
    lampLight.position.set(-0.62, 0.44, -0.3)
    lampLight.target.position.set(-0.25, 0, 0.2)
    lampLight.castShadow = !mobile
    lampLight.shadow.mapSize.set(1024, 1024)
    lampLight.shadow.bias = -0.0005
    scene.add(lampLight, lampLight.target)
    const key = new THREE.DirectionalLight("#cfc6ff", 0.7)
    key.position.set(1.6, 2.2, 1.8)
    key.castShadow = true
    key.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024)
    key.shadow.camera.left = -1.5
    key.shadow.camera.right = 1.5
    key.shadow.camera.top = 1.5
    key.shadow.camera.bottom = -1.5
    scene.add(key)
    const rim = new THREE.DirectionalLight("#ff6a3d", 0.6)
    rim.position.set(-2, 1.2, -1.5)
    scene.add(rim)
    const screenGlow = new THREE.PointLight("#5fb8ff", 0.9, 1.6, 2)
    screenGlow.position.set(0, SCREEN_CENTER.y, SCREEN_CENTER.z + 0.25)
    scene.add(screenGlow)

    /* ---------------- camera choreography ---------------- */
    const zoomTarget = () => {
      const aspect = mount.clientWidth / mount.clientHeight
      const visH = Math.max(SCREEN_H / FILL, SCREEN_W / (FILL * aspect))
      const d = visH / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
      return new THREE.Vector3(SCREEN_CENTER.x, SCREEN_CENTER.y, SCREEN_CENTER.z + d)
    }

    let tween: { from: THREE.Vector3; to: THREE.Vector3; lookFrom: THREE.Vector3; lookTo: THREE.Vector3; t0: number; dur: number; done: () => void } | null = {
      from: introCam.clone(),
      to: deskCam.clone(),
      lookFrom: deskLook.clone(),
      lookTo: deskLook.clone(),
      t0: performance.now(),
      dur: 2200,
      done: () => {},
    }
    const startTween = (to: THREE.Vector3, lookTo: THREE.Vector3, dur: number, done: () => void) => {
      tween = { from: camera.position.clone(), to, lookFrom: look.clone(), lookTo, t0: performance.now(), dur, done }
    }

    const reportRect = () => {
      // lookAt() only sets the quaternion; refresh the matrices so project() uses the camera as it is now.
      camera.updateMatrixWorld(true)
      scene.updateMatrixWorld(true)
      const w = mount.clientWidth
      const h = mount.clientHeight
      const pts = [
        new THREE.Vector3(-SCREEN_W / 2, -SCREEN_H / 2, 0),
        new THREE.Vector3(SCREEN_W / 2, -SCREEN_H / 2, 0),
        new THREE.Vector3(SCREEN_W / 2, SCREEN_H / 2, 0),
        new THREE.Vector3(-SCREEN_W / 2, SCREEN_H / 2, 0),
      ].map((p) => screen.localToWorld(p.clone()).project(camera))
      const xs = pts.map((p) => ((p.x + 1) / 2) * w)
      const ys = pts.map((p) => ((1 - p.y) / 2) * h)
      const left = Math.round(Math.min(...xs))
      const right = Math.round(Math.max(...xs))
      const top = Math.round(Math.min(...ys))
      const bottom = Math.round(Math.max(...ys))
      cbs.current.onScreenRect({ left, top, width: right - left, height: bottom - top })
    }
    const settleOnScreen = () => {
      camera.position.copy(zoomTarget())
      look.copy(SCREEN_CENTER)
      camera.lookAt(look)
      reportRect()
    }

    let current: DeskPhase = phaseRef.current
    api.current = {
      setPhase: (p) => {
        if (p === current) return
        current = p
        if (p === "zoomIn") {
          startTween(zoomTarget(), SCREEN_CENTER.clone(), 1500, () => {
            settleOnScreen()
            setScreenBlank(true)
            cbs.current.onZoomInDone()
          })
        } else if (p === "zoomOut") {
          setScreenBlank(false)
          startTween(deskCam.clone(), deskLook.clone(), 1300, () => cbs.current.onZoomOutDone())
        }
        needsRender = true
      },
    }

    /* ---------------- input ---------------- */
    const pointer = { x: 0, y: 0 }
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    const onClick = () => {
      if (current === "desk") cbs.current.onRequestEnter()
    }
    let wheelAcc = 0
    const onWheel = (e: WheelEvent) => {
      if (current !== "desk") return
      wheelAcc += e.deltaY
      if (wheelAcc > 60) {
        wheelAcc = 0
        cbs.current.onRequestEnter()
      }
    }
    window.addEventListener("pointermove", onMove)
    renderer.domElement.addEventListener("click", onClick)
    renderer.domElement.addEventListener("wheel", onWheel, { passive: true })
    renderer.domElement.style.cursor = "pointer"

    const onResize = () => {
      renderer.setSize(mount.clientWidth, mount.clientHeight)
      camera.aspect = mount.clientWidth / mount.clientHeight
      camera.fov = frameCamera()
      camera.updateProjectionMatrix()
      if (current === "desk" && !tween) look.copy(deskLook)
      if (current === "os") {
        settleOnScreen()
        renderer.render(scene, camera)
      }
      needsRender = true
    }
    window.addEventListener("resize", onResize)

    /* ---------------- loop ---------------- */
    let needsRender = true
    let raf = 0
    let lastBlink = 0
    let readyFired = false
    const parallax = new THREE.Vector3()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - lastBlink > 550) {
        lastBlink = now
        blinkOn = !blinkOn
        if (current === "desk" && !screenBlank) drawScreen()
        ;(led.material as THREE.MeshBasicMaterial).color.set(blinkOn || current !== "desk" ? "#3dff8a" : "#1f7a45")
        needsRender = true
      }
      if (tween) {
        const k = Math.min(1, (now - tween.t0) / tween.dur)
        const e = ease(k)
        camera.position.lerpVectors(tween.from, tween.to, e)
        look.lerpVectors(tween.lookFrom, tween.lookTo, e)
        camera.lookAt(look)
        if (k >= 1) {
          const done = tween.done
          tween = null
          done()
        }
        needsRender = true
      } else if (current === "desk") {
        // gentle parallax following the pointer
        // touch screens get a slow idle sway instead of following a mouse
        const sway = touch ? Math.sin(now / 2400) * 0.06 : 0
        parallax.set(deskCam.x + pointer.x * (touch ? 0.05 : 0.18) + sway, deskCam.y - pointer.y * (touch ? 0.02 : 0.08), deskCam.z)
        camera.position.lerp(parallax, 0.04)
        camera.lookAt(look)
        needsRender = true
      }
      // While the OS layer covers the screen nothing moves: skip rendering to save power.
      if (needsRender && current !== "os") {
        renderer.render(scene, camera)
        needsRender = false
        if (!readyFired) {
          readyFired = true
          cbs.current.onReady?.()
        }
      }
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("resize", onResize)
      renderer.domElement.removeEventListener("click", onClick)
      renderer.domElement.removeEventListener("wheel", onWheel)
      keys.dispose()
      disposables.forEach((d) => d.dispose())
      renderer.dispose()
      mount.removeChild(renderer.domElement)
      api.current = null
    }
  }, [])

  return <div ref={mountRef} className="absolute inset-0" aria-label="3D desk with a retro computer. Click to turn it on." role="img" />
}
