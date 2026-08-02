"use client"

import { createContext, useContext, useState, useCallback, type ReactNode } from "react"
import en from "./en.json"
import fa from "./fa.json"

export type Locale = "en" | "fa"

const translations = { en, fa } as const

type TranslationKeys = typeof en

interface I18nContextType {
  locale: Locale
  t: TranslationKeys
  dir: "ltr" | "rtl"
  setLocale: (locale: Locale) => void
  toggleLocale: () => void
}

const I18nContext = createContext<I18nContextType | undefined>(undefined)

export function I18nProvider({ children, defaultLocale = "en" }: { children: ReactNode; defaultLocale?: Locale }) {
  const [locale, setLocale] = useState<Locale>(defaultLocale)

  const dir = locale === "fa" ? "rtl" : "ltr"

  const toggleLocale = useCallback(() => {
    setLocale((prev) => (prev === "en" ? "fa" : "en"))
  }, [])

  const t = translations[locale]

  return (
    <I18nContext.Provider value={{ locale, t, dir, setLocale, toggleLocale }}>
      {children}
    </I18nContext.Provider>
  )
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider")
  }
  return context
}
