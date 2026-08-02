"use client"

import { motion } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { skills, timeline } from "@/config/content"
import { ScrollReveal } from "@/components/sections/ScrollReveal"
import { Stats } from "@/components/sections/Stats"
import { ProfileImage } from "@/components/ui/ProfileImage"

export default function AboutPage() {
  const { t, dir, locale } = useI18n()

  return (
    <div dir={dir} className="pt-24">
      {/* Header */}
      <section className="relative pb-12 lg:pb-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <ScrollReveal>
            <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl lg:text-6xl">
              {t.about.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              {t.about.subtitle}
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* Bio */}
      <section className="pb-24 lg:pb-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
            <ScrollReveal direction="left">
              <div className="space-y-6 text-muted-foreground">
                <p className="text-lg leading-relaxed">{t.about.bio.p1}</p>
                <p className="leading-relaxed">{t.about.bio.p2}</p>
                <p className="leading-relaxed">{t.about.bio.p3}</p>
              </div>
            </ScrollReveal>

            <ScrollReveal direction="right" delay={0.2}>
              <div className="flex justify-center lg:justify-end">
                <ProfileImage size="xl" priority />
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      <Stats />

      {/* Skills */}
      <section className="py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <ScrollReveal>
            <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
              {t.about.skills}
            </h2>
          </ScrollReveal>

          <div className="mt-12 grid gap-12 lg:grid-cols-3">
            {skills.map((skillGroup, groupIndex) => (
              <ScrollReveal key={skillGroup.category.en} delay={groupIndex * 0.15}>
                <div>
                  <h3 className="mb-6 text-lg font-semibold text-foreground">
                    {(skillGroup.category as Record<string, string>)[locale] || skillGroup.category.en}
                  </h3>
                  <div className="space-y-4">
                    {skillGroup.items.map((skill) => (
                      <div key={skill.name}>
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">{skill.name}</span>
                          <span className="text-xs text-muted-foreground/60">{skill.level}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <motion.div
                            className="h-full rounded-full bg-primary"
                            initial={{ width: 0 }}
                            whileInView={{ width: `${skill.level}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline */}
      <section className="py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <ScrollReveal>
            <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
              {t.about.journey}
            </h2>
          </ScrollReveal>

          <div className="mt-12">
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-4 top-0 bottom-0 w-px bg-border md:left-1/2" />

              <div className="space-y-12">
                {timeline.map((item, index) => (
                  <ScrollReveal key={item.year} delay={index * 0.15}>
                    <div className="relative flex flex-col gap-4 md:flex-row md:items-center">
                      {/* Year marker */}
                      <div className="absolute left-4 size-3 -translate-x-1/2 rounded-full border-2 border-primary bg-background md:left-1/2" />

                      {/* Content */}
                      <div
                        className={`ml-12 md:ml-0 ${
                          index % 2 === 0 ? "md:mr-[calc(50%+2rem)] md:text-right" : "md:ml-[calc(50%+2rem)]"
                        }`}
                      >
                        <span className="text-sm font-medium text-primary">{item.year}</span>
                        <h3 className="mt-1 text-xl font-bold text-foreground">
                          {(item.title as Record<string, string>)[locale] || item.title.en}
                        </h3>
                        <p className="mt-2 text-muted-foreground">
                          {(item.description as Record<string, string>)[locale] || item.description.en}
                        </p>
                      </div>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

    
    </div>
  )
}
