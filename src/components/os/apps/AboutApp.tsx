"use client"

import { useI18n } from "@/i18n/context"
import { profile, ambassadorships, certificate } from "@/config/site"
import { videos } from "@/config/videos"
import type { AppId } from "../types"

export function AboutApp({ open }: { open: (id: AppId) => void }) {
  const { t } = useI18n()
  return (
    <div className="flex h-full flex-col gap-4 p-4 text-[#15121f] sm:p-5">
      <div className="flex items-center gap-4">
        <div className="bevel-in shrink-0 p-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={profile.avatar} alt="Alisina avatar" width={88} height={88} className="block h-[88px] w-[88px] object-cover" />
        </div>
        <div className="min-w-0">
          <h2 className="font-pixel text-4xl leading-none text-[#241e6b]">{t.about.hello}</h2>
          <p className="mt-1 font-pixel text-xl text-[#6b3bd1]">{profile.handle}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ambassadorships.map((a) => (
              <span
                key={a.name}
                className="inline-flex items-center gap-1 border-2 border-[#15121f] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white"
                style={{ background: a.color }}
              >
                ★ {a.name} {t.partners.ambassador}
              </span>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => open("certificate")}
        aria-label={`${t.certificate.view}: ${certificate.title}`}
        className="group relative flex w-full items-center gap-3 border-2 border-[#15121f] bg-[#fffdf6] p-2 text-start shadow-[4px_4px_0_#15121f] outline outline-2 -outline-offset-[6px] outline-[#c6f00f] transition-transform hover:-translate-y-[1px] hover:shadow-[5px_5px_0_#15121f] focus-visible:outline-dotted focus-visible:outline-[#241e6b]"
      >
        <span className="absolute -top-3 start-3 border-2 border-[#15121f] bg-[#c6f00f] px-2 py-[1px] text-[10.5px] font-bold uppercase tracking-wider text-[#15121f] shadow-[2px_2px_0_#15121f]">
          ✓ {t.certificate.badge}
        </span>
        <span className="bevel-in shrink-0 bg-[#15121f] p-[3px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={certificate.thumb} alt="" width={120} height={80} className="block h-[64px] w-[96px] object-cover sm:h-[72px] sm:w-[108px]" />
        </span>
        <span className="min-w-0 flex-1 pt-1">
          <span className="block font-pixel text-[1.45rem] leading-[1] text-[#241e6b]">
            {certificate.title.toUpperCase()}
          </span>
          <span className="mt-1 block text-[12.5px] font-semibold text-[#4a4538]">{t.certificate.issuedShort}</span>
          <span className="mt-0.5 block truncate text-[11px] text-[#4a4538]">
            {t.certificate.credential}: <span dir="ltr" className="font-mono text-[#15121f]">{certificate.credentialId}</span>
          </span>
        </span>
        <span className="hidden shrink-0 self-center font-pixel text-xl text-[#6b3bd1] group-hover:text-[#ff6a3d] sm:block" aria-hidden>
          {t.certificate.view} ▸
        </span>
      </button>

      <ul className="bevel-in space-y-2 p-3 text-[14.5px] leading-snug">
        <li className="flex gap-2"><span className="text-[#ff6a3d]">▸</span>{t.about.line1}</li>
        <li className="flex gap-2"><span className="text-[#ff6a3d]">▸</span>{t.about.line2}</li>
        <li className="flex gap-2"><span className="text-[#ff6a3d]">▸</span>{t.about.line3}</li>
      </ul>

      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          [profile.followers, t.about.followers],
          [profile.joined, t.about.since],
          [String(videos.length), t.about.videos],
        ].map(([v, l]) => (
          <div key={l} className="bevel-out px-2 py-2">
            <div className="font-pixel text-3xl leading-none text-[#241e6b]">{v}</div>
            <div className="mt-1 text-[11px] text-[#4a4538]">{l}</div>
          </div>
        ))}
      </div>

      <div className="mt-auto flex flex-wrap gap-2">
        <button className="win-btn win-btn-accent px-4 py-2" onClick={() => open("ugc")}>▶ {t.about.cta1}</button>
        <button className="win-btn px-4 py-2" onClick={() => open("motion")}>✦ {t.apps.motion}</button>
        <button className="win-btn px-4 py-2" onClick={() => open("contact")}>✉ {t.about.cta2}</button>
      </div>
    </div>
  )
}
