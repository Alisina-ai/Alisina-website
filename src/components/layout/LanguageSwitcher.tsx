"use client"

import { motion } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { Globe } from "lucide-react"

export function LanguageSwitcher() {
  const { locale, toggleLocale, t } = useI18n()

  return (
    <motion.button
      onClick={toggleLocale}
      className="relative flex items-center gap-2 rounded-full border border-border/50 bg-surface/50 px-3 py-1.5 text-sm font-medium text-muted-foreground backdrop-blur-sm transition-colors hover:border-primary/50 hover:text-foreground"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      aria-label={t.language.switch}
    >
      <Globe className="size-3.5" />
      <span className="font-persian">{locale === "en" ? t.language.fa : t.language.en}</span>
    </motion.button>
  )
}
