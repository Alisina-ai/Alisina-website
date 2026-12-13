"use client"

import { useCallback } from "react"
import { useI18n } from "@/i18n/context"
import { profile } from "@/config/site"
import GameShell, { type GameHooks } from "@/components/games/GameShell"
import { createRun } from "@/components/games/run"

export default function RunApp() {
  const { t } = useI18n()
  const { magnet, shield, shieldSaved } = t.games
  const create = useCallback((mount: HTMLDivElement, hooks: GameHooks) => createRun(mount, hooks, { magnet, shield, shieldSaved }), [magnet, shield, shieldSaved])

  return (
    <GameShell
      create={create}
      title={t.games.runTitle}
      tagline={t.games.runTag}
      keysHelp={t.games.runKeys}
      touchHelp={t.games.runTouch}
      credits={t.games.credits}
      hudOrder={[
        { key: "score", label: t.games.score },
        { key: "coins", label: t.games.coins },
        { key: "best", label: t.games.best },
      ]}
      art={
        // eslint-disable-next-line @next/next/no-img-element
        <img src={profile.avatar} alt="" className="h-16 w-16 rounded-full border-2 border-white/80 shadow-[0_0_24px_rgba(255,106,61,.6)]" />
      }
    />
  )
}
