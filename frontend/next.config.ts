import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a self-contained server (.next/standalone) so the Docker runner
  // ships only file-traced dependencies instead of the full node_modules
  // tree. Local `next dev` / `next start` behaviour is unchanged.
  output: "standalone",
};

export default nextConfig;
