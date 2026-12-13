"use client"

import { useCallback } from "react"
import { useI18n } from "@/i18n/context"
import GameShell, { type GameHooks } from "@/components/games/GameShell"
import { createDrive } from "@/components/games/drive"

export default function DriveApp() {
  const { t } = useI18n()
  const { reels, time, allFound } = t.games
  const create = useCallback((mount: HTMLDivElement, hooks: GameHooks) => createDrive(mount, hooks, { reels, time, allFound }), [reels, time, allFound])

  return (
    <GameShell
      create={create}
      title={t.games.driveTitle}
      tagline={t.games.driveTag}
      keysHelp={t.games.driveKeys}
      touchHelp={t.games.driveTouch}
      hudOrder={[
        { key: "time", label: t.games.time },
        { key: "reels", label: t.games.reels },
      ]}
      credits={t.games.credits}
      touchControls={(press) => (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-3" dir="ltr">
          <div className="pointer-events-auto flex gap-2">
            <Pad label="◀" onDown={() => press("left", true)} onUp={() => press("left", false)} />
            <Pad label="▶" onDown={() => press("right", true)} onUp={() => press("right", false)} />
          </div>
          <div className="pointer-events-auto flex flex-col items-center gap-2">
            <Pad label="📯" onDown={() => press("honk", true)} onUp={() => press("honk", false)} />
            <Pad label="↺" onDown={() => press("reset", true)} onUp={() => press("reset", false)} />
          </div>
          <div className="pointer-events-auto flex gap-2">
            <Pad label="▼" onDown={() => press("down", true)} onUp={() => press("down", false)} />
            <Pad label="▲" big onDown={() => press("up", true)} onUp={() => press("up", false)} />
          </div>
        </div>
      )}
    />
  )
}

function Pad({ label, big, onDown, onUp }: { label: string; big?: boolean; onDown: () => void; onUp: () => void }) {
  return (
    <button
      className={`win-btn flex items-center justify-center text-2xl text-[#15121f] ${big ? "h-16 w-16 bg-[#ffcf3d]" : "h-14 w-14"}`}
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        e.preventDefault()
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        onDown()
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  )
}
