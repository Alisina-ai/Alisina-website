import { useId } from "react"
import type { AppId } from "./types"

/** Fluent-style app icons (Windows 11 look): soft gradients, rounded shapes, 32×32 grid. */
export function AppIcon({ id, size = 40 }: { id: AppId; size?: number }) {
  const uid = useId().replace(/:/g, "")
  const g = (n: string) => `${uid}-${n}`
  const u = (n: string) => `url(#${g(n)})`
  const common = { width: size, height: size, viewBox: "0 0 32 32", "aria-hidden": true }
  const lin = (n: string, a: string, b: string, x2 = 0, y2 = 1) => (
    <linearGradient id={g(n)} x1="0" y1="0" x2={x2} y2={y2}>
      <stop offset="0" stopColor={a} />
      <stop offset="1" stopColor={b} />
    </linearGradient>
  )
  switch (id) {
    case "about":
      return (
        <svg {...common}>
          <defs>{lin("a", "#4cc2ff", "#0067c0", 1, 1)}{lin("b", "#ffffff", "#e3edf7")}</defs>
          <rect x="3" y="5" width="26" height="22" rx="4" fill={u("a")} />
          <rect x="5.5" y="7.5" width="21" height="17" rx="2.5" fill={u("b")} />
          <circle cx="12" cy="14" r="3.2" fill="#0067c0" />
          <path d="M6.8 22.5c.6-3 2.7-4.6 5.2-4.6s4.6 1.6 5.2 4.6z" fill="#0067c0" />
          <rect x="19" y="12" width="5.5" height="1.8" rx=".9" fill="#2b5c8f" />
          <rect x="19" y="15.6" width="4.2" height="1.8" rx=".9" fill="#8fb1d3" />
          <rect x="19" y="19.2" width="5" height="1.8" rx=".9" fill="#8fb1d3" />
        </svg>
      )
    case "certificate":
      return (
        <svg {...common}>
          <defs>{lin("a", "#ffffff", "#e8eef5")}{lin("b", "#ffd86b", "#f2a91c", 1, 1)}{lin("c", "#ff8a5c", "#e0472b")}</defs>
          <rect x="2.5" y="5" width="27" height="19" rx="3" fill={u("a")} stroke="#c3cfdc" />
          <rect x="6" y="9" width="12" height="1.8" rx=".9" fill="#5b6b7d" />
          <rect x="6" y="12.6" width="9" height="1.6" rx=".8" fill="#a7b4c2" />
          <rect x="6" y="15.8" width="7" height="1.6" rx=".8" fill="#a7b4c2" />
          <path d="M20 20v9l3-2 3 2v-9z" fill={u("c")} />
          <circle cx="23" cy="18" r="5" fill={u("b")} />
          <path d="M20.8 18l1.5 1.5 3-3" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case "partners":
      return (
        <svg {...common}>
          <defs>{lin("a", "#ffe17a", "#f7a823", 1, 1)}</defs>
          <path d="M16 3.5l3.6 7.6 8.2 1-6 5.7 1.6 8.2L16 22l-7.4 4 1.6-8.2-6-5.7 8.2-1z" fill={u("a")} stroke="#e08a00" strokeWidth=".8" strokeLinejoin="round" />
          <path d="M16 8.5l2.1 4.5 4.8.6" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      )
    case "ugc":
      return (
        <svg {...common}>
          <defs>{lin("a", "#ff8a65", "#e8432a", 1, 1)}{lin("b", "#5a6a7c", "#2f3a46")}</defs>
          <rect x="2.5" y="8" width="19.5" height="16" rx="4" fill={u("a")} />
          <path d="M22 14l6.3-3.6c.7-.4 1.2 0 1.2.7v9.8c0 .7-.5 1.1-1.2.7L22 18z" fill={u("b")} />
          <circle cx="8.5" cy="13" r="2" fill="#fff" fillOpacity=".9" />
        </svg>
      )
    case "motion":
      return (
        <svg {...common}>
          <defs>{lin("a", "#8b7dff", "#4a2fc9", 1, 1)}</defs>
          <rect x="3" y="4" width="26" height="24" rx="5" fill={u("a")} />
          <path d="M7 21c3-10 7-10 9-4s6 5 9-6" stroke="#7fe3ff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="16" cy="17" r="2.2" fill="#ffb86b" />
          <circle cx="7" cy="21" r="2" fill="#fff" />
          <circle cx="25" cy="11" r="2" fill="#fff" />
        </svg>
      )
    case "clips":
      return (
        <svg {...common}>
          <defs>{lin("a", "#ffd56a", "#f0a92e")}{lin("b", "#ffe9a8", "#ffc94a")}</defs>
          <path d="M3 9a2 2 0 012-2h7l3 3h12a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2z" fill={u("a")} />
          <rect x="3" y="12" width="26" height="16" rx="2" fill={u("b")} />
          <rect x="9" y="15" width="14" height="10" rx="2" fill="#2f3a46" />
          <path d="M14.5 17.5v5l4.2-2.5z" fill="#fff" />
        </svg>
      )
    case "drive":
      return (
        <svg {...common}>
          <defs>{lin("a", "#ff7a59", "#d93a24")}{lin("b", "#4cc2ff", "#0078d4")}</defs>
          <rect x="2" y="25" width="28" height="3.5" rx="1.75" fill={u("b")} />
          <path d="M4 20.5v-3.8c0-.6.2-1.1.6-1.5L9 10.5c.4-.4.9-.5 1.4-.5h10.4c.6 0 1.1.3 1.5.7l3.3 4.3h2c1.2 0 2.2 1 2.2 2.2v3.3z" fill={u("a")} />
          <path d="M11 12h9l2.6 3.5H8.4z" fill="#d6f1ff" />
          <circle cx="10" cy="21.5" r="3" fill="#2f3a46" /><circle cx="10" cy="21.5" r="1.2" fill="#c3cfdc" />
          <circle cx="23" cy="21.5" r="3" fill="#2f3a46" /><circle cx="23" cy="21.5" r="1.2" fill="#c3cfdc" />
        </svg>
      )
    case "run":
      return (
        <svg {...common}>
          <defs>{lin("a", "#3a4fd0", "#1b2470")}{lin("b", "#ff8a65", "#e8432a")}</defs>
          <path d="M5 29L12.5 5h7L27 29z" fill={u("a")} />
          <path d="M16 7v21" stroke="#ffd56a" strokeWidth="1.4" strokeDasharray="2.5 2.5" />
          <circle cx="16" cy="11" r="2.6" fill="#f2c4a0" />
          <rect x="13.2" y="14" width="5.6" height="7" rx="2" fill={u("b")} />
          <path d="M14.3 21l-2.6 4.5M17.7 21l2.6 4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="24" cy="16" r="2.2" fill="#ffd56a" />
        </svg>
      )
    case "chat":
      return (
        <svg {...common}>
          <defs>{lin("a", "#ffffff", "#dfe8f2")}{lin("b", "#4cc2ff", "#0067c0", 1, 1)}</defs>
          <path d="M4 5h16a2 2 0 012 2v10a2 2 0 01-2 2H10l-4.5 4v-4H4a2 2 0 01-2-2V7a2 2 0 012-2z" fill={u("a")} stroke="#b9c6d4" />
          <path d="M13 12h15a2 2 0 012 2v10a2 2 0 01-2 2h-1v4l-4.5-4H13a2 2 0 01-2-2V14a2 2 0 012-2z" fill={u("b")} />
          <circle cx="16.5" cy="19" r="1.4" fill="#fff" /><circle cx="20.5" cy="19" r="1.4" fill="#fff" /><circle cx="24.5" cy="19" r="1.4" fill="#fff" />
        </svg>
      )
    case "contact":
      return (
        <svg {...common}>
          <defs>{lin("a", "#4cc2ff", "#0067c0", 1, 1)}{lin("b", "#ffffff", "#d7e6f5")}</defs>
          <rect x="2.5" y="7" width="27" height="19" rx="3.5" fill={u("a")} />
          <path d="M3.5 9.5L16 18.5l12.5-9" fill="none" stroke={u("b")} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
  }
}

/** Generic Start glyph: four rounded tiles in a blue gradient. */
export function StartGlyph({ size = 22 }: { size?: number }) {
  const uid = useId().replace(/:/g, "")
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={`${uid}-s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#52c6ff" />
          <stop offset="1" stopColor="#0063c7" />
        </linearGradient>
      </defs>
      <g fill={`url(#${uid}-s)`}>
        <rect x="1.5" y="1.5" width="10" height="10" rx="1.6" />
        <rect x="12.5" y="1.5" width="10" height="10" rx="1.6" />
        <rect x="1.5" y="12.5" width="10" height="10" rx="1.6" />
        <rect x="12.5" y="12.5" width="10" height="10" rx="1.6" />
      </g>
    </svg>
  )
}

export function SocialIcon({ id, size = 18 }: { id: string; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true }
  switch (id) {
    case "x":
      return (
        <svg {...p}>
          <path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.9-6.4L6.3 22H3.2l7.3-8.3L1 2h6.3l4.4 5.9L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
        </svg>
      )
    case "instagram":
      return (
        <svg {...p}>
          <path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 8.2a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4ZM17.3 5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4ZM12 2c-2.7 0-3 0-4.1.1C4.4 2.3 2.3 4.4 2.1 7.9 2 9 2 9.3 2 12s0 3 .1 4.1c.2 3.5 2.3 5.6 5.8 5.8 1.1.1 1.4.1 4.1.1s3 0 4.1-.1c3.5-.2 5.6-2.3 5.8-5.8.1-1.1.1-1.4.1-4.1s0-3-.1-4.1c-.2-3.5-2.3-5.6-5.8-5.8C15 2 14.7 2 12 2Zm0 1.8c2.7 0 3 0 4 .1 2.6.1 3.9 1.4 4 4 .1 1 .1 1.3.1 4s0 3-.1 4c-.1 2.6-1.4 3.9-4 4-1 .1-1.3.1-4 .1s-3 0-4-.1c-2.6-.1-3.9-1.4-4-4-.1-1-.1-1.3-.1-4s0-3 .1-4c.1-2.6 1.4-3.9 4-4 1-.1 1.3-.1 4-.1Z" />
        </svg>
      )
    case "tiktok":
      return (
        <svg {...p}>
          <path d="M16.6 2h-3.4v13.4a2.9 2.9 0 1 1-2.9-2.9c.3 0 .6 0 .9.1V9.1a6.3 6.3 0 1 0 5.4 6.3V8.6a8 8 0 0 0 4.4 1.4V6.6a4.5 4.5 0 0 1-4.4-4.6Z" />
        </svg>
      )
    case "github":
      return (
        <svg {...p}>
          <path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.4-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 2.9.8.1-.7.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z" />
        </svg>
      )
    default:
      return (
        <svg {...p}>
          <path d="M3 5h18v14H3V5Zm2 2v.4l7 5 7-5V7H5Zm14 2.8-7 5-7-5V17h14V9.8Z" />
        </svg>
      )
  }
}
