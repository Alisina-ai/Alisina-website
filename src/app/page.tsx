"use client"

import BackgroundVideo from "@/components/BackgroundVideo"
import { useI18n } from "@/i18n/context"
import PortfolioPage from "./portfolio/page"
import AboutPage from "./about/page"
import GalleryPage from "./gallery/page"
import ContactPage from "./contact/page"

export default function Home() {
  const { t, locale, dir } = useI18n()

  return (
    <main className="w-full bg-background text-foreground overflow-x-hidden">
      
      {/* ۱. بخش خانه (Hero) */}
      <section
        id="home"
        dir={dir}
        className="relative w-full h-screen flex flex-col items-center justify-center px-6 lg:px-12"
      >
        <BackgroundVideo videoSrc="/videos/about-bg.mp4" />
        
        <div className="relative z-10 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center justify-between h-full pt-20">
          
          <div
            className={`lg:col-span-7 flex flex-col ${
              locale === "fa"
                ? "items-end text-right lg:order-2"
                : "items-start text-left lg:order-1"
            }`}
          >
            <span className="text-sm md:text-base font-semibold tracking-widest text-gray-300 uppercase mb-3">
              {t.hero.greeting}
            </span>

            <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-4 text-white">
              {t.hero.name}
            </h1>

            <p className="text-xl md:text-2xl font-medium text-gray-300 mb-6">
              {t.hero.tagline}
            </p>

            <p className="max-w-xl text-sm md:text-base text-gray-400 mb-8 leading-relaxed">
              {t.hero.subtitle}
            </p>

            <div
              className={`flex flex-wrap gap-4 ${
                locale === "fa" ? "justify-end" : "justify-start"
              }`}
            >
              <a
                href="#portfolio"
                className="px-8 py-3.5 bg-white text-black font-semibold rounded-full hover:bg-gray-200 transition-all shadow-lg"
              >
                {t.hero.cta}
              </a>

              <a
                href="#contact"
                className="px-8 py-3.5 bg-zinc-900/80 backdrop-blur-md text-white border border-zinc-700 font-semibold rounded-full hover:bg-zinc-800 transition-all shadow-lg"
              >
                {t.hero.ctaSecondary}
              </a>
            </div>
          </div>

          <div
            className={`lg:col-span-5 flex ${
              locale === "fa" ? "justify-start lg:order-1" : "justify-end lg:order-2"
            }`}
          >
            <div className="relative w-64 h-64 md:w-80 md:h-80 rounded-full overflow-hidden border-2 border-white/20 shadow-2xl backdrop-blur-sm">
              <img 
                src="/images/profile.jpg" 
                alt="Ali Sina" 
                className="w-full h-full object-cover"
              />
            </div>
          </div>

        </div>
      </section>

      {/* ۲. بخش نمونه کارها (پورتفولیو) */}
      <section id="portfolio" className="w-full">
        <PortfolioPage />
      </section>

      {/* ۳. بخش درباره من */}
      <section id="about" className="w-full">
        <AboutPage />
      </section>

      {/* ۴. بخش گالری */}
      <section id="gallery" className="w-full">
        <GalleryPage />
      </section>

      {/* ۵. بخش تماس با من */}
      <section id="contact" className="w-full">
        <ContactPage />
      </section>

    </main>
  )
}