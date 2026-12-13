"use client"

import { type ReactNode, useEffect } from "react"
import { I18nProvider } from "@/i18n/context"

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    // Wallet browser extensions sometimes throw noisy unhandled rejections; ignore those.
    const handler = (e: PromiseRejectionEvent) => {
      const msg = String(e.reason?.message ?? e.reason ?? "")
      if (msg.includes("MetaMask") || msg.includes("Failed to connect")) e.preventDefault()
    }
    window.addEventListener("unhandledrejection", handler)
    return () => window.removeEventListener("unhandledrejection", handler)
  }, [])

  return <I18nProvider>{children}</I18nProvider>
}
