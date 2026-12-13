"use client"

import { useI18n } from "@/i18n/context"
import { ambassadorships, creatorPrograms, brands } from "@/config/site"

function Badge({ mark, color }: { mark: string; color: string }) {
  return (
    <span
      className="flex h-12 w-12 shrink-0 items-center justify-center border-2 border-[#15121f] font-pixel text-xl text-white shadow-[3px_3px_0_#15121f]"
      style={{ background: color }}
    >
      {mark}
    </span>
  )
}

export function PartnersApp() {
  const { t } = useI18n()
  return (
    <div className="space-y-5 p-4 text-[#15121f] sm:p-5">
      <section>
        <h3 className="mb-2 font-pixel text-2xl text-[#241e6b]">★ {t.partners.ambassador}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {ambassadorships.map((a) => (
            <a key={a.name} href={a.url} target="_blank" rel="noreferrer" className="bevel-out flex items-center gap-3 p-3 hover:brightness-105">
              <Badge mark={a.mark} color={a.color} />
              <div>
                <div className="text-base font-bold">{a.name}</div>
                <div className="text-xs text-[#4a4538]">{a.role}</div>
                <div className="text-xs text-[#6b3bd1]">{a.handle}</div>
              </div>
            </a>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 font-pixel text-2xl text-[#241e6b]">✦ {t.partners.cpp}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {creatorPrograms.map((p) => (
            <a key={p.name} href={p.url} target="_blank" rel="noreferrer" className="bevel-out flex flex-col items-center gap-2 p-3 text-center hover:brightness-105">
              <Badge mark={p.mark} color={p.color} />
              <div className="text-sm font-bold leading-tight">{p.name}</div>
              <div className="text-[11px] text-[#4a4538]">CPP · {p.handle}</div>
            </a>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 font-pixel text-2xl text-[#241e6b]">▶ {t.partners.brands}</h3>
        <div className="bevel-in flex flex-wrap gap-2 p-3">
          {brands.map((b) =>
            b.url ? (
              <a key={b.name} href={b.url} target="_blank" rel="noreferrer" className="win-btn px-3 py-1.5 text-[1.05rem]">
                {b.name}
              </a>
            ) : (
              <span key={b.name} className="win-btn px-3 py-1.5 text-[1.05rem]">{b.name}</span>
            ),
          )}
        </div>
      </section>
    </div>
  )
}
