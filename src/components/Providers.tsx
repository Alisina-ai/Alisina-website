"use client"

import { type ReactNode, useEffect } from "react"
import { ThemeProvider } from "next-themes"
import { I18nProvider } from "@/i18n/context"

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    const handler = (e: PromiseRejectionEvent) => {
      const msg = String(e.reason?.message ?? e.reason ?? "")
      if (msg.includes("MetaMask") || msg.includes("Failed to connect")) {
        e.preventDefault()
      }
    }
    window.addEventListener("unhandledrejection", handler)
    return () => window.removeEventListener("unhandledrejection", handler)
  }, [])

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
    >
      <I18nProvider>{children}</I18nProvider>
    </ThemeProvider>
  )
}
