"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import Image from "next/image"
import { media } from "@/config/media"
import { useI18n } from "@/i18n/context"
import { cn } from "@/lib/utils"

interface ProfileImageProps {
  className?: string
  size?: "sm" | "md" | "lg" | "xl"
  priority?: boolean
}

const sizeMap = {
  sm: "size-24",
  md: "size-36",
  lg: "size-48",
  xl: "size-64 sm:size-72 lg:size-80",
}

export function ProfileImage({ className, size = "xl", priority = false }: ProfileImageProps) {
  const { locale } = useI18n()
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  const altText =
    typeof media.profile.alt === "object"
      ? media.profile.alt[locale as keyof typeof media.profile.alt] || media.profile.alt.en
      : media.profile.alt

  if (hasError) {
    return (
      <div
        className={cn(
          "relative flex items-center justify-center rounded-full bg-gradient-to-br from-primary/15 to-primary/5",
          sizeMap[size],
          className
        )}
      >
        <span className="font-display text-3xl font-bold text-primary/40 sm:text-4xl lg:text-5xl">
          A
        </span>
      </div>
    )
  }

  return (
    <motion.div
      className={cn("relative group", className)}
      whileHover={{ scale: 1.02 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      {/* Glow ring */}
      <div className="absolute -inset-2 rounded-full bg-gradient-to-br from-primary/20 to-primary/5 opacity-0 blur-xl transition-opacity duration-500 group-hover:opacity-100" />

      {/* Border ring */}
      <div className="absolute -inset-1 rounded-full bg-gradient-to-br from-primary/40 to-primary/10" />

      {/* Image container */}
      <div
        className={cn(
          "relative overflow-hidden rounded-full border-2 border-background bg-muted",
          sizeMap[size]
        )}
      >
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-muted animate-pulse">
            <div className="size-8 rounded-full border-2 border-primary/30 border-t-transparent animate-spin" />
          </div>
        )}

        <Image
          src={media.profile.image}
          alt={altText}
          fill
          className="object-cover transition-all duration-700 group-hover:scale-105"
          priority={priority}
          sizes="(max-width: 640px) 192px, (max-width: 1024px) 288px, 320px"
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setIsLoading(false)
            setHasError(true)
          }}
        />
      </div>
    </motion.div>
  )
}
