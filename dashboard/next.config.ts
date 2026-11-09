import type { NextConfig } from "next";

const DATA = ["./public/data/papers.json", "./public/data/funnel.json", "./public/data/meta.json", "./public/data/gold.json", "./public/data/releases.json"];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The server functions (MCP, share images, page metadata) read only these data files (not the whole public folder).
  outputFileTracingIncludes: { "/*": DATA, "/api/*": DATA, "/api/mcp": ["./public/data/papers.json", "./public/data/funnel.json", "./public/data/meta.json", "./public/data/gold.json", "./public/data/releases.json"] },
};

export default nextConfig;
