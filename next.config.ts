import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The app is one page with no server of its own, so build it as plain files.
  output: "export",
};

export default nextConfig;
