export const media = {
  hero: {
    video: "/videos/hero.mp4",
    poster: "/images/hero-poster.jpg",
    fallback: "/images/hero-fallback.jpg",
  },
  profile: {
    image: "/images/profile.jpg",
    alt: {
      en: "Ali Sina — Portrait",
      fa: "علی سینا — پرتره",
    },
  },
  projects: {
    nimbus: "/images/projects/nimbus.jpg",
    aurora: "/images/projects/aurora.jpg",
    pulse: "/images/projects/pulse.jpg",
    vertex: "/images/projects/vertex.jpg",
    cipher: "/images/projects/cipher.jpg",
    echo: "/images/projects/echo.jpg",
  },
  gallery: {
    items: [
      { id: 1, src: "/images/gallery/1.jpg", type: "photo" as const },
      { id: 2, src: "/images/gallery/2.jpg", type: "photo" as const },
      { id: 3, src: "/images/gallery/3.jpg", type: "video" as const },
      { id: 4, src: "/images/gallery/4.jpg", type: "photo" as const },
      { id: 5, src: "/images/gallery/5.jpg", type: "behind" as const },
      { id: 6, src: "/images/gallery/6.jpg", type: "photo" as const },
      { id: 7, src: "/images/gallery/7.jpg", type: "video" as const },
      { id: 8, src: "/images/gallery/8.jpg", type: "photo" as const },
      { id: 9, src: "/images/gallery/9.jpg", type: "behind" as const },
      { id: 10, src: "/images/gallery/10.jpg", type: "photo" as const },
      { id: 11, src: "/images/gallery/11.jpg", type: "photo" as const },
      { id: 12, src: "/images/gallery/12.jpg", type: "video" as const },
    ],
  },
} as const
