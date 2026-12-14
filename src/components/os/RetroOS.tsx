"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useI18n } from "@/i18n/context"
import { profile } from "@/config/site"
import { AppIcon } from "./icons"
import { APP_ORDER, APP_SIZE, type AppId, type WinState } from "./types"
import { AboutApp } from "./apps/AboutApp"
import { PartnersApp } from "./apps/PartnersApp"
import { CertificateApp } from "./apps/CertificateApp"
import { VideoApp } from "./apps/VideoApp"
import { ChatApp } from "./apps/ChatApp"
import { ContactApp } from "./apps/ContactApp"
import dynamic from "next/dynamic"

// Games pull in three.js and their own scenes, so they load only when their window opens.
const GameLoading = () => <div className="flex h-full items-center justify-center bg-[#0d0b24] font-pixel text-2xl text-white/80">Loading…</div>
const DriveApp = dynamic(() => import("./apps/DriveApp"), { ssr: false, loading: GameLoading })
const RunApp = dynamic(() => import("./apps/RunApp"), { ssr: false, loading: GameLoading })
const KnotsApp = dynamic(() => import("./apps/KnotsApp"), { ssr: false, loading: GameLoading })

interface Props {
  /** "screen" = rendered inside the 3D monitor, "full" = plain 2D page */
  variant: "screen" | "full"
  /** Leave the OS and go back to the 3D desk (screen variant) */
  onExit?: () => void
  /** Offer switching to the 3D desk from the 2D view (when the device can handle it) */
  onOpen3D?: () => void
}

const TASKBAR_H = 40

