import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextCoreWebVitals,
  ...nextTypeScript,
  globalIgnores([
    ".next/**", "coverage/**", "playwright-report/**", "test-results/**", "public/ocr/**",
    "public/heic/libheif/**", "public/background-removal/runtime/**", "public/media/ffmpeg/**", "public/latex/busytex/**",
    "public/speech/runtime/**",
  ]),
]);
