"use client"

import { useState } from "react"
import { useI18n } from "@/i18n/context"
import { profile, socialLinks } from "@/config/site"
import { SocialIcon } from "../icons"

export function ContactApp() {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <div className="space-y-4 p-4 text-[#15121f] sm:p-5">
      <div>
        <h2 className="font-pixel text-4xl leading-none text-[#241e6b]">{t.contact.title}</h2>
        <p className="mt-2 text-sm leading-snug text-[#3a3529]">{t.contact.text}</p>
      </div>
      <div className="bevel-in flex flex-wrap items-center gap-2 p-3">
        <span className="font-pixel text-2xl break-all">{profile.email}</span>
        <div className="ms-auto flex gap-2">
          <button className="win-btn px-3 py-1.5" onClick={copy}>{copied ? t.contact.copied : t.contact.copy}</button>
          <a className="win-btn win-btn-accent px-3 py-1.5" href={`mailto:${profile.email}?subject=Collaboration%20with%20Alisina`}>✉ {t.contact.email}</a>
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-pixel text-2xl text-[#241e6b]">{t.contact.socials}</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {socialLinks
            .filter((s) => s.id !== "email")
            .map((s) => (
              <a key={s.id} href={s.url} target="_blank" rel="noreferrer" className="bevel-out flex items-center gap-3 px-3 py-2 hover:brightness-105">
                <span className="flex h-8 w-8 items-center justify-center border-2 border-[#15121f] bg-[#15121f] text-white">
                  <SocialIcon id={s.id} />
                </span>
                <span>
                  <span className="block text-sm font-bold">{s.label}</span>
                  <span className="block text-xs text-[#4a4538]">{s.handle}</span>
                </span>
              </a>
            ))}
        </div>
      </div>
    </div>
  )
}
