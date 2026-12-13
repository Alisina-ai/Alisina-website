export type AppId = "about" | "partners" | "ugc" | "motion" | "chat" | "contact"

export const APP_ORDER: AppId[] = ["about", "partners", "ugc", "motion", "chat", "contact"]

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
  about: { w: 560, h: 470 },
  partners: { w: 600, h: 500 },
  ugc: { w: 760, h: 540 },
  motion: { w: 760, h: 540 },
  chat: { w: 440, h: 520 },
  contact: { w: 500, h: 440 },
}
