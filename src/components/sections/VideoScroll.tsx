"use client"

import { useRef, useEffect, useState } from "react"
import { motion, useScroll, useTransform } from "framer-motion"
import { useReducedMotion } from "@/hooks/useReducedMotion"

interface VideoScrollProps {
  videoSrc: string
  posterImage?: string
  className?: string
  frameCount?: number
}

export function VideoScroll({
  videoSrc,
  posterImage,
  className,
  frameCount = 100,
}: VideoScrollProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isVideoLoaded, setIsVideoLoaded] = useState(false)
  const prefersReducedMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  })

  const opacity = useTransform(scrollYProgress, [0, 0.1, 0.9, 1], [0, 1, 1, 0])
  const scale = useTransform(scrollYProgress, [0, 0.1, 0.9, 1], [1.1, 1, 1, 1.1])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !isVideoLoaded) return

    if (prefersReducedMotion) {
      video.play().catch(() => {})
      return
    }

    const unsubscribe = scrollYProgress.on("change", (latest) => {
      if (video.duration) {
        const time = latest * video.duration
        video.currentTime = time
      }
    })

    return () => unsubscribe()
  }, [scrollYProgress, isVideoLoaded, prefersReducedMotion])

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <motion.div
        style={{ opacity, scale }}
        className="sticky top-0 h-screen overflow-hidden"
      >
        <video
          ref={videoRef}
          className="size-full object-cover"
          poster={posterImage}
          muted
          playsInline
          preload="auto"
          onLoadedData={() => setIsVideoLoaded(true)}
        >
          <source src={videoSrc} type="video/mp4" />
        </video>

        {/* Gradient overlay for readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-transparent to-background" />
      </motion.div>
    </div>
  )
}
