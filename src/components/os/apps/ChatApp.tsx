"use client"

import { useEffect, useRef, useState } from "react"
import { useI18n } from "@/i18n/context"
import { profile } from "@/config/site"

type Msg = { role: "user" | "assistant"; content: string; note?: boolean }

export function ChatApp() {
  const { t, dir } = useI18n()
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState<boolean | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    fetch("/api/chat")
      .then((r) => r.json())
      .then((d) => alive && setOnline(Boolean(d.online)))
      .catch(() => alive && setOnline(false))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" })
  }, [messages, busy])

  const send = async (text: string) => {
    const content = text.trim().slice(0, 800)
    if (!content || busy) return
    setInput("")
    const history = [...messages.filter((m) => !m.note), { role: "user" as const, content }]
    setMessages((m) => [...m, { role: "user", content }])
    setBusy(true)
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }),
      })
      if (!res.ok || !res.body) {
        const note = res.status === 503 ? t.chat.offline : res.status === 429 ? t.chat.limited : t.chat.error
        if (res.status === 503) setOnline(false)
        setMessages((m) => [...m, { role: "assistant", content: note, note: true }])
        return
      }
      setMessages((m) => [...m, { role: "assistant", content: "" }])
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const chunk = decoder.decode(value, { stream: true })
        setMessages((m) => {
          const copy = m.slice()
          const last = copy[copy.length - 1]
          copy[copy.length - 1] = { ...last, content: last.content + chunk }
          return copy
        })
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: t.chat.error, note: true }])
    } finally {
      setBusy(false)
    }
  }

  const suggestions = [t.chat.suggest1, t.chat.suggest2, t.chat.suggest3]

  return (
    <div className="flex h-full flex-col text-[#15121f]" dir={dir}>
      <div className="flex items-center gap-2 border-b border-[#8a8374] px-3 py-2 text-xs">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={profile.avatar} alt="" width={24} height={24} className="h-6 w-6 border border-[#15121f]" />
        <span className="font-bold">Ali&apos;s Agent</span>
        <span className="ms-auto flex items-center gap-1">
          <span className={`inline-block h-2 w-2 ${online ? "bg-[#18b38a]" : online === false ? "bg-[#8a8374]" : "bg-[#ffcf3d]"}`} />
          {online ? "online" : online === false ? "offline" : "…"}
        </span>
      </div>

      <div ref={listRef} className="os-scroll bevel-in m-2 min-h-0 flex-1 space-y-2 overflow-y-auto p-3 text-sm">
        <Bubble role="assistant" content={online === false ? t.chat.offline : t.chat.intro} />
        {messages.map((m, i) => (
          <Bubble key={i} role={m.role} content={m.content || (busy && i === messages.length - 1 ? t.chat.thinking : "")} />
        ))}
        {busy && messages[messages.length - 1]?.role === "user" && <Bubble role="assistant" content={t.chat.thinking} />}
        {messages.length === 0 && online !== false && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {suggestions.map((s) => (
              <button key={s} className="win-btn px-2.5 py-1 text-[1rem]" onClick={() => send(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <form
        className="flex gap-2 px-2 pb-1"
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={online === false ? `✉ ${profile.email}` : t.chat.placeholder}
          disabled={online === false}
          maxLength={800}
          className="bevel-in min-w-0 flex-1 px-2 py-2 text-sm outline-none disabled:opacity-60"
          aria-label={t.chat.placeholder}
        />
        <button type="submit" className="win-btn win-btn-accent px-4" disabled={busy || online === false}>
          {t.chat.send}
        </button>
      </form>
      <p className="px-3 pb-2 text-[10px] text-[#4a4538]">{t.chat.disclaimer}</p>
    </div>
  )
}

function Bubble({ role, content }: { role: "user" | "assistant"; content: string }) {
  const mine = role === "user"
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        dir="auto"
        className={`max-w-[85%] whitespace-pre-wrap border-2 border-[#15121f] px-3 py-2 leading-snug shadow-[2px_2px_0_#15121f] ${
          mine ? "bg-[#39d0ff]" : "bg-[#fffdf6]"
        }`}
      >
        {content}
      </div>
    </div>
  )
}