export default function RetroOS({ variant, onExit, onOpen3D }: Props) {
  const { t, dir, locale, toggleLocale } = useI18n()
  const rootRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [wins, setWins] = useState<Record<AppId, WinState>>(() => {
    const init = {} as Record<AppId, WinState>
    APP_ORDER.forEach((id, i) => {
      init[id] = { id, open: false, minimized: false, maximized: false, z: i, x: 0, y: 0, w: APP_SIZE[id].w, h: APP_SIZE[id].h }
    })
    return init
  })
  const [startOpen, setStartOpen] = useState(false)
  const [hintVisible, setHintVisible] = useState(true)
  const zTop = useRef(10)
  const booted = useRef(false)

  const compact = size.w > 0 && (size.w < 720 || size.h < 460)
  const deskH = Math.max(0, size.h - TASKBAR_H)
  /** Desktop icons: on desktop screens they stack top to bottom like a real desktop, at most 7 per column, then start a new column.
   *  Compact (phone) screens keep rows of up to 7. */
  const MAX_ICONS_PER_LINE = 7
  const iconCols = Math.max(1, Math.min(MAX_ICONS_PER_LINE, APP_ORDER.length, Math.floor((size.w - 16) / (compact ? 84 : 96)) || MAX_ICONS_PER_LINE))
  const iconRowH = deskH < 640 ? 78 : 84
  const iconRows = Math.max(1, Math.min(MAX_ICONS_PER_LINE, APP_ORDER.length, Math.floor((deskH - 16) / iconRowH) || MAX_ICONS_PER_LINE))
  const iconColsV = Math.ceil(APP_ORDER.length / iconRows)
  const iconsRight = 8 + iconColsV * 96

  useLayoutEffect(() => {
    const el = rootRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const placeFor = useCallback(
    (id: AppId, offsetIndex: number): Pick<WinState, "x" | "y" | "w" | "h"> => {
      const w = Math.min(APP_SIZE[id].w, size.w - 24)
      const h = Math.min(APP_SIZE[id].h, deskH - 24)
      // Windows open centred in the space beside the icon columns when there is room.
      const freeLeft = size.w - iconsRight >= w + 24 ? iconsRight : 0
      const baseX = Math.max(12, Math.min(size.w - w - 12, (compact ? 12 : freeLeft + Math.round((size.w - freeLeft - w) / 2)) + offsetIndex * 28))
      const baseY = Math.max(12, Math.min(deskH - h - 12, (compact ? 12 : Math.round((deskH - h) / 2)) + offsetIndex * 24))
      return { x: dir === "rtl" ? size.w - w - baseX : baseX, y: baseY, w, h }
    },
    [size.w, deskH, dir, compact, iconsRight],
  )

  const open = useCallback(
    (id: AppId) => {
      setStartOpen(false)
      setHintVisible(false)
      setWins((prev) => {
        const cur = prev[id]
        const openCount = Object.values(prev).filter((w) => w.open && !w.minimized).length
        const z = ++zTop.current
        if (cur.open) return { ...prev, [id]: { ...cur, minimized: false, z } }
        return { ...prev, [id]: { ...cur, ...placeFor(id, openCount), open: true, minimized: false, z } }
      })
    },
    [placeFor],
  )

  // First boot: open "About Me" so the first glance answers "who is this?"
  useEffect(() => {
    if (booted.current || size.w === 0) return
    booted.current = true
    const id = setTimeout(() => {
      setWins((prev) => ({ ...prev, about: { ...prev.about, ...placeFor("about", 0), open: true, z: ++zTop.current } }))
    }, 350)
    return () => clearTimeout(id)
  }, [size.w, placeFor])

  const focus = (id: AppId) => setWins((p) => ({ ...p, [id]: { ...p[id], z: ++zTop.current } }))
  const close = (id: AppId) => setWins((p) => ({ ...p, [id]: { ...p[id], open: false, maximized: false } }))
  const minimize = (id: AppId) => setWins((p) => ({ ...p, [id]: { ...p[id], minimized: true } }))
  const toggleMax = (id: AppId) => setWins((p) => ({ ...p, [id]: { ...p[id], maximized: !p[id].maximized } }))
  const move = (id: AppId, x: number, y: number) =>
    setWins((p) => {
      const w = p[id]
      return { ...p, [id]: { ...w, x: Math.max(-w.w + 80, Math.min(size.w - 80, x)), y: Math.max(0, Math.min(deskH - 30, y)) } }
    })

  const topId = (Object.values(wins).filter((w) => w.open && !w.minimized).sort((a, b) => b.z - a.z)[0]?.id ?? null) as AppId | null

  const renderApp = (id: AppId): ReactNode => {
    switch (id) {
      case "about":
        return <AboutApp open={open} />
      case "certificate":
        return <CertificateApp />
      case "partners":
        return <PartnersApp />
      case "ugc":
        return <VideoApp category="ugc" />
      case "motion":
        return <VideoApp category="motion" />
      case "clips":
        return <VideoApp category="clips" />
      case "drive":
        return <DriveApp />
      case "run":
        return <RunApp />
      case "knots":
        return <KnotsApp />
      case "chat":
        return <ChatApp />
      case "contact":
        return <ContactApp />
    }
  }

  return (
    <div
      ref={rootRef}
      dir={dir}
      className="os-root desktop-bg relative h-full w-full select-none overflow-hidden text-[#15121f]"
      onPointerDown={() => startOpen && setStartOpen(false)}
    >
      <div className="desktop-grid absolute inset-0" />

      {/* Wallpaper brand mark */}
      <div className="pointer-events-none absolute bottom-[64px] end-6 flex flex-col items-end text-end opacity-90" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={profile.avatar} alt="" className="mb-2 h-20 w-20 border-2 border-[#15121f] shadow-[4px_4px_0_rgba(0,0,0,.4)] sm:h-24 sm:w-24" />
        <div className="font-pixel text-5xl leading-none text-white/90 sm:text-6xl" style={{ textShadow: "3px 3px 0 #ff6a3d" }}>
          ALISINA
        </div>
        <div className="font-pixel text-lg text-white/60">AI films · UGC · motion</div>
      </div>

      {/* Desktop icons */}
      <nav
        aria-label="Desktop"
        className={`absolute start-0 top-0 z-[1] grid p-2 ${compact ? "w-full gap-1" : "grid-flow-col gap-x-1 gap-y-0"}`}
        style={
          compact
            ? { gridTemplateColumns: `repeat(${iconCols}, minmax(0, 1fr))` }
            : { gridTemplateRows: `repeat(${iconRows}, ${iconRowH}px)`, gridAutoColumns: "92px" }
        }
      >
        {APP_ORDER.map((id) => (
          <div key={id} className="relative flex w-full justify-center">
            <button
              onClick={() => open(id)}
              className={`group flex ${compact ? "w-full max-w-[92px]" : "w-[92px]"} flex-col items-center gap-1 rounded-none p-1.5 text-center focus:outline-none`}
            >
              <span className="drop-shadow-[2px_2px_0_rgba(0,0,0,.45)]">
                <AppIcon id={id} size={compact ? 34 : deskH < 640 ? 34 : 40} />
              </span>
              <span className="px-1 text-[12px] font-semibold leading-tight text-white [text-shadow:1px_1px_0_#000] group-hover:bg-[#241e6b] group-focus-visible:bg-[#241e6b] group-focus-visible:outline group-focus-visible:outline-1 group-focus-visible:outline-dotted group-focus-visible:outline-white">
                {t.apps[id]}
              </span>
            </button>
          </div>
        ))}
      </nav>

      {hintVisible && !compact && (
        <div className="bob pointer-events-none absolute z-[5000] whitespace-nowrap" style={{ top: 22, insetInlineStart: iconsRight + 4 }}>
          <span className="relative block border-2 border-[#15121f] bg-[#ffcf3d] px-2 py-1 font-pixel text-xl text-[#15121f] shadow-[3px_3px_0_#15121f]">
            {dir === "rtl" ? "→" : "←"} {t.os.startHere}
          </span>
        </div>
      )}

      {/* Windows */}
      {APP_ORDER.map((id) => {
        const w = wins[id]
        if (!w.open) return null
        const max = w.maximized || compact
        return (
          <Window
            key={id}
            win={w}
            title={t.apps[id]}
            active={topId === id}
            maximized={max}
            hidden={w.minimized}
            deskH={deskH}
            labels={{ close: t.os.close, minimize: t.os.minimize, maximize: t.os.maximize }}
            onFocus={() => focus(id)}
            onClose={() => close(id)}
            onMinimize={() => minimize(id)}
            onToggleMax={() => toggleMax(id)}
            onMove={(x, y) => move(id, x, y)}
            canMaximize={!compact}
          >
            {renderApp(id)}
          </Window>
        )
      })}

      {/* Start menu */}
      {startOpen && (
        <div
          className="bevel-out absolute bottom-[40px] start-0 z-[9999] flex w-64"
          onPointerDown={(e) => e.stopPropagation()}
          role="menu"
        >
          <div className="flex w-8 items-end justify-center bg-gradient-to-t from-[#241e6b] to-[#6b3bd1] pb-2">
            <span className="font-pixel text-xl text-white [writing-mode:vertical-rl] rotate-180">
              ALISINA
            </span>
          </div>
          <div className="flex-1 p-1">
            {APP_ORDER.map((id) => (
              <button key={id} role="menuitem" onClick={() => open(id)} className="flex w-full items-center gap-2 px-2 py-1.5 text-start text-sm hover:bg-[#241e6b] hover:text-white">
                <AppIcon id={id} size={24} /> {t.apps[id]}
              </button>
            ))}
            <div className="my-1 border-t border-[#8a8374] border-b-white" />
            <button role="menuitem" onClick={() => { toggleLocale(); setStartOpen(false) }} className="flex w-full items-center gap-2 px-2 py-1.5 text-start text-sm hover:bg-[#241e6b] hover:text-white">
              <span className="w-6 text-center">🌐</span> {t.meta.switch}
            </button>
            {variant === "screen" && onExit && (
              <button role="menuitem" onClick={onExit} className="flex w-full items-center gap-2 px-2 py-1.5 text-start text-sm hover:bg-[#241e6b] hover:text-white">
                <span className="w-6 text-center">⏻</span> {t.os.shutdown}
              </button>
            )}
            {variant === "full" && onOpen3D && (
              <button role="menuitem" onClick={onOpen3D} className="flex w-full items-center gap-2 px-2 py-1.5 text-start text-sm hover:bg-[#241e6b] hover:text-white">
                <span className="w-6 text-center">🖥</span> {t.os.view3d}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Taskbar */}
      <div className="bevel-out absolute inset-x-0 bottom-0 z-[9998] flex items-center gap-1 px-1" style={{ height: TASKBAR_H }} onPointerDown={(e) => e.stopPropagation()}>
        <button
          className="win-btn flex h-[30px] items-center gap-1.5 px-2 font-bold"
          data-pressed={startOpen}
          onClick={() => setStartOpen((s) => !s)}
          aria-haspopup="menu"
          aria-expanded={startOpen}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={profile.avatar} alt="" className="h-5 w-5" />
          {t.os.start}
        </button>
        <div className="mx-1 h-[28px] w-px bg-[#8a8374] shadow-[1px_0_0_#fff]" />
        <div className="flex min-w-0 flex-1 gap-1 overflow-hidden">
          {APP_ORDER.filter((id) => wins[id].open).map((id) => (
            <button
              key={id}
              className="win-btn flex h-[30px] min-w-0 max-w-[170px] items-center gap-1.5 px-2 text-[1rem]"
              data-pressed={topId === id && !wins[id].minimized}
              onClick={() => (topId === id && !wins[id].minimized ? minimize(id) : open(id))}
            >
              <AppIcon id={id} size={18} />
              <span className="truncate">{t.apps[id]}</span>
            </button>
          ))}
          {APP_ORDER.every((id) => !wins[id].open) && !compact && (
            <span className="self-center truncate px-2 font-pixel text-lg text-[#4a4538]">{t.os.welcome}</span>
          )}
        </div>
        <button className="win-btn h-[30px] px-2 text-[1rem]" onClick={toggleLocale} aria-label="Switch language">
          {locale === "en" ? "FA" : "EN"}
        </button>
        {variant === "screen" && onExit && (
          <button className="win-btn h-[30px] px-2 text-[1rem]" onClick={onExit}>
            ⏏ {compact ? "" : t.os.back}
          </button>
        )}
        {variant === "full" && onOpen3D && (
          <button className="win-btn h-[30px] px-2 text-[1rem]" onClick={onOpen3D}>
            🖥 {compact ? "" : t.os.view3d}
          </button>
        )}
        <Clock />
      </div>
    </div>
  )
}

function Clock() {
  const [now, setNow] = useState<string>("")
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
    tick()
    const id = setInterval(tick, 15_000)
    return () => clearInterval(id)
  }, [])
  return <div className="bevel-in hidden h-[28px] items-center px-3 font-pixel text-lg sm:flex" suppressHydrationWarning>{now}</div>
}

interface WindowProps {
  win: WinState
  title: string
  active: boolean
  maximized: boolean
  hidden: boolean
  deskH: number
  canMaximize: boolean
  labels: { close: string; minimize: string; maximize: string }
  children: ReactNode
  onFocus: () => void
  onClose: () => void
  onMinimize: () => void
  onToggleMax: () => void
  onMove: (x: number, y: number) => void
}

function Window({ win, title, active, maximized, hidden, deskH, canMaximize, labels, children, onFocus, onClose, onMinimize, onToggleMax, onMove }: WindowProps) {
  const drag = useRef<{ dx: number; dy: number; id: number } | null>(null)

  const style = maximized
    ? { left: 0, top: 0, width: "100%", height: deskH, zIndex: win.z + 10 }
    : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z + 10 }

  return (
    <section
      role="dialog"
      aria-label={title}
      className="bevel-out absolute flex flex-col p-[3px] animate-[winIn_.18s_ease-out]"
      style={{ ...style, display: hidden ? "none" : "flex" }}
      onPointerDown={onFocus}
    >
      <header
        className="titlebar flex h-7 shrink-0 cursor-default items-center gap-2 ps-2 pe-[2px] touch-none"
        data-active={active}
        onDoubleClick={() => canMaximize && onToggleMax()}
        onPointerDown={(e) => {
          if (maximized || (e.target as HTMLElement).closest("button")) return
          drag.current = { dx: e.clientX - win.x, dy: e.clientY - win.y, id: e.pointerId }
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          onMove(e.clientX - drag.current.dx, e.clientY - drag.current.dy)
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <span className="truncate font-pixel text-xl leading-none">{title}</span>
        <div className="ms-auto flex gap-[2px]">
          <button className="win-btn h-[22px] w-[24px] text-base" aria-label={labels.minimize} onClick={onMinimize}>_</button>
          {canMaximize && (
            <button className="win-btn h-[22px] w-[24px] text-base" aria-label={labels.maximize} onClick={onToggleMax}>□</button>
          )}
          <button className="win-btn h-[22px] w-[24px] text-base" aria-label={labels.close} onClick={onClose}>✕</button>
        </div>
      </header>
      <div className={`min-h-0 flex-1 ${win.id === "drive" || win.id === "run" ? "overflow-hidden bg-[#0d0b24]" : win.id === "knots" ? "overflow-hidden bg-[#e9e0cf]" : "os-scroll overflow-auto bg-[#ece7da] select-text"}`}>{children}</div>
    </section>
  )
}
