"use client"

import { useRef, useEffect, useState, useCallback } from "react"
import { motion, useScroll, useTransform } from "framer-motion"
import { useI18n } from "@/i18n/context"
import { media } from "@/config/media"
import { useReducedMotion } from "@/hooks/useReducedMotion"
import { Button } from "@/components/ui/button"
import { ArrowDown, ChevronRight } from "lucide-react"
import Link from "next/link"

export function VideoHero() {
  const { t, dir } = useI18n()
  const containerRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isVideoLoaded, setIsVideoLoaded] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const prefersReducedMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  })

  // Video opacity: fade in at start, fade out at end
  const videoOpacity = useTransform(scrollYProgress, [0, 0.05, 0.85, 1], [0, 1, 1, 0])

  // Content animations
  const contentOpacity = useTransform(scrollYProgress, [0, 0.15, 0.7, 0.85], [0, 1, 1, 0])
  const contentY = useTransform(scrollYProgress, [0, 0.15, 0.7, 0.85], [60, 0, 0, -40])

  // Scroll progress indicator
  const progressWidth = useTransform(scrollYProgress, [0, 1], ["0%", "100%"])

  // Sync video playback with scroll
  useEffect(() => {
    const video = videoRef.current
    if (!video || !isVideoLoaded) return

    if (prefersReducedMotion) {
      video.play().catch(() => {})
      return
    }

    const unsubscribe = scrollYProgress.on("change", (latest) => {
      if (video.duration) {
        // Clamp the time to valid range
        const time = Math.max(0, Math.min(latest, 0.99)) * video.duration
        if (Math.abs(video.currentTime - time) > 0.1) {
          video.currentTime = time
        }
      }
    })

    return () => unsubscribe()
  }, [scrollYProgress, isVideoLoaded, prefersReducedMotion])

  const handleVideoLoaded = useCallback(() => {
    setIsVideoLoaded(true)
    const video = videoRef.current
    if (video) {
      video.currentTime = 0
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative"
      style={{ height: "300vh" }}
      dir={dir}
    >
      {/* Sticky video container */}
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* Video background */}
        <motion.div
          style={{ opacity: videoOpacity }}
          className="absolute inset-0"
        >
          {!videoError ? (
            <video
              ref={videoRef}
              className="size-full object-cover"
              poster={media.hero.poster}
              muted
              playsInline
              preload="auto"
              onLoadedData={handleVideoLoaded}
              onError={() => setVideoError(true)}
            >
              <source src={media.hero.video} type="video/mp4" />
            </video>
          ) : (
            /* Fallback gradient when no video */
            <div className="size-full bg-gradient-to-br from-background via-background/95 to-background" />
          )}

          {/* Dark overlays for readability */}
          <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/30 to-background" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/40 via-transparent to-background/40" />
        </motion.div>

        {/* Hero content */}
        <motion.div
          style={{ opacity: contentOpacity, y: contentY }}
          className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center"
        >
          {/* Glow effect */}
          <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 size-[400px] sm:size-[600px] rounded-full bg-primary/5 blur-[100px]" />

          {/* Greeting */}
          <motion.p
            className="mb-3 text-xs font-medium uppercase tracking-[0.25em] text-primary sm:mb-4 sm:text-sm"
          >
            {t.hero.greeting}
          </motion.p>

          {/* Name */}
          <motion.h1 className="font-display text-5xl font-bold tracking-tight text-foreground sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl">
            {t.hero.name}
          </motion.h1>

          {/* Tagline */}
          <motion.p className="mt-3 text-base font-medium text-primary/80 sm:mt-4 sm:text-lg lg:text-xl">
            {t.hero.tagline}
          </motion.p>

          {/* Subtitle */}
          <motion.p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-muted-foreground sm:mt-6 sm:max-w-2xl sm:text-base lg:text-lg">
            {t.hero.subtitle}
          </motion.p>

          {/* CTA Buttons */}
          <motion.div className="mt-8 flex flex-col items-center justify-center gap-3 sm:mt-10 sm:flex-row sm:gap-4">
            <Link href="/portfolio">
              <Button size="lg" className="group gap-2 px-6 sm:px-8">
                {t.hero.cta}
                <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
            </Link>
            <Link href="/contact">
              <Button variant="outline" size="lg" className="gap-2 px-6 sm:px-8">
                {t.hero.ctaSecondary}
              </Button>
            </Link>
          </motion.div>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          style={{ opacity: contentOpacity }}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 sm:bottom-8"
        >
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className="flex flex-col items-center gap-2 text-muted-foreground/50"
          >
            <span className="text-[10px] uppercase tracking-widest sm:text-xs">{t.hero.scroll}</span>
            <ArrowDown className="size-3.5 sm:size-4" />
          </motion.div>
        </motion.div>

        {/* Scroll progress bar */}
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-border/30 z-10">
          <motion.div
            style={{ width: progressWidth }}
            className="h-full bg-primary/60"
          />
        </div>
      </div>
    </div>
  )
}
