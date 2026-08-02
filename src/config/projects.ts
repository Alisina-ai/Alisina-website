export interface Project {
  id: string
  title: { en: string; fa: string }
  description: { en: string; fa: string }
  category: "web" | "mobile" | "branding"
  year: string
  image: string
  video?: string
  tags: string[]
  link?: string
}

export const projects: Project[] = [
  {
    id: "nimbus",
    title: { en: "Nimbus Dashboard", fa: "داشبورد نیمبوس" },
    description: {
      en: "A comprehensive analytics dashboard with real-time data visualization and modern UI patterns.",
      fa: "داشبورد تحلیلی جامع با تجسم داده‌های بی‌درنگ و الگوهای UI مدرن.",
    },
    category: "web",
    year: "2024",
    image: "/images/nimbus-dashboard.jpg",
    tags: ["React", "TypeScript", "D3.js", "WebSocket"],
    link: "https://nimbus.example.com",
  },
  {
    id: "aurora",
    title: { en: "Aurora Brand Identity", fa: "هویت برند اورا" },
    description: {
      en: "Complete brand identity design for a luxury tech startup, including logo, guidelines, and digital presence.",
      fa: "طراحی هویت برند کامل برای یک استارتاپ فناوری لوکس، شامل لوگو، راهنما و حضور دیجیتال.",
    },
    category: "branding",
    year: "2024",
    image: "/images/aurora-brand-identity.jpg",
    tags: ["Figma", "Branding", "Motion"],
  },
  {
    id: "pulse",
    title: { en: "Pulse Fitness App", fa: "اپلیکیشن فیتنس پالس" },
    description: {
      en: "A premium fitness tracking app with personalized workout plans and social features.",
      fa: "اپلیکیشن ردیابی فیتنس لوکس با برنامه‌های تمرینی شخصی‌سازی شده و ویژگی‌های اجتماعی.",
    },
    category: "mobile",
    year: "2023",
    image: "/images/pulse-fitness-app.jpg",
    tags: ["React Native", "Node.js", "Firebase"],
  },
  {
    id: "vertex",
    title: { en: "Vertex Platform", fa: "پلتفرم ورتکس" },
    description: {
      en: "A B2B SaaS platform for enterprise workflow management with AI-powered automation.",
      fa: "پلتفرم B2B SaaS برای مدیریت جریان کار سازمانی با اتوماسیون هوش مصنوعی.",
    },
    category: "web",
    year: "2023",
    image: "/images/vertex-platform.jpg",
    tags: ["Next.js", "PostgreSQL", "AI/ML"],
    link: "https://vertex.example.com",
  },
  {
    id: "cipher",
    title: { en: "Cipher Security", fa: "امنیت سایفر" },
    description: {
      en: "Brand identity and marketing website for a cybersecurity startup with focus on trust and innovation.",
      fa: "هویت برند و وبسایت بازاریابی برای یک استارتاپ امنیت سایبری با تمرکز بر اعتماد و نوآوری.",
    },
    category: "branding",
    year: "2023",
    image: "/images/cipher-security.jpg",
    tags: ["Figma", "Web Design", "Branding"],
  },
  {
    id: "echo",
    title: { en: "Echo Social", fa: "شبکه اجتماعی اکو" },
    description: {
      en: "A social media platform concept focused on meaningful conversations and community building.",
      fa: "مفهوم شبکه اجتماعی متمرکز بر مکالمات معنادار و ساخت جامعه.",
    },
    category: "mobile",
    year: "2022",
    image: "/images/echo-social.jpg",
    tags: ["Flutter", "Firebase", "UI/UX"],
  },
] as const