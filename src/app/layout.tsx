import type { Metadata } from "next"
import { Providers } from "@/components/Providers"
import { Navbar } from "@/components/layout/Navbar"
import { Footer } from "@/components/layout/Footer"
import { playfair, inter, vazirmatn } from "@/lib/fonts"
import "./globals.css"

export const metadata: Metadata = {
  title: {
    default: "Ali Sina — Creative Developer & Designer",
    template: "%s | Ali Sina",
  },
  description:
    "Premium personal portfolio of Ali Sina. Creative developer, designer, and digital craftsman building award-winning experiences.",
  keywords: [
    "Ali Sina",
    "creative developer",
    "designer",
    "portfolio",
    "web development",
    "UI/UX",
    "frontend",
  ],
  authors: [{ name: "Ali Sina" }],
  creator: "Ali Sina",
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: "fa_IR",
    siteName: "Ali Sina",
    title: "Ali Sina — Creative Developer & Designer",
    description:
      "Premium personal portfolio of Ali Sina. Creative developer, designer, and digital craftsman building award-winning experiences.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ali Sina — Creative Developer & Designer",
    description:
      "Premium personal portfolio of Ali Sina. Creative developer, designer, and digital craftsman building award-winning experiences.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      className={`${playfair.variable} ${inter.variable} ${vazirmatn.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Providers>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  )
}
