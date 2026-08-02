"use client"

import { motion } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { stats } from "@/config/content"
import { ScrollReveal } from "./ScrollReveal"

export function Stats() {
  const { t, dir } = useI18n()

  const statLabels = {
    "Years Experience": t.about.years,
    "Projects Completed": t.about.projects,
    "Happy Clients": t.about.clients,
    "Awards Won": t.about.awards,
  }

  return (
    <section className="relative py-24 lg:py-32" dir={dir}>
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {stats.map((stat, index) => (
            <ScrollReveal key={stat.label.en} delay={index * 0.1}>
              <motion.div
                className="text-center"
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                <div className="font-display text-4xl font-bold text-primary sm:text-5xl lg:text-6xl">
                  {stat.value}
                </div>
                <div className="mt-2 text-sm font-medium uppercase tracking-wider text-muted-foreground">
                  {statLabels[stat.label.en as keyof typeof statLabels]}
                </div>
              </motion.div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
