"use client"

import { useRef, type ReactNode } from "react"
import { motion, useScroll, useTransform } from "framer-motion"
import { useReducedMotion } from "@/hooks/useReducedMotion"

interface StickySectionProps {
  children: ReactNode
  className?: string
  height?: string
}

export function StickySection({
  children,
  className,
  height = "300vh",
}: StickySectionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const prefersReducedMotion = useReducedMotion()
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  })

  const opacity = useTransform(scrollYProgress, [0, 0.2, 0.8, 1], [0, 1, 1, 0])

  if (prefersReducedMotion) {
    return (
      <div className={className}>
        <div className="flex min-h-screen items-center justify-center">{children}</div>
      </div>
    )
  }

  return (
    <div ref={ref} style={{ height }} className={className}>
      <div className="sticky top-0 flex h-screen items-center justify-center">
        <motion.div style={{ opacity }} className="w-full">
          {children}
        </motion.div>
      </div>
    </div>
  )
}
