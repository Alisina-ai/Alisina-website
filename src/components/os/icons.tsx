import type { AppId } from "./types"

/** Small hand-drawn "pixel" icons, 32×32 grid. */
export function AppIcon({ id, size = 40 }: { id: AppId; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 32 32", shapeRendering: "crispEdges" as const, "aria-hidden": true }
  switch (id) {
    case "about":
      return (
        <svg {...common}>
          <rect x="3" y="5" width="26" height="22" fill="#fffdf6" stroke="#15121f" strokeWidth="2" />
          <rect x="3" y="5" width="26" height="5" fill="#6b3bd1" />
          <circle cx="12" cy="18" r="4" fill="#1e2440" />
          <rect x="8" y="22" width="8" height="3" fill="#1e2440" />
          <rect x="11" y="17" width="2" height="2" fill="#39d0ff" />
          <rect x="18" y="15" width="8" height="2" fill="#15121f" />
          <rect x="18" y="19" width="6" height="2" fill="#8a8374" />
          <rect x="18" y="23" width="7" height="2" fill="#8a8374" />
        </svg>
      )
    case "certificate":
      return (
        <svg {...common}>
          <rect x="2" y="5" width="28" height="19" fill="#fffdf6" stroke="#15121f" strokeWidth="2" />
          <rect x="5" y="8" width="22" height="13" fill="#c6f00f" />
          <rect x="8" y="11" width="11" height="2" fill="#15121f" />
          <rect x="8" y="15" width="8" height="2" fill="#4a4538" />
          <polygon points="20,20 20,30 23,27 26,30 26,20" fill="#ff6a3d" stroke="#15121f" strokeWidth="1.5" />
          <circle cx="23" cy="18" r="4" fill="#ffcf3d" stroke="#15121f" strokeWidth="2" />
          <rect x="22" y="17" width="2" height="2" fill="#15121f" />
        </svg>
      )
    case "partners":
      return (
        <svg {...common}>
          <polygon points="16,2 20,11 30,12 22,19 25,29 16,24 7,29 10,19 2,12 12,11" fill="#ffcf3d" stroke="#15121f" strokeWidth="2" />
          <circle cx="16" cy="16" r="4" fill="#ff6a3d" />
        </svg>
      )
    case "ugc":
      return (
        <svg {...common}>
          <rect x="2" y="8" width="20" height="16" fill="#ff6a3d" stroke="#15121f" strokeWidth="2" />
          <polygon points="22,13 30,9 30,23 22,19" fill="#15121f" />
          <circle cx="9" cy="16" r="3" fill="#fffdf6" />
          <rect x="14" y="12" width="5" height="2" fill="#fffdf6" />
        </svg>
      )
    case "motion":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="28" height="24" fill="#241e6b" stroke="#15121f" strokeWidth="2" />
          <path d="M5 22 C 10 8, 16 8, 18 15 S 25 22, 28 9" stroke="#39d0ff" strokeWidth="2.5" fill="none" />
          <rect x="16" y="13" width="4" height="4" fill="#ff6a3d" />
          <rect x="5" y="20" width="4" height="4" fill="#ffcf3d" />
        </svg>
      )
    case "clips":
      return (
        <svg {...common}>
          <path d="M2 9 h11 l3 3 h14 v16 h-28 z" fill="#ffcf3d" stroke="#15121f" strokeWidth="2" />
          <rect x="7" y="15" width="18" height="10" fill="#15121f" />
          <rect x="9" y="16" width="2" height="2" fill="#fffdf6" />
          <rect x="9" y="22" width="2" height="2" fill="#fffdf6" />
          <rect x="21" y="16" width="2" height="2" fill="#fffdf6" />
          <rect x="21" y="22" width="2" height="2" fill="#fffdf6" />
          <polygon points="14,17 19,20 14,23" fill="#ff6a3d" />
        </svg>
      )
    case "drive":
      return (
        <svg {...common}>
          <rect x="2" y="24" width="28" height="5" fill="#39d0ff" stroke="#15121f" strokeWidth="2" />
          <path d="M5 21 v-5 l4 -6 h12 l4 6 h3 v5 z" fill="#ff6a3d" stroke="#15121f" strokeWidth="2" />
          <rect x="11" y="12" width="9" height="4" fill="#bfefff" />
          <circle cx="10" cy="22" r="3" fill="#15121f" />
          <circle cx="23" cy="22" r="3" fill="#15121f" />
          <rect x="26" y="17" width="2" height="2" fill="#ffcf3d" />
        </svg>
      )
    case "run":
      return (
        <svg {...common}>
          <polygon points="4,30 12,6 20,6 28,30" fill="#241e6b" stroke="#15121f" strokeWidth="2" />
          <line x1="16" y1="7" x2="16" y2="29" stroke="#ffcf3d" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx="16" cy="11" r="3" fill="#e8b38f" stroke="#15121f" strokeWidth="1.5" />
          <rect x="13" y="14" width="6" height="7" fill="#ff6a3d" stroke="#15121f" strokeWidth="1.5" />
          <line x1="14" y1="21" x2="11" y2="26" stroke="#15121f" strokeWidth="2" />
          <line x1="18" y1="21" x2="21" y2="25" stroke="#15121f" strokeWidth="2" />
          <circle cx="24" cy="17" r="2.5" fill="#ffcf3d" stroke="#15121f" strokeWidth="1" />
        </svg>
      )
    case "knots":
      return (
        <svg {...common}>
          <circle cx="16" cy="16" r="13" fill="#d9a564" stroke="#15121f" strokeWidth="2" />
          <circle cx="16" cy="16" r="7.5" fill="#efe7d7" stroke="#15121f" strokeWidth="1.5" />
          <line x1="6" y1="10" x2="26" y2="21" stroke="#15121f" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="6" y1="10" x2="26" y2="21" stroke="#fffaf0" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 1.5" />
          <line x1="9" y1="25" x2="22" y2="5" stroke="#15121f" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="9" y1="25" x2="22" y2="5" stroke="#ffcf3d" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 1.5" />
          <circle cx="6" cy="10" r="2.6" fill="#8a5428" stroke="#15121f" strokeWidth="1.2" />
          <circle cx="26" cy="21" r="2.6" fill="#8a5428" stroke="#15121f" strokeWidth="1.2" />
          <circle cx="9" cy="25" r="2.6" fill="#8a5428" stroke="#15121f" strokeWidth="1.2" />
          <circle cx="22" cy="5" r="2.6" fill="#8a5428" stroke="#15121f" strokeWidth="1.2" />
          <rect x="15" y="14" width="3" height="3" fill="#ff6a3d" stroke="#15121f" strokeWidth="0.8" />
        </svg>
      )
    case "chat":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="22" height="16" fill="#fffdf6" stroke="#15121f" strokeWidth="2" />
          <polygon points="6,20 12,20 6,26" fill="#15121f" />
          <rect x="10" y="12" width="20" height="14" fill="#39d0ff" stroke="#15121f" strokeWidth="2" />
          <rect x="14" y="17" width="3" height="3" fill="#15121f" />
          <rect x="19" y="17" width="3" height="3" fill="#15121f" />
          <rect x="24" y="17" width="3" height="3" fill="#15121f" />
          <rect x="6" y="8" width="12" height="2" fill="#8a8374" />
        </svg>
      )
    case "contact":
      return (
        <svg {...common}>
          <rect x="2" y="7" width="28" height="19" fill="#fffdf6" stroke="#15121f" strokeWidth="2" />
          <polyline points="3,8 16,18 29,8" fill="none" stroke="#15121f" strokeWidth="2" />
          <rect x="22" y="3" width="8" height="8" fill="#ff6a3d" stroke="#15121f" strokeWidth="2" />
        </svg>
      )
  }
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
