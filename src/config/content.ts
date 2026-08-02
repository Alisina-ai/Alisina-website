export const personalInfo = {
  name: {
    en: "Ali Sina",
    fa: "علی سینا",
  },
  tagline: {
    en: "Creative Developer & Designer",
    fa: "توسعه‌دهنده و طراح خلاق",
  },
  email: "hello@alisina.dev",
  location: {
    en: "Available Worldwide",
    fa: "در سراسر جهان در دسترس",
  },
  availability: {
    en: "Available for freelance",
    fa: "در دسترس برای فریلنسری",
  },
} as const

export const stats = [
  { value: "5+", label: { en: "Years Experience", fa: "سال تجربه" } },
  { value: "50+", label: { en: "Projects Completed", fa: "پروژه تکمیل شده" } },
  { value: "30+", label: { en: "Happy Clients", fa: "مشتری راضی" } },
  { value: "10+", label: { en: "Awards Won", fa: "جایزه دریافت شده" } },
] as const

export const skills = [
  {
    category: { en: "Development", fa: "توسعه" },
    items: [
      { name: "React / Next.js", level: 95 },
      { name: "TypeScript", level: 92 },
      { name: "Node.js", level: 88 },
      { name: "Python", level: 80 },
      { name: "PostgreSQL", level: 85 },
    ],
  },
  {
    category: { en: "Design", fa: "طراحی" },
    items: [
      { name: "UI/UX Design", level: 90 },
      { name: "Figma", level: 95 },
      { name: "Motion Design", level: 85 },
      { name: "Brand Identity", level: 82 },
      { name: "Typography", level: 88 },
    ],
  },
  {
    category: { en: "Creative", fa: "خلاقیت" },
    items: [
      { name: "Creative Direction", level: 88 },
      { name: "Storytelling", level: 85 },
      { name: "Art Direction", level: 82 },
      { name: "Photography", level: 78 },
      { name: "Video Production", level: 75 },
    ],
  },
] as const

export const timeline = [
  {
    year: "2018",
    title: { en: "Started the Journey", fa: "آغاز مسیر" },
    description: {
      en: "Began my career in web development with a focus on creative and interactive experiences.",
      fa: "حرفه خود را در توسعه وب با تمرکز بر تجربه‌های خلاق و تعاملی آغاز کردم.",
    },
  },
  {
 year: "2020",
    title: { en: "Senior Developer", fa: "توسعه‌دهنده ارشد" },
    description: {
      en: "Specialized in frontend architecture and creative development for high-profile clients.",
      fa: "در معماری فرانت‌اند و توسعه خلاق برای مشتریان معروف تخصص یافتم.",
    },
  },
  {
 year: "2022",
    title: { en: "Lead Developer", fa: "توسعه‌دهنده ارشد" },
    description: {
      en: "Led development teams at a top digital agency, delivering award-winning projects.",
      fa: "تیم‌های توسعه را در یک آژانس دیجیتال برتر رهبری کردم و پروژه‌های برنده جایزه تحویل دادم.",
    },
  },
  {
 year: "2024",
    title: { en: "Studio Founder", fa: "بنیانگذار استودیو" },
    description: {
      en: "Founded my own creative studio, working with global brands on premium digital experiences.",
      fa: "استودیوی خلاق خود را تأسیس کردم و با برندهای جهانی روی تجربه‌های دیجیتال لوکس همکاری می‌کنم.",
    },
  },
  ] as const
