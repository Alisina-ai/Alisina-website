"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { ScrollReveal } from "./ScrollReveal"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

export function CTASection() {
  const { t, dir } = useI18n()

  return (
    <section className="relative py-24 lg:py-32" dir={dir}>
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <ScrollReveal>
          <div className="relative overflow-hidden rounded-3xl border border-border/50 bg-surface/50 px-8 py-16 text-center backdrop-blur-sm sm:px-16 sm:py-24">
            {/* Background glow */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[400px] rounded-full bg-primary/10 blur-[100px]" />

            <div className="relative z-10">
              <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl lg:text-5xl">
                {t.contact.title}
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">
                {t.contact.subtitle}
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link href="/contact">
                  <Button size="lg" className="group gap-2 px-8">
                    {t.hero.ctaSecondary}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
