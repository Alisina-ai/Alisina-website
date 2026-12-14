"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useState } from "react"
import { useI18n } from "@/i18n/context"
import RetroOS from "@/components/os/RetroOS"
import type { DeskPhase, ScreenRect } from "@/components/desk/DeskScene"

const DeskScene = dynamic(() => import("@/components/desk/DeskScene"), { ssr: false })

type Mode = "detecting" | "3d" | "2d"

function canRun3D(): boolean {
  if (typeof window === "undefined") return false
  const q = new URLSearchParams(window.location.search).get("mode")
  if (q === "3d") return true
  if (q === "2d") return false
  if (sessionStorage.getItem("alisina-view") === "2d") return false
  // Phones open on the 3D desk too (with a lighter renderer and a portrait camera); only weak or
  // reduced-motion devices fall back to the 2D desktop.
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory < 4
  const saveData = Boolean(nav.connection?.saveData)
  if (reduced || lowMem || saveData) return false
  return hasWebGL()
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas")
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}

/** On phones the monitor glass is too small to use, so after the zoom the desktop grows to fill the screen. */
function OSLayer({ rect, expand, onExit }: { rect: ScreenRect; expand: boolean; onExit: () => void }) {
  const [grown, setGrown] = useState(false)
  useEffect(() => {
    if (!expand) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)))
    return () => cancelAnimationFrame(id)
  }, [expand])
  const full = expand && grown
  return (
    <div
      className={`absolute z-30 overflow-hidden ${full ? "rounded-none" : "rounded-[10px]"} ${expand ? "transition-all duration-500 ease-out" : "animate-[osIn_.45s_ease-out]"}`}
      style={full ? { left: 0, top: 0, width: "100%", height: "100%" } : { left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
    >
      <RetroOS variant="screen" onExit={onExit} />
      <div className={`crt-overlay ${full ? "" : "rounded-[10px]"}`} />
      {!full && <div className="crt-glow rounded-[10px]" />}
    </div>
  )
}

export default function Experience() {
  const { t, dir } = useI18n()
  const [mode, setMode] = useState<Mode>("detecting")
  const [capable, setCapable] = useState(false)
  const [phase, setPhase] = useState<DeskPhase>("desk")
  const [rect, setRect] = useState<ScreenRect | null>(null)
  const [ready, setReady] = useState(false)
  const [touch, setTouch] = useState(false)
  const [expand, setExpand] = useState(false)

  useEffect(() => {
    const ok = canRun3D()
    // capability for offering the 3D button from the 2D view (ignores the session "2d" choice)
    const coarse = window.matchMedia("(pointer: coarse)").matches
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    // Device capability is only known in the browser, so it is decided after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCapable(!reduced && hasWebGL())
    setTouch(coarse)
    setMode(ok ? "3d" : "2d")
    const fit = () => setExpand(window.innerWidth < 760 || window.innerHeight > window.innerWidth * 1.05)
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [])

  const enter = useCallback(() => setPhase((p) => (p === "desk" ? "zoomIn" : p)), [])
  const exit = useCallback(() => setPhase((p) => (p === "os" ? "zoomOut" : p)), [])

  useEffect(() => {
    if (mode !== "3d") return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") exit()
      if ((e.key === "Enter" || e.key === " ") && phase === "desk") enter()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mode, phase, enter, exit])

  const skipTo2D = () => {
    sessionStorage.setItem("alisina-view", "2d")
    setMode("2d")
  }
  const open3D = () => {
    sessionStorage.removeItem("alisina-view")
    setPhase("desk")
    setMode("3d")
  }

  if (mode === "detecting") return <div className="h-full w-full bg-[#0b0a14]" />

  if (mode === "2d") {
    return (
      <main className="h-[100dvh] w-full">
        <h1 className="sr-only">Alisina — AI filmmaker, UGC creator and motion graphics</h1>
        <RetroOS variant="full" onOpen3D={capable ? open3D : undefined} />
      </main>
    )
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#0b0a14]">
      <h1 className="sr-only">Alisina — AI filmmaker, UGC creator and motion graphics</h1>
      <DeskScene
        phase={phase}
        onRequestEnter={enter}
        onZoomInDone={() => setPhase("os")}
        onZoomOutDone={() => setPhase("desk")}
        onScreenRect={setRect}
        onReady={() => setReady(true)}
      />

      {/* Landing overlay */}
      <div
        dir={dir}
        className={`pointer-events-none absolute inset-0 flex flex-col justify-between p-6 transition-opacity duration-500 sm:p-10 ${
          phase === "desk" ? "opacity-100" : "opacity-0"
        }`}
      >
        <header>
          <div className="font-pixel text-6xl leading-none text-white sm:text-7xl" style={{ textShadow: "4px 4px 0 #ff6a3d" }}>
            {t.landing.title}
          </div>
          <p className="mt-2 font-pixel text-2xl text-white/75">{t.landing.subtitle}</p>
        </header>
        <div className="flex flex-col items-center gap-2 text-center">
          {!ready ? (
            <p className="font-pixel text-2xl text-white/70">{t.landing.loading}</p>
          ) : (
            <>
              <button
                onClick={enter}
                className="pointer-events-auto border-2 border-[#15121f] bg-[#ffcf3d] px-5 py-2 font-pixel text-2xl sm:text-3xl text-[#15121f] shadow-[4px_4px_0_#15121f] transition-transform hover:-translate-y-0.5"
              >
                ▶ {touch ? t.landing.tap : t.landing.start}
              </button>
              <p className="font-pixel text-xl text-white/80 [text-shadow:0_2px_6px_#000]">{touch ? t.landing.tapHint : t.landing.scroll}</p>
            </>
          )}
        </div>
      </div>

      {phase === "desk" && (
        <button
          onClick={skipTo2D}
          className="win-btn absolute end-4 top-4 z-20 px-3 py-2 sm:end-8 sm:top-8"
        >
          {t.landing.skip} ↗
        </button>
      )}

      {/* The OS, laid exactly over the monitor glass once the camera arrives */}
      {phase === "os" && rect && <OSLayer rect={rect} expand={expand} onExit={exit} />}
    </main>
  )
}
