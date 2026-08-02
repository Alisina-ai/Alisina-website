"use client"

import { useState, forwardRef } from "react"
import Image, { type ImageProps } from "next/image"
import { cn } from "@/lib/utils"

interface OptimizedImageProps extends Omit<ImageProps, "onLoad" | "onError"> {
  fallbackColor?: string
  showLoader?: boolean
}

export const OptimizedImage = forwardRef<HTMLDivElement, OptimizedImageProps>(
  (
    {
      src,
      alt,
      className,
      fallbackColor,
      showLoader = true,
      fill,
      width,
      height,
      ...props
    },
    ref
  ) => {
    const [isLoading, setIsLoading] = useState(true)
    const [hasError, setHasError] = useState(false)

    if (hasError) {
      return (
        <div
          ref={ref}
          className={cn(
            "flex items-center justify-center",
            fill ? "absolute inset-0" : "",
            className
          )}
          style={{ backgroundColor: fallbackColor || "var(--muted)" }}
        >
          <span className="text-lg font-bold text-muted-foreground/30">
            {typeof alt === "string" ? alt.charAt(0) : "?"}
          </span>
        </div>
      )
    }

    return (
      <div ref={ref} className={cn("relative overflow-hidden", className)}>
        {showLoader && isLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted animate-pulse">
            <div className="size-6 rounded-full border-2 border-primary/30 border-t-transparent animate-spin" />
          </div>
        )}
        <Image
          src={src}
          alt={alt}
          fill={fill}
          width={!fill ? width : undefined}
          height={!fill ? height : undefined}
          className={cn(
            "transition-opacity duration-500",
            isLoading ? "opacity-0" : "opacity-100"
          )}
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setIsLoading(false)
            setHasError(true)
          }}
          {...props}
        />
      </div>
    )
  }
)

OptimizedImage.displayName = "OptimizedImage"
