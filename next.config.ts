import type { NextConfig } from "next";
import { withPlausibleProxy } from "next-plausible";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // Headless Chrome for the website screenshot API must not be bundled
  serverExternalPackages: ["puppeteer-core", "@sparticuz/chromium"],
  // @sparticuz/chromium reads its compressed Chromium binary from bin/ at
  // runtime, which file tracing does not detect. Ship it with the route.
  outputFileTracingIncludes: {
    "/api/screenshot": [
      "./node_modules/@sparticuz/chromium/bin/**",
      "./node_modules/.pnpm/@sparticuz+chromium@*/node_modules/@sparticuz/chromium/bin/**",
    ],
  },
  typescript: {
    ignoreBuildErrors: true,
  },
};

const outputConfig = withPlausibleProxy()(nextConfig);

export default outputConfig;
