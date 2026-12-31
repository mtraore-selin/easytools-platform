import path from "node:path";
import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const wasmWorkerContentSecurityPolicy = contentSecurityPolicy.replace("script-src 'self'", "script-src 'self' 'wasm-unsafe-eval'");

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(process.cwd(), "../.."),
  transpilePackages: ["@easytools/tool-manifest"],
  turbopack: {
    resolveAlias: {
      module: { browser: "./src/features/protect-pdf/infrastructure/qpdf-browser-node-module.ts" },
    },
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      ],
    }, {
      // Permit WASM in the worker response only.
      source: "/_next/static/chunks/turbopack-worker-:chunk",
      headers: [{
        key: "Content-Security-Policy",
        value: wasmWorkerContentSecurityPolicy,
      }],
    }, {
      source: "/ocr/v7/worker.min.js",
      headers: [{ key: "Content-Security-Policy", value: wasmWorkerContentSecurityPolicy }],
    }, {
      source: "/heic/convert.worker.js",
      headers: [{ key: "Content-Security-Policy", value: wasmWorkerContentSecurityPolicy }],
    }, {
      source: "/media/ffmpeg/worker.js",
      headers: [{ key: "Content-Security-Policy", value: wasmWorkerContentSecurityPolicy }],
    }, {
      source: "/speech/synthesize.worker.js",
      headers: [{ key: "Content-Security-Policy", value: wasmWorkerContentSecurityPolicy }],
    }, {
      source: "/latex/busytex/busytex_worker.js",
      headers: [{ key: "Content-Security-Policy", value: wasmWorkerContentSecurityPolicy }],
    }, {
      source: "/background-removal/remove.worker.mjs",
      headers: [{ key: "Content-Security-Policy", value: wasmWorkerContentSecurityPolicy }],
    }];
  },
};

export default nextConfig;
