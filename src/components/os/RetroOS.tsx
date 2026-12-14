"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useI18n } from "@/i18n/context"
import { profile, certificate } from "@/config/site"
import { AppIcon, StartGlyph } from "./icons"
import { APP_ORDER, APP_SIZE, type AppId, type WinState } from "./types"
import { AboutApp } from "./apps/AboutApp"
import { PartnersApp } from "./apps/PartnersApp"
import { CertificateApp } from "./apps/CertificateApp"
import { VideoApp } from "./apps/VideoApp"
import { ChatApp } from "./apps/ChatApp"
import { ContactApp } from "./apps/ContactApp"
import dynamic from "next/dynamic"
import { ugcVideos } from "@/config/videos"

// Games pull in three.js and their own scenes, so they load only when their window opens.
const GameLoading = () => <div className="flex h-full items-center justify-center bg-[#0d0b24] text-sm font-medium text-white/80">Loading…</div>
const DriveApp = dynamic(() => import("./apps/DriveApp"), { ssr: false, loading: GameLoading })
const RunApp = dynamic(() => import("./apps/RunApp"), { ssr: false, loading: GameLoading })

interface Props {
  /** "screen" = rendered inside the 3D monitor, "full" = plain 2D page */
  variant: "screen" | "full"
  /** Leave the OS and go back to the 3D desk (screen variant) */
  onExit?: () => void
  /** Offer switching to the 3D desk from the 2D view (when the device can handle it) */
  onOpen3D?: () => void
}

