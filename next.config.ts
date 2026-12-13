import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The chat route reads the agent knowledge file at runtime; make sure it ships with the function.
  outputFileTracingIncludes: {
    "/api/chat": ["./src/config/agent-knowledge.md"],
  },
}

export default nextConfig
