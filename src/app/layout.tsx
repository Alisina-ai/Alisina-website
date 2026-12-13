import type { Metadata, Viewport } from "next"
import { Providers } from "@/components/Providers"
import { pixel, inter, vazirmatn } from "@/lib/fonts"
import "./globals.css"

const title = "Alisina — AI filmmaker, UGC creator & motion graphics"
const description =
  "Portfolio of Alisina (Ali Sina): AI filmmaker, UGC creator, clipper and motion-graphics creator. Web3 Ambassador for HeyGen and GMI Cloud."

export const metadata: Metadata = {
  metadataBase: new URL("https://alisina-website.vercel.app"),
  title: { default: title, template: "%s | Alisina" },
  description,
  keywords: ["Alisina", "Ali Sina", "AI filmmaker", "UGC creator", "motion graphics", "HeyGen ambassador", "GMI Cloud", "Web3 video"],
  authors: [{ name: "Ali Sina" }],
  creator: "Ali Sina",
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: "fa_IR",
    siteName: "Alisina",
    title,
    description,
    images: ["/images/alisina-banner.jpg"],
  },
  twitter: { card: "summary_large_image", title, description, creator: "@Alisina_ai", images: ["/images/alisina-banner.jpg"] },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = { themeColor: "#0b0a14" }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr" className={`${pixel.variable} ${inter.variable} ${vazirmatn.variable} h-full antialiased`}>
      <body className="h-full overflow-hidden bg-[#0b0a14]">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