const TASKBAR_H = 48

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
  const [query, setQuery] = useState("")
  const [allApps, setAllApps] = useState(false)
  const [hintVisible, setHintVisible] = useState(true)
  const zTop = useRef(10)
  const booted = useRef(false)

  const compact = size.w > 0 && (size.w < 720 || size.h < 460)
  const deskH = Math.max(0, size.h - TASKBAR_H)
  /** Desktop icons: on desktop screens they stack top to bottom like a real desktop, at most 7 per column, then start a new column.
   *  Compact (phone) screens keep rows of up to 7. */
  const MAX_ICONS_PER_LINE = 7
  const iconCols = Math.max(1, Math.min(MAX_ICONS_PER_LINE, APP_ORDER.length, Math.floor((size.w - 16) / (compact ? 84 : 96)) || MAX_ICONS_PER_LINE))
  const iconRowH = deskH < 640 ? 80 : 94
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

  const toggleStart = () => {
    setStartOpen((s) => !s)
    setQuery("")
    setAllApps(false)
  }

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
      case "chat":
        return <ChatApp />
      case "contact":
        return <ContactApp />
    }
  }

  const q = query.trim().toLowerCase()
  const startApps = q ? APP_ORDER.filter((id) => t.apps[id].toLowerCase().includes(q) || id.includes(q)) : APP_ORDER
  const allAppsSorted = [...APP_ORDER].sort((a, b) => t.apps[a].localeCompare(t.apps[b], locale))
  const recommended: { id: AppId; sub: string }[] = [
    { id: "certificate", sub: t.certificate.issuedShort },
    { id: "chat", sub: profile.handle },
    { id: "ugc", sub: `${ugcVideos.length} ${t.videos.count}` },
    { id: "contact", sub: profile.email },
  ]

  return (
    <div
      ref={rootRef}
      dir={dir}
      className="os-root w11 relative h-full w-full select-none overflow-hidden text-[#1b1b1b]"
      onPointerDown={() => startOpen && setStartOpen(false)}
    >
      {/* Wallpaper: soft "bloom" built from blurred gradient petals (pure CSS) */}
      <div className="w11-wallpaper absolute inset-0" aria-hidden>
        <div className="w11-bloom">
          <span className="petal p1" />
          <span className="petal p2" />
          <span className="petal p3" />
          <span className="petal p4" />
          <span className="petal p5" />
          <span className="petal core" />
        </div>
      </div>

      {/* Wallpaper brand mark */}
      <div className="pointer-events-none absolute end-6 flex items-center gap-3 text-end" style={{ bottom: TASKBAR_H + 20 }} aria-hidden>
        <div className="flex flex-col items-end">
          <div className="text-3xl font-semibold leading-none tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,40,120,.45)] sm:text-4xl">ALISINA</div>
          <div className="mt-1 text-xs font-medium text-white/85 drop-shadow-[0_1px_4px_rgba(0,40,120,.5)] sm:text-sm">AI films · UGC · motion</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={profile.avatar} alt="" className="h-14 w-14 rounded-full border-2 border-white/80 object-cover shadow-[0_6px_20px_rgba(0,40,120,.35)] sm:h-16 sm:w-16" />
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
              className={`w11-icon group flex ${compact ? "w-full max-w-[92px]" : "w-[84px]"} flex-col items-center gap-1 rounded-[4px] border border-transparent px-1 pb-1.5 pt-2 text-center focus:outline-none`}
            >
              <span className="drop-shadow-[0_2px_4px_rgba(0,30,90,.25)]">
                <AppIcon id={id} size={compact ? 36 : deskH < 640 ? 36 : 40} />
              </span>
              <span className="line-clamp-2 px-0.5 text-[12px] font-normal leading-tight text-white [text-shadow:0_1px_2px_rgba(0,0,0,.7),0_0_8px_rgba(0,30,80,.45)]">
                {t.apps[id]}
              </span>
            </button>
          </div>
        ))}
      </nav>

      {hintVisible && !compact && (
        <div className="bob pointer-events-none absolute z-[5000] whitespace-nowrap" style={{ top: 24, insetInlineStart: iconsRight + 6 }}>
          <span className="flex items-center gap-2 rounded-lg border border-black/5 bg-white/95 px-3 py-2 text-[13px] font-medium text-[#1b1b1b] shadow-[0_8px_24px_rgba(0,0,0,.18)] backdrop-blur">
            <span className="text-[#005fb8]">{dir === "rtl" ? "→" : "←"}</span> {t.os.startHere}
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
          className="w11-acrylic w11-start absolute z-[9999] flex flex-col overflow-hidden rounded-lg"
          style={{
            bottom: TASKBAR_H + (compact ? 6 : 12),
            left: "50%",
            transform: "translateX(-50%)",
            width: compact ? "calc(100% - 12px)" : Math.min(640, size.w - 24),
            maxHeight: deskH - (compact ? 12 : 24),
          }}
          onPointerDown={(e) => e.stopPropagation()}
          role="menu"
        >
          <div className="px-6 pb-2 pt-6 sm:px-8">
            <label className="w11-search flex h-9 items-center gap-2 rounded-full px-4">
              <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden className="shrink-0 text-[#5c5c5c]">
                <circle cx="6.8" cy="6.8" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M10.4 10.4L14 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && startApps[0]) open(startApps[0])
                  if (e.key === "Escape") setStartOpen(false)
                }}
                placeholder={t.os.search}
                aria-label={t.os.search}
                className="min-w-0 flex-1 bg-transparent text-[13px] text-[#1b1b1b] outline-none placeholder:text-[#6b6b6b]"
              />
            </label>
          </div>

          <div className="w11-scroll min-h-0 flex-1 overflow-y-auto px-6 pb-4 sm:px-8">
            <div className="flex items-center justify-between py-3">
              <span className="text-[14px] font-semibold">{q ? t.os.search : allApps ? t.os.allApps : t.os.pinned}</span>
              {!q && (
                <button className="w11-pill flex items-center gap-1 rounded px-2 py-1 text-[12px]" onClick={() => setAllApps((v) => !v)}>
                  {allApps ? (dir === "rtl" ? "›" : "‹") : null} {allApps ? t.os.pinned : t.os.allApps} {allApps ? null : dir === "rtl" ? "‹" : "›"}
                </button>
              )}
            </div>

            {allApps && !q ? (
              <div className="flex flex-col">
                {allAppsSorted.map((id) => (
                  <button key={id} role="menuitem" onClick={() => open(id)} className="w11-item flex items-center gap-3 rounded px-3 py-1.5 text-start text-[13px]">
                    <AppIcon id={id} size={24} /> {t.apps[id]}
                  </button>
                ))}
              </div>
            ) : startApps.length ? (
              <div className={`grid gap-y-1 ${compact ? "grid-cols-4" : "grid-cols-6"}`}>
                {startApps.map((id) => (
                  <button key={id} role="menuitem" onClick={() => open(id)} className="w11-item flex flex-col items-center gap-1.5 rounded px-1 pb-2 pt-3 text-center">
                    <AppIcon id={id} size={32} />
                    <span className="line-clamp-2 text-[12px] leading-tight">{t.apps[id]}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-[13px] text-[#5c5c5c]">{t.os.noResults}</p>
            )}

            {!q && !allApps && (
              <>
                <div className="pb-2 pt-5 text-[14px] font-semibold">{t.os.recommended}</div>
                <div className={`grid gap-1 ${compact ? "grid-cols-1" : "grid-cols-2"}`}>
                  {recommended.map(({ id, sub }) => (
                    <button key={id} role="menuitem" onClick={() => open(id)} className="w11-item flex min-w-0 items-center gap-3 rounded px-3 py-2 text-start">
                      {id === "certificate" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={certificate.thumb} alt="" className="h-8 w-8 shrink-0 rounded object-cover" />
                      ) : (
                        <AppIcon id={id} size={32} />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-[12.5px] font-medium">{t.apps[id]}</span>
                        <span className="block truncate text-[11.5px] text-[#5c5c5c]" dir="auto">{sub}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="flex h-16 shrink-0 items-center gap-2 border-t border-black/[.07] bg-black/[.03] px-6 sm:px-10">
            <div className="flex min-w-0 items-center gap-3 rounded px-2 py-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={profile.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
              <span className="truncate text-[12.5px] font-medium">{profile.fullName}</span>
            </div>
            <div className="ms-auto flex items-center gap-1">
              <button role="menuitem" title={t.meta.switch} aria-label={t.meta.switch} onClick={() => { toggleLocale(); setStartOpen(false) }} className="w11-pill flex h-9 items-center gap-2 rounded px-3 text-[12.5px]">
                <GlobeGlyph /> {t.meta.switch}
              </button>
              {variant === "screen" && onExit && (
                <button role="menuitem" title={t.os.shutdown} aria-label={t.os.shutdown} onClick={onExit} className="w11-pill flex h-9 w-9 items-center justify-center rounded">
                  <PowerGlyph />
                </button>
              )}
              {variant === "full" && onOpen3D && (
                <button role="menuitem" title={t.os.view3d} aria-label={t.os.view3d} onClick={onOpen3D} className="w11-pill flex h-9 items-center gap-2 rounded px-3 text-[12.5px]">
                  <DeskGlyph /> {t.os.view3d}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Taskbar */}
      <div
        className="w11-acrylic w11-taskbar absolute inset-x-0 bottom-0 z-[9998] flex items-center px-2"
        style={{ height: TASKBAR_H }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className={`flex min-w-0 items-center gap-[2px] overflow-hidden ${compact ? "flex-1" : "absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"}`}>
          <button
            className="w11-tb flex h-10 w-10 shrink-0 items-center justify-center rounded"
            data-pressed={startOpen}
            onClick={toggleStart}
            aria-haspopup="menu"
            aria-expanded={startOpen}
            aria-label={t.os.start}
            title={t.os.start}
          >
            <StartGlyph size={22} />
          </button>
          {!compact && (
            <button className="w11-tb flex h-10 w-10 shrink-0 items-center justify-center rounded" onClick={toggleStart} aria-label={t.os.search} title={t.os.search}>
              <svg width="20" height="20" viewBox="0 0 16 16" aria-hidden className="text-[#1b1b1b]">
                <circle cx="6.8" cy="6.8" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <path d="M10.3 10.3L14 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
            </button>
          )}
          {(compact ? APP_ORDER.filter((id) => wins[id].open) : APP_ORDER).map((id) => {
            const isOpen = wins[id].open
            const isActive = topId === id && !wins[id].minimized
            return (
              <button
                key={id}
                className="w11-tb relative flex h-10 w-10 shrink-0 items-center justify-center rounded"
                data-pressed={isActive}
                title={t.apps[id]}
                aria-label={t.apps[id]}
                onClick={() => (isActive ? minimize(id) : open(id))}
              >
                <AppIcon id={id} size={24} />
                {isOpen && <span className={`absolute bottom-[2px] left-1/2 h-[3px] -translate-x-1/2 rounded-full transition-all ${isActive ? "w-4 bg-[#005fb8]" : "w-1.5 bg-[#8a8a8a]"}`} />}
              </button>
            )
          })}
        </div>
        <div className="ms-auto flex shrink-0 items-center gap-[2px]">
          <button className="w11-tb flex h-10 items-center rounded px-2 text-[12px] font-medium leading-tight" onClick={toggleLocale} aria-label="Switch language" title={t.meta.switch}>
            {locale === "en" ? "ENG" : "فا"}
          </button>
          {variant === "screen" && onExit && (
            <button className="w11-tb flex h-10 items-center gap-1.5 rounded px-2 text-[12px]" onClick={onExit} title={t.os.back} aria-label={t.os.back}>
              <PowerGlyph /> {compact ? "" : t.os.back}
            </button>
          )}
          {variant === "full" && onOpen3D && (
            <button className="w11-tb flex h-10 items-center gap-1.5 rounded px-2 text-[12px]" onClick={onOpen3D} title={t.os.view3d} aria-label={t.os.view3d}>
              <DeskGlyph /> {compact ? "" : t.os.view3d}
            </button>
          )}
          <Clock locale={locale} />
        </div>
      </div>
    </div>
  )
}

function GlobeGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.1">
      <circle cx="8" cy="8" r="6.3" />
      <ellipse cx="8" cy="8" rx="2.8" ry="6.3" />
      <path d="M1.9 6h12.2M1.9 10h12.2" />
    </svg>
  )
}
function PowerGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
      <path d="M8 1.8v6" />
      <path d="M4.6 4a5.4 5.4 0 106.8 0" />
    </svg>
  )
}
function DeskGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round">
      <rect x="1.8" y="2.5" width="12.4" height="8.5" rx="1.2" />
      <path d="M6 14h4M8 11v3" strokeLinecap="round" />
    </svg>
  )
}

function Clock({ locale }: { locale: string }) {
  const [now, setNow] = useState<{ time: string; date: string }>({ time: "", date: "" })
  useEffect(() => {
    const loc = locale === "fa" ? "fa-IR" : "en-US"
    const tick = () => {
      const d = new Date()
      setNow({
        time: d.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }),
        date: d.toLocaleDateString(loc, { month: "numeric", day: "numeric", year: "numeric" }),
      })
    }
    tick()
    const id = setInterval(tick, 15_000)
    return () => clearInterval(id)
  }, [locale])
  return (
    <div className="w11-tb hidden h-10 flex-col items-end justify-center rounded px-2 text-end text-[12px] leading-[1.25] sm:flex" suppressHydrationWarning>
      <span>{now.time}</span>
      <span>{now.date}</span>
    </div>
  )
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
  const game = win.id === "drive" || win.id === "run"

  return (
    <section
      role="dialog"
      aria-label={title}
      className="w11-window absolute flex flex-col overflow-hidden animate-[winIn_.18s_ease-out]"
      data-active={active}
      data-max={maximized}
      style={{ ...style, display: hidden ? "none" : "flex" }}
      onPointerDown={onFocus}
    >
      <header
        className="w11-titlebar flex h-8 shrink-0 cursor-default items-center gap-2 ps-3 touch-none"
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
        <AppIcon id={win.id} size={16} />
        <span className="truncate text-[12px] leading-none">{title}</span>
        <div className="ms-auto flex h-full" dir="ltr">
          <button className="w11-cap" aria-label={labels.minimize} onClick={onMinimize}>
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M0 5.5h10" stroke="currentColor" strokeWidth="1" /></svg>
          </button>
          {canMaximize && (
            <button className="w11-cap" aria-label={labels.maximize} onClick={onToggleMax}>
              {maximized ? (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden fill="none" stroke="currentColor" strokeWidth="1">
                  <rect x="0.5" y="2.5" width="7" height="7" rx="1.2" />
                  <path d="M2.5 2.5V1.7c0-.7.5-1.2 1.2-1.2h4.6c.7 0 1.2.5 1.2 1.2v4.6c0 .7-.5 1.2-1.2 1.2h-.8" />
                </svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden fill="none" stroke="currentColor" strokeWidth="1">
                  <rect x="0.5" y="0.5" width="9" height="9" rx="1.5" />
                </svg>
              )}
            </button>
          )}
          <button className="w11-cap w11-close" aria-label={labels.close} onClick={onClose}>
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M0.5 0.5l9 9M9.5 0.5l-9 9" stroke="currentColor" strokeWidth="1" /></svg>
          </button>
        </div>
      </header>
      <div className={`min-h-0 flex-1 ${game ? "overflow-hidden bg-[#0d0b24]" : "os-app w11-scroll overflow-auto bg-[#f9f9f9] select-text"}`}>{children}</div>
    </section>
  )
}
