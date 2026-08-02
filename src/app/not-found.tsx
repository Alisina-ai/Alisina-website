"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { Button } from "@/components/ui/button"
import { ArrowLeft } from "lucide-react"

export default function NotFound() {
  const { t, dir } = useI18n()

  return (
    <div dir={dir} className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <h1 className="font-display text-8xl font-bold text-primary/20">404</h1>
        <h2 className="mt-4 text-2xl font-bold text-foreground">{t["404"].title}</h2>
        <p className="mt-2 text-muted-foreground">{t["404"].description}</p>
        <Link href="/" className="mt-8 inline-block">
          <Button variant="outline" className="gap-2">
            <ArrowLeft className="size-4" />
            {t["404"].back}
          </Button>
        </Link>
      </motion.div>
    </div>
  )
}
