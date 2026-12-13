import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#0b0a14] text-center text-[#e8e4ff]">
      <h1 className="font-pixel text-8xl text-[#ff6a3d]">404</h1>
      <p className="font-pixel text-2xl">File not found on Alisina OS.</p>
      <Link href="/" className="win-btn px-6 py-2 text-black">Back home</Link>
    </div>
  )
}
