"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { projects } from "@/config/projects"
import { ScrollReveal } from "./ScrollReveal"
import { Button } from "@/components/ui/button"
import { ArrowUpRight } from "lucide-react"

const gradientMap: Record<string, string> = {
  nimbus: "from-blue-500/20 via-cyan-400/10 to-indigo-500/20",
  aurora: "from-purple-500/20 via-pink-400/10 to-fuchsia-500/20",
  pulse: "from-emerald-500/20 via-teal-400/10 to-green-500/20",
  vertex: "from-orange-500/20 via-amber-400/10 to-yellow-500/20",
  cipher: "from-red-500/20 via-rose-400/10 to-pink-500/20",
  echo: "from-violet-500/20 via-purple-400/10 to-indigo-500/20",
}

const iconMap: Record<string, string> = {
  web: "M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9",
  mobile: "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z",
  branding: "M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01",
}

export function FeaturedWork() {
  const { t, dir, locale } = useI18n()
  const featuredProjects = projects.slice(0, 3)

  return (
    <section className="relative py-24 lg:py-32" dir={dir}>
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <ScrollReveal>
          <div className="mb-16">
            <h2 className="font-display text-3xl font-bold text-foreground sm:text-4xl lg:text-5xl">
              {t.portfolio.title}
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              {t.portfolio.subtitle}
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-6 sm:gap-8 md:grid-cols-2 lg:grid-cols-3">
          {featuredProjects.map((project, index) => (
            <ScrollReveal key={project.id} delay={index * 0.15}>
              <Link href="/portfolio">
                <motion.article
                  className="group relative overflow-hidden rounded-2xl border border-border/50 bg-card backdrop-blur-sm transition-all duration-500 hover:border-primary/30 hover:shadow-2xl hover:shadow-primary/10"
                  whileHover={{ y: -8 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  {/* Project Image */}
                  <div className="relative aspect-[4/3] overflow-hidden">
                    {/* Beautiful gradient background */}
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${
                        gradientMap[project.id] || "from-primary/20 to-primary/5"
                      } transition-transform duration-700 group-hover:scale-110`}
                    />

                    {/* Abstract pattern overlay */}
                    <div className="absolute inset-0 opacity-30">
                      <svg className="size-full" viewBox="0 0 400 300" fill="none">
                        <circle
                          cx="200"
                          cy="150"
                          r="120"
                          stroke="currentColor"
                          strokeWidth="0.5"
                          className="text-primary/20"
                        />
                        <circle
                          cx="200"
                          cy="150"
                          r="80"
                          stroke="currentColor"
                          strokeWidth="0.5"
                          className="text-primary/15"
                        />
                        <circle
                          cx="200"
                          cy="150"
                          r="40"
                          stroke="currentColor"
                          strokeWidth="0.5"
                          className="text-primary/10"
                        />
                      </svg>
                    </div>

                    {/* Category icon */}
                    <div className="absolute left-6 top-6">
                      <div className="flex size-10 items-center justify-center rounded-xl bg-background/20 backdrop-blur-md">
                        <svg
                          className="size-5 text-foreground/70"
                          fill="none"
                          viewBox="0 0 24 24"
                          strokeWidth="1.5"
                          stroke="currentColor"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d={iconMap[project.category] || iconMap.web}
                          />
                        </svg>
                      </div>
                    </div>

                    {/* Year badge */}
                    <div className="absolute right-6 top-6">
                      <span className="rounded-full bg-background/20 px-3 py-1 text-xs font-medium text-foreground/70 backdrop-blur-md">
                        {project.year}
                      </span>
                    </div>

                    {/* Hover overlay */}
                    <div className="absolute inset-0 flex items-center justify-center bg-background/80 opacity-0 backdrop-blur-sm transition-all duration-500 group-hover:opacity-100">
                      <motion.div
                        initial={false}
                        className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground"
                      >
                        <ArrowUpRight className="size-6" />
                      </motion.div>
                    </div>
                  </div>

                  {/* Project Info */}
                  <div className="p-6">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="text-xs font-medium uppercase tracking-wider text-primary">
                        {t.portfolio[project.category]}
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-foreground transition-colors group-hover:text-primary">
                      {(project.title as Record<string, string>)[locale] || project.title.en}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {(project.description as Record<string, string>)[locale] || project.description.en}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {project.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </motion.article>
              </Link>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={0.4}>
          <div className="mt-12 text-center">
            <Link href="/portfolio">
              <Button variant="outline" size="lg" className="group gap-2">
                {t.portfolio.viewProject}
                <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Button>
            </Link>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
