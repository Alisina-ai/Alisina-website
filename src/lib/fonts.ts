import { Inter, VT323, Vazirmatn } from "next/font/google"

export const pixel = VT323({
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
  weight: "400",
})

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
})

export const vazirmatn = Vazirmatn({
  subsets: ["arabic"],
  variable: "--font-vazirmatn",
  display: "swap",
  weight: ["400", "500", "700"],
})
