"use client"

import { useState } from "react"
import { useI18n } from "@/i18n/context"
import { posterSrc, videoSrc, ugcVideos, motionVideos, clipVideos, type VideoCategory } from "@/config/videos"

export function VideoApp({ category }: { category: VideoCategory }) {
  const { t } = useI18n()
  const list = category === "ugc" ? ugcVideos : category === "clips" ? clipVideos : motionVideos
  const [index, setIndex] = useState<number | null>(null)

  if (index !== null) {
    const v = list[index]
    return (
      <div className="flex h-full flex-col text-[#15121f]">
        <div className="flex items-center gap-2 border-b border-[#8a8374] p-2">
          <button className="win-btn px-3 py-1" onClick={() => setIndex(null)}>◂ {t.videos.back}</button>
          <div className="ms-auto flex gap-1">
            <button className="win-btn px-3 py-1" aria-label="Previous" onClick={() => setIndex((index - 1 + list.length) % list.length)}>◀</button>
            <button className="win-btn px-3 py-1" aria-label="Next" onClick={() => setIndex((index + 1) % list.length)}>▶</button>
          </div>
        </div>
        <div className="min-h-0 flex-1 bg-black">
          <video
            key={v.id}
            src={videoSrc(v)}
            poster={posterSrc(v)}
            controls
            autoPlay
            playsInline
            className="h-full w-full object-contain"
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white p-3">
          <span className="border-2 border-[#15121f] bg-[#ff6a3d] px-2 py-0.5 text-xs font-bold uppercase text-[#1a0d07]">{v.brand}</span>
          <span className="text-xs text-[#4a4538]">{v.date}</span>
          <p className="w-full text-sm leading-snug">{v.caption}</p>
          <a href={v.url} target="_blank" rel="noreferrer" className="text-sm font-bold text-[#241e6b] underline">
            {t.videos.viewOnX} ↗
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="p-3 text-[#15121f] sm:p-4">
      <p className="mb-3 text-sm text-[#4a4538]">
        {category === "ugc" ? t.videos.ugcIntro : category === "clips" ? t.videos.clipsIntro : t.videos.motionIntro}{" "}
        <span className="font-bold text-[#15121f]">{list.length} {t.videos.count}</span>
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((v, i) => (
          <button
            key={v.id}
            onClick={() => setIndex(i)}
            className="bevel-out group flex flex-col p-1.5 text-start"
            aria-label={`${v.brand}: ${v.caption}`}
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#15121f]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={posterSrc(v)} alt="" loading="lazy" className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105" />
              <span className="absolute inset-0 flex items-center justify-center opacity-80 transition-opacity group-hover:opacity-100">
                <span className="flex h-10 w-10 items-center justify-center border-2 border-[#15121f] bg-[#ff6a3d] text-[#15121f] shadow-[2px_2px_0_#15121f]">▶</span>
              </span>
            </div>
            <span className="mt-1.5 line-clamp-1 text-[11px] font-bold uppercase text-[#6b3bd1]">{v.brand}</span>
            <span className="line-clamp-2 text-xs leading-snug">{v.caption}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
