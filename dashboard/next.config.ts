import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The MCP function reads only these data files (not the whole public folder).
  outputFileTracingIncludes: { "/api/mcp": ["./public/data/papers.json", "./public/data/funnel.json", "./public/data/meta.json", "./public/data/gold.json", "./public/data/releases.json"] },
};

export default nextConfig;
