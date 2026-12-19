export type ToolExecutionMode = "local" | "server" | "hybrid";

export interface ToolManifestEntry {
  readonly id: string;
  readonly category: "pdf";
  readonly path: string;
  readonly executionMode: ToolExecutionMode;
  readonly acceptedMimeTypes: readonly string[];
  readonly limits: {
    readonly maxFiles: number;
    readonly maxFileBytes: number;
    readonly maxTotalBytes: number;
    readonly maxPages: number;
  };
  readonly privacy: {
    readonly uploadsFiles: boolean;
    readonly messageKey: string;
  };
}

export const mergePdfTool = {
  id: "merge-pdf",
  category: "pdf",
  path: "/fr/outils/fusionner-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: {
    maxFiles: 50,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 100 * 1024 * 1024,
    maxPages: 200,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.mergePdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const splitPdfTool = {
  id: "split-pdf",
  category: "pdf",
  path: "/fr/outils/diviser-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: {
    maxFiles: 1,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 25 * 1024 * 1024,
    maxPages: 200,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.splitPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const compressPdfTool = {
  id: "compress-pdf",
  category: "pdf",
  path: "/fr/outils/compresser-pdf",
  executionMode: "local",
  acceptedMimeTypes: ["application/pdf"],
  limits: {
    maxFiles: 1,
    maxFileBytes: 25 * 1024 * 1024,
    maxTotalBytes: 25 * 1024 * 1024,
    maxPages: 200,
  },
  privacy: {
    uploadsFiles: false,
    messageKey: "tools.compressPdf.privacy.local",
  },
} as const satisfies ToolManifestEntry;

export const tools = [mergePdfTool, splitPdfTool, compressPdfTool] as const;
