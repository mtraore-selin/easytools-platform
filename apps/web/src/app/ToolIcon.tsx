import type { ToolManifestEntry } from "@easytools/tool-manifest";

const icons: Record<string, string> = {
  "catalog-pdf": "M5 3h8l6 6v12H5zM13 3v6h6M8 13h8m-8 4h6",
  "catalog-image": "M3 5h18v14H3zM6 17l5-6 3 3 2-2 3 4m-3-7h.01",
  "catalog-convert": "M3 4h6v12H3zm12 4h6v12h-6zM9 10h6m-2-2 2 2-2 2",
  "catalog-audio": "M3 12h3l3-7 4 14 3-7h5",
  "catalog-student": "M3 9 12 4l9 5-9 5-9-5zm4 3v5l5 3 5-3v-5",
  "catalog-dev": "M8 6l-6 6 6 6m8-12 6 6-6 6m-2-15-4 18",
  "catalog-business": "M3 8h18v12H3zm5 0V4h8v4M3 13h18m-11 0v2h4v-2",
  "qr-code": "M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h3v3h4v4h-3m-4-1v1m7-7v.01",
  "qr-reader": "M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5M3 12h18",
  "vat-calculator": "M5 19L19 5M10 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0m10 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  "scientific-calculator": "M4 2h16v20H4zM7 5h10v4H7zM8 13h.1m3.9 0h.1m3.9 0h.1M8 17h.1m3.9 0h.1m3.9 0h.1",
  "unit-converter": "M2 7h20v10H2zM6 7v5m4-5v3m4-3v5m4-5v3",
  "currency-converter": "M3 7h18l-4-4M21 17H3l4 4",
  "contract": "M5 3h14v18H5zM8 7h8M8 11h6M8 17l3-3v3l3-2 2 2",
  "business-card": "M3 5h18v14H3zm5 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm-2 4c0-3 4-3 4 0m3-6h5m-5 4h5",
  "epub-to-pdf": "M3 5h4a5 5 0 0 1 5 5v10a5 5 0 0 0-5-4H3zm9 5a5 5 0 0 1 5-5h4v11h-4a5 5 0 0 0-5 4",
  "pdf-to-word": "M6 3h7l5 5v13H6zM13 3v5h5m-9 4 1 5 2-3 2 3 1-5",
  "compress-image": "M4 4l5 5m0-4v4H5m15 11-5-5m0 4v-4h4M15 5v4h4M9 19v-4H5",
  "compress-image-batch": "M4 7h3m-3 0V4m16 13h-3m3 0v3M4 7l5 5m11 5-5-5M9 4h11v10M4 10v10h11",
  "resize-image-batch": "M7 3h14v14M3 7h14v14H3zM6 17l7-7m-5 0h5v5",
  "resize-image": "M9 9 4 4m0 5V4h5m6 11 5 5m0-5v5h-5M9 15h6V9",
  "crop-image": "M7 3v14h14M3 7h14v14",
  "remove-image-background": "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m3 1 4-5 3 3 2-2 2 4H7Z",
  "enhance-image": "M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z",
  "adjust-image-colors": "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M6 6l1.5 1.5m9 9L18 18m0-12-1.5 1.5m-9 9L6 18",
  "grayscale-image": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0v18m0-4 5-5m-5 0 4-4",
  "orient-image": "M5 10a7 7 0 1 1 7 9M5 5v5h5",
  "watermark-image": "M12 3c4 5 7 8 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12Z",
  "images-to-pdf": "M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10l-7-7Zm0 0v7h7M8 16h8m-8 3h5",
  "merge-pdf": "M4 5h6v6H4zm10 0h6v6h-6zM7 11v4h10v-4m-5 4v5m-3-3 3 3 3-3",
  "split-pdf": "M9 4h6v5H9zm3 5v4m-5 3v-3h10v3m-7 1H4v4h6zm10 0h-6v4h6z",
  "compress-pdf": "M4 4l5 5m0-4v4H5m15 11-5-5m0 4v-4h4",
  "sign-pdf": "M4 19h16M6 15l4-1 9-9-3-3-9 9-1 4Z",
  "protect-pdf": "M6 10h12v10H6zm2 0V7a4 4 0 0 1 8 0v3m-4 4v2",
  "ocr-pdf": "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m3-6h10m-5 0v7",
  "ocr-image": "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5m4-6h8m-8 3h8m-8 3h5",
  "redact-pdf": "M5 5h14v14H5zM8 10h8v4H8z",
  "extract-pdf-pages": "M3 4h9v16H3zM10 12h11m-4-4 4 4-4 4",
  "remove-pdf-pages": "M4 3h10v18H4zM10 12h11",
  "reorder-pdf-pages": "M4 6h9M4 12h9M4 18h9m5-14v16m-3-13 3-3 3 3m-6 10 3 3 3-3",
  "rotate-pdf-pages": "M5 8a8 8 0 1 1-1 7M5 3v5h5m-1 3h6v6H9z",
  "watermark-pdf": "M12 3c4 5 7 8 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12Z",
  "number-pdf-pages": "M7 3 5 21M17 3l-2 18M3 9h18M2 15h18",
  "compare-pdf": "M3 4h7v16H3zm11 0h7v16h-7z",
  "compare-images": "M3 5h18v14H3zm9-3v20M5 15l3-4 3 4m3 1 3-4 2 3",
  "assemble-images": "M3 5h8v14H3zm10 0h8v14h-8zM4 16l2-3 3 3m6 0 2-4 3 4",
  "border-image": "M3 3h18v18H3zM7 7h10v10H7z",
  "remove-image-metadata": "M12 22S4 18 4 11V5l8-3 8 3v6c0 7-8 11-8 11ZM9 11h6",
  "pdf-to-images": "M4 3h9l5 5v4M4 3v18h3m2-8h12v8H9zM11 19l3-3 2 2 2-2 2 3",
  "extract-pdf-images": "M3 4h11v12H3zm2 10 3-4 4 4m0 5h9m-3-3 3 3-3 3",
  "extract-pdf-text": "M4 3h11v18H4zM7 7h5m-5 4h5m5 3h5m-2-2 2 2-2 2",
};

const documentIcon = "M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6";
const convertIcon = "M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4";

export function ToolIcon({ toolId, category }: { readonly toolId: string; readonly category: ToolManifestEntry["category"] }) {
  return (
    <span className="catalog-tool-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={icons[toolId] ?? (category === "pdf" ? documentIcon : convertIcon)} />
      </svg>
    </span>
  );
}
