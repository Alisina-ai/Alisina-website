"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useI18n } from "@/i18n/context"
import { createKnots, KNOTS_LEVELS, type KnotsApi } from "@/components/games/knots"

const STORE = "alisina-knots-v2" // v2: new over/under levels
interface Progress {
  unlocked: number
  best: Record<number, number>
  level: number
  muted: boolean
}
const readProgress = (): Progress => {
  try {
    const p = JSON.parse(localStorage.getItem(STORE) || "{}")
    return { unlocked: p.unlocked ?? 0, best: p.best ?? {}, level: p.level ?? 0, muted: p.muted ?? true }
  } catch {
    return { unlocked: 0, best: {}, level: 0, muted: true }
  }
}
const starsFor = (moves: number, par: number) => (moves <= par ? 3 : moves <= par + 2 ? 2 : 1)

export default function KnotsApp() {
  const { t, dir } = useI18n()
  const k = t.games
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const api = useRef<KnotsApi | null>(null)
  const [progress, setProgress] = useState<Progress>({ unlocked: 0, best: {}, level: 0, muted: true })
  const progressRef = useRef(progress)
  const [level, setLevel] = useState(0)
  const levelRef = useRef(0)
  const [hud, setHud] = useState({ moves: 0, knots: 0, ropesLeft: 0, canUndo: false })
  // knot counter bump: "up" when a wrong move ties a knot, "down" when one comes undone
  const [bump, setBump] = useState<{ dir: "up" | "down"; n: number } | null>(null)
  const knotsRef = useRef<number | null>(null)
  const [toast, setToast] = useState(0)
  const [boardBottom, setBoardBottom] = useState<number | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [solved, setSolved] = useState<{ moves: number; stars: number } | null>(null)
  const [showLevels, setShowLevels] = useState(false)

  const save = useCallback((p: Progress) => {
    progressRef.current = p
    setProgress(p)
    try {
      localStorage.setItem(STORE, JSON.stringify(p))
    } catch {
      /* private mode */
    }
  }, [])

  const goto = useCallback(
    (li: number) => {
      levelRef.current = li
      setLevel(li)
      setSolved(null)
      setShowLevels(false)
      knotsRef.current = null
      setBump(null)
      setToast(0)
      api.current?.load(li)
      save({ ...progressRef.current, level: li })
    },
    [save],
  )

  useEffect(() => {
    const canvas = canvasRef.current!
    const p = readProgress()
    progressRef.current = p
    // Saved progress lives in localStorage, which only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgress(p)
    const start = Math.min(p.level, p.unlocked, KNOTS_LEVELS.length - 1)
    levelRef.current = start
    setLevel(start)
    const game = createKnots(canvas, {
      onState: (st) => {
        const prev = knotsRef.current
        knotsRef.current = st.knots
        if (prev !== null && st.knots !== prev) setBump((b) => ({ dir: st.knots > prev ? "up" : "down", n: (b?.n ?? 0) + 1 }))
        setHud(st)
      },
      onBlocked: () => setToast((n) => n + 1),
      onLayout: (b) => setBoardBottom(b.height - b.bottom > 70 ? b.bottom : null),
      isMuted: () => progressRef.current.muted,
      onSolved: (moves) => {
        const li = levelRef.current
        const cur = progressRef.current
        const prevBest = cur.best[li]
        const best = { ...cur.best, [li]: prevBest ? Math.min(prevBest, moves) : moves }
        save({ ...cur, best, unlocked: Math.max(cur.unlocked, Math.min(KNOTS_LEVELS.length - 1, li + 1)) })
        setSolved({ moves, stars: starsFor(moves, KNOTS_LEVELS[li].par) })
      },
    })
    api.current = game
    knotsRef.current = null
    game.load(start)
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 470))
    if (rootRef.current) ro.observe(rootRef.current)
    return () => {
      ro.disconnect()
      game.destroy()
      api.current = null
    }
  }, [save])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(0), 2200)
    return () => clearTimeout(id)
  }, [toast])

  const par = KNOTS_LEVELS[level].par
  const last = level === KNOTS_LEVELS.length - 1
  const pill = "flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#7a5a36]/40 bg-[#fbf6ea]/90 px-2 py-1 shadow-[0_2px_6px_rgba(60,35,10,.18)]"
  const btn =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7a5a36]/45 bg-[#fbf6ea]/95 px-2 text-[15px] text-[#4a2f15] shadow-[0_2px_6px_rgba(60,35,10,.2)] transition hover:bg-white active:translate-y-px disabled:opacity-40"

  return (
    <div ref={rootRef} className="relative h-full w-full overflow-hidden bg-[#e9e0cf] text-[#3d2814] select-none" dir={dir}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label={k.knotsTitle} />

      {/* HUD: one compact row on every width */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-nowrap items-center justify-between gap-1 p-1.5 sm:p-2">
        <div className="flex min-w-0 flex-nowrap items-center gap-1">
          <span className={`${pill} font-pixel text-lg leading-none`} title={`${k.level} ${level + 1}`}>
            {narrow ? "L" : `${k.level} `}
            {level + 1}
            <span className="text-[#8a6a45]">/{KNOTS_LEVELS.length}</span>
          </span>
          <span className={`${pill} text-[12px]`} title={`${k.moves} · ${k.par} ${par}`}>
            {!narrow && <span>{k.moves}</span>}
            <b className="font-pixel text-lg leading-none">{hud.moves}</b>
            <span className="text-[#8a6a45]">
              {narrow ? "/" : `· ${k.par} `}
              {par}
            </span>
          </span>
          <span
            key={bump ? bump.n : 0}
            className={`${pill} text-[12px] ${bump ? (bump.dir === "up" ? "animate-[knotUp_.55s_ease-out]" : "animate-[knotDown_.55s_ease-out]") : ""}`}
            title={k.crossings}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="shrink-0">
              <path d="M3 16c5 0 6-9 11-9s5 5 2 6-6-4-9-1-1 7 4 7" fill="none" stroke="#b5832c" strokeWidth="3" strokeLinecap="round" />
              <circle cx="12" cy="11.5" r="3" fill="#d62828" stroke="#fff6ea" strokeWidth="1.2" />
            </svg>
            {!narrow && <span>{k.crossings}</span>}
            <b className={`font-pixel text-lg leading-none ${bump?.dir === "up" ? "text-[#b3261e]" : ""}`}>{hud.knots}</b>
          </span>
        </div>
        <div className="pointer-events-auto flex shrink-0 flex-nowrap items-center gap-1">
          <button
            className="flex h-8 min-w-9 items-center justify-center gap-1 rounded-full border-2 border-[#3d2814] bg-[#ffcf3d] px-2 text-[13px] font-bold text-[#2a1a0a] shadow-[2px_2px_0_#3d2814] transition hover:-translate-y-px active:translate-y-px disabled:border-[#7a5a36]/60 disabled:bg-[#efe3c8] disabled:text-[#7a5a36] disabled:shadow-none"
            onClick={() => api.current?.undo()}
            disabled={!hud.canUndo}
            aria-label={k.undo}
            title={k.undo}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 14 4 9l5-5" />
              <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
            </svg>
            {!narrow && <span>{k.undo}</span>}
          </button>
          <button className={btn} onClick={() => goto(level)} aria-label={k.restart} title={k.restart}>
            ⟳
          </button>
          <button className={btn} onClick={() => setShowLevels((s) => !s)} aria-label={k.levels} title={k.levels}>
            ▦
          </button>
          <button
            className={btn}
            onClick={() => save({ ...progressRef.current, muted: !progressRef.current.muted })}
            aria-label={progress.muted ? k.soundOn : k.soundOff}
            title={progress.muted ? k.soundOn : k.soundOff}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
              {progress.muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12" />}
            </svg>
          </button>
        </div>
      </div>

      {/* "pinned" toast when a rope can't be dragged out from under another */}
      {toast > 0 && (
        <div className="pointer-events-none absolute inset-x-0 top-12 z-[5] flex justify-center px-3">
          <span key={toast} className="animate-[toastIn_.2s_ease-out] rounded-full border border-[#b3261e]/50 bg-[#fff1ec]/95 px-3 py-1 text-center text-[12px] font-semibold text-[#8a1c14] shadow-[0_2px_8px_rgba(80,20,10,.25)]">
            {k.knotsBlocked}
          </span>
        </div>
      )}

      {/* hint: hugs the board from below on tall windows, else sits at the bottom */}
      <div
        className="pointer-events-none absolute inset-x-0 flex justify-center px-3"
        style={boardBottom !== null ? { top: boardBottom + 4 } : { bottom: 6 }}
      >
        <span className="max-w-[560px] rounded-2xl bg-[#fbf6ea]/88 px-3 py-1 text-center leading-snug text-[12px] text-[#5a3d20] shadow-[0_1px_4px_rgba(60,35,10,.15)]">
          {level < 2 ? k.knotsHint : k.knotsTip}
        </span>
      </div>

      {/* level select */}
      {showLevels && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#2a1a0a]/45 p-4" onPointerDown={() => setShowLevels(false)}>
          <div className="w-full max-w-[360px] rounded-2xl border-2 border-[#7a5a36] bg-[#fbf6ea] p-4 shadow-xl" onPointerDown={(e) => e.stopPropagation()}>
            <div className="mb-3 font-pixel text-2xl leading-none">{k.levels}</div>
            <div className="grid grid-cols-4 gap-2">
              {KNOTS_LEVELS.map((L, i) => {
                const locked = i > progress.unlocked
                const best = progress.best[i]
                const stars = best ? starsFor(best, L.par) : 0
                return (
                  <button
                    key={i}
                    disabled={locked}
                    onClick={() => goto(i)}
                    className={`flex aspect-square flex-col items-center justify-center rounded-xl border-2 font-pixel text-2xl leading-none transition ${
                      i === level ? "border-[#ff6a3d] bg-[#ffe9c9]" : "border-[#c9a77a] bg-white hover:bg-[#fff4e2]"
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    {locked ? (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="#8a6a45" aria-label="locked">
                        <path d="M7 10V7a5 5 0 0 1 10 0v3h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V7a3 3 0 0 0-6 0v3Z" />
                      </svg>
                    ) : (
                      i + 1
                    )}
                    <span className="mt-1 text-[13px] tracking-tight text-[#d99a14]">{locked ? "" : "★".repeat(stars) + "☆".repeat(3 - stars)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* solved */}
      {solved && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#2a1a0a]/30 p-4">
          <div className="w-full max-w-[300px] animate-[winIn_.25s_ease-out] rounded-2xl border-2 border-[#7a5a36] bg-[#fbf6ea] p-5 text-center shadow-xl">
            <div className="font-pixel text-4xl leading-none text-[#3d2814]">{last ? k.allDone : k.untangled}</div>
            <div className="mt-2 text-3xl tracking-wider text-[#e0a10f]">
              {"★".repeat(solved.stars)}
              <span className="text-[#d8c7a8]">{"★".repeat(3 - solved.stars)}</span>
            </div>
            <p className="mt-1 text-sm text-[#6a4a28]">
              {k.moves}: <b>{solved.moves}</b> · {k.par} {par}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <button className="rounded-full border-2 border-[#7a5a36] bg-white px-4 py-1.5 text-sm font-semibold hover:bg-[#fff4e2]" onClick={() => goto(level)}>
                {k.replay}
              </button>
              <button
                className="rounded-full border-2 border-[#15121f] bg-[#ffcf3d] px-4 py-1.5 text-sm font-bold text-[#15121f] shadow-[2px_2px_0_#15121f] hover:-translate-y-px"
                onClick={() => (last ? setShowLevels(true) : goto(level + 1))}
              >
                {last ? k.levels : k.next} ▶
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
