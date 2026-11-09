import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The MCP function reads only these three files (not the whole public folder).
  outputFileTracingIncludes: { "/api/mcp": ["./public/data/papers.json", "./public/data/funnel.json", "./public/data/meta.json"] },
};

export default nextConfig;
