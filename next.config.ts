import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  /* config options here */
  // Pin the workspace root to this project directory. Without this, Next.js
  // detects a stray package-lock.json in the user's home directory and warns
  // about an ambiguous workspace root.
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
