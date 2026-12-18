import { splitPdfTool } from "@easytools/tool-manifest";

export const SPLIT_LIMITS = {
  maxFileBytes: splitPdfTool.limits.maxFileBytes,
  maxPages: splitPdfTool.limits.maxPages,
  minPages: 2,
} as const;

export interface SplitFileValidation {
  readonly errors: string[];
  readonly pageCount: number;
}

const PDF_SIGNATURE = "%PDF-";

async function hasPdfSignature(file: File): Promise<boolean> {
  const header = new Uint8Array(
    await file.slice(0, PDF_SIGNATURE.length).arrayBuffer(),
  );
  return new TextDecoder("ascii").decode(header) === PDF_SIGNATURE;
}

export async function validateSplitFile(file: File): Promise<SplitFileValidation> {
  if (file.size > SPLIT_LIMITS.maxFileBytes) {
    return {
      errors: [`${file.name} dépasse la limite de 25 Mo.`],
      pageCount: 0,
    };
  }

  if (!(await hasPdfSignature(file))) {
    return {
      errors: [`${file.name} n’est pas un PDF valide.`],
      pageCount: 0,
    };
  }

  try {
    const { PDFDocument } = await import("pdf-lib");
    const document = await PDFDocument.load(await file.arrayBuffer());
    const pageCount = document.getPageCount();
    const errors: string[] = [];

    if (pageCount < SPLIT_LIMITS.minPages) {
      errors.push("Le PDF doit contenir au moins 2 pages.");
    }
    if (pageCount > SPLIT_LIMITS.maxPages) {
      errors.push(`Le PDF contient ${pageCount} pages ; la limite est de 200.`);
    }

    return { errors, pageCount };
  } catch {
    return {
      errors: [`${file.name} est chiffré, endommagé ou non pris en charge.`],
      pageCount: 0,
    };
  }
}

export function validateSplitPoint(
  splitAfterPage: number,
  totalPages: number,
): string[] {
  if (
    !Number.isInteger(splitAfterPage)
    || splitAfterPage < 1
    || splitAfterPage >= totalPages
  ) {
    return [
      `Choisissez une page de coupure entière entre 1 et ${totalPages - 1}.`,
    ];
  }
  return [];
}
