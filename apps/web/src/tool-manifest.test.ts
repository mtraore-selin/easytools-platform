import { describe, expect, it } from "vitest";

import { splitPdfTool, tools } from "@easytools/tool-manifest";

describe("splitPdfTool", () => {
  it("déclare un outil local de division PDF avec des limites prudentes", () => {
    expect(splitPdfTool).toEqual({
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
    });
    expect(tools).toContain(splitPdfTool);
  });
});
