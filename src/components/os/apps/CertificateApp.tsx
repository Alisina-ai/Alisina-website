"use client"

import { useI18n } from "@/i18n/context"
import { certificate } from "@/config/site"

export function CertificateApp() {
  const { t } = useI18n()
  return (
    <div className="flex min-h-full flex-col gap-3 p-3 text-[#15121f] sm:p-4">
      <a
        href={certificate.image}
        target="_blank"
        rel="noreferrer"
        title={t.certificate.open}
        className="bevel-in block bg-[#15121f] p-1.5"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={certificate.image}
          alt={`${certificate.kind}: ${certificate.title} — ${certificate.issuer}`}
          width={certificate.width}
          height={certificate.height}
          className="block h-auto w-full"
        />
      </a>

      <div className="bevel-out flex flex-col gap-2 p-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1 border-2 border-[#15121f] bg-[#c6f00f] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#15121f] shadow-[2px_2px_0_#15121f]">
            ✓ {t.certificate.badge}
          </span>
          <div className="mt-2 font-pixel text-2xl leading-none text-[#241e6b]">{certificate.title.toUpperCase()}</div>
          <div className="mt-1 text-[13px] leading-snug text-[#4a4538]">{t.certificate.completed}</div>
        </div>
        <div className="shrink-0 text-[12px] leading-snug text-[#4a4538] sm:text-end">
          <div>{t.certificate.issued}</div>
          <div>
            {t.certificate.credential}: <span dir="ltr" className="font-mono font-bold text-[#15121f]">{certificate.credentialId}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
