export type AppId = "about" | "certificate" | "partners" | "ugc" | "motion" | "clips" | "drive" | "run" | "knots" | "chat" | "contact"

export const APP_ORDER: AppId[] = ["about", "certificate", "partners", "ugc", "motion", "clips", "drive", "run", "knots", "chat", "contact"]

export interface WinState {
  id: AppId
  open: boolean
  minimized: boolean
  maximized: boolean
  z: number
  x: number
  y: number
  w: number
  h: number
}

/** Preferred window size (px) per app; clamped to the desktop size. */
export const APP_SIZE: Record<AppId, { w: number; h: number }> = {
  about: { w: 580, h: 630 },
  certificate: { w: 740, h: 660 },
  partners: { w: 600, h: 500 },
  ugc: { w: 760, h: 540 },
  motion: { w: 760, h: 540 },
  clips: { w: 760, h: 540 },
  drive: { w: 820, h: 560 },
  run: { w: 560, h: 620 },
  knots: { w: 620, h: 680 },
  chat: { w: 440, h: 520 },
  contact: { w: 500, h: 440 },
}
