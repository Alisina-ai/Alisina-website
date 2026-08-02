"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { ScrollReveal } from "@/components/sections/ScrollReveal"
import { Button } from "@/components/ui/button"
import { X, ChevronLeft, ChevronRight, Play } from "lucide-react"

const galleryItems = [
  { id: 1, type: "photos" as const, src: "/images/gallery-photo-1.jpg", aspect: "aspect-[4/5]" },
  { id: 2, type: "photos" as const, src: "/images/gallery-photo-2.jpg", aspect: "aspect-square" },
  { id: 3, type: "videos" as const, src: "/videos/gallery-video-1.mp4", aspect: "aspect-video" },
  { id: 4, type: "photos" as const, src: "/images/gallery-photo-3.jpg", aspect: "aspect-[3/4]" },
  { id: 5, type: "behind" as const, src: "/images/gallery-photo-4.jpg", aspect: "aspect-[4/3]" },
  { id: 6, type: "photos" as const, src: "/images/gallery-photo-5.jpg", aspect: "aspect-square" },
  { id: 7, type: "videos" as const, src: "/videos/gallery-video-2.mp4", aspect: "aspect-[4/5]" },
  { id: 8, type: "videos" as const, src: "/videos/gallery-video-3.mp4", aspect: "aspect-video" },
]

const filterCategories = ["all", "photos", "videos", "behind"] as const

export default function GalleryPage() {
  const { t, dir } = useI18n()
  const [activeFilter, setActiveFilter] = useState<(typeof filterCategories)[number]>("all")
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const filteredItems =
    activeFilter === "all"
      ? galleryItems
      : galleryItems.filter((item) => item.type === activeFilter)

  const openLightbox = (index: number) => setLightboxIndex(index)
  const closeLightbox = () => setLightboxIndex(null)

  const goToPrevious = () => {
    if (lightboxIndex === null) return
    setLightboxIndex(lightboxIndex === 0 ? filteredItems.length - 1 : lightboxIndex - 1)
  }

  const goToNext = () => {
    if (lightboxIndex === null) return
    setLightboxIndex(lightboxIndex === filteredItems.length - 1 ? 0 : lightboxIndex + 1)
  }

  return (
    <div dir={dir} className="pt-24">
      {/* Header */}
      <section className="relative pb-12 lg:pb-16">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <ScrollReveal>
            <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl lg:text-6xl">
              {t.gallery.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              {t.gallery.subtitle}
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* Filter */}
      <section className="pb-8">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <ScrollReveal delay={0.1}>
            <div className="flex flex-wrap gap-2">
              {filterCategories.map((category) => (
                <Button
                  key={category}
                  variant={activeFilter === category ? "default" : "outline"}
                  size="sm"
                  onClick={() => setActiveFilter(category)}
                  className="rounded-full"
                >
                  {t.gallery[category]}
                </Button>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Masonry Grid */}
      <section className="pb-24 lg:pb-32">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <motion.div layout className="columns-1 gap-4 sm:columns-2 lg:columns-3">
            <AnimatePresence mode="popLayout">
              {filteredItems.map((item, index) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  className="mb-4 break-inside-avoid"
                >
                  <motion.div
className={`group relative overflow-hidden rounded-2xl border border-border/50 bg-surface/50 ${item.aspect} cursor-pointer`}
                    whileHover={{ scale: 1.02 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    onClick={() => openLightbox(index)}
                  >
                    {/* Media content */}
                    {item.type === "videos" ? (
                      <div className="relative h-full w-full">
                        <video
                          src={item.src}
                          className="h-full w-full object-cover"
                          muted
                          playsInline
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <div className="flex size-12 items-center justify-center rounded-full bg-primary/90 text-primary-foreground shadow-lg">
                            <Play className="size-5 fill-current ml-0.5" />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <img
                        src={item.src}
                        alt={`Gallery item ${item.id}`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}

                    {/* Type badge */}
                    {item.type === "videos" && (
                      <div className="absolute right-3 top-3 rounded-full bg-primary/90 px-2.5 py-0.5 text-xs font-medium text-primary-foreground">
                        Video
                      </div>
                    )}
                  </motion.div>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        </div>
      </section>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-xl"
            onClick={closeLightbox}
          >
            {/* Close button */}
            <button
              onClick={closeLightbox}
              className="absolute right-4 top-4 flex size-10 items-center justify-center rounded-full border border-border/50 bg-surface/50 text-muted-foreground backdrop-blur-sm transition-colors hover:text-foreground"
            >
              <X className="size-5" />
            </button>

            {/* Navigation */}
            <button
              onClick={(e) => {
                e.stopPropagation()
                goToPrevious()
              }}
              className="absolute left-4 flex size-10 items-center justify-center rounded-full border border-border/50 bg-surface/50 text-muted-foreground backdrop-blur-sm transition-colors hover:text-foreground"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                goToNext()
              }}
              className="absolute right-4 flex size-10 items-center justify-center rounded-full border border-border/50 bg-surface/50 text-muted-foreground backdrop-blur-sm transition-colors hover:text-foreground"
            >
              <ChevronRight className="size-5" />
            </button>

            {/* Content */}
            <motion.div
              key={lightboxIndex}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="mx-16 max-h-[80vh] max-w-[80vw]"
              onClick={(e) => e.stopPropagation()}
            >
<div className="flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-border/50 bg-surface/50">
                {filteredItems[lightboxIndex]?.type === "videos" ? (
                  <video
                    src={filteredItems[lightboxIndex]?.src}
                    className="max-h-[80vh] w-auto rounded-xl object-contain"
                    controls
                    autoPlay
                    playsInline
                  />
                ) : (
                  <img
                    src={filteredItems[lightboxIndex]?.src}
                    alt="Lightbox view"
                    className="max-h-[80vh] w-auto rounded-xl object-contain"
                  />
                )}
              </div>
            </motion.div>

            {/* Counter */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-muted-foreground">
              {lightboxIndex + 1} / {filteredItems.length}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}