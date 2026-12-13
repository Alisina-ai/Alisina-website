"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { useI18n } from "@/i18n/context"

export interface GameResult {
  score: string
  best: string
  newBest: boolean
  headline?: string
}

export interface GameHooks {
  onHud: (hud: Record<string, string>) => void
  onOver: (result: GameResult) => void
  /** Asset download progress, 0..1. */
  onProgress: (p: number) => void
  /** Assets are in and the world is built; Play can start. */
  onReady: () => void
  onError: (message: string) => void
}

export interface GameEngine {
  start: () => void
  setPaused: (paused: boolean) => void
  /** Returns true when the key belongs to the game (so the page does not scroll). */
  key: (code: string, down: boolean) => boolean
  press: (control: string, down: boolean) => void
  dispose: () => void
}

type Phase = "title" | "playing" | "paused" | "over"

interface Props {
  create: (mount: HTMLDivElement, hooks: GameHooks) => GameEngine
  title: string
  tagline: string
  keysHelp: string
  touchHelp: string
  art?: ReactNode
  /** On-screen controls, shown on touch devices while playing. */
  touchControls?: (press: (control: string, down: boolean) => void) => ReactNode
  hudOrder: { key: string; label: string }[]
  /** Asset credits, shown small on the title card. */
  credits?: string
}

