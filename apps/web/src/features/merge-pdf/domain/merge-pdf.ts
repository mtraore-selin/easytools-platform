import { mergePdfTool } from "@easytools/tool-manifest";
import { PDFDocument } from "pdf-lib";

import type { MergedPageSource } from "../../number-pdf/domain/merged-page-source";
import { containsSignature } from "../../pdf-shared/contains-signature";

export const MERGE_LIMITS = mergePdfTool.limits;

export interface SelectionValidation {
  readonly errors: string[];
  readonly pageCount: number;
  readonly sources?: readonly MergedPageSource[];
}

const PDF_SIGNATURE = "%PDF-";

async function hasPdfSignature(file: File): Promise<boolean> {
  const header = new Uint8Array(await file.slice(0, PDF_SIGNATURE.length).arrayBuffer());
  return new TextDecoder("ascii").decode(header) === PDF_SIGNATURE;
}

function fileSizeError(file: File): string {
  return `${file.name} dépasse la limite de 25 Mo.`;
}

export async function validateSelection(
  files: readonly File[],
  forNumbering = false,
): Promise<SelectionValidation> {
  const errors: string[] = [];
  const sources: MergedPageSource[] = [];
  let pageCount = 0;

  if (files.length < 2) errors.push("Ajoutez au moins deux fichiers PDF.");
  if (files.length > MERGE_LIMITS.maxFiles) {
    errors.push(`La sélection dépasse la limite de ${MERGE_LIMITS.maxFiles} fichiers.`);
    return { errors, pageCount };
  }

  const totalBytes = files.reduce((total, file) => total + file.size, 0);
  if (totalBytes > MERGE_LIMITS.maxTotalBytes) {
    errors.push("La sélection dépasse la limite cumulée de 100 Mo.");
  }

  for (const file of files) {
    if (file.size > MERGE_LIMITS.maxFileBytes) {
      errors.push(fileSizeError(file));
      continue;
    }

    if (!(await hasPdfSignature(file))) {
      errors.push(`${file.name} n’est pas un PDF valide.`);
      continue;
    }

    try {
      const document = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
      const count = document.getPageCount();
      if (forNumbering) {
        if (containsSignature(document)) {
          errors.push(`${file.name} contient une signature numérique. Conservez le fichier original.`);
        } else if (count === 0) {
          errors.push(`${file.name} ne contient aucune page.`);
        } else {
          sources.push({ name: file.name, firstPage: pageCount + 1, lastPage: pageCount + count });
        }
      }
      pageCount += count;
    } catch {
      errors.push(`${file.name} est chiffré, endommagé ou non pris en charge.`);
    }
  }

  if (pageCount > MERGE_LIMITS.maxPages) {
    errors.push(`La sélection contient ${pageCount} pages ; la limite est de 200.`);
  }

  return forNumbering ? { errors, pageCount, sources } : { errors, pageCount };
}

export function createOutputName(date = new Date()): string {
  const timestamp = date.toISOString().replaceAll(/[-:]/g, "").slice(0, 15);
  return `easypdf-fusion-${timestamp.replace("T", "-")}.pdf`;
}
