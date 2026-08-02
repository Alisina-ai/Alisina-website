"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { projects, type Project } from "@/config/projects"
import { ScrollReveal } from "@/components/sections/ScrollReveal"
import { Button } from "@/components/ui/button"
import { ArrowUpRight } from "lucide-react"

const categories = ["all", "web", "mobile", "branding"] as const

export default function PortfolioPage() {
  const { t, dir, locale } = useI18n()
  const [activeCategory, setActiveCategory] = useState<(typeof categories)[number]>("all")

  const filteredProjects =
    activeCategory === "all"
      ? projects
      : projects.filter((p) => p.category === activeCategory)

  return (
    <div dir={dir} className="pt-24">
      {/* Header */}
      <section className="relative pb-12 lg:pb-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <ScrollReveal>
            <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl lg:text-6xl">
              {t.portfolio.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              {t.portfolio.subtitle}
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* Filter */}
      <section className="pb-8">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <ScrollReveal delay={0.1}>
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Button
                  key={category}
                  variant={activeCategory === category ? "default" : "outline"}
                  size="sm"
                  onClick={() => setActiveCategory(category)}
                  className="rounded-full"
                >
                  {t.portfolio[category]}
                </Button>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Projects Grid */}
      <section className="pb-24 lg:pb-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <motion.div layout className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filteredProjects.map((project, index) => (
                <ProjectCard key={project.id} project={project} index={index} />
              ))}
            </AnimatePresence>
          </motion.div>
        </div>
      </section>
    </div>
  )
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const { t, locale } = useI18n()

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <motion.article
        className="group relative overflow-hidden rounded-2xl border border-border/50 bg-surface/50 backdrop-blur-sm transition-all hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5"
        whileHover={{ y: -8 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
      >
        {/* Project Image */}
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          <img
            src={project.image}
            alt={(project.title as Record<string, string>)[locale] || project.title.en}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {/* Hover overlay */}
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 opacity-0 backdrop-blur-sm transition-opacity duration-300 group-hover:opacity-100">
            <ArrowUpRight className="size-8 text-primary" />
          </div>
        </div>

        {/* Project Info */}
        <div className="p-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-primary">
              {t.portfolio[project.category]}
</span>
            <span className="text-muted-foreground/30">·</span>
            <span className="text-xs text-muted-foreground">{project.year}</span>
          </div>
          <h3 className="text-xl font-bold text-foreground transition-colors group-hover:text-primary">
            {(project.title as Record<string, string>)[locale] || project.title.en}
          </h3>
          <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
            {(project.description as Record<string, string>)[locale] || project.description.en}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {project.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </motion.article>
    </motion.div>
  )
}