/** Shared retro frame for the AlisinaOS games: title card, HUD, pause, game over, fullscreen. */
export default function GameShell({ create, title, tagline, keysHelp, touchHelp, art, touchControls, hudOrder, credits }: Props) {
  const { t, dir } = useI18n()
  const rootRef = useRef<HTMLDivElement>(null)
  const mountRef = useRef<HTMLDivElement>(null)
  const engine = useRef<GameEngine | null>(null)
  const [phase, setPhase] = useState<Phase>("title")
  const phaseRef = useRef<Phase>("title")
  const [hud, setHud] = useState<Record<string, string>>({})
  const [result, setResult] = useState<GameResult | null>(null)
  const [isFull, setIsFull] = useState(false)
  const [pseudoFull, setPseudoFull] = useState(false)
  const [touch, setTouch] = useState(false)
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const readyRef = useRef(false)
  const [error, setError] = useState<string | null>(null)

  const go = useCallback((p: Phase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    readyRef.current = false
    const e = create(mount, {
      onHud: (h) => setHud(h),
      onOver: (r) => {
        setResult(r)
        go("over")
      },
      onProgress: (p) => setProgress(p),
      onReady: () => {
        readyRef.current = true
        setReady(true)
      },
      onError: (m) => setError(m),
    })
    engine.current = e
    // A new engine (e.g. after a language switch) always starts on its title card.
    go("title")
    return () => {
      e.dispose()
      engine.current = null
    }
  }, [create, go])

  useEffect(() => {
    // Touch capability is only known in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTouch(window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0)
    const onFs = () => setIsFull(document.fullscreenElement === rootRef.current)
    document.addEventListener("fullscreenchange", onFs)
    return () => document.removeEventListener("fullscreenchange", onFs)
  }, [])

  const play = useCallback(() => {
    if (!readyRef.current) return
    setResult(null)
    engine.current?.start()
    go("playing")
    rootRef.current?.focus({ preventScroll: true })
  }, [go])

  const togglePause = useCallback(() => {
    const p = phaseRef.current
    if (p === "playing") {
      engine.current?.setPaused(true)
      go("paused")
    } else if (p === "paused") {
      engine.current?.setPaused(false)
      go("playing")
      rootRef.current?.focus({ preventScroll: true })
    }
  }, [go])

  const toggleFull = () => {
    const el = rootRef.current
    if (!el) return
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }
    if (pseudoFull) {
      setPseudoFull(false)
      return
    }
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => setPseudoFull(true))
    } else {
      setPseudoFull(true)
    }
    el.focus({ preventScroll: true })
  }

  const handleKey = (e: React.KeyboardEvent, down: boolean) => {
    const p = phaseRef.current
    if (e.key === "Escape") {
      e.stopPropagation()
      if (down && pseudoFull) setPseudoFull(false)
      else if (down) togglePause()
      return
    }
    if (down && (p === "title" || p === "over") && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault()
      e.stopPropagation()
      play()
      return
    }
    if (down && p === "paused" && (e.key === "Enter" || e.key === " " || e.key.toLowerCase() === "p")) {
      e.preventDefault()
      togglePause()
      return
    }
    if (down && p === "playing" && e.key.toLowerCase() === "p") {
      togglePause()
      return
    }
    if (p !== "playing") return
    if (engine.current?.key(e.code, down)) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  const full = isFull || pseudoFull
  const press = useCallback((c: string, d: boolean) => engine.current?.press(c, d), [])

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      dir={dir}
      onKeyDown={(e) => handleKey(e, true)}
      onKeyUp={(e) => handleKey(e, false)}
      className={`${pseudoFull ? "fixed inset-0 z-[100000]" : "relative h-full w-full"} select-none overflow-hidden bg-[#0d0b24] text-white outline-none`}
      style={{ touchAction: "none" }}
    >
      <div ref={mountRef} className="absolute inset-0" />

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start gap-2 p-2">
        {phase !== "title" &&
          hudOrder.map(({ key, label }) =>
            hud[key] !== undefined ? (
              <div key={key} className="border-2 border-[#15121f] bg-[#fffdf6] px-2 py-0.5 text-[#15121f] shadow-[2px_2px_0_#15121f]">
                <span className="text-[10px] font-bold uppercase text-[#6b3bd1]">{label}</span>{" "}
                <span className="font-pixel text-xl leading-none" dir="ltr">{hud[key]}</span>
              </div>
            ) : null,
          )}
        <div className="pointer-events-auto ms-auto flex gap-1">
          {(phase === "playing" || phase === "paused") && (
            <button className="win-btn h-[28px] px-2 text-[#15121f]" onClick={togglePause} aria-label={t.games.paused}>
              {phase === "paused" ? "▶" : "❚❚"}
            </button>
          )}
          <button className="win-btn h-[28px] px-2 text-[#15121f]" onClick={toggleFull} aria-label={full ? t.games.exitFullscreen : t.games.fullscreen}>
            {full ? "🗗" : "⛶"} <span className="hidden sm:inline">{full ? t.games.exitFullscreen : t.games.fullscreen}</span>
          </button>
        </div>
      </div>

      {hud.toast && phase === "playing" && (
        <div className="pointer-events-none absolute inset-x-0 top-12 flex justify-center px-3">
          <div className="max-w-[90%] border-2 border-[#15121f] bg-[#ffcf3d] px-3 py-1 text-center text-sm font-bold text-[#15121f] shadow-[3px_3px_0_#15121f]">{hud.toast}</div>
        </div>
      )}

      {/* `press` only reads the engine ref when a control is touched, never during render. */}
      {/* eslint-disable-next-line react-hooks/refs */}
      {phase === "playing" && touch && touchControls?.(press)}

      {/* Title card */}
      {phase === "title" && (
        <Overlay clear>
          {art}
          <div className="font-pixel text-5xl leading-none text-white" style={{ textShadow: "3px 3px 0 #ff6a3d" }} dir="ltr">
            {title}
          </div>
          <p className="max-w-[420px] text-sm text-white/85">{tagline}</p>
          {ready ? (
            <button className="win-btn win-btn-accent px-6 py-2 text-lg text-[#15121f]" onClick={play}>
              ▶ {t.games.play}
            </button>
          ) : error ? (
            <p className="max-w-[420px] text-sm text-[#ffcf3d]">{error}</p>
          ) : (
            <div className="w-[min(320px,80%)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={t.games.loading}>
              <div className="mb-1 font-pixel text-lg text-white/80">
                {t.games.loading} <span dir="ltr">{Math.round(progress * 100)}%</span>
              </div>
              <div className="h-3 border-2 border-[#15121f] bg-[#fffdf6]/20">
                <div className="h-full bg-gradient-to-r from-[#ff6a3d] to-[#ffcf3d] transition-[width] duration-200" style={{ width: `${Math.max(4, progress * 100)}%` }} />
              </div>
            </div>
          )}
          <p className="max-w-[460px] font-pixel text-lg leading-tight text-[#39d0ff]">{touch ? touchHelp : keysHelp}</p>
          {credits && <p className="max-w-[520px] text-[10px] leading-snug text-white/55" dir="ltr">{credits}</p>}
        </Overlay>
      )}

      {phase === "paused" && (
        <Overlay>
          <div className="font-pixel text-4xl">{t.games.paused}</div>
          <button className="win-btn win-btn-accent px-6 py-2 text-[#15121f]" onClick={togglePause}>
            ▶ {t.games.resume}
          </button>
        </Overlay>
      )}

      {phase === "over" && result && (
        <Overlay>
          <div className="font-pixel text-5xl leading-none text-[#ffcf3d]" style={{ textShadow: "3px 3px 0 #15121f" }}>
            {result.headline ?? t.games.gameOver}
          </div>
          <div className="bevel-out flex gap-4 px-4 py-2 text-[#15121f]">
            <div>
              <div className="text-[10px] font-bold uppercase text-[#6b3bd1]">{hudOrder[0]?.label}</div>
              <div className="font-pixel text-3xl leading-none" dir="ltr">{result.score}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-[#6b3bd1]">{t.games.best}</div>
              <div className="font-pixel text-3xl leading-none" dir="ltr">{result.best}</div>
            </div>
          </div>
          {result.newBest && <div className="bob font-pixel text-2xl text-[#39d0ff]">★ {t.games.newBest}</div>}
          <button className="win-btn win-btn-accent px-6 py-2 text-lg text-[#15121f]" onClick={play}>
            ↻ {t.games.playAgain}
          </button>
        </Overlay>
      )}
    </div>
  )
}

function Overlay({ children, clear }: { children: ReactNode; clear?: boolean }) {
  return (
    <div
      className={`absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center ${clear ? "bg-gradient-to-b from-[#0d0b24]/0 via-[#0d0b24]/30 to-[#0d0b24]/65" : "bg-[#0d0b24]/70 backdrop-blur-[1px]"}`}
    >
      {children}
    </div>
  )
}
