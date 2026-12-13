"use client"

import { useCallback } from "react"
import { useI18n } from "@/i18n/context"
import { profile } from "@/config/site"
import GameShell, { type GameHooks } from "@/components/games/GameShell"
import { createRun } from "@/components/games/run"

export default function RunApp() {
  const { t } = useI18n()
  const create = useCallback((mount: HTMLDivElement, hooks: GameHooks) => createRun(mount, hooks), [])

  return (
    <GameShell
      create={create}
      title={t.games.runTitle}
      tagline={t.games.runTag}
      keysHelp={t.games.runKeys}
      touchHelp={t.games.runTouch}
      hudOrder={[
        { key: "score", label: t.games.score },
        { key: "coins", label: t.games.coins },
        { key: "best", label: t.games.best },
      ]}
      art={
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatar} alt="" className="h-20 w-20 border-2 border-[#15121f] shadow-[4px_4px_0_#ff6a3d]" />
      }
    />
  )
}
