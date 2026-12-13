export const profile = {
  name: "Alisina",
  fullName: "Ali Sina",
  handle: "@Alisina_ai",
  email: "sinavardak@gmail.com",
  avatar: "/images/alisina-avatar.jpg",
  followers: "3.3K",
  joined: "Feb 2025",
}

export interface SocialLink {
  id: "x" | "instagram" | "tiktok" | "github" | "email"
  label: string
  handle: string
  url: string
}

export const socialLinks: SocialLink[] = [
  { id: "x", label: "X (Twitter)", handle: "@alisina_ai", url: "https://x.com/alisina_ai" },
  { id: "instagram", label: "Instagram", handle: "@alisina_ai", url: "https://www.instagram.com/alisina_ai" },
  { id: "tiktok", label: "TikTok", handle: "@alisina_ai1", url: "https://www.tiktok.com/@alisina_ai1" },
  { id: "github", label: "GitHub", handle: "Alisina-ai", url: "https://github.com/Alisina-ai" },
  { id: "email", label: "Email", handle: "sinavardak@gmail.com", url: "mailto:sinavardak@gmail.com" },
]

export interface Partner {
  name: string
  handle: string
  url: string
  /** short monogram shown in the retro badge */
  mark: string
  color: string
}

export const ambassadorships: (Partner & { role: string })[] = [
  { name: "HeyGen", handle: "@HeyGen", url: "https://x.com/HeyGen", mark: "HG", color: "#7559ff", role: "Web3 Ambassador" },
  { name: "GMI Cloud", handle: "@gmi_cloud", url: "https://x.com/gmi_cloud", mark: "GMI", color: "#1e6bff", role: "Web3 Ambassador · GMI Clouder" },
]

export const creatorPrograms: Partner[] = [
  { name: "PolloAI", handle: "@itsPolloAI", url: "https://x.com/itsPolloAI", mark: "PA", color: "#f5a623" },
  { name: "ImagineArt", handle: "@ImagineArt_X", url: "https://x.com/ImagineArt_X", mark: "IA", color: "#e0457b" },
  { name: "Topview AI", handle: "@TopviewAIhq", url: "https://x.com/TopviewAIhq", mark: "TV", color: "#18b38a" },
  { name: "PlotParty AI", handle: "@plotpartyai", url: "https://x.com/plotpartyai", mark: "PP", color: "#ff6a3d" },
]

export const brands: { name: string; url: string /* empty = no link */ }[] = [
  { name: "WalletConnect", url: "https://x.com/WalletConnect" },
  { name: "Nabu", url: "https://x.com/nabu_lines" },
  { name: "MetaMask", url: "https://x.com/MetaMask" },
  { name: "Ledger", url: "https://x.com/Ledger" },
  { name: "PayBox by MoonPay", url: "https://x.com/moonpay" },
  { name: "Phoenix Trade", url: "https://x.com/PhoenixTrade" },
  { name: "World", url: "https://x.com/world_xyz" },
  { name: "Phantom / Solflare", url: "https://x.com/phantom" },
  { name: "Socure", url: "https://x.com/SocureID" },
  { name: "August", url: "" },
  { name: "XP Ticket", url: "https://x.com/xpticket" },
  { name: "ChangeNOW", url: "https://x.com/ChangeNOW" },
]

/** Course certificate shown in About Me and the Certificate window. */
export const certificate = {
  title: "The AI Filmmaking Pipeline",
  kind: "Certificate of Completion",
  course: "Cinema Studio Pro Guide",
  issuer: "Higgsfield Academy",
  credentialId: "HFA-2026-WEIXVXYJTBH4",
  issued: "2026-07-20",
  image: "/images/higgsfield-certificate.jpg",
  thumb: "/images/higgsfield-certificate-thumb.webp",
  width: 1280,
  height: 856,
}
