import type { NextConfig } from "next";
import { withPlausibleProxy } from "next-plausible";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Headless Chrome for the website screenshot API must not be bundled
  serverExternalPackages: ["puppeteer-core", "@sparticuz/chromium"],
  typescript: {
    ignoreBuildErrors: true,
  },
};

const outputConfig = withPlausibleProxy()(nextConfig);

export default outputConfig;